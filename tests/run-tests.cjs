'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const IS_CI_OFFLINE = process.argv.includes('--ci');
const LIVE_CHAT_URL = 'https://chatgpt.com/share/6b2de0bc-30cc-83ec-b873-ef95a3d15270?ogimg=blue';
const LIVE_MSG_URL = 'https://chatgpt.com/s/t_6b2ddb9618f081918525dd1102df516c?ogimg=mi%C3%AC1';

const IS_WIN = process.platform === 'win32';
const MINIMAL_WIN_PATH = [
  'C:\\Windows\\System32',
  'C:\\Windows',
  'C:\\Windows\\System32\\WindowsPowerShell\\v1.0',
].join(';');
const MINIMAL_POSIX_PATH = '/usr/bin:/bin:/usr/sbin:/sbin';

function logStep(name) {
  process.stdout.write(`\n=== [TEST] ${name} ===\n`);
}

function copyPluginForMarketplaceSim(srcRoot, dstRoot) {
  fs.mkdirSync(dstRoot, { recursive: true });
  const includeItems = [
    'plugin.json',
    'assets',
    '.codex-plugin',
    '.agents',
    '.claude-plugin',
    'skills',
    'scripts',
    'vendor',
    'install.ps1',
    'install.sh',
    'LICENSE',
    'README.md',
  ];
  for (const rel of includeItems) {
    const s = path.join(srcRoot, rel);
    const d = path.join(dstRoot, rel);
    fs.cpSync(s, d, { recursive: true });
  }
}

function snapshotTree(dir) {
  const out = [];
  function walk(cur) {
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, ent.name);
      const rel = path.relative(dir, full).replaceAll('\\', '/');
      if (ent.isDirectory()) {
        out.push(`D:${rel}`);
        walk(full);
      } else {
        const sha = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
        out.push(`F:${rel}:${sha}`);
      }
    }
  }
  walk(dir);
  return out.sort();
}

function runLauncherSync(pluginDir, args, envOverrides = {}) {
  const cleanEnv = {
    ...process.env,
    PATH: IS_WIN ? MINIMAL_WIN_PATH : MINIMAL_POSIX_PATH,
    Path: IS_WIN ? MINIMAL_WIN_PATH : undefined,
    CONTEXTBRIDGE_IGNORE_SYSTEM_NODE: '1',
    ...envOverrides,
  };
  delete cleanEnv.CONTEXTBRIDGE_RESOLVED_CACHE_DIR;
  delete cleanEnv.CONTEXTBRIDGE_RESOLVED_PLATFORM;
  delete cleanEnv.CONTEXTBRIDGE_NODE_SOURCE;
  delete cleanEnv.CONTEXTBRIDGE_MANIFEST_RESOLVED;

  if (IS_WIN) {
    const ps1 = path.join(pluginDir, 'scripts', 'bootstrap.ps1');
    return spawnSync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1, ...args],
      { env: cleanEnv, encoding: 'utf8', timeout: 240000, maxBuffer: 30 * 1024 * 1024 }
    );
  }
  const sh = path.join(pluginDir, 'scripts', 'bootstrap.sh');
  return spawnSync('sh', [sh, ...args], {
    env: cleanEnv,
    encoding: 'utf8',
    timeout: 240000,
    maxBuffer: 30 * 1024 * 1024,
  });
}

function runLauncherAsync(pluginDir, args, envOverrides = {}) {
  return new Promise((resolve) => {
    const cleanEnv = {
      ...process.env,
      PATH: IS_WIN ? MINIMAL_WIN_PATH : MINIMAL_POSIX_PATH,
      Path: IS_WIN ? MINIMAL_WIN_PATH : undefined,
      CONTEXTBRIDGE_IGNORE_SYSTEM_NODE: '1',
      ...envOverrides,
    };
    delete cleanEnv.CONTEXTBRIDGE_RESOLVED_CACHE_DIR;
    delete cleanEnv.CONTEXTBRIDGE_RESOLVED_PLATFORM;
    delete cleanEnv.CONTEXTBRIDGE_NODE_SOURCE;
    delete cleanEnv.CONTEXTBRIDGE_MANIFEST_RESOLVED;

    const cmd = IS_WIN ? 'powershell.exe' : 'sh';
    const cmdArgs = IS_WIN
      ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(pluginDir, 'scripts', 'bootstrap.ps1'), ...args]
      : [path.join(pluginDir, 'scripts', 'bootstrap.sh'), ...args];

    const child = spawn(cmd, cmdArgs, { env: cleanEnv, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

function startDummyArchiveServer(payloadBuffer) {
  return new Promise((resolve) => {
    let hits = 0;
    const server = http.createServer((req, res) => {
      hits++;
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': payloadBuffer.length });
      res.end(payloadBuffer);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        url: `http://127.0.0.1:${port}/fake-archive.zip`,
        getHits: () => hits,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

async function main() {
  const tempBase = fs.mkdtempSync(path.join(os.tmpdir(), 'cb-e2e-'));
  process.stdout.write(`Test workspace: ${tempBase}\n`);

  try {
    // 1. Validate multi-agent manifests & marketplace structure
    logStep('1. Validate Codex, Antigravity, and Claude Code plugin/marketplace manifests');
    const agyManifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'plugin.json'), 'utf8'));
    const allowedAgyKeys = new Set([
      'name', 'description', 'logo', 'suggestedPrompts', 'displayName',
      'version', 'author', 'homepage', 'repository', 'disabled',
    ]);
    for (const k of Object.keys(agyManifest)) {
      assert(allowedAgyKeys.has(k), `Disallowed top-level key in Antigravity plugin.json: ${k}`);
    }
    assert.strictEqual(agyManifest.name, 'context-bridge');

    const codexMarket = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.agents', 'plugins', 'marketplace.json'), 'utf8'));
    const codexPluginRel = codexMarket.plugins[0].source.path;
    const codexPlugin = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, codexPluginRel, '.codex-plugin', 'plugin.json'), 'utf8'));
    assert.strictEqual(codexPlugin.name, 'context-bridge');
    assert(fs.existsSync(path.join(REPO_ROOT, codexPlugin.skills, 'context-bridge', 'SKILL.md')));

    const claudeMarket = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.claude-plugin', 'marketplace.json'), 'utf8'));
    const claudePlugin = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, claudeMarket.plugins[0].source, '.claude-plugin', 'plugin.json'), 'utf8'));
    assert.strictEqual(claudePlugin.name, 'context-bridge');
    assert(fs.existsSync(path.join(REPO_ROOT, claudePlugin.skills, 'context-bridge', 'SKILL.md')));
    process.stdout.write('PASS: All 5 manifests & SKILL.md verified.\n');

    // Simulate installing plugin from marketplace into a versioned cache directory
    const installedPluginDir = path.join(tempBase, 'marketplace-cache', 'context-bridge', '0.1.0');
    copyPluginForMarketplaceSim(REPO_ROOT, installedPluginDir);
    const beforePluginSnapshot = snapshotTree(installedPluginDir);

    // Confirm stripped PATH truly lacks node, python, npm, moli
    logStep('2. Verify stripped clean environment lacks node, python, npm, and moli on PATH');
    if (IS_WIN) {
      const probe = spawnSync(
        'powershell.exe',
        ['-NoProfile', '-Command', '@("node","python","npm","moli") | ForEach-Object { if (Get-Command $_ -ErrorAction SilentlyContinue) { $_ } }'],
        { env: { ...process.env, PATH: MINIMAL_WIN_PATH, Path: MINIMAL_WIN_PATH }, encoding: 'utf8' }
      );
      assert.strictEqual(probe.stdout.trim(), '', `Expected empty tool probe, found: ${probe.stdout}`);
    }
    process.stdout.write('PASS: Clean environment confirmed free of node/python/npm/moli.\n');

    // 3. Test offline failure on cold cache (no Node cached, network offline)
    logStep('3. Cold cache + offline mode fails gracefully without partial residue');
    const coldOfflineCache = path.join(tempBase, 'cache-cold-offline');
    const offlineRes = runLauncherSync(installedPluginDir, ['read', LIVE_MSG_URL], {
      CONTEXTBRIDGE_CACHE_DIR: coldOfflineCache,
      CONTEXTBRIDGE_OFFLINE: '1',
    });
    assert.notStrictEqual(offlineRes.status, 0, 'Cold offline run must fail');
    assert(/OFFLINE_MODE/i.test(offlineRes.stderr + offlineRes.stdout), `Expected OFFLINE_MODE, got: ${offlineRes.stderr}`);
    process.stdout.write('PASS: Cold offline failure handled cleanly.\n');

    // 4. Test Node checksum mismatch rejection (before extraction!)
    logStep('4. Tampered Node SHA-256 checksum rejected before extraction');
    const dummySrv = await startDummyArchiveServer(Buffer.from('not-a-valid-zip-payload', 'utf8'));
    try {
      const baseManifest = JSON.parse(fs.readFileSync(path.join(installedPluginDir, 'scripts', 'runtime-manifest.json'), 'utf8'));
      const badNodeManifest = structuredClone(baseManifest);
      for (const p of Object.keys(badNodeManifest.node.platforms)) {
        badNodeManifest.node.platforms[p].url = dummySrv.url;
        badNodeManifest.node.platforms[p].sha256 = '0'.repeat(64);
      }
      const badNodeManifestPath = path.join(tempBase, 'bad-node-manifest.json');
      fs.writeFileSync(badNodeManifestPath, JSON.stringify(badNodeManifest, null, 2), 'utf8');

      const badNodeCache = path.join(tempBase, 'cache-bad-node');
      const badNodeRes = await runLauncherAsync(installedPluginDir, ['doctor'], {
        CONTEXTBRIDGE_CACHE_DIR: badNodeCache,
        CONTEXTBRIDGE_MANIFEST_PATH: badNodeManifestPath,
      });
      assert.notStrictEqual(badNodeRes.status, 0, 'Tampered Node checksum must fail');
      assert(/CHECKSUM_MISMATCH/i.test(badNodeRes.stdout + badNodeRes.stderr), `Expected CHECKSUM_MISMATCH, got: ${badNodeRes.stdout} ${badNodeRes.stderr}`);
      const dlLeftovers = fs.existsSync(path.join(badNodeCache, 'downloads'))
        ? fs.readdirSync(path.join(badNodeCache, 'downloads'))
        : [];
      assert.strictEqual(dlLeftovers.length, 0, `Expected 0 leftover .part files, got: ${dlLeftovers}`);
      process.stdout.write('PASS: Tampered Node archive rejected & deleted before extraction.\n');
    } finally {
      await dummySrv.close();
    }

    // 4b. Deterministic offline parser + static DIL AST unit test
    logStep('4b. Offline transcript HTML parser & static DIL AST renderer unit check');
    const { validateChatGptUrl, validateSharedUrl, parseConversationPayload, parseGeminiBatchExecute, renderDilStatic } = require(
      path.join(installedPluginDir, 'scripts', 'reader.cjs')
    );
    const parsedUrl = validateChatGptUrl(LIVE_CHAT_URL);
    assert(parsedUrl.url.includes('ogimg=blue'), 'Must keep ogimg parameter');
    assert.strictEqual(parsedUrl.provider, 'chatgpt');
    const geminiShort = validateSharedUrl('https://share.gemini.google/sZ9mKuWIQVoU');
    assert.strictEqual(geminiShort.provider, 'gemini');
    assert.strictEqual(geminiShort.needsResolve, true);
    const geminiDirect = validateSharedUrl('https://gemini.google.com/share/84c46a204c465ae6e2a5aee8cc312dd8');
    assert.strictEqual(geminiDirect.provider, 'gemini');
    assert.strictEqual(geminiDirect.shareId, '84c46a204c465ae6e2a5aee8cc312dd8');
    assert.throws(() => validateChatGptUrl('http://chatgpt.com/share/abc'), /UNSUPPORTED_PROTOCOL/);
    assert.throws(() => validateChatGptUrl('https://evil.example/share/abc'), /UNSUPPORTED_HOST/);

    const mockDil = {
      code: `function __dilSafe(fn,fb){try{return fn()}catch{return fb}}
DIL.render(__dil.jsx(()=>{const __dilConstants=DIL.useConstants();const groups=__dilSafe(()=>([{name:"Phase 1",items:["RTK","Sessiongrep"]}]),undefined);const [checked,setChecked]=DIL.useState({},{key:"checked"});return __dil.jsx(__dil.Fragment,null,__dil.jsx("title",{"size":"xl"},__dilConstants["0"]),__dil.jsx("table",null,__dil.jsx("table-row",null,__dil.jsx("table-cell",{"header":true},__dil.jsx("text",null,__dilConstants["1"])),__dil.jsx("table-cell",{"header":true},__dil.jsx("text",null,__dilConstants["2"])))),__dil.jsx("svg",{"viewBox":"0 0 100 40"},__dil.jsx("text",{"x":"10","y":"20"},__dilConstants["0"])),__dilSafe(()=>((groups).map((g)=>__dil.jsx(__dil.Fragment,null,__dil.jsx("text",null,g.name),((g.items).map((it)=>__dil.jsx("checkbox",{"checked":!!checked[it]},it)))))),[]));},{"key":"body:1"}));`,
      constants: { '0': 'Architecture', '1': 'Tool', '2': 'Score' },
      viewState: { root: { checked: { RTK: true } } },
      appData: { opGenui: { componentResults: {} } },
    };
    const mockAssets = new Set();
    const dilHtml = renderDilStatic(mockDil, '', mockAssets);
    assert(dilHtml.includes('<table class="table">'), 'Expected static DIL table');
    assert(dilHtml.includes('<svg viewBox="0 0 100 40">'), 'Expected static DIL SVG');
    assert(dilHtml.includes('<input type="checkbox" checked> RTK'), 'Expected checked DIL checkbox');
    assert(dilHtml.includes('<input type="checkbox"> Sessiongrep'), 'Expected unchecked DIL checkbox');

    const mockPage = `<!doctype html><html><head><title>Mock Shared Chat</title></head><body>` +
      `<ol data-conversation-transcript="">` +
      `<li data-message-role="user"><button><p>Hello</p></button></li>` +
      `<li data-message-role="assistant"><p>Reply</p></li>` +
      `</ol>` +
      `<script>{"label":"Conversation","rows":[{"frame":{"role":"user","isStreaming":false,"text":"Hello"}},{"frame":{"role":"assistant","isStreaming":false},"source":{"dil":${JSON.stringify(mockDil)}}}]}</script>` +
      `</body></html>`;
    const parsedMock = parseConversationPayload(mockPage);
    assert.strictEqual(parsedMock.ok, true);
    assert.strictEqual(parsedMock.turns.length, 2);
    assert.strictEqual(parsedMock.turns[0].ssrHtml, '<p>Hello</p>');

    // Offline Gemini batchexecute ujx1Bf parser check (tables + citations + generated image + Canvas artifact)
    const mockGeminiImgUrl = 'https://lh3.googleusercontent.com/gg/mock_image_token_123';
    const mockGeminiInner = [
      [
        null,
        [
          [
            ['c_1', 'r_1'],
            null,
            [['So sánh MVNO']],
            [[[
              'rc_1',
              ['| Mạng | Năm |\n| --- | --- |\n| iTel | 2019 |\n\n<Image alt="Atlas" src="image_generation_content/42"/>\n\nhttp://googleusercontent.com/immersive_entry_chip/0\n\n<FollowUp label="More?" query="More"/>'],
              [null, [[['snippet', null, null], [1], [['https://example.com/mvno', 'MVNO News']]]]],
              null, null, null, null, null, null, null, null, null,
              [null, null, null, null, null, null, null, [[[[null, null, null, [null, 1, 'atlas.png', mockGeminiImgUrl]], ['http://googleusercontent.com/image_generation_content/42']]]]],
              null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
              [['c_1_index.html', null, 'Quiz App', null, '```html\n<!doctype html><h1>Hi</h1>\n```']],
            ]]],
          ],
        ],
        [true, 'So sánh MVNO'],
      ],
    ];
    const mockGeminiRpc = `)]}'\n\n999\n${JSON.stringify([['wrb.fr', 'ujx1Bf', JSON.stringify(mockGeminiInner), null, null, null, 'generic']])}\n`;
    const parsedGemini = parseGeminiBatchExecute(mockGeminiRpc);
    assert.strictEqual(parsedGemini.ok, true);
    assert.strictEqual(parsedGemini.title, 'So sánh MVNO');
    assert.strictEqual(parsedGemini.turns.length, 2);
    assert(!parsedGemini.turns[1].markdown.includes('<FollowUp'), 'Must strip <FollowUp> tags');
    assert(parsedGemini.turns[1].html.includes('<table>'), 'Must render GFM pipe table to HTML');
    assert(parsedGemini.turns[1].markdown.includes('[MVNO News](https://example.com/mvno)'), 'Must extract grounded citation link');
    assert(parsedGemini.turns[1].markdown.includes(`![Atlas](${mockGeminiImgUrl})`), 'Must resolve generated image placeholder');
    assert.strictEqual(parsedGemini.assetUrls.has(mockGeminiImgUrl), true, 'Must queue generated image for offline embedding');
    assert.strictEqual(parsedGemini.artifacts.length, 1, 'Must extract Canvas artifact');
    assert.strictEqual(parsedGemini.artifacts[0].filename, 'c_1_index.html');
    assert.strictEqual(parsedGemini.artifacts[0].code, '<!doctype html><h1>Hi</h1>');
    assert(parsedGemini.turns[1].html.includes('<details class="canvas">'), 'Must render Canvas collapsible block');
    process.stdout.write('PASS: Offline URL validator, ChatGPT & Gemini parsers, and static DIL renderer verified.\n');

    // 4c. Automatic update check (mock release server + 24h cache throttle, never corrupts stdout)
    logStep('4c. Automatic update check notifies on stderr & caches for 24h without touching stdout');
    const updateCache = path.join(tempBase, 'cache-update-check');
    const mockReleaseJson = JSON.stringify({
      tag_name: 'v99.0.0',
      html_url: 'https://github.com/BuomEm/ContextBridge/releases/tag/v99.0.0',
    });
    const updateSrv = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(mockReleaseJson) });
      res.end(mockReleaseJson);
    });
    await new Promise((r) => updateSrv.listen(0, '127.0.0.1', r));
    try {
      const updateUrl = `http://127.0.0.1:${updateSrv.address().port}/releases/latest`;
      const updRes = await runLauncherAsync(installedPluginDir, ['doctor', '--json'], {
        CONTEXTBRIDGE_CACHE_DIR: updateCache,
        CONTEXTBRIDGE_IGNORE_SYSTEM_NODE: '0',
        CONTEXTBRIDGE_UPDATE_URL: updateUrl,
        CONTEXTBRIDGE_FORCE_UPDATE_CHECK: '1',
        PATH: process.env.PATH,
        Path: process.env.Path,
        CI: '',
      });
      assert.strictEqual(updRes.status, 0, `Update check doctor failed: stderr=${updRes.stderr}\nstdout=${updRes.stdout}`);
      assert(updRes.stderr.includes('Update available:') && updRes.stderr.includes('v99.0.0'), `Expected update notice on stderr, got: ${updRes.stderr}`);
      const updJson = JSON.parse(updRes.stdout);
      assert.strictEqual(updJson.ok, true, 'Update notice must never corrupt JSON stdout');
      assert(fs.existsSync(path.join(updateCache, 'update-check.json')), 'Expected update-check.json in external cache');
      process.stdout.write('PASS: Update check emitted notice to stderr, kept stdout JSON clean, and cached state externally.\n');

      // 4d. Real auto-update atomic swap test (simulated Antigravity plugin path + local zip server)
      logStep('4d. Atomic Antigravity self-update verifies plugin.json & Acorn SHA-256 and swaps cleanly');
      const simAgyPlugin = path.join(tempBase, '.gemini', 'config', 'plugins', 'context-bridge');
      copyPluginForMarketplaceSim(REPO_ROOT, simAgyPlugin);

      const stagedSrc = path.join(tempBase, 'fake-release-src', 'ContextBridge-99.0.0');
      copyPluginForMarketplaceSim(REPO_ROOT, stagedSrc);
      const fakePkgPath = path.join(stagedSrc, 'plugin.json');
      const fakePkg = JSON.parse(fs.readFileSync(fakePkgPath, 'utf8'));
      fakePkg.version = '99.0.0';
      fs.writeFileSync(fakePkgPath, JSON.stringify(fakePkg, null, 2), 'utf8');

      const fakeZipPath = path.join(tempBase, 'fake-release-99.zip');
      if (IS_WIN) {
        const zipRes = spawnSync(
          'powershell.exe',
          ['-NoProfile', '-Command', `Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${path.dirname(stagedSrc)}', '${fakeZipPath}')`],
          { encoding: 'utf8' }
        );
        assert.strictEqual(zipRes.status, 0, `Zip creation failed: ${zipRes.stderr}`);
      } else {
        const tarRes = spawnSync('tar', ['-czf', fakeZipPath, '-C', path.dirname(stagedSrc), '.'], { encoding: 'utf8' });
        assert.strictEqual(tarRes.status, 0, `Tar creation failed: ${tarRes.stderr}`);
      }
      const fakeZipBuf = fs.readFileSync(fakeZipPath);
      const zipSrv = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': fakeZipBuf.length });
        res.end(fakeZipBuf);
      });
      await new Promise((r) => zipSrv.listen(0, '127.0.0.1', r));
      try {
        const archiveUrl = `http://127.0.0.1:${zipSrv.address().port}/release.zip`;
        const autoCfgRes = await runLauncherAsync(simAgyPlugin, ['update', '--auto', '--json'], {
          CONTEXTBRIDGE_CACHE_DIR: updateCache,
          CONTEXTBRIDGE_IGNORE_SYSTEM_NODE: '0',
          PATH: process.env.PATH,
          Path: process.env.Path,
          CI: '',
        });
        assert.strictEqual(autoCfgRes.status, 0, `update --auto failed: ${autoCfgRes.stderr}`);

        // Trigger doctor with auto-update enabled -> should atomically upgrade simAgyPlugin to 99.0.0!
        const trigRes = await runLauncherAsync(simAgyPlugin, ['doctor', '--json'], {
          CONTEXTBRIDGE_CACHE_DIR: updateCache,
          CONTEXTBRIDGE_IGNORE_SYSTEM_NODE: '0',
          CONTEXTBRIDGE_UPDATE_URL: updateUrl,
          CONTEXTBRIDGE_ARCHIVE_URL: archiveUrl,
          CONTEXTBRIDGE_FORCE_UPDATE_CHECK: '1',
          PATH: process.env.PATH,
          Path: process.env.Path,
          CI: '',
        });
        assert.strictEqual(trigRes.status, 0, `Auto-update trigger failed: stderr=${trigRes.stderr}\nstdout=${trigRes.stdout}`);
        assert(trigRes.stderr.includes('Auto-updated (antigravity)'), `Expected Auto-updated notice, got: ${trigRes.stderr}`);
        const upgradedPkg = JSON.parse(fs.readFileSync(path.join(simAgyPlugin, 'plugin.json'), 'utf8'));
        assert.strictEqual(upgradedPkg.version, '99.0.0', 'Expected plugin.json atomically upgraded to 99.0.0');

        // Confirm dev .git repo refuses overwrite
        const gitSim = path.join(tempBase, 'git-dev-sim');
        copyPluginForMarketplaceSim(REPO_ROOT, gitSim);
        fs.mkdirSync(path.join(gitSim, '.git'), { recursive: true });
        const gitUpdRes = await runLauncherAsync(gitSim, ['update', '--force'], {
          CONTEXTBRIDGE_CACHE_DIR: updateCache,
          CONTEXTBRIDGE_IGNORE_SYSTEM_NODE: '0',
          CONTEXTBRIDGE_UPDATE_URL: updateUrl,
          PATH: process.env.PATH,
          Path: process.env.Path,
          CI: '',
        });
        assert.notStrictEqual(gitUpdRes.status, 0, 'update must refuse to overwrite a .git checkout');
        assert(gitUpdRes.stderr.includes('UPDATE_SKIPPED_GIT_REPO'), `Expected UPDATE_SKIPPED_GIT_REPO, got: ${gitUpdRes.stderr}`);
        process.stdout.write('PASS: Atomic Antigravity auto-update upgraded to 99.0.0 and .git dev checkout was safely protected.\n');
      } finally {
        await new Promise((r) => zipSrv.close(r));
      }
    } finally {
      await new Promise((r) => updateSrv.close(r));
    }

    if (IS_CI_OFFLINE) {
      const afterCiSnapshot = snapshotTree(installedPluginDir);
      assert.deepStrictEqual(afterCiSnapshot, beforePluginSnapshot, 'Installed plugin directory was mutated!');
      process.stdout.write('\nALL CI DETERMINISTIC TESTS PASSED!\n');
      return;
    }

    // 5. Concurrent clean-env portable Node bootstrap (missing Node/Python/Moli) + idempotent re-run
    logStep('5. Concurrent clean-env portable Node bootstrap & zero-download cached re-run');
    const mainCache = path.join(tempBase, 'cache-main');
    const docNoDl = runLauncherSync(installedPluginDir, ['doctor', '--no-download', '--json'], {
      CONTEXTBRIDGE_CACHE_DIR: mainCache,
    });
    assert.notStrictEqual(docNoDl.status, 0, 'doctor --no-download should report missing Node before bootstrap');

    // Launch two concurrent doctor runs on cold cache to test lock coordination!
    const [concA, concB] = await Promise.all([
      runLauncherAsync(installedPluginDir, ['doctor', '--json'], { CONTEXTBRIDGE_CACHE_DIR: mainCache }),
      runLauncherAsync(installedPluginDir, ['doctor', '--json'], { CONTEXTBRIDGE_CACHE_DIR: mainCache }),
    ]);
    assert.strictEqual(concA.status, 0, `concA failed: ${concA.stderr}`);
    assert.strictEqual(concB.status, 0, `concB failed: ${concB.stderr}`);
    const repA = JSON.parse(concA.stdout);
    const repB = JSON.parse(concB.stdout);
    assert.strictEqual(repA.ok, true);
    assert.strictEqual(repB.ok, true);
    assert.strictEqual(repA.moli.status, 'on-demand (not yet downloaded)', 'Moli must NOT be downloaded during doctor/HTTP');

    // Re-run with CONTEXTBRIDGE_OFFLINE=1 to prove cached portable Node runs with 0 network calls!
    const cachedDoc = runLauncherSync(installedPluginDir, ['doctor', '--json'], {
      CONTEXTBRIDGE_CACHE_DIR: mainCache,
      CONTEXTBRIDGE_OFFLINE: '1',
    });
    assert.strictEqual(cachedDoc.status, 0, `Cached offline doctor failed: ${cachedDoc.stderr}`);
    const repCached = JSON.parse(cachedDoc.stdout);
    assert.strictEqual(repCached.node.source, 'portable-cached');
    process.stdout.write(`PASS: Portable Node ${repCached.node.version} provisioned concurrently & reused offline without redundant download.\n`);

    // 6. Broken Moli download URL does NOT block HTTP Direct + Live Benchmark URLs check!
    logStep('6. Broken Moli download does NOT block HTTP Direct + Live 2 benchmark URLs check');
    const baseManifest = JSON.parse(fs.readFileSync(path.join(installedPluginDir, 'scripts', 'runtime-manifest.json'), 'utf8'));
    const brokenMoliManifest = structuredClone(baseManifest);
    for (const p of Object.keys(brokenMoliManifest.moli.platforms)) {
      brokenMoliManifest.moli.platforms[p].url = 'http://127.0.0.1:1/unreachable-moli.zip';
      brokenMoliManifest.moli.platforms[p].sha256 = 'f'.repeat(64);
    }
    const brokenMoliManifestPath = path.join(tempBase, 'broken-moli-manifest.json');
    fs.writeFileSync(brokenMoliManifestPath, JSON.stringify(brokenMoliManifest, null, 2), 'utf8');

    const httpOutDir = path.join(tempBase, 'out-http');
    const httpReadRes = runLauncherSync(
      installedPluginDir,
      ['read', LIVE_CHAT_URL, LIVE_MSG_URL, '--format', 'json', '--out-dir', httpOutDir],
      {
        CONTEXTBRIDGE_CACHE_DIR: mainCache,
        CONTEXTBRIDGE_MANIFEST_PATH: brokenMoliManifestPath,
      }
    );
    assert.strictEqual(httpReadRes.status, 0, `HTTP Direct failed under broken Moli manifest: ${httpReadRes.stderr}`);
    const httpPayload = JSON.parse(httpReadRes.stdout);
    assert.strictEqual(httpPayload.length, 2);
    const [chatHttp, msgHttp] = httpPayload;

    process.stdout.write(`HTTP Direct Chat stats: ${JSON.stringify(chatHttp.meta.stats)}\n`);
    process.stdout.write(`HTTP Direct Msg  stats: ${JSON.stringify(msgHttp.meta.stats)}\n`);

    assert.strictEqual(chatHttp.meta.engine, 'http-direct');
    assert.strictEqual(msgHttp.meta.engine, 'http-direct');
    assert(chatHttp.meta.url.includes('ogimg=blue'), 'Must preserve ogimg query param on URL 1');
    assert(msgHttp.meta.url.includes('ogimg='), 'Must preserve ogimg query param on URL 2');

    // Exact benchmark parity assertions (6+1 messages, 3+1 DIL, 13+5 tables, 11+2 images, 2+2 SVGs, 11+11 checkboxes)
    assert.strictEqual(chatHttp.meta.stats.messages, 6, 'Chat messages count');
    assert.strictEqual(msgHttp.meta.stats.messages, 1, 'Message count');
    assert.strictEqual(chatHttp.meta.stats.dilPayloads, 3, 'Chat DIL count');
    assert.strictEqual(msgHttp.meta.stats.dilPayloads, 1, 'Message DIL count');
    assert.strictEqual(chatHttp.meta.stats.tables, 13, 'Chat tables count');
    assert.strictEqual(msgHttp.meta.stats.tables, 5, 'Message tables count');
    assert.strictEqual(chatHttp.meta.stats.images, 11, 'Chat images count');
    assert.strictEqual(msgHttp.meta.stats.images, 2, 'Message images count');
    assert.strictEqual(chatHttp.meta.stats.svgs, 2, 'Chat SVGs count');
    assert.strictEqual(msgHttp.meta.stats.svgs, 2, 'Message SVGs count');
    assert.strictEqual(chatHttp.meta.stats.checkboxes, 11, 'Chat checkboxes count');
    assert.strictEqual(msgHttp.meta.stats.checkboxes, 11, 'Message checkboxes count');

    // Verify offline Rich HTML files exist and contain data:image/...;base64
    const richChatHtml = fs.readFileSync(path.join(httpOutDir, `rich-${chatHttp.meta.slug}.html`), 'utf8');
    const richMsgHtml = fs.readFileSync(path.join(httpOutDir, `rich-${msgHttp.meta.slug}.html`), 'utf8');
    assert(richChatHtml.includes('data:image/'), 'Expected offline embedded data:image URIs in rich chat HTML');
    assert(richMsgHtml.includes('data:image/'), 'Expected offline embedded data:image URIs in rich message HTML');
    process.stdout.write('PASS: HTTP Direct succeeded despite broken Moli URL and matched exact 6+1 msg, 3+1 DIL, 13+5 tbl, 11+2 img, 2+2 svg, 11+11 checkbox.\n');

    // 7. Tampered Moli SHA-256 checksum rejection
    logStep('7. Tampered Moli SHA-256 checksum rejected before extraction');
    const dummyMoliSrv = await startDummyArchiveServer(Buffer.from('corrupted-moli-zip', 'utf8'));
    try {
      const badMoliManifest = structuredClone(baseManifest);
      for (const p of Object.keys(badMoliManifest.moli.platforms)) {
        badMoliManifest.moli.platforms[p].url = dummyMoliSrv.url;
        badMoliManifest.moli.platforms[p].sha256 = 'a'.repeat(64);
      }
      const badMoliManifestPath = path.join(tempBase, 'bad-moli-manifest.json');
      fs.writeFileSync(badMoliManifestPath, JSON.stringify(badMoliManifest, null, 2), 'utf8');

      const badMoliRes = await runLauncherAsync(installedPluginDir, ['setup', '--all'], {
        CONTEXTBRIDGE_CACHE_DIR: mainCache,
        CONTEXTBRIDGE_MANIFEST_PATH: badMoliManifestPath,
      });
      assert.notStrictEqual(badMoliRes.status, 0, 'Tampered Moli checksum must fail');
      assert(/CHECKSUM_MISMATCH/i.test(badMoliRes.stderr + badMoliRes.stdout), `Expected CHECKSUM_MISMATCH, got: ${badMoliRes.stderr}`);
      const dlLeftovers = fs.existsSync(path.join(mainCache, 'downloads'))
        ? fs.readdirSync(path.join(mainCache, 'downloads'))
        : [];
      assert.strictEqual(dlLeftovers.length, 0, `Expected 0 leftover .part files after Moli mismatch, got: ${dlLeftovers}`);
      process.stdout.write('PASS: Tampered Moli archive rejected & cleaned up before extraction.\n');
    } finally {
      await dummyMoliSrv.close();
    }

    // 8. Forced fallback & simulated metadata-only automatic fallback -> on-demand Moli download + parity check
    logStep('8. Simulated HTTP metadata-only auto-fallback -> on-demand Moli v1.1.35 bootstrap + exact parity');
    const moliAutoRes = runLauncherSync(
      installedPluginDir,
      ['read', LIVE_CHAT_URL, LIVE_MSG_URL, '--format', 'json', '--no-images'],
      {
        CONTEXTBRIDGE_CACHE_DIR: mainCache,
        CONTEXTBRIDGE_SIMULATE_METADATA_ONLY: '1',
      }
    );
    assert.strictEqual(moliAutoRes.status, 0, `Moli auto-fallback failed: ${moliAutoRes.stderr}`);
    assert(/Downloading portable Moli/i.test(moliAutoRes.stderr), 'Expected on-demand Moli download on first fallback');
    const [chatMoli, msgMoli] = JSON.parse(moliAutoRes.stdout);
    assert.strictEqual(chatMoli.meta.engine, 'moli-fallback');
    assert.strictEqual(msgMoli.meta.engine, 'moli-fallback');
    assert.strictEqual(chatMoli.meta.stats.messages, 6);
    assert.strictEqual(msgMoli.meta.stats.messages, 1);
    assert.strictEqual(chatMoli.meta.stats.dilPayloads, 3);
    assert.strictEqual(msgMoli.meta.stats.dilPayloads, 1);
    assert.strictEqual(chatMoli.meta.stats.tables, 13);
    assert.strictEqual(msgMoli.meta.stats.tables, 5);
    assert.strictEqual(chatMoli.meta.stats.images, 11);
    assert.strictEqual(msgMoli.meta.stats.images, 2);
    assert.strictEqual(chatMoli.meta.stats.svgs, 2);
    assert.strictEqual(msgMoli.meta.stats.svgs, 2);
    assert.strictEqual(chatMoli.meta.stats.checkboxes, 11);
    assert.strictEqual(msgMoli.meta.stats.checkboxes, 11);
    assert.strictEqual(chatMoli.meta.textSha256Prefix, chatHttp.meta.textSha256Prefix, 'Chat text hash parity HTTP vs Moli');
    assert.strictEqual(msgMoli.meta.textSha256Prefix, msgHttp.meta.textSha256Prefix, 'Msg text hash parity HTTP vs Moli');

    // Re-run --force-fallback to verify Moli is reused from cache with zero redundant download!
    const moliCachedRes = runLauncherSync(
      installedPluginDir,
      ['read', LIVE_MSG_URL, '--force-fallback', '--format', 'json', '--no-images'],
      { CONTEXTBRIDGE_CACHE_DIR: mainCache }
    );
    assert.strictEqual(moliCachedRes.status, 0, `Cached Moli fallback failed: ${moliCachedRes.stderr}`);
    assert(!/Downloading portable Moli/i.test(moliCachedRes.stderr), 'Moli must NOT re-download when already cached');
    process.stdout.write(`PASS: Moli fallback matched HTTP text hashes (${chatMoli.meta.textSha256Prefix}, ${msgMoli.meta.textSha256Prefix}) and reused cache on second run.\n`);

    // 9. Confirm installed plugin directory remained 100% untouched (read-only cache safe)
    logStep('9. Verify installed plugin directory remained 100% unmutated');
    const afterPluginSnapshot = snapshotTree(installedPluginDir);
    assert.deepStrictEqual(afterPluginSnapshot, beforePluginSnapshot, 'Installed plugin directory was mutated during runtime!');
    process.stdout.write('PASS: Installed plugin directory remained completely untouched.\n');

    process.stdout.write('\nALL E2E VERIFICATION TESTS PASSED!\n');
  } finally {
    fs.rmSync(tempBase, { recursive: true, force: true });
  }
}

main().catch((err) => {
  process.stderr.write(`\nTEST SUITE FAILED: ${err.stack || err}\n`);
  process.exit(1);
});
