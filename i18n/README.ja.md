<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/logo-dark.svg">
    <img src="../assets/logo.svg" width="44" height="44" align="absmiddle" alt="ContextBridge logo">
  </picture>&nbsp;ContextBridge
</h1>

<em>共有チャットリンクを貼るだけで、ローカルに全文取得。55 MiB。</em>

[![Release](https://img.shields.io/github/v/release/BuomEm/ContextBridge?style=flat-square&logo=github&logoColor=white&color=38BDF8&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/BuomEm/ContextBridge/ci.yml?branch=main&style=flat-square&logo=githubactions&logoColor=white&color=22C55E&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/actions/workflows/ci.yml)
[![GitHub Stars](https://img.shields.io/github/stars/BuomEm/ContextBridge?style=flat-square&logo=github&logoColor=white&color=FACC15&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/stargazers)
[![RAM ~55 MiB](https://img.shields.io/badge/RAM-~55%20MiB%20%28--94%25%29-14B8A6?style=flat-square&labelColor=0F172A)](#-ベンチマーク)
[![Runtime Deps: 0](https://img.shields.io/badge/runtime%20deps-0-A855F7?style=flat-square&labelColor=0F172A)](#-仕組み)
[![Node.js >= 20 | Portable](https://img.shields.io/badge/node-%3E%3D20%20%7C%20portable-22C55E?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=0F172A)](#-インストール)
[![License: MIT](https://img.shields.io/github/license/BuomEm/ContextBridge?style=flat-square&color=10B981&labelColor=0F172A)](../LICENSE)

[![OpenAI Codex](https://img.shields.io/badge/OpenAI%20Codex-Marketplace-10A37F?style=flat-square&logo=openai&logoColor=white&labelColor=0F172A)](#-openai-codex)
[![Google Antigravity](https://img.shields.io/badge/Google%20Antigravity-Quick%20Install-4285F4?style=flat-square&logo=google&logoColor=white&labelColor=0F172A)](#-google-antigravity)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-Marketplace-D97757?style=flat-square&logo=anthropic&logoColor=white&labelColor=0F172A)](#-claude-code)
[![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-F59E0B?style=flat-square&labelColor=0F172A)](#-インストール)

[🚀 インストール](#-インストール) · [📊 ベンチマーク](#-ベンチマーク) · [🔍 比較](#-ビフォー--アフター) · [⚡ 仕組み](#-仕組み) · [🎯 特徴](#-特徴) · [📖 使い方](#-使い方) · [🔧 設定](#-設定)

<sub>[🇺🇸 English](../README.md) · [🇻🇳 Tiếng Việt](README.vi.md) · [🇨🇳 简体中文](README.zh-CN.md) · **🇯🇵 日本語** · [🇰🇷 한국어](README.ko.md) · [🇪🇸 Español](README.es.md)</sub>

</div>

<p align="center">
  <img src="../assets/hero.jpg" width="880" alt="ContextBridge の技術イラスト">
</p>

<p align="center">
  <strong>OpenAI Codex・Google Antigravity・Claude Code 向けのローカル共有チャットリーダー。</strong><br>
  <strong>⚡ RAM -94% &middot; 🚀 4.4倍高速 &middot; 🧩 ChatGPT + Gemini Rich UI &middot; 🔒 ログイン不要</strong>
</p>

---

## 📊 ベンチマーク

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/ja/benchmark-dark.svg">
    <img src="../assets/i18n/ja/benchmark.svg" width="880" alt="メモリ使用量と実行時間の比較">
  </picture>
</p>

## 🔍 ビフォー / アフター

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/ja/before-after-dark.svg">
    <img src="../assets/i18n/ja/before-after.svg" width="880" alt="ContextBridge 使用前後の比較">
  </picture>
</p>

✨ Rich UI（`dil-v2`）を含む 6 ターンの ChatGPT 共有リンクを貼ると、通常の Web フェッチャーは `<meta property="og:title" content="Check out this chat">` で止まります。ContextBridge は埋め込み会話データを抽出し、`row.frame.text` から余計な UI 文字のないユーザー入力を読み取り、同梱の [Acorn](../vendor/acorn.js) で DIL AST を静的解析して、GFM 表・`[x]` / `[ ]` タスクリスト・SVG 図の要約・出典リンク・オフライン完結 HTML（`default-src 'none'; img-src data:`）を生成します。

## ⚡ 仕組み

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/ja/pipeline-dark.svg">
    <img src="../assets/i18n/ja/pipeline.svg" width="880" alt="ContextBridge の4段階パイプライン">
  </picture>
</p>

## 🎯 特徴

- ⚡ **~55 MiB の HTTP Direct（ChatGPT）：** ブラウザを起動せず `Sec-Fetch-Dest: document` で完全な JSON と SSR 本文を取得（`ogimg` も保持）。
- ✨ **Gemini 共有リンク対応（`http-batchexecute`）：** `share.gemini.google/...` と `gemini.google.com/share/...` を `ujx1Bf` RPC で約 1 秒で取得。表・引用・**AI 生成画像**（オフライン base64 埋め込み）・**Canvas HTML**（`artifacts/` に保存）に対応。
- 🧩 **静的 DIL v2 AST 復元：** 同梱の [Acorn](../vendor/acorn.js) で表・SVG・チェックリストを復元し、**`eval()` は一切使用しません**。
- 🔔 **自動更新チェック（24 時間キャッシュ）：** CLI 実行時に GitHub Releases を確認し、新バージョンがあれば `stderr` のみへ通知（`stdout` の JSON/Markdown は壊しません）。
- 🛡️ **SHA-256 検証済みポータブルランタイム：** システム Node（`>= 20`）を優先し、不足時のみ [`scripts/runtime-manifest.json`](../scripts/runtime-manifest.json) に従って外部キャッシュへダウンロード。
- 🔒 **ローカル完結・安全境界：** 外部プロキシ不使用。取り込んだ会話は信頼されない参照データとして扱います。

## 🚀 インストール

### 🔵 Google Antigravity

```bash
agy plugin install https://github.com/BuomEm/ContextBridge
```

<details>
<summary>ワンライナー導入（<code>git</code> 不要）と <code>v0.2.0</code> 固定</summary>

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/BuomEm/ContextBridge/main/install.ps1 | iex
```

macOS / Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/BuomEm/ContextBridge/main/install.sh | sh
```

タグ `v0.2.0` を指定：

```powershell
$env:CONTEXTBRIDGE_REF='v0.2.0'; irm https://raw.githubusercontent.com/BuomEm/ContextBridge/v0.2.0/install.ps1 | iex
```

```bash
CONTEXTBRIDGE_REF=v0.2.0 sh -c "$(curl -fsSL https://raw.githubusercontent.com/BuomEm/ContextBridge/v0.2.0/install.sh)"
```

</details>

### 🟠 Claude Code

```bash
claude plugin marketplace add BuomEm/ContextBridge
claude plugin install context-bridge@context-bridge
```

<details>
<summary>アプリ内コマンド・タグ <code>v0.2.0</code> 指定</summary>

```text
/plugin marketplace add BuomEm/ContextBridge
/plugin install context-bridge@context-bridge
```

```bash
claude plugin marketplace add https://github.com/BuomEm/ContextBridge.git#v0.2.0
claude plugin install context-bridge@context-bridge
```

</details>

### 🟢 OpenAI Codex

```bash
codex plugin marketplace add BuomEm/ContextBridge
codex plugin add context-bridge@context-bridge
```

<details>
<summary>タグ <code>v0.2.0</code> 指定</summary>

```bash
codex plugin marketplace add BuomEm/ContextBridge@v0.2.0
codex plugin add context-bridge@context-bridge
```

</details>

## 📖 使い方

```text
https://chatgpt.com/share/... を読んで、最後に確定した決定事項だけ実装してください。
https://share.gemini.google/... の比較表と出典リンクを抽出してください。
```

```bash
sh ./scripts/bootstrap.sh read "https://share.gemini.google/..." --out-dir ./out
```

## 🔧 設定

| 環境変数 | デフォルト | 説明 |
| --- | --- | --- |
| `CONTEXTBRIDGE_CACHE_DIR` | OS キャッシュ先 | 外部ポータブルランタイムの保存先。 |
| `CONTEXTBRIDGE_OFFLINE` | `0` | `1` で全ネットワーク通信と更新チェックを無効化。 |
| `CONTEXTBRIDGE_NO_UPDATE_CHECK` | `0` | `1` で 24 時間更新チェックを無効化。 |
| `CONTEXTBRIDGE_IGNORE_SYSTEM_NODE` | `0` | `1` でポータブル Node `v22.24.0` を強制使用。 |
| `CONTEXTBRIDGE_MANIFEST_PATH` | `scripts/runtime-manifest.json` | SHA-256 マニフェストのパスを変更。 |
| `CONTEXTBRIDGE_REF` | `main` | `install.ps1` / `install.sh` のブランチまたはタグ。 |

## 🤝 コントリビューション

```bash
node tests/run-tests.cjs --ci   # オフライン検証
node tests/run-tests.cjs        # フル E2E テスト
```

## 📄 ライセンス

[MIT](../LICENSE)。同梱の [Acorn](../vendor/acorn.js) は [MIT ライセンス](../vendor/ACORN-LICENSE)。
