$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PluginRoot = Split-Path -Parent $ScriptDir
$CliScript = Join-Path $ScriptDir 'cli.cjs'
$ManifestPath = if ($env:CONTEXTBRIDGE_MANIFEST_PATH) { $env:CONTEXTBRIDGE_MANIFEST_PATH } else { Join-Path $ScriptDir 'runtime-manifest.json' }

if (-not (Test-Path -LiteralPath $ManifestPath)) {
  [Console]::Error.WriteLine("MANIFEST_MISSING: $ManifestPath")
  exit 2
}
$Manifest = Get-Content -LiteralPath $ManifestPath -Raw -Encoding UTF8 | ConvertFrom-Json

function Get-PlatformKey {
  if ($env:CONTEXTBRIDGE_PLATFORM) { return $env:CONTEXTBRIDGE_PLATFORM }
  $arch = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
  switch -Regex ($arch) {
    'ARM64' { return 'win-arm64' }
    'AMD64|x86_64' { return 'win-x64' }
    default { throw "UNSUPPORTED_ARCH: $arch" }
  }
}

function Get-CacheRoot {
  if ($env:CONTEXTBRIDGE_CACHE_DIR) { return $env:CONTEXTBRIDGE_CACHE_DIR }
  if ($env:LOCALAPPDATA) { return (Join-Path $env:LOCALAPPDATA 'ContextBridge') }
  return (Join-Path $HOME 'AppData\Local\ContextBridge')
}

function Get-Sha256Hex([string]$FilePath) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $stream = [System.IO.File]::OpenRead($FilePath)
  try {
    return ([System.BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant()
  } finally {
    $stream.Dispose()
    $sha.Dispose()
  }
}

$Platform = Get-PlatformKey
$CacheRoot = Get-CacheRoot
$MinMajor = [int]$Manifest.minSystemNodeMajor

function Find-SystemNode {
  if ($env:CONTEXTBRIDGE_IGNORE_SYSTEM_NODE -eq '1') { return $null }
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $cmd -or -not $cmd.Source) { return $null }
  try {
    $ver = (& $cmd.Source -p "process.versions.node" 2>$null).Trim()
    if ($LASTEXITCODE -ne 0 -or -not $ver) { return $null }
    $major = [int](($ver -split '\.')[0])
    if ($major -ge $MinMajor) {
      return @{ Path = $cmd.Source; Version = "v$ver"; Source = 'system' }
    }
  } catch {}
  return $null
}

function Get-PortableNodeInfo {
  $nodeVer = $Manifest.node.version
  $entry = $Manifest.node.platforms.$Platform
  if (-not $entry) { throw "UNSUPPORTED_PLATFORM: $Platform" }
  $installDir = Join-Path $CacheRoot "runtimes\node\$nodeVer-$Platform"
  $binRel = ($entry.bin -replace '/', '\')
  $binPath = Join-Path $installDir $binRel
  $readyPath = Join-Path $installDir '.ready'
  return @{
    Version = $nodeVer
    Entry = $entry
    InstallDir = $installDir
    BinPath = $binPath
    ReadyPath = $readyPath
  }
}

function Ensure-PortableNode([bool]$NoDownload) {
  $info = Get-PortableNodeInfo
  if ((Test-Path -LiteralPath $info.ReadyPath) -and (Test-Path -LiteralPath $info.BinPath)) {
    return @{ Path = $info.BinPath; Version = $info.Version; Source = 'portable-cached' }
  }
  if ($NoDownload) { return $null }
  if ($env:CONTEXTBRIDGE_OFFLINE -eq '1') {
    throw "OFFLINE_MODE: Portable Node $($info.Version) is not cached and network downloads are disabled."
  }

  $locksDir = Join-Path $CacheRoot 'locks'
  $dlDir = Join-Path $CacheRoot 'downloads'
  $nodeParent = Join-Path $CacheRoot 'runtimes\node'
  foreach ($d in @($locksDir, $dlDir, $nodeParent)) {
    if (-not (Test-Path -LiteralPath $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
  }

  $lockFile = Join-Path $locksDir "node-$($info.Version)-$Platform.lock"
  $lockStream = $null
  $deadline = (Get-Date).AddSeconds(180)
  while ($null -eq $lockStream) {
    try {
      $lockStream = [System.IO.File]::Open(
        $lockFile,
        [System.IO.FileMode]::OpenOrCreate,
        [System.IO.FileAccess]::ReadWrite,
        [System.IO.FileShare]::None
      )
    } catch {
      if ((Get-Date) -ge $deadline) { throw "LOCK_TIMEOUT: Timed out waiting for $lockFile" }
      Start-Sleep -Milliseconds 250
    }
  }

  $partFile = Join-Path $dlDir "node-$($info.Version)-$Platform-$PID-$([Guid]::NewGuid().ToString('N').Substring(0,8)).zip.part"
  $stageDir = Join-Path $nodeParent ".staging-$($info.Version)-$Platform-$PID"
  try {
    if ((Test-Path -LiteralPath $info.ReadyPath) -and (Test-Path -LiteralPath $info.BinPath)) {
      return @{ Path = $info.BinPath; Version = $info.Version; Source = 'portable-cached' }
    }

    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    [Console]::Error.WriteLine("[ContextBridge] Downloading portable Node $($info.Version) ($Platform)...")
    try {
      Invoke-WebRequest -UseBasicParsing -Uri $info.Entry.url -OutFile $partFile
    } catch {
      throw "DOWNLOAD_FAILED: Unable to download Node from $($info.Entry.url): $($_.Exception.Message)"
    }

    $expected = $info.Entry.sha256.ToLowerInvariant()
    $actual = Get-Sha256Hex -FilePath $partFile
    if ($actual -ne $expected) {
      Remove-Item -LiteralPath $partFile -Force -ErrorAction SilentlyContinue
      throw "CHECKSUM_MISMATCH: Node archive SHA-256 mismatch (expected $expected, got $actual)"
    }

    if (Test-Path -LiteralPath $stageDir) { Remove-Item -LiteralPath $stageDir -Recurse -Force }
    New-Item -ItemType Directory -Path $stageDir -Force | Out-Null
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::ExtractToDirectory($partFile, $stageDir)

    $stagedBin = Join-Path $stageDir ($info.Entry.bin -replace '/', '\')
    if (-not (Test-Path -LiteralPath $stagedBin)) {
      throw "EXTRACT_INVALID: Expected binary missing at $stagedBin"
    }
    $checkVer = (& $stagedBin -v 2>$null).Trim()
    if ($LASTEXITCODE -ne 0 -or -not $checkVer) {
      throw "RUNTIME_VERIFY_FAILED: Extracted Node binary failed version check"
    }

    if (Test-Path -LiteralPath $info.InstallDir) {
      Remove-Item -LiteralPath $info.InstallDir -Recurse -Force
    }
    Move-Item -LiteralPath $stageDir -Destination $info.InstallDir
    $readyPayload = @{
      component = 'node'
      version = $info.Version
      platform = $Platform
      sha256 = $actual
      installedAt = (Get-Date).ToUniversalTime().ToString('o')
    } | ConvertTo-Json -Compress
    [System.IO.File]::WriteAllText($info.ReadyPath, $readyPayload, [System.Text.UTF8Encoding]::new($false))

    return @{ Path = $info.BinPath; Version = $info.Version; Source = 'portable-downloaded' }
  } finally {
    if (Test-Path -LiteralPath $partFile) { Remove-Item -LiteralPath $partFile -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath $stageDir) { Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue }
    if ($null -ne $lockStream) { $lockStream.Dispose() }
  }
}

$IsDoctor = ($args.Count -gt 0 -and $args[0] -eq 'doctor')
$NoDownload = ($args -contains '--no-download')

$ResolvedNode = Find-SystemNode
if ($null -eq $ResolvedNode) {
  try {
    $ResolvedNode = Ensure-PortableNode -NoDownload:($IsDoctor -and $NoDownload)
  } catch {
    if ($IsDoctor) {
      $errObj = [ordered]@{
        ok = $false
        platform = $Platform
        cacheDir = $CacheRoot
        pluginRoot = $PluginRoot
        node = @{ available = $false; error = $_.Exception.Message }
      }
      if ($args -contains '--json') {
        Write-Output ($errObj | ConvertTo-Json -Depth 4)
      } else {
        Write-Output "ContextBridge Doctor: Node unavailable ($($_.Exception.Message))"
      }
      exit 1
    }
    [Console]::Error.WriteLine("[ContextBridge] $($_.Exception.Message)")
    exit 1
  }
}

if ($null -eq $ResolvedNode) {
  $report = [ordered]@{
    ok = $false
    platform = $Platform
    cacheDir = $CacheRoot
    pluginRoot = $PluginRoot
    node = @{ available = $false; source = 'none'; note = 'Pass without --no-download to bootstrap portable Node' }
  }
  if ($args -contains '--json') {
    Write-Output ($report | ConvertTo-Json -Depth 4)
  } else {
    Write-Output "ContextBridge Doctor: No compatible system Node (>=$MinMajor) and portable Node is not yet cached."
  }
  exit 1
}

$env:CONTEXTBRIDGE_RESOLVED_CACHE_DIR = $CacheRoot
$env:CONTEXTBRIDGE_RESOLVED_PLATFORM = $Platform
$env:CONTEXTBRIDGE_NODE_SOURCE = $ResolvedNode.Source
$env:CONTEXTBRIDGE_MANIFEST_RESOLVED = $ManifestPath

& $ResolvedNode.Path $CliScript @args
exit $LASTEXITCODE
