#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { execFileSync } = require('child_process');
const { readSharedUrl } = require('./reader.cjs');

const SCRIPT_DIR = __dirname;
const PLUGIN_ROOT = path.resolve(SCRIPT_DIR, '..');
const DEFAULT_RELEASE_API = 'https://api.github.com/repos/BuomEm/ContextBridge/releases/latest';
const DEFAULT_REPO_URL = 'https://github.com/BuomEm/ContextBridge';
const UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

function readUpdateConfig(cacheDir) {
  const cfgPath = path.join(cacheDir, 'update-config.json');
  try {
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (['notify', 'auto', 'off'].includes(cfg?.mode)) return cfg.mode;
    }
  } catch {}
  return 'notify';
}

function writeUpdateConfig(cacheDir, mode) {
  if (!['notify', 'auto', 'off'].includes(mode)) {
    throw new Error(`INVALID_UPDATE_MODE: ${mode} (expected notify, auto, or off)`);
  }
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.writeFileSync(path.join(cacheDir, 'update-config.json'), JSON.stringify({ mode }, null, 2) + '\n', 'utf8');
  return mode;
}

function detectInstallHost(pluginRoot) {
  if (fs.existsSync(path.join(pluginRoot, '.git'))) return 'git-repo';
  const norm = path.resolve(pluginRoot).replaceAll('\\', '/').toLowerCase();
  if (norm.includes('/.gemini/config/plugins/')) return 'antigravity';
  if (norm.includes('/.codex/plugins/')) return 'codex';
  if (norm.includes('/.claude/plugins/')) return 'claude';
  return 'unknown';
}

async function fetchLatestRelease(timeoutMs = 2500) {
  const apiUrl = process.env.CONTEXTBRIDGE_UPDATE_URL || DEFAULT_RELEASE_API;
  const res = await fetch(apiUrl, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'ContextBridge-CLI' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const latestTag = typeof data?.tag_name === 'string' ? data.tag_name.trim() : '';
  const releaseUrl = typeof data?.html_url === 'string' ? data.html_url : `${DEFAULT_REPO_URL}/releases`;
  if (!latestTag) return null;
  return { latestTag, releaseUrl };
}

function findSingleSubdir(parentDir) {
  const entries = fs.readdirSync(parentDir, { withFileTypes: true }).filter((e) => e.isDirectory());
  return entries.length === 1 ? path.join(parentDir, entries[0].name) : null;
}

async function updateAntigravityArchive(cacheDir, targetRef, pluginRoot) {
  const isWin = process.platform === 'win32';
  const ext = isWin ? 'zip' : 'tar.gz';
  const archiveUrl = process.env.CONTEXTBRIDGE_ARCHIVE_URL || (
    /^v\d/.test(targetRef)
      ? `${DEFAULT_REPO_URL}/archive/refs/tags/${targetRef}.${ext}`
      : `${DEFAULT_REPO_URL}/archive/refs/heads/${targetRef}.${ext}`
  );
  const locksRoot = path.join(cacheDir, 'locks');
  const dlDir = path.join(cacheDir, 'downloads');
  fs.mkdirSync(dlDir, { recursive: true });

  return await withDirLock(locksRoot, 'plugin-self-update', async () => {
    const nonce = crypto.randomBytes(4).toString('hex');
    const partFile = path.join(dlDir, `context-bridge-${process.pid}-${nonce}.${ext}.part`);
    const extractDir = path.join(dlDir, `cb-extract-${process.pid}-${nonce}`);
    const parentDir = path.dirname(path.resolve(pluginRoot));
    const stageDir = path.join(parentDir, `.context-bridge-stage-${process.pid}-${nonce}`);
    const backupDir = path.join(parentDir, `.context-bridge-backup-${process.pid}-${nonce}`);

    try {
      const res = await fetch(archiveUrl, { redirect: 'follow', signal: AbortSignal.timeout(60000) });
      if (!res.ok || !res.body) {
        throw new Error(`UPDATE_DOWNLOAD_HTTP_${res.status}: ${archiveUrl}`);
      }
      await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(partFile));

      extractArchiveSync(partFile, ext, extractDir);
      const unpacked = findSingleSubdir(extractDir);
      if (!unpacked) throw new Error('UPDATE_ARCHIVE_INVALID: Missing top-level plugin folder');

      const stagedManifestPath = path.join(unpacked, 'plugin.json');
      const stagedCliPath = path.join(unpacked, 'scripts', 'cli.cjs');
      const stagedReaderPath = path.join(unpacked, 'scripts', 'reader.cjs');
      const stagedAcornPath = path.join(unpacked, 'vendor', 'acorn.js');
      const stagedRtPath = path.join(unpacked, 'scripts', 'runtime-manifest.json');
      for (const req of [stagedManifestPath, stagedCliPath, stagedReaderPath, stagedAcornPath, stagedRtPath]) {
        if (!fs.existsSync(req)) throw new Error(`UPDATE_VERIFY_FAILED: Missing ${path.relative(unpacked, req)}`);
      }
      const stagedPkg = JSON.parse(fs.readFileSync(stagedManifestPath, 'utf8'));
      if (stagedPkg.name !== 'context-bridge' || !stagedPkg.version) {
        throw new Error('UPDATE_VERIFY_FAILED: Invalid plugin.json name or version');
      }
      const stagedRt = JSON.parse(fs.readFileSync(stagedRtPath, 'utf8'));
      const expectedAcorn = String(stagedRt?.acorn?.sha256 || '').toLowerCase();
      if (expectedAcorn && sha256FileSync(stagedAcornPath) !== expectedAcorn) {
        throw new Error('UPDATE_VERIFY_FAILED: Bundled vendor/acorn.js SHA-256 mismatch');
      }

      // Copy into same-volume stage dir before atomic directory swap
      fs.cpSync(unpacked, stageDir, { recursive: true });
      fs.renameSync(pluginRoot, backupDir);
      try {
        fs.renameSync(stageDir, pluginRoot);
      } catch (swapErr) {
        fs.renameSync(backupDir, pluginRoot);
        throw swapErr;
      }
      fs.rmSync(backupDir, { recursive: true, force: true });

      return { updated: true, host: 'antigravity', version: stagedPkg.version, ref: targetRef };
    } finally {
      fs.rmSync(partFile, { force: true });
      fs.rmSync(extractDir, { recursive: true, force: true });
      fs.rmSync(stageDir, { recursive: true, force: true });
      if (fs.existsSync(backupDir) && !fs.existsSync(pluginRoot)) {
        fs.renameSync(backupDir, pluginRoot);
      } else {
        fs.rmSync(backupDir, { recursive: true, force: true });
      }
    }
  });
}

async function performUpdate(cacheDir, options = {}) {
  const host = detectInstallHost(PLUGIN_ROOT);
  const current = readCurrentVersion();
  const rel = options.ref ? { latestTag: options.ref, releaseUrl: `${DEFAULT_REPO_URL}/releases` } : await fetchLatestRelease(10000);
  if (!rel) throw new Error('UPDATE_CHECK_FAILED: Could not reach GitHub Releases API');

  const isNewer = options.ref ? true : compareSemver(rel.latestTag, current) > 0;
  if (!isNewer && !options.force) {
    return { updated: false, host, current, latestTag: rel.latestTag, reason: 'up-to-date' };
  }

  if (host === 'git-repo') {
    throw new Error(`UPDATE_SKIPPED_GIT_REPO: "${PLUGIN_ROOT}" is a git checkout. Run "git pull" instead.`);
  }
  if (host === 'codex') {
    const cmds = [
      ['plugin', 'marketplace', 'upgrade', 'context-bridge'],
      ['plugin', 'remove', 'context-bridge@context-bridge'],
      ['plugin', 'add', 'context-bridge@context-bridge'],
    ];
    for (const c of cmds) execFileSync('codex', c, { stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 });
    return { updated: true, host, previous: current, latestTag: rel.latestTag };
  }
  if (host === 'claude') {
    execFileSync('claude', ['plugin', 'marketplace', 'update', 'context-bridge'], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 });
    execFileSync('claude', ['plugin', 'update', 'context-bridge@context-bridge'], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 });
    return { updated: true, host, previous: current, latestTag: rel.latestTag };
  }
  if (host === 'antigravity') {
    const res = await updateAntigravityArchive(cacheDir, rel.latestTag, PLUGIN_ROOT);
    return { ...res, previous: current, latestTag: rel.latestTag };
  }
  throw new Error(`UPDATE_UNSUPPORTED_LOCATION: Cannot auto-update custom path "${PLUGIN_ROOT}". Update manually from ${rel.releaseUrl}`);
}

async function runUpdateCommand(args, cacheDir) {
  const asJson = args.includes('--json');
  const checkOnly = args.includes('--check');
  const force = args.includes('--force');
  let ref = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--ref' && args[i + 1]) ref = args[++i];
  }

  let modeChanged = null;
  if (args.includes('--auto')) modeChanged = writeUpdateConfig(cacheDir, 'auto');
  else if (args.includes('--notify')) modeChanged = writeUpdateConfig(cacheDir, 'notify');
  else if (args.includes('--off')) modeChanged = writeUpdateConfig(cacheDir, 'off');

  if (modeChanged && !checkOnly && !force && !ref && args.every((a) => ['--auto', '--notify', '--off', '--json'].includes(a))) {
    const out = { ok: true, autoUpdate: modeChanged, host: detectInstallHost(PLUGIN_ROOT), version: readCurrentVersion() };
    process.stdout.write(asJson ? `${JSON.stringify(out, null, 2)}\n` : `ContextBridge update mode set to: ${modeChanged}\n`);
    return 0;
  }

  const host = detectInstallHost(PLUGIN_ROOT);
  const current = readCurrentVersion();
  const mode = readUpdateConfig(cacheDir);

  if (checkOnly) {
    const rel = await fetchLatestRelease(10000);
    if (!rel) throw new Error('UPDATE_CHECK_FAILED: Could not reach GitHub Releases API');
    const updateAvailable = compareSemver(rel.latestTag, current) > 0;
    const out = { ok: true, host, current, latestTag: rel.latestTag, updateAvailable, autoUpdate: mode, releaseUrl: rel.releaseUrl };
    process.stdout.write(
      asJson
        ? `${JSON.stringify(out, null, 2)}\n`
        : `ContextBridge Update Check: current=v${current}, latest=${rel.latestTag}, updateAvailable=${updateAvailable}, host=${host}, mode=${mode}\n`
    );
    return 0;
  }

  const result = await performUpdate(cacheDir, { force, ref });
  try {
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(
      path.join(cacheDir, 'update-check.json'),
      JSON.stringify({ checkedAt: Date.now(), latestTag: result.latestTag, releaseUrl: `${DEFAULT_REPO_URL}/releases` }),
      'utf8'
    );
  } catch {}
  const out = { ok: true, ...result, autoUpdate: mode };
  process.stdout.write(
    asJson
      ? `${JSON.stringify(out, null, 2)}\n`
      : result.updated
        ? `ContextBridge updated (${result.host}): v${result.previous} -> ${result.latestTag}. Start a new chat session to reload SKILL.md.\n`
        : `ContextBridge is already up to date (v${result.current}, host=${result.host}).\n`
  );
  return 0;
}

function readCurrentVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, 'plugin.json'), 'utf8'));
    return typeof pkg.version === 'string' && pkg.version.trim() ? pkg.version.trim() : '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function compareSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

async function checkForUpdate(cacheDir) {
  const mode = process.env.CONTEXTBRIDGE_AUTO_UPDATE === '1' ? 'auto' : readUpdateConfig(cacheDir);
  if (
    mode === 'off' ||
    process.env.CONTEXTBRIDGE_OFFLINE === '1' ||
    process.env.CONTEXTBRIDGE_NO_UPDATE_CHECK === '1' ||
    process.env.CI === '1'
  ) {
    return null;
  }
  const current = readCurrentVersion();
  const statePath = path.join(cacheDir, 'update-check.json');
  const force = process.env.CONTEXTBRIDGE_FORCE_UPDATE_CHECK === '1';

  let cached = null;
  try {
    if (fs.existsSync(statePath)) {
      cached = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    }
  } catch {}

  let latestTag = null;
  let releaseUrl = `${DEFAULT_REPO_URL}/releases`;
  const isFresh = cached && typeof cached.checkedAt === 'number' && (Date.now() - cached.checkedAt < UPDATE_CHECK_INTERVAL_MS);

  if (!force && isFresh && cached.latestTag) {
    latestTag = cached.latestTag;
    releaseUrl = cached.releaseUrl || releaseUrl;
  } else {
    try {
      const fetched = await fetchLatestRelease(2500);
      if (!fetched) return null;
      latestTag = fetched.latestTag;
      releaseUrl = fetched.releaseUrl;
      fs.mkdirSync(cacheDir, { recursive: true });
      fs.writeFileSync(statePath, JSON.stringify({ checkedAt: Date.now(), latestTag, releaseUrl }), 'utf8');
    } catch {
      return null;
    }
  }

  const updateAvailable = compareSemver(latestTag, current) > 0;
  if (!updateAvailable) return { current, latestTag, releaseUrl, updateAvailable: false };

  if (mode === 'auto') {
    try {
      const res = await performUpdate(cacheDir, { force: false });
      if (res.updated) {
        process.stderr.write(
          `[ContextBridge] Auto-updated (${res.host}): v${current} -> ${res.latestTag}. Start a new chat session to load updated skills.\n`
        );
        return { current, latestTag, releaseUrl, updateAvailable: true, autoUpdated: true };
      }
    } catch (err) {
      process.stderr.write(`[ContextBridge] Auto-update failed (${err.message}); continuing with v${current}.\n`);
    }
  }

  process.stderr.write(
    `[ContextBridge] Update available: v${current} -> ${latestTag} (${releaseUrl}). Run "update" to upgrade (or "update --auto" to enable auto-update).\n`
  );
  return { current, latestTag, releaseUrl, updateAvailable: true, autoUpdated: false };
}

function resolvePlatform() {
  if (process.env.CONTEXTBRIDGE_RESOLVED_PLATFORM) return process.env.CONTEXTBRIDGE_RESOLVED_PLATFORM;
  if (process.env.CONTEXTBRIDGE_PLATFORM) return process.env.CONTEXTBRIDGE_PLATFORM;
  const platMap = { win32: 'win', darwin: 'darwin', linux: 'linux' };
  const archMap = { x64: 'x64', arm64: 'arm64' };
  const p = platMap[process.platform];
  const a = archMap[process.arch];
  if (!p || !a) throw new Error(`UNSUPPORTED_PLATFORM: ${process.platform}-${process.arch}`);
  return `${p}-${a}`;
}

function resolveCacheDir() {
  if (process.env.CONTEXTBRIDGE_RESOLVED_CACHE_DIR) return process.env.CONTEXTBRIDGE_RESOLVED_CACHE_DIR;
  if (process.env.CONTEXTBRIDGE_CACHE_DIR) return process.env.CONTEXTBRIDGE_CACHE_DIR;
  if (process.platform === 'win32') {
    const base = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    return path.join(base, 'ContextBridge');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'ContextBridge');
  }
  const xdg = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  return path.join(xdg, 'contextbridge');
}

function loadManifest() {
  const manifestPath =
    process.env.CONTEXTBRIDGE_MANIFEST_RESOLVED ||
    process.env.CONTEXTBRIDGE_MANIFEST_PATH ||
    path.join(SCRIPT_DIR, 'runtime-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`MANIFEST_MISSING: ${manifestPath}`);
  }
  return {
    manifestPath,
    data: JSON.parse(fs.readFileSync(manifestPath, 'utf8')),
  };
}

function sha256FileSync(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex').toLowerCase();
}

function findFileRecursive(rootDir, targetName) {
  if (!fs.existsSync(rootDir)) return null;
  const entries = fs.readdirSync(rootDir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(rootDir, entry.name);
    if (entry.isFile() && entry.name.toLowerCase() === targetName.toLowerCase()) {
      return full;
    }
    if (entry.isDirectory()) {
      const nested = findFileRecursive(full, targetName);
      if (nested) return nested;
    }
  }
  return null;
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

async function withDirLock(locksRoot, lockName, fn, timeoutMs = 180000) {
  fs.mkdirSync(locksRoot, { recursive: true });
  const lockDir = path.join(locksRoot, `${lockName}.lock`);
  const ownerFile = path.join(lockDir, 'owner.json');
  const deadline = Date.now() + timeoutMs;

  while (true) {
    try {
      fs.mkdirSync(lockDir);
      fs.writeFileSync(ownerFile, JSON.stringify({ pid: process.pid, ts: Date.now() }), 'utf8');
      break;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      try {
        if (fs.existsSync(ownerFile)) {
          const owner = JSON.parse(fs.readFileSync(ownerFile, 'utf8'));
          const staleAge = Date.now() - (owner.ts || 0) > 600000;
          if (staleAge || (owner.pid && !isPidAlive(owner.pid))) {
            fs.rmSync(lockDir, { recursive: true, force: true });
            continue;
          }
        }
      } catch {}
      if (Date.now() >= deadline) {
        throw new Error(`LOCK_TIMEOUT: Timed out waiting for lock ${lockDir}`);
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  try {
    return await fn();
  } finally {
    fs.rmSync(lockDir, { recursive: true, force: true });
  }
}

function extractArchiveSync(archivePath, archiveType, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  if (archiveType === 'zip') {
    if (process.platform === 'win32') {
      const psCmd = `Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory($env:CB_ARC, $env:CB_DST)`;
      execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psCmd], {
        env: { ...process.env, CB_ARC: archivePath, CB_DST: destDir },
        stdio: ['ignore', 'ignore', 'pipe'],
      });
    } else {
      execFileSync('unzip', ['-q', archivePath, '-d', destDir], { stdio: ['ignore', 'ignore', 'pipe'] });
    }
  } else if (archiveType === 'tar.gz') {
    execFileSync('tar', ['-xzf', archivePath, '-C', destDir], { stdio: ['ignore', 'ignore', 'pipe'] });
  } else {
    throw new Error(`UNSUPPORTED_ARCHIVE: ${archiveType}`);
  }
}

function inspectMoliCache(manifest, platform, cacheDir) {
  const moliVer = manifest.moli?.version;
  const entry = manifest.moli?.platforms?.[platform];
  if (!moliVer || !entry) {
    return { supported: false, cached: false, version: moliVer || null, binPath: null };
  }
  const installDir = path.join(cacheDir, 'runtimes', 'moli', `${moliVer}-${platform}`);
  const readyFile = path.join(installDir, '.ready');
  const binPath = fs.existsSync(readyFile) ? findFileRecursive(installDir, entry.exe) : null;
  return {
    supported: true,
    cached: Boolean(binPath && fs.existsSync(binPath)),
    version: moliVer,
    entry,
    installDir,
    readyFile,
    binPath,
  };
}

async function ensureMoli(manifest, platform, cacheDir) {
  const initial = inspectMoliCache(manifest, platform, cacheDir);
  if (!initial.supported) {
    throw new Error(`UNSUPPORTED_MOLI_PLATFORM: ${platform}`);
  }
  if (initial.cached) {
    return { binPath: initial.binPath, version: initial.version, source: 'cached' };
  }
  if (process.env.CONTEXTBRIDGE_OFFLINE === '1') {
    throw new Error(`OFFLINE_MODE: Moli ${initial.version} is not cached and network downloads are disabled.`);
  }

  const locksRoot = path.join(cacheDir, 'locks');
  const dlDir = path.join(cacheDir, 'downloads');
  const moliParent = path.join(cacheDir, 'runtimes', 'moli');
  fs.mkdirSync(dlDir, { recursive: true });
  fs.mkdirSync(moliParent, { recursive: true });

  return await withDirLock(locksRoot, `moli-${initial.version}-${platform}`, async () => {
    const recheck = inspectMoliCache(manifest, platform, cacheDir);
    if (recheck.cached) {
      return { binPath: recheck.binPath, version: recheck.version, source: 'cached-after-lock' };
    }

    const nonce = crypto.randomBytes(4).toString('hex');
    const ext = initial.entry.archive === 'zip' ? '.zip' : '.tar.gz';
    const partFile = path.join(dlDir, `moli-${initial.version}-${platform}-${process.pid}-${nonce}${ext}.part`);
    const stageDir = path.join(moliParent, `.staging-${initial.version}-${platform}-${process.pid}-${nonce}`);

    try {
      process.stderr.write(`[ContextBridge] Downloading portable Moli ${initial.version} (${platform})...\n`);
      let res;
      try {
        res = await fetch(initial.entry.url, {
          redirect: 'follow',
          signal: AbortSignal.timeout(120000),
        });
      } catch (err) {
        throw new Error(`MOLI_DOWNLOAD_FAILED: ${initial.entry.url} (${err.message})`);
      }
      if (!res.ok || !res.body) {
        throw new Error(`MOLI_DOWNLOAD_HTTP_${res.status}: ${initial.entry.url}`);
      }
      await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(partFile));

      const expectedSha = initial.entry.sha256.toLowerCase();
      const actualSha = sha256FileSync(partFile);
      if (actualSha !== expectedSha) {
        fs.rmSync(partFile, { force: true });
        throw new Error(`CHECKSUM_MISMATCH: Moli SHA-256 mismatch (expected ${expectedSha}, got ${actualSha})`);
      }

      fs.rmSync(stageDir, { recursive: true, force: true });
      extractArchiveSync(partFile, initial.entry.archive, stageDir);

      const stagedBin = findFileRecursive(stageDir, initial.entry.exe);
      if (!stagedBin) {
        throw new Error(`MOLI_EXTRACT_INVALID: Binary ${initial.entry.exe} not found in archive`);
      }
      if (process.platform !== 'win32') {
        fs.chmodSync(stagedBin, 0o755);
      }
      execFileSync(stagedBin, ['--version'], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 10000 });

      fs.rmSync(initial.installDir, { recursive: true, force: true });
      fs.renameSync(stageDir, initial.installDir);

      const readyData = {
        component: 'moli',
        version: initial.version,
        platform,
        sha256: actualSha,
        installedAt: new Date().toISOString(),
      };
      fs.writeFileSync(initial.readyFile, JSON.stringify(readyData), 'utf8');

      const finalBin = findFileRecursive(initial.installDir, initial.entry.exe);
      return { binPath: finalBin, version: initial.version, source: 'downloaded' };
    } finally {
      fs.rmSync(partFile, { force: true });
      fs.rmSync(stageDir, { recursive: true, force: true });
    }
  });
}

function runDoctor(manifestInfo, platform, cacheDir, asJson) {
  const acornRel = manifestInfo.data.acorn?.path || 'vendor/acorn.js';
  const licenseRel = manifestInfo.data.acorn?.license || 'vendor/ACORN-LICENSE';
  const acornPath = path.join(PLUGIN_ROOT, acornRel);
  const licensePath = path.join(PLUGIN_ROOT, licenseRel);
  const acornExists = fs.existsSync(acornPath);
  const acornSha = acornExists ? sha256FileSync(acornPath) : null;
  const acornExpected = (manifestInfo.data.acorn?.sha256 || '').toLowerCase();
  const acornOk = Boolean(acornExists && acornSha === acornExpected && fs.existsSync(licensePath));

  const moliState = inspectMoliCache(manifestInfo.data, platform, cacheDir);
  const cacheOutsidePlugin = !path.resolve(cacheDir).startsWith(path.resolve(PLUGIN_ROOT) + path.sep);

  let cacheWritable = false;
  try {
    fs.mkdirSync(cacheDir, { recursive: true });
    const probe = path.join(cacheDir, `.probe-${process.pid}`);
    fs.writeFileSync(probe, 'ok', 'utf8');
    fs.rmSync(probe, { force: true });
    cacheWritable = true;
  } catch {}

  const report = {
    ok: acornOk && cacheWritable && cacheOutsidePlugin,
    platform,
    pluginRoot: PLUGIN_ROOT,
    manifestPath: manifestInfo.manifestPath,
    cacheDir,
    cacheWritable,
    cacheOutsidePlugin,
    node: {
      available: true,
      version: process.version,
      execPath: process.execPath,
      source: process.env.CONTEXTBRIDGE_NODE_SOURCE || 'direct',
    },
    acorn: {
      available: acornExists,
      licensePresent: fs.existsSync(licensePath),
      sha256Verified: acornSha === acornExpected,
    },
    moli: {
      supported: moliState.supported,
      version: moliState.version,
      status: moliState.cached ? 'cached' : 'on-demand (not yet downloaded)',
      binPath: moliState.binPath,
    },
  };

  if (asJson) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(
      [
        `ContextBridge Doctor: ${report.ok ? 'READY' : 'ISSUES_DETECTED'}`,
        `  Platform   : ${report.platform}`,
        `  PluginRoot : ${report.pluginRoot}`,
        `  CacheDir   : ${report.cacheDir} (writable=${cacheWritable}, external=${cacheOutsidePlugin})`,
        `  Node       : ${report.node.version} (${report.node.source}) -> ${report.node.execPath}`,
        `  Acorn AST  : verified=${report.acorn.sha256Verified}, license=${report.acorn.licensePresent}`,
        `  Moli       : ${report.moli.version} [${report.moli.status}]${report.moli.binPath ? ` -> ${report.moli.binPath}` : ''}`,
      ].join('\n') + '\n'
    );
  }
  return report.ok ? 0 : 1;
}

async function runSetup(args, manifestInfo, platform, cacheDir) {
  const asJson = args.includes('--json');
  const nodeOnly = args.includes('--node-only');
  let moliResult = null;

  if (!nodeOnly) {
    moliResult = await ensureMoli(manifestInfo.data, platform, cacheDir);
  } else {
    const state = inspectMoliCache(manifestInfo.data, platform, cacheDir);
    moliResult = { binPath: state.binPath, version: state.version, source: state.cached ? 'cached' : 'skipped' };
  }

  const out = {
    ok: true,
    platform,
    cacheDir,
    node: {
      version: process.version,
      execPath: process.execPath,
      source: process.env.CONTEXTBRIDGE_NODE_SOURCE || 'direct',
    },
    moli: moliResult,
  };

  if (asJson) {
    process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  } else {
    process.stdout.write(
      `ContextBridge Setup OK: Node ${out.node.version} (${out.node.source}), Moli ${out.moli.version} (${out.moli.source})\n`
    );
  }
  return 0;
}

async function runRead(args, manifestInfo, platform, cacheDir) {
  let format = 'markdown';
  let outDir = null;
  let engine = 'auto';
  let noImages = false;
  let forceEmbedImages = false;
  const urls = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--format' && args[i + 1]) {
      format = args[++i].toLowerCase();
    } else if (a === '--out-dir' && args[i + 1]) {
      outDir = args[++i];
    } else if (a === '--engine' && args[i + 1]) {
      engine = args[++i].toLowerCase();
    } else if (a === '--force-fallback') {
      engine = 'moli';
    } else if (a === '--no-images') {
      noImages = true;
    } else if (a === '--embed-images') {
      forceEmbedImages = true;
    } else if (a === '--json') {
      format = 'json';
    } else if (!a.startsWith('--')) {
      urls.push(a);
    } else {
      throw new Error(`UNKNOWN_OPTION: ${a}`);
    }
  }

  if (!['markdown', 'md', 'json', 'html'].includes(format)) {
    throw new Error(`UNSUPPORTED_FORMAT: ${format} (expected markdown, json, or html)`);
  }
  if (urls.length === 0) {
    throw new Error('USAGE: read <https://chatgpt.com/share/...> [--format markdown|json|html] [--out-dir <dir>] [--engine auto|http|moli]');
  }

  const shouldEmbedImages = !noImages && (forceEmbedImages || format === 'html' || Boolean(outDir));
  const results = [];

  for (const u of urls) {
    const res = await readSharedUrl(u, {
      engine,
      embedImages: shouldEmbedImages,
      stripExternalImgInHtml: noImages,
      ensureMoli: () => ensureMoli(manifestInfo.data, platform, cacheDir),
    });
    results.push(res);

    if (outDir) {
      fs.mkdirSync(outDir, { recursive: true });
      const base = path.join(outDir, res.meta.slug);
      fs.writeFileSync(`${base}.md`, res.markdown, 'utf8');
      fs.writeFileSync(`${base}.json`, JSON.stringify({ meta: res.meta, turns: res.turns }, null, 2), 'utf8');
      fs.writeFileSync(path.join(outDir, `rich-${res.meta.slug}.html`), res.richHtml, 'utf8');
      if (Array.isArray(res.artifacts) && res.artifacts.length > 0) {
        const artDir = path.join(outDir, 'artifacts');
        fs.mkdirSync(artDir, { recursive: true });
        for (const art of res.artifacts) {
          fs.writeFileSync(path.join(artDir, path.basename(art.filename)), art.code, 'utf8');
        }
      }
    }
  }

  if (format === 'json') {
    const payload = results.map((r) => ({ meta: r.meta, turns: r.turns }));
    process.stdout.write(`${JSON.stringify(payload.length === 1 ? payload[0] : payload, null, 2)}\n`);
  } else if (format === 'html') {
    process.stdout.write(results.map((r) => r.richHtml).join('\n<!-- NEXT_THREAD -->\n') + '\n');
  } else {
    process.stdout.write(results.map((r) => r.markdown).join('\n\n---\n\n') + '\n');
  }
  return 0;
}

function printHelp() {
  process.stdout.write(
    [
      'ContextBridge CLI - Local shared AI conversation reader',
      '',
      'Commands:',
      '  doctor [--json] [--no-download]       Check platform, external cache, Node, Acorn, and Moli status',
      '  setup  [--all | --node-only] [--json] Pre-warm portable runtime (Node + Moli) in external cache',
      '  update [--check | --auto | --notify | --off | --force | --ref <tag>] [--json]',
      '                                        Check/apply plugin updates or set auto-update mode',
      '  read   <url...> [options]             Read ChatGPT or Gemini shared conversation URL(s)',
      '',
      'Read options:',
      '  --format <markdown|json|html>         Output format (default: markdown)',
      '  --out-dir <dir>                       Write <slug>.md, <slug>.json, and offline rich-<slug>.html',
      '  --engine <auto|http|moli>             Engine selection (default: auto = HTTP Direct -> Moli fallback)',
      '  --force-fallback                      Force Moli portable fallback engine',
      '  --embed-images / --no-images          Control inline thumbnail embedding',
    ].join('\n') + '\n'
  );
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0] || 'help';
  if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printHelp();
    return 0;
  }

  const platform = resolvePlatform();
  const cacheDir = resolveCacheDir();
  const manifestInfo = loadManifest();

  if (cmd === 'update') {
    return await runUpdateCommand(argv.slice(1), cacheDir);
  }

  await checkForUpdate(cacheDir);

  if (cmd === 'doctor') {
    return runDoctor(manifestInfo, platform, cacheDir, argv.includes('--json'));
  }
  if (cmd === 'setup' || cmd === 'prepare') {
    return await runSetup(argv.slice(1), manifestInfo, platform, cacheDir);
  }
  if (cmd === 'read') {
    return await runRead(argv.slice(1), manifestInfo, platform, cacheDir);
  }

  throw new Error(`UNKNOWN_COMMAND: ${cmd}`);
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    process.stderr.write(`[ContextBridge] ${err.message || err}\n`);
    process.exitCode = 1;
  });
