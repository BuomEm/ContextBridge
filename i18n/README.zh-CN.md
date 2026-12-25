<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/logo-dark.svg">
    <img src="../assets/logo.svg" width="44" height="44" align="absmiddle" alt="ContextBridge logo">
  </picture>&nbsp;ContextBridge
</h1>

<em>粘贴一个分享聊天链接，本地完整读取，仅需 55 MiB 内存。</em>

[![Release](https://img.shields.io/github/v/release/BuomEm/ContextBridge?style=flat-square&logo=github&logoColor=white&color=38BDF8&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/BuomEm/ContextBridge/ci.yml?branch=main&style=flat-square&logo=githubactions&logoColor=white&color=22C55E&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/actions/workflows/ci.yml)
[![GitHub Stars](https://img.shields.io/github/stars/BuomEm/ContextBridge?style=flat-square&logo=github&logoColor=white&color=FACC15&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/stargazers)
[![RAM ~55 MiB](https://img.shields.io/badge/RAM-~55%20MiB%20%28--94%25%29-14B8A6?style=flat-square&labelColor=0F172A)](#-基准数据)
[![Runtime Deps: 0](https://img.shields.io/badge/runtime%20deps-0-A855F7?style=flat-square&labelColor=0F172A)](#-工作原理)
[![Node.js >= 20 | Portable](https://img.shields.io/badge/node-%3E%3D20%20%7C%20portable-22C55E?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=0F172A)](#-安装)
[![License: MIT](https://img.shields.io/github/license/BuomEm/ContextBridge?style=flat-square&color=10B981&labelColor=0F172A)](../LICENSE)

[![OpenAI Codex](https://img.shields.io/badge/OpenAI%20Codex-Marketplace-10A37F?style=flat-square&logo=openai&logoColor=white&labelColor=0F172A)](#-openai-codex)
[![Google Antigravity](https://img.shields.io/badge/Google%20Antigravity-Quick%20Install-4285F4?style=flat-square&logo=google&logoColor=white&labelColor=0F172A)](#-google-antigravity)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-Marketplace-D97757?style=flat-square&logo=anthropic&logoColor=white&labelColor=0F172A)](#-claude-code)
[![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-F59E0B?style=flat-square&labelColor=0F172A)](#-安装)

[🚀 安装](#-安装) · [📊 基准数据](#-基准数据) · [🔍 对比](#-使用前后对比) · [⚡ 工作原理](#-工作原理) · [🎯 特性](#-特性) · [📖 使用](#-使用) · [🔧 配置](#-配置)

<sub>[🇺🇸 English](../README.md) · [🇻🇳 Tiếng Việt](README.vi.md) · **🇨🇳 简体中文** · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇪🇸 Español](README.es.md)</sub>

</div>

<p align="center">
  <img src="../assets/hero.jpg" width="880" alt="ContextBridge 技术插画">
</p>

<p align="center">
  <strong>面向 OpenAI Codex、Google Antigravity 和 Claude Code 的本地分享对话读取插件。</strong><br>
  <strong>⚡ 节省 94% 内存 &middot; 🚀 快 4.4 倍 &middot; 🧩 ChatGPT + Gemini 富界面 &middot; 🔒 无需浏览器登录</strong>
</p>

---

## 📊 基准数据

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/zh-CN/benchmark-dark.svg">
    <img src="../assets/i18n/zh-CN/benchmark.svg" width="880" alt="ContextBridge 与无头浏览器的内存与耗时对比">
  </picture>
</p>

## 🔍 使用前后对比

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/zh-CN/before-after-dark.svg">
    <img src="../assets/i18n/zh-CN/before-after.svg" width="880" alt="使用 ContextBridge 前后的效果对比">
  </picture>
</p>

✨ 当你粘贴一个包含 Rich UI（`dil-v2`）的 6 轮 ChatGPT 分享链接时，常规抓取工具只会停在 `<meta property="og:title" content="Check out this chat">`。ContextBridge 会提取内嵌对话数据，直接从 `row.frame.text` 读取干净的用户提问，并用内置 [Acorn](../vendor/acorn.js) 静态解析 DIL AST，输出标准 GFM 表格、`[x]` / `[ ]` 任务清单、SVG 图表摘要、来源引用或完全离线的 CSP 隔离 HTML 报告（`default-src 'none'; img-src data:`）。

## ⚡ 工作原理

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/zh-CN/pipeline-dark.svg">
    <img src="../assets/i18n/zh-CN/pipeline.svg" width="880" alt="ContextBridge 四级读取管线">
  </picture>
</p>

## 🎯 特性

- ⚡ **~55 MiB HTTP 直连（ChatGPT）：** 保留 `ogimg` 参数，通过 `Sec-Fetch-Dest: document` 直接获取完整 JSON 与 SSR 对话内容，无需启动浏览器。
- ✨ **支持 Gemini 分享链接（`http-batchexecute`）：** 通过 `ujx1Bf` RPC 读取 `share.gemini.google/...` 与 `gemini.google.com/share/...`（约 1 秒），完整保留表格、网页引用、**AI 生成图片**（离线 base64 内嵌）与 **Canvas HTML 应用**（导出至 `artifacts/`）。
- 🧩 **静态 DIL v2 AST 还原：** 使用内置 [Acorn](../vendor/acorn.js) 静态解析表格、SVG 图表、清单与卡片，**零 `eval()`**。
- 🔔 **自动检查更新（24 小时缓存）：** 每次调用 CLI 时自动检查 GitHub Releases，仅向 `stderr` 输出提示，绝不污染 `stdout` 的 JSON/Markdown。
- 🛡️ **SHA-256 校验便携运行时：** 优先复用系统 Node（`>= 20`），缺失时自动按 [`scripts/runtime-manifest.json`](../scripts/runtime-manifest.json) 下载并校验便携版 Node `v22.24.0` 与按需 Moli `v1.1.35` 到插件外部缓存。
- 🔒 **纯本地与安全边界：** 不经过第三方代理；导入内容统一标记为不可信参考数据，防止提示注入。
- 🔄 **单仓库支持三大 Agent：** 内置 Codex、Antigravity 与 Claude Code 清单。

## 🚀 安装

### 🔵 Google Antigravity

```bash
agy plugin install https://github.com/BuomEm/ContextBridge
```

<details>
<summary>一键安装（无需 <code>git</code>）及指定版本 <code>v0.2.0</code></summary>

Windows (PowerShell)：

```powershell
irm https://raw.githubusercontent.com/BuomEm/ContextBridge/main/install.ps1 | iex
```

macOS / Linux：

```bash
curl -fsSL https://raw.githubusercontent.com/BuomEm/ContextBridge/main/install.sh | sh
```

指定 `v0.2.0` 标签：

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
<summary>应用内命令与指定标签 <code>v0.2.0</code></summary>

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
<summary>指定标签 <code>v0.2.0</code></summary>

```bash
codex plugin marketplace add BuomEm/ContextBridge@v0.2.0
codex plugin add context-bridge@context-bridge
```

</details>

## 📖 使用

```text
读取 https://chatgpt.com/share/... 并仅实现我在最后确认的方案。
读取 https://share.gemini.google/... 并总结其中的对比表格和参考来源。
```

```bash
sh ./scripts/bootstrap.sh read "https://share.gemini.google/..." --out-dir ./out
```

## 🔧 配置

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `CONTEXTBRIDGE_CACHE_DIR` | 系统缓存目录 | 外部便携运行时与锁文件缓存路径。 |
| `CONTEXTBRIDGE_OFFLINE` | `0` | 设为 `1` 禁用所有网络请求与更新检查。 |
| `CONTEXTBRIDGE_NO_UPDATE_CHECK` | `0` | 设为 `1` 关闭 24 小时更新检查。 |
| `CONTEXTBRIDGE_IGNORE_SYSTEM_NODE` | `0` | 设为 `1` 强制使用便携版 Node `v22.24.0`。 |
| `CONTEXTBRIDGE_MANIFEST_PATH` | `scripts/runtime-manifest.json` | 自定义 SHA-256 运行时清单路径。 |
| `CONTEXTBRIDGE_REF` | `main` | `install.ps1` / `install.sh` 使用的分支或标签。 |

## 🤝 参与贡献

```bash
node tests/run-tests.cjs --ci   # 离线验证
node tests/run-tests.cjs        # 完整端到端测试
```

## 📄 许可证

[MIT](../LICENSE)。内置 [Acorn](../vendor/acorn.js)（[MIT](../vendor/ACORN-LICENSE)）。
