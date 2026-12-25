<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/logo-dark.svg">
    <img src="../assets/logo.svg" width="44" height="44" align="absmiddle" alt="Logo de ContextBridge">
  </picture>&nbsp;ContextBridge
</h1>

<em>Pegas un enlace de chat compartido. Lo lee completo en local. 55 MiB.</em>

[![Release](https://img.shields.io/github/v/release/BuomEm/ContextBridge?style=flat-square&logo=github&logoColor=white&color=38BDF8&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/BuomEm/ContextBridge/ci.yml?branch=main&style=flat-square&logo=githubactions&logoColor=white&color=22C55E&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/actions/workflows/ci.yml)
[![GitHub Stars](https://img.shields.io/github/stars/BuomEm/ContextBridge?style=flat-square&logo=github&logoColor=white&color=FACC15&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/stargazers)
[![RAM ~55 MiB](https://img.shields.io/badge/RAM-~55%20MiB%20%28--94%25%29-14B8A6?style=flat-square&labelColor=0F172A)](#-números)
[![Runtime Deps: 0](https://img.shields.io/badge/runtime%20deps-0-A855F7?style=flat-square&labelColor=0F172A)](#-cómo-funciona)
[![Node.js >= 20 | Portable](https://img.shields.io/badge/node-%3E%3D20%20%7C%20portable-22C55E?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=0F172A)](#-instalar)
[![License: MIT](https://img.shields.io/github/license/BuomEm/ContextBridge?style=flat-square&color=10B981&labelColor=0F172A)](../LICENSE)

[![OpenAI Codex](https://img.shields.io/badge/OpenAI%20Codex-Marketplace-10A37F?style=flat-square&logo=openai&logoColor=white&labelColor=0F172A)](#-openai-codex)
[![Google Antigravity](https://img.shields.io/badge/Google%20Antigravity-Quick%20Install-4285F4?style=flat-square&logo=google&logoColor=white&labelColor=0F172A)](#-google-antigravity)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-Marketplace-D97757?style=flat-square&logo=anthropic&logoColor=white&labelColor=0F172A)](#-claude-code)
[![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-F59E0B?style=flat-square&labelColor=0F172A)](#-instalar)

[🚀 Instalar](#-instalar) · [📊 Números](#-números) · [🔍 Antes / después](#-antes--después) · [⚡ Cómo funciona](#-cómo-funciona) · [🎯 Características](#-características) · [📖 Uso](#-uso) · [🔧 Configuración](#-configuración)

<sub>[🇺🇸 English](../README.md) · [🇻🇳 Tiếng Việt](README.vi.md) · [🇨🇳 简体中文](README.zh-CN.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · **🇪🇸 Español**</sub>

</div>

<p align="center">
  <img src="../assets/hero.jpg" width="880" alt="Ilustración técnica de ContextBridge">
</p>

<p align="center">
  <strong>Lector local de chats compartidos para OpenAI Codex, Google Antigravity y Claude Code.</strong><br>
  <strong>⚡ -94% RAM &middot; 🚀 4.4x más rápido &middot; 🧩 Rich UI ChatGPT + Gemini &middot; 🔒 Sin iniciar sesión</strong>
</p>

---

## 📊 Números

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/es/benchmark-dark.svg">
    <img src="../assets/i18n/es/benchmark.svg" width="880" alt="Comparativa de RAM y tiempo de ejecución">
  </picture>
</p>

## 🔍 Antes / después

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/es/before-after-dark.svg">
    <img src="../assets/i18n/es/before-after.svg" width="880" alt="Comparación antes y después con ContextBridge">
  </picture>
</p>

✨ Pegas un enlace compartido de ChatGPT de 6 turnos con cargas Rich UI (`dil-v2`). Los lectores web convencionales se detienen en `<meta property="og:title" content="Check out this chat">`. ContextBridge extrae las filas integradas de la conversación, lee los mensajes del usuario limpios desde `row.frame.text`, y recorre estáticamente el AST DIL con [Acorn](../vendor/acorn.js) incluido para emitir tablas GFM, listas `[x]` / `[ ]`, resúmenes de diagramas SVG, citas y un informe HTML offline aislado (`default-src 'none'; img-src data:`).

## ⚡ Cómo funciona

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/es/pipeline-dark.svg">
    <img src="../assets/i18n/es/pipeline.svg" width="880" alt="Pipeline de 4 etapas de ContextBridge">
  </picture>
</p>

## 🎯 Características

- ⚡ **HTTP Direct ~55 MiB (ChatGPT):** Obtiene el JSON completo y HTML SSR vía `Sec-Fetch-Dest: document` conservando `ogimg`, sin abrir un navegador.
- ✨ **Soporte Gemini (`http-batchexecute`):** Lee `share.gemini.google/...` y `gemini.google.com/share/...` mediante RPC `ujx1Bf` (~1 s), conservando tablas GFM, citas web, **imágenes generadas por IA** (base64 sin conexión) y **artefactos Canvas HTML** (`artifacts/`).
- 🧩 **Reconstrucción estática DIL v2:** Analiza el AST con [Acorn](../vendor/acorn.js) incluido sin usar **`eval()`**.
- 🔔 **Comprobación automática de actualizaciones (caché 24h):** Consulta GitHub Releases y avisa solo por `stderr` sin alterar `stdout`.
- 🛡️ **Runtime portátil verificado con SHA-256:** Reutiliza Node del sistema (`>= 20`) o descarga Node portátil `v22.24.0` y Moli `v1.1.35` según [`scripts/runtime-manifest.json`](../scripts/runtime-manifest.json).
- 🔒 **Local y seguro:** Sin proxies externos; trata las transcripciones como datos de referencia no confiables.

## 🚀 Instalar

### 🔵 Google Antigravity

```bash
agy plugin install https://github.com/BuomEm/ContextBridge
```

<details>
<summary>Instalación en una línea (sin <code>git</code>) y tag <code>v0.2.0</code></summary>

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/BuomEm/ContextBridge/main/install.ps1 | iex
```

macOS / Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/BuomEm/ContextBridge/main/install.sh | sh
```

Fijar tag `v0.2.0`:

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
<summary>Comandos en la app y tag <code>v0.2.0</code></summary>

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
<summary>Fijar tag <code>v0.2.0</code></summary>

```bash
codex plugin marketplace add BuomEm/ContextBridge@v0.2.0
codex plugin add context-bridge@context-bridge
```

</details>

## 📖 Uso

```text
Lee https://chatgpt.com/share/... e implementa solo las decisiones que confirmé al final.
Lee https://share.gemini.google/... y extrae las tablas y fuentes citadas.
```

```bash
sh ./scripts/bootstrap.sh read "https://share.gemini.google/..." --out-dir ./out
```

## 🔧 Configuración

| Variable | Predeterminado | Descripción |
| --- | --- | --- |
| `CONTEXTBRIDGE_CACHE_DIR` | Caché del SO | Directorio externo para runtimes portátiles y bloqueos. |
| `CONTEXTBRIDGE_OFFLINE` | `0` | Pon `1` para bloquear red y comprobación de actualizaciones. |
| `CONTEXTBRIDGE_NO_UPDATE_CHECK` | `0` | Pon `1` para desactivar el aviso de actualización de 24h. |
| `CONTEXTBRIDGE_IGNORE_SYSTEM_NODE` | `0` | Pon `1` para forzar Node portátil `v22.24.0`. |
| `CONTEXTBRIDGE_MANIFEST_PATH` | `scripts/runtime-manifest.json` | Ruta alternativa al manifiesto SHA-256. |
| `CONTEXTBRIDGE_REF` | `main` | Rama o tag (`v0.2.0`) para `install.ps1` / `install.sh`. |

## 🤝 Contribuir

```bash
node tests/run-tests.cjs --ci   # Pruebas offline
node tests/run-tests.cjs        # Pruebas E2E completas
```

## 📄 Licencia

[MIT](../LICENSE). Incluye [Acorn](../vendor/acorn.js) bajo [licencia MIT](../vendor/ACORN-LICENSE).
