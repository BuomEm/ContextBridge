<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/logo-dark.svg">
    <img src="../assets/logo.svg" width="44" height="44" align="absmiddle" alt="ContextBridge logo">
  </picture>&nbsp;ContextBridge
</h1>

<em>공유 채팅 링크를 붙여넣기만 하세요. 로컬에서 통째로 읽습니다. 55 MiB.</em>

[![Release](https://img.shields.io/github/v/release/BuomEm/ContextBridge?style=flat-square&logo=github&logoColor=white&color=38BDF8&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/BuomEm/ContextBridge/ci.yml?branch=main&style=flat-square&logo=githubactions&logoColor=white&color=22C55E&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/actions/workflows/ci.yml)
[![GitHub Stars](https://img.shields.io/github/stars/BuomEm/ContextBridge?style=flat-square&logo=github&logoColor=white&color=FACC15&labelColor=0F172A)](https://github.com/BuomEm/ContextBridge/stargazers)
[![RAM ~55 MiB](https://img.shields.io/badge/RAM-~55%20MiB%20%28--94%25%29-14B8A6?style=flat-square&labelColor=0F172A)](#-벤치마크)
[![Runtime Deps: 0](https://img.shields.io/badge/runtime%20deps-0-A855F7?style=flat-square&labelColor=0F172A)](#-동작-방식)
[![Node.js >= 20 | Portable](https://img.shields.io/badge/node-%3E%3D20%20%7C%20portable-22C55E?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=0F172A)](#-설치)
[![License: MIT](https://img.shields.io/github/license/BuomEm/ContextBridge?style=flat-square&color=10B981&labelColor=0F172A)](../LICENSE)

[![OpenAI Codex](https://img.shields.io/badge/OpenAI%20Codex-Marketplace-10A37F?style=flat-square&logo=openai&logoColor=white&labelColor=0F172A)](#-openai-codex)
[![Google Antigravity](https://img.shields.io/badge/Google%20Antigravity-Quick%20Install-4285F4?style=flat-square&logo=google&logoColor=white&labelColor=0F172A)](#-google-antigravity)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-Marketplace-D97757?style=flat-square&logo=anthropic&logoColor=white&labelColor=0F172A)](#-claude-code)
[![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-F59E0B?style=flat-square&labelColor=0F172A)](#-설치)

[🚀 설치](#-설치) · [📊 벤치마크](#-벤치마크) · [🔍 비교](#-전--후-비교) · [⚡ 동작 방식](#-동작-방식) · [🎯 주요 기능](#-주요-기능) · [📖 사용법](#-사용법) · [🔧 설정](#-설정)

<sub>[🇺🇸 English](../README.md) · [🇻🇳 Tiếng Việt](README.vi.md) · [🇨🇳 简体中文](README.zh-CN.md) · [🇯🇵 日本語](README.ja.md) · **🇰🇷 한국어** · [🇪🇸 Español](README.es.md)</sub>

</div>

<p align="center">
  <img src="../assets/hero.jpg" width="880" alt="ContextBridge 기술 일러스트">
</p>

<p align="center">
  <strong>OpenAI Codex, Google Antigravity, Claude Code용 로컬 공유 채팅 리더.</strong><br>
  <strong>⚡ RAM -94% &middot; 🚀 4.4배 빠름 &middot; 🧩 ChatGPT + Gemini Rich UI &middot; 🔒 브라우저 로그인 불필요</strong>
</p>

---

## 📊 벤치마크

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/ko/benchmark-dark.svg">
    <img src="../assets/i18n/ko/benchmark.svg" width="880" alt="메모리 및 실행 시간 비교">
  </picture>
</p>

## 🔍 전 / 후 비교

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/ko/before-after-dark.svg">
    <img src="../assets/i18n/ko/before-after.svg" width="880" alt="ContextBridge 사용 전후 비교">
  </picture>
</p>

✨ Rich UI(`dil-v2`)가 포함된 6턴 ChatGPT 공유 링크를 붙여넣으면 일반 웹 도구는 `<meta property="og:title" content="Check out this chat">`에서 멈춥니다. ContextBridge는 내장된 대화 행을 추출하고 `row.frame.text`에서 깨끗한 사용자 프롬프트를 읽은 뒤, 내장된 [Acorn](../vendor/acorn.js)으로 DIL AST를 정적 분석해 GFM 표, `[x]` / `[ ]` 체크리스트, SVG 다이어그램 요약, 출처 링크 및 오프라인 CSP 격리 HTML(`default-src 'none'; img-src data:`)을 생성합니다.

## ⚡ 동작 방식

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/i18n/ko/pipeline-dark.svg">
    <img src="../assets/i18n/ko/pipeline.svg" width="880" alt="ContextBridge 4단계 파이프라인">
  </picture>
</p>

## 🎯 주요 기능

- ⚡ **~55 MiB HTTP Direct(ChatGPT):** 브라우저 없이 `Sec-Fetch-Dest: document`로 전체 JSON 및 SSR 본문을 직접 추출(`ogimg` 유지).
- ✨ **Gemini 공유 링크 지원(`http-batchexecute`):** `share.gemini.google/...`, `gemini.google.com/share/...`를 `ujx1Bf` RPC로 ~1초 만에 읽기. 표, 출처 링크, **AI 생성 이미지**(오프라인 base64 임베딩), **Canvas HTML**(`artifacts/` 저장) 지원.
- 🧩 **정적 DIL v2 AST 복원:** 내장 [Acorn](../vendor/acorn.js)으로 표, SVG, 체크리스트를 복원하며 **`eval()`을 사용하지 않습니다**.
- 🔔 **자동 업데이트 확인(24시간 캐시):** CLI 실행 시 GitHub Releases를 확인하고 새 버전이 있을 때만 `stderr`로 알려줍니다(`stdout` JSON/Markdown 유지).
- 🛡️ **SHA-256 검증 포터블 런타임:** 시스템 Node(`>= 20`) 우선 사용, 필요 시 [`scripts/runtime-manifest.json`](../scripts/runtime-manifest.json)에 따라 외부 캐시에 다운로드.
- 🔒 **로컬 전용 보안 경계:** 외부 프록시 미사용, 가져온 대화는 신뢰할 수 없는 참조 데이터로 처리합니다.

## 🚀 설치

### 🔵 Google Antigravity

```bash
agy plugin install https://github.com/BuomEm/ContextBridge
```

<details>
<summary>한 줄 설치(<code>git</code> 불필요) 및 <code>v0.2.0</code> 태그 고정</summary>

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/BuomEm/ContextBridge/main/install.ps1 | iex
```

macOS / Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/BuomEm/ContextBridge/main/install.sh | sh
```

`v0.2.0` 태그 고정:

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
<summary>앱 내 명령어 및 <code>v0.2.0</code> 태그 고정</summary>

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
<summary><code>v0.2.0</code> 태그 고정</summary>

```bash
codex plugin marketplace add BuomEm/ContextBridge@v0.2.0
codex plugin add context-bridge@context-bridge
```

</details>

## 📖 사용법

```text
https://chatgpt.com/share/... 를 읽고 마지막에 확정한 결정 사항만 구현해 주세요.
https://share.gemini.google/... 의 비교표와 출처 링크를 추출해 주세요.
```

```bash
sh ./scripts/bootstrap.sh read "https://share.gemini.google/..." --out-dir ./out
```

## 🔧 설정

| 환경 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `CONTEXTBRIDGE_CACHE_DIR` | OS 캐시 경로 | 외부 포터블 런타임 및 잠금 파일 저장 경로. |
| `CONTEXTBRIDGE_OFFLINE` | `0` | `1` 설정 시 모든 네트워크 및 업데이트 확인 차단. |
| `CONTEXTBRIDGE_NO_UPDATE_CHECK` | `0` | `1` 설정 시 24시간 업데이트 확인 비활성화. |
| `CONTEXTBRIDGE_IGNORE_SYSTEM_NODE` | `0` | `1` 설정 시 포터블 Node `v22.24.0` 강제 사용. |
| `CONTEXTBRIDGE_MANIFEST_PATH` | `scripts/runtime-manifest.json` | SHA-256 매니페스트 경로 재정의. |
| `CONTEXTBRIDGE_REF` | `main` | `install.ps1` / `install.sh` 브랜치 또는 태그. |

## 🤝 기여

```bash
node tests/run-tests.cjs --ci   # 오프라인 테스트
node tests/run-tests.cjs        # 전체 E2E 테스트
```

## 📄 라이선스

[MIT](../LICENSE). 내장 [Acorn](../vendor/acorn.js) ([MIT](../vendor/ACORN-LICENSE)).
