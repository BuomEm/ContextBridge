$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$RepoUrl = 'https://github.com/BuomEm/ContextBridge'
$Ref = if ($env:CONTEXTBRIDGE_REF) { $env:CONTEXTBRIDGE_REF } else { 'main' }
$PluginsRoot = Join-Path $env:USERPROFILE '.gemini\config\plugins'
$DestDir = Join-Path $PluginsRoot 'context-bridge'

if ((-not $env:CONTEXTBRIDGE_REF) -and (Get-Command agy -ErrorAction SilentlyContinue)) {
  Write-Host "[ContextBridge] Installing via Antigravity CLI (agy)..."
  & agy plugin install $RepoUrl
  if ($LASTEXITCODE -eq 0) {
    & agy plugin enable context-bridge 2>$null | Out-Null
    Write-Host "[ContextBridge] Installed and enabled! Manage in Antigravity: customization://context-bridge"
    exit 0
  }
  Write-Warning "[ContextBridge] agy CLI install returned non-zero; falling back to direct archive install..."
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ArchiveUrl = if ($Ref -match '^v\d') {
  "$RepoUrl/archive/refs/tags/$Ref.zip"
} else {
  "$RepoUrl/archive/refs/heads/$Ref.zip"
}

$TmpRoot = Join-Path ([System.IO.Path]::GetTempPath()) "context-bridge-install-$PID"
$ZipFile = Join-Path $TmpRoot 'repo.zip'
$ExtractDir = Join-Path $TmpRoot 'extracted'

try {
  New-Item -ItemType Directory -Path $TmpRoot -Force | Out-Null
  New-Item -ItemType Directory -Path $PluginsRoot -Force | Out-Null

  Write-Host "[ContextBridge] Downloading $ArchiveUrl ..."
  Invoke-WebRequest -UseBasicParsing -Uri $ArchiveUrl -OutFile $ZipFile

  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::ExtractToDirectory($ZipFile, $ExtractDir)

  $Unpacked = Get-ChildItem -LiteralPath $ExtractDir -Directory | Select-Object -First 1
  if (-not $Unpacked) { throw "Archive extraction produced no plugin folder." }

  if (Test-Path -LiteralPath $DestDir) {
    Remove-Item -LiteralPath $DestDir -Recurse -Force
  }
  Move-Item -LiteralPath $Unpacked.FullName -Destination $DestDir

  if (Get-Command agy -ErrorAction SilentlyContinue) {
    & agy plugin validate $DestDir 2>$null | Out-Null
    & agy plugin enable context-bridge 2>$null | Out-Null
  }

  Write-Host "[ContextBridge] Installed to $DestDir"
  Write-Host "[ContextBridge] Open in Antigravity App: customization://context-bridge"
  Write-Host "[ContextBridge] Start a new chat session to use the context-bridge skill."
} finally {
  Remove-Item -LiteralPath $TmpRoot -Recurse -Force -ErrorAction SilentlyContinue
}
