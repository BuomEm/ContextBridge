<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/logo-dark.svg">
    <img src="../assets/logo.svg" width="44" height="44" align="absmiddle" alt="Logo ContextBridge">
  </picture>&nbsp;ContextBridge
</h1>

<em>Bạn dán một link chat chia sẻ. Công cụ đọc trọn vẹn. 55 MiB.</em>

[![Release](https://img.shields.io/github/v/release/BuomEm/ContextBridge?style=flat-square&logo=github&logoColor=white&color=38BDF8&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/BuomEm/ContextBridge/ci.yml?branch=main&style=flat-square&logo=githubactions&logoColor=white&color=22C55E&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/actions/workflows/ci.yml)
[![GitHub Stars](https://img.shields.io/github/stars/BuomEm/ContextBridge?style=flat-square&logo=github&logoColor=white&color=FACC15&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/stargazers)
[![RAM ~55 MiB](https://img.shields.io/badge/RAM-~55%20MiB%20%28--94%25%29-14B8A6?style=flat-square&labelColor=0F172A)](#-số-liệu)
[![Runtime Deps: 0](https://img.shields.io/badge/runtime%20deps-0-A855F7?style=flat-square&labelColor=0F172A)](#-cách-hoạt-động)
[![Node.js >= 20 | Portable](https://img.shields.io/badge/node-%3E%3D20%20%7C%20portable-22C55E?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=0F172A)](#-cài-đặt)
[![License: MIT](https://img.shields.io/github/license/BuomEm/ContextBridge?style=flat-square&color=10B981&labelColor=0F172A)](../LICENSE)

[![OpenAI Codex](https://img.shields.io/badge/OpenAI%20Codex-Marketplace-10A37F?style=flat-square&logo=openai&logoColor=white&labelColor=0F172A)](#-openai-codex-marketplace-github)
[![Google Antigravity](https://img.shields.io/badge/Google%20Antigravity-Quick%20Install-4285F4?style=flat-square&logo=google&logoColor=white&labelColor=0F172A)](#-google-antigravity-cài-nhanh)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-Marketplace-D97757?style=flat-square&logo=anthropic&logoColor=white&labelColor=0F172A)](#-claude-code-marketplace-github)
[![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-F59E0B?style=flat-square&labelColor=0F172A)](#-cài-đặt)

[🚀 Cài đặt](#-cài-đặt) · [📊 Số liệu](#-số-liệu) · [⚡ Cách hoạt động](#-cách-hoạt-động) · [🎯 Tính năng](#-tính-năng) · [📖 Sử dụng](#-sử-dụng) · [🔧 Cấu hình](#-cấu-hình)

<sub>[🇺🇸 English](../README.md) · **🇻🇳 Tiếng Việt** · [🇨🇳 简体中文](README.zh-CN.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇪🇸 Español](README.es.md)</sub>

</div>

<p align="center">
  <img src="../assets/hero.jpg" width="880" alt="Minh họa ContextBridge: các thẻ chat chứa bảng, checklist và sơ đồ đi qua cầu thành một bản thiết kế gọn gàng.">
</p>

<p align="center">
  <strong>Trình đọc link chat chia sẻ cục bộ cho OpenAI Codex, Google Antigravity và Claude Code.</strong><br>
  <strong>⚡ -94% RAM &middot; 🚀 Nhanh hơn 4.4x &middot; 🧩 Rich UI ChatGPT + Gemini &middot; 🔒 0 đăng nhập trình duyệt</strong>
</p>

---

## 📊 Số liệu

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/vi/benchmark-dark.svg">
    <img src="../assets/i18n/vi/benchmark.svg" width="880" alt="So sánh RAM riêng đỉnh và thời gian chạy giữa ContextBridge HTTP Direct (55 MiB, 5.7s), Moli JS (79 MiB, 12.7s) và Chromium/Edge Headless (228-936 MiB).">
  </picture>
</p>

## 🔍 Trước / Sau

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/vi/before-after-dark.svg">
    <img src="../assets/i18n/vi/before-after.svg" width="880" alt="So sánh trước và sau khi dùng ContextBridge.">
  </picture>
</p>

✨ Bạn dán một link chia sẻ ChatGPT gồm 6 lượt trao đổi có chứa Rich UI (`dil-v2`). Các công cụ web thông thường dừng ngay ở `<meta property="og:title" content="Check out this chat">`. ContextBridge tách toàn bộ dữ liệu hội thoại nhúng, đọc prompt người dùng sạch trực tiếp từ `row.frame.text`, và duyệt tĩnh AST DIL bằng [Acorn](../vendor/acorn.js) đi kèm để xuất bảng Markdown chuẩn, danh sách checklist `[x]` / `[ ]`, tóm tắt sơ đồ SVG, trích dẫn nguồn, hoặc file HTML ngoại tuyến độc lập (`default-src 'none'; img-src data:`).

## ⚡ Cách hoạt động

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/vi/pipeline-dark.svg">
    <img src="../assets/i18n/vi/pipeline.svg" width="880" alt="Quy trình 4 bước: HTTP Direct, Retry Headers, Moli Portable JS và Acorn DIL v2 AST.">
  </picture>
</p>

## 🎯 Tính năng

- ⚡ **HTTP Direct ~55 MiB (ChatGPT):** Giữ nguyên tham số `ogimg`, lấy toàn bộ JSON hội thoại + HTML SSR qua `Sec-Fetch-Dest: document` không cần mở trình duyệt.
- ✨ **Hỗ trợ link Gemini (`http-batchexecute`):** Đọc `share.gemini.google/...` và `gemini.google.com/share/...` qua RPC `ujx1Bf` (~1 giây), giữ nguyên bảng GFM, nguồn web, **ảnh AI tạo** (nhúng base64 ngoại tuyến) và **Canvas HTML artifact** (tách riêng vào `artifacts/`).
- 🧩 **Khôi phục Rich UI tĩnh bằng AST:** Dùng [Acorn](../vendor/acorn.js) duyệt tĩnh payload `dil-v2` (bảng, SVG, checklist, thẻ repo, trích dẫn, ảnh thumbnail) — **không `eval()`**.
- 🔔 **Tự kiểm tra cập nhật (cache 24h):** Kiểm tra GitHub Releases mỗi 24h khi chạy CLI, báo ngắn qua `stderr` không làm hỏng `stdout` JSON/Markdown.
- 🛡️ **Runtime portable xác minh SHA-256:** Ưu tiên Node hệ thống (`>= 20`), tự tải Node portable `v22.24.0` và Moli `v1.1.35` (chỉ khi cần fallback) vào cache ngoài thư mục plugin theo [`scripts/runtime-manifest.json`](../scripts/runtime-manifest.json).
- 🔒 **Xử lý cục bộ & ranh giới an toàn:** Không qua Web2API hay proxy từ xa; nội dung nhập vào luôn được gắn nhãn dữ liệu không tin cậy để tránh prompt injection.
- 🔄 **1 repo, 3 agent:** Manifest sẵn cho Codex ([`.codex-plugin/plugin.json`](../.codex-plugin/plugin.json)), Antigravity ([`plugin.json`](../plugin.json)) và Claude Code ([`.claude-plugin/plugin.json`](../.claude-plugin/plugin.json)).

## 🚀 Cài đặt

### 🔵 Google Antigravity (Cài nhanh)

```bash
agy plugin install https://github.com/BuomEm/ContextBridge
```

<details>
<summary>Cài 1 dòng (không cần <code>git</code>) &amp; ghim tag <code>v0.2.0</code></summary>

🪟 Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/BuomEm/ContextBridge/main/install.ps1 | iex
```

🍎🐧 macOS / Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/BuomEm/ContextBridge/main/install.sh | sh
```

🏷️ Ghim tag `v0.2.0`:

```powershell
$env:CONTEXTBRIDGE_REF='v0.2.0'; irm https://raw.githubusercontent.com/BuomEm/ContextBridge/v0.2.0/install.ps1 | iex
```

```bash
CONTEXTBRIDGE_REF=v0.2.0 sh -c "$(curl -fsSL https://raw.githubusercontent.com/BuomEm/ContextBridge/v0.2.0/install.sh)"
```

*(Quản lý tại `customization://context-bridge`, sau đó mở phiên chat mới.)*

</details>

### 🟠 Claude Code (Marketplace GitHub)

```bash
claude plugin marketplace add BuomEm/ContextBridge
claude plugin install context-bridge@context-bridge
```

<details>
<summary>Lệnh slash trong app &amp; ghim tag <code>v0.2.0</code></summary>

```text
/plugin marketplace add BuomEm/ContextBridge
/plugin install context-bridge@context-bridge
```

```bash
claude plugin marketplace add https://github.com/BuomEm/ContextBridge.git#v0.2.0
claude plugin install context-bridge@context-bridge
```

</details>

### 🟢 OpenAI Codex (Marketplace GitHub)

```bash
codex plugin marketplace add BuomEm/ContextBridge
codex plugin add context-bridge@context-bridge
```

<details>
<summary>Ghim tag <code>v0.2.0</code> &amp; HTTPS URL đầy đủ</summary>

```bash
codex plugin marketplace add BuomEm/ContextBridge@v0.2.0
# hoặc: codex plugin marketplace add https://github.com/BuomEm/ContextBridge --ref v0.2.0
codex plugin add context-bridge@context-bridge
```

</details>

## 📖 Sử dụng

```text
Đọc https://chatgpt.com/share/... và chỉ triển khai các quyết định tôi đã chốt ở cuối.
Đọc https://share.gemini.google/... và tóm tắt bảng so sánh cùng nguồn trích dẫn.
```

Chạy CLI trực tiếp:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1 read "https://chatgpt.com/share/..." --out-dir .\out
```

```bash
sh ./scripts/bootstrap.sh read "https://share.gemini.google/..." --out-dir ./out
```

## 🧰 Lệnh CLI

| Lệnh | Công dụng |
| --- | --- |
| 📥 `read <url...> [--format markdown\|json\|html]` | Đọc một hoặc nhiều link ChatGPT / Gemini (`markdown` mặc định). |
| 🖼️ `read <url...> --out-dir <dir>` | Xuất `<slug>.md`, `<slug>.json`, `rich-<slug>.html` (nhúng ảnh base64) và file Canvas trong `artifacts/`. |
| 🔄 `read <url...> --force-fallback` | Bỏ qua HTTP Direct, chạy bằng Moli portable. |
| 🩺 `doctor [--json] [--no-download]` | Kiểm tra nền tảng, cache ngoài, Node, Acorn SHA-256 và trạng thái Moli. |
| 📦 `setup [--all \| --node-only] [--json]` | Tải sẵn Node và Moli portable vào cache trước khi offline. |

## 🔧 Cấu hình

| Biến môi trường | Mặc định | Mô tả |
| --- | --- | --- |
| `CONTEXTBRIDGE_CACHE_DIR` | Đường dẫn cache OS | Thư mục ngoài chứa runtime portable, lockfile và file `.part`. |
| `CONTEXTBRIDGE_OFFLINE` | `0` | Đặt `1` để chặn mọi truy cập mạng và check update. |
| `CONTEXTBRIDGE_NO_UPDATE_CHECK` | `0` | Đặt `1` để tắt kiểm tra bản mới 24h từ GitHub Releases. |
| `CONTEXTBRIDGE_IGNORE_SYSTEM_NODE` | `0` | Đặt `1` để ép dùng Node portable `v22.24.0`. |
| `CONTEXTBRIDGE_MANIFEST_PATH` | `scripts/runtime-manifest.json` | Đổi đường dẫn manifest SHA-256. |
| `CONTEXTBRIDGE_REF` | `main` | Nhánh hoặc tag (`v0.2.0`) cho `install.ps1` / `install.sh`. |

**Gỡ bỏ sạch:** gỡ plugin (`codex plugin remove`, `agy plugin uninstall`, `claude plugin uninstall`) và xóa cache ngoài (`%LOCALAPPDATA%\ContextBridge`, `~/Library/Application Support/ContextBridge`, hoặc `~/.local/share/contextbridge`).

## 🤝 Đóng góp

```bash
node tests/run-tests.cjs --ci   # Kiểm thử offline
node tests/run-tests.cjs        # Kiểm thử E2E đầy đủ
```

## 📄 Giấy phép

[MIT](../LICENSE). Kèm [Acorn](../vendor/acorn.js) theo [MIT License](../vendor/ACORN-LICENSE).
