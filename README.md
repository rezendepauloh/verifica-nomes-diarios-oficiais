🌐 **Language / Idioma:** **English** | [Português (PT-BR)](README.pt-BR.md)

# 🔍 Official Gazettes Name Monitor & Exam Notices Hub

[![Python](https://img.shields.io/badge/Python-3.12%2B-3776AB.svg)](https://www.python.org)
[![FastAPI](https://img.shields.io/badge/API-FastAPI%20%2B%20PWA-009688.svg)](https://fastapi.tiangolo.com)
[![Database](https://img.shields.io/badge/Database-SQLite%203-003B57.svg)](https://www.sqlite.org)
[![Docker](https://img.shields.io/badge/Docker-Compose%20%2B%20Dockge-2496ED.svg)](https://www.docker.com)
[![SecOps](https://img.shields.io/badge/SecOps-Fail--Closed-2ea44f.svg)](#6-security-hardening--secops)
[![Docs as Code](https://img.shields.io/badge/Governance-Docs%20as%20Code-6f42c1.svg)](Docs/README.md)

> Complete **Python + FastAPI + Vanilla JS (PWA) + SQLite** platform for automated name monitoring in official gazettes and intelligent public exam notice planning — featuring a multi-board amendment bot, embedded Mozilla PDF.js reader, `.ics` export for Google Calendar, consolidated WhatsApp alerts (CallMeBot), Offline-First sync, and a hardened **SecOps Fail-Closed** architecture.

---

## 📋 Table of Contents
1. [Highlights & Features](#-highlights--features)
   - [1. Automated Official Gazettes Monitoring](#1-automated-official-gazettes-monitoring)
   - [2. Exam Notices Hub & Study Planning](#2-exam-notices-hub--study-planning)
   - [3. Amendment Bot & Exam Board Integration](#3-amendment-bot--exam-board-integration)
   - [4. Smart Schedule & Google Calendar (.ics)](#4-smart-schedule--google-calendar-ics)
   - [5. WhatsApp Notifications (CallMeBot) & Cron](#5-whatsapp-notifications-callmebot--cron)
   - [6. Security, Hardening & SecOps](#6-security-hardening--secops)
2. [Technical Documentation Hub (`Docs/`)](#-technical-documentation-hub-docs)
3. [Repository Structure & Modules](#️-repository-structure--modules)
4. [Usage, Installation & Execution Guide](#️-usage-installation--execution-guide)
5. [Credits & Open Source Projects](#-credits--open-source-projects)
6. [Governance & AI Agent Protocol](#-governance--ai-agent-protocol)

---

## 🚀 Highlights & Features

### 1. Automated Official Gazettes Monitoring
* **Multiple Official Sources**: Incremental scanning across federal, state, and municipal official gazettes as well as exam/normative portals (`src/scrapers/engine.py`).
* **Incremental Persistence & Cache**: Occurrences, execution history, and already-processed URLs (`processed_urls`) stored in relational SQLite (`data/results.db`) with defensive migrations.
* **Interactive Dashboard**: Configurable pagination, contextual sidebar filters, PT-BR formatted metric cards, and a detailed inspection modal (`src/components/details_modal.py`).

### 2. Exam Notices Hub & Study Planning
* **Hybrid Extraction (Local + AI)**: Text and table parsing via `pdfplumber` (`src/editais/pdf_parser.py`), local heuristics/regex (`src/editais/extractor_local.py`), and optional refinement with **Google Gemini API** (`src/editais/extractor_ai.py`).
* **Interactive Verticalized Syllabus**: Granular per-topic tracking (Theory, Summary, Practice Questions, and Reviews) with real-time progress metrics.
* **Embedded PDF Reader**: Local integration with **Mozilla PDF.js** (`src/setup_pdfjs.py`), secure base64 loading via `postMessage`, and **Maximize Window** mode (`100vw`/`100vh`).

### 3. Amendment Bot & Exam Board Integration
* **Specialized APIs & Scrapers**: Integration with official exam board REST APIs, dedicated scrapers for exam portals, and a generic `BeautifulSoup` crawler.
* **Non-Destructive Merging**: Updates only amended events (marking `[Retificado]`) and appends new topics without **ever** resetting completed study progress.

### 4. Smart Schedule & Google Calendar (.ics)
* **Dynamic Status**: Automatic status calculation (*Completed*, *In Progress*, *Today*, *Scheduled*) with semantic period splitting.
* **RFC-5545 Export**: Generation of `.ics` files ready for Google Calendar, `.csv` export, and 1-click shortcuts for web scheduling (`src/editais/calendar_utils.py`).

### 5. WhatsApp Notifications (CallMeBot) & Cron
* **Consolidated Alerts (Digest)**: Groups multiple occurrences per person into a single message and handles CallMeBot API rate limits (`src/notifications/callmebot.py`).
* **Exam Deadline Alerts**: Automatic monitoring of critical schedule dates with a dedicated **Alertas de Concursos** sub-tab in Settings (`src/editais/notifications.py`).
* **Autonomous Scheduler**: Periodic background execution respecting the timezone configured in `TZ` (`src/scheduler/engine.py`).

### 6. Security, Hardening & SecOps
* **Zero Secrets/PII in Git**: CallMeBot/Gemini keys, phone numbers, emails, calendar IDs, and Homelab IPs live exclusively in `.env` (`chmod 600`), continuously audited by `tests/unit/test_security.py`.
* **Fail-Closed Guards**: `Dockerfile`, `docker-compose.yml`, `00-iniciar.sh`, and `src/security.py` refuse startup or deployment if required variables (`PORT`, credentials when `APP_AUTH_REQUIRED=true`, or `HOMELAB_*`) are missing.
* **Hardened Container & WebUI**: Strict bind on `127.0.0.1:${PORT}:${PORT}`, non-privileged user (`appuser`), `no-new-privileges:true`, XSRF/CORS enabled, `Host` header validation, Rate Limiting (`HTTP 429`), anti-SSRF, anti-Path Traversal, and anti-Zip-Bomb/Zip-Slip.

---

## 📚 Technical Documentation Hub (`Docs/`)

All engineering, architecture, and operational guides are organized in [`Docs/`](Docs/README.md) under automated **Docs as Code** governance:

| Category | Document | Description |
| :--- | :--- | :--- |
| 📖 **Guides** | [Exam Notices & Contests Hub](Docs/guias/central_editais_e_concursos.md) | Exam registration, verticalization, and PDF reader |
| 📅 **Guides** | [Schedule & Google Calendar](Docs/guias/cronograma_e_google_agenda.md) | Period splitting, title standards, and `.ics` export |
| 🤖 **Guides** | [Amendment Bot & Exam Boards](Docs/guias/retificacoes_e_robos_de_bancas.md) | Board APIs, dedicated scrapers, and non-destructive merge |
| 📡 **Guides** | [Monitoring, Cron & WhatsApp](Docs/guias/monitoramento_diarios_e_whatsapp.md) | Monitored names, cron scheduling, and CallMeBot alerts |
| 🚀 **Guides** | [Homelab & Dockge Deploy](Docs/guias/deploy_homelab_e_dockge.md) | Automated Mini PC deployment flow via Docker Compose |
| 🧹 **Guides** | [Processed URLs Cleanup](Docs/guias/limpeza_processed_urls.md) | Resetting `processed_urls` cache in SQLite via Docker or locally |
| 🏛️ **Architecture** | [Slugs & Uploads Structure](Docs/arquitetura/estrutura_de_diretorios_slugs.md) | Organization in `uploads/editais/{slug}/` and friendly names |
| 🏛️ **Architecture** | [Database Modeling](Docs/arquitetura/modelagem_banco_de_dados.md) | SQLite schemas (`results.db`) and document history |
| 🎨 **Architecture** | [Web UI (FastAPI + Vanilla JS PWA)](Docs/arquitetura/interface_fastapi_pwa.md) | Dark theme, REST API, ES Modules UI, and Offline-First PWA |
| ⚙️ **Architecture** | [Scrapers & Parsers Lifecycle](Docs/arquitetura/ciclo_de_vida_scrapers_e_parsers.md) | Scraping engines, input security, and PDF pipeline |
| 🧪 **Tests** | [Automated Test Suite](Docs/testes/suite_de_testes_automatizados.md) | Running pytest, offline mocks, SecOps, and Docs as Code |
| 🚨 **Issues** | [Issue #1 — Google Calendar Guests](Docs/issues/convidados_google_agenda.md) | Technical record of pending guest support via `.ics` |
| 🤖 **Agents** | [AI Agent Guidelines (AGENTS.md)](AGENTS.md) | Engineering protocol, critical rules, and Definition of Done |

---

## 🗂️ Repository Structure & Modules

```text
├── web/                        # Vanilla JS (ES Modules) + CSS + PWA (manifest & sw.js)
├── AGENTS.md                   # Mandatory protocol for AI agents (Antigravity/Claude/Gemini)
├── Docs/                       # Unified technical documentation and guides hub
├── .env-example                # Documented template for all environment variables
├── 00-iniciar.sh               # Unified CLI for Linux/WSL (Docker, Tests, and Homelab)
├── 00-iniciar.cmd              # Quick start script for Windows
├── pyproject.toml              # Dependency manifest and dev groups managed by uv
├── uv.lock                     # Deterministic Python dependency lockfile (uv)
├── Dockerfile                  # Hardened Docker image (uv sync --frozen, Fail-Closed PORT)
├── docker-compose.yml          # Local orchestrator with restricted bind (127.0.0.1:${PORT}:${PORT})
├── docker-compose.server.yml   # Orchestrator for Homelab / Mini PC deployment (Dockge)
├── data/
│   └── results.db              # Persistent SQLite database (0600 permissions)
├── uploads/
│   └── editais/
│       └── {slug_concurso}/    # Original notices and amendments organized by exam
├── assets/
│   └── css/styles.css          # Custom stylesheets (Dark theme)
├── tests/                      # Automated test suite (pytest + SecOps + Docs as Code)
│   ├── conftest.py             # Fixtures and temporary database isolation
│   ├── test_helpers.py         # Portable universal mocks for offline/sandbox execution
│   ├── run_all.py              # Colored standalone test runner
│   ├── unit/                   # Unit tests (security, docs governance, core, editais, db, scrapers, scheduler)
│   └── integration/            # End-to-end flow integration tests
└── src/
    ├── config.py               # Constants, timezone, validated slugs, and directories
    ├── security.py             # SecOps core (Fail-Closed, SSRF, Zip-Bomb, Path Traversal, Auth/RateLimit)
    ├── logger.py               # Centralized logging with loguru
    ├── terminal.py             # ANSI colored terminal output utilities
    ├── run_scan.py             # CLI runner for official gazette scans
    ├── setup_pdfjs.py          # Secure local installer for Mozilla PDF.js viewer
    ├── components/             # Modular UI components (header, sidebar, subtabs, metric_cards, metrics, pagination, scan_control, details_modal)
    ├── database/               # SQLite layer (CRUD for occurrences, names, and notices)
    ├── scrapers/               # Official gazettes and public portals search engines
    ├── notifications/          # WhatsApp integration (callmebot.py)
    ├── scheduler/              # Autonomous background cron scheduler (engine.py)
    ├── editais/                # Exam Notices Hub module
    │   ├── pdf_parser.py       # Text and table extraction via pdfplumber
    │   ├── extractor_local.py  # Regex and heuristics for schedule and verticalized syllabus
    │   ├── extractor_ai.py     # Optional refinement with Gemini AI
    │   ├── calendar_utils.py   # RFC-5545 .ics generator and dynamic status
    │   ├── notifications.py    # Automatic schedule deadline alerts via WhatsApp
    │   └── updater.py          # Multi-board bot (APIs/scrapers) and non-destructive merge
    └── api/                    # FastAPI REST layer (main, auth, dashboard, editais, configuracoes)
```

---

## ⚙️ Usage, Installation & Execution Guide

### 🚀 1. Clone and Configure Environment (restricted `.env`)
```bash
git clone https://github.com/rezendepauloh/verifica-nomes-diarios-oficiais
cd verifica-nomes-diarios-oficiais
cp .env-example .env
chmod 600 .env
```

### 🐳 2. Start with Docker Compose
```bash
docker compose up -d --build
```
Access the web dashboard at: `http://127.0.0.1:8504` (or `http://localhost:8504`).

### 🛠️ 3. Unified CLI (`00-iniciar.sh`)
```bash
./00-iniciar.sh               # Interactive menu (Docker, Logs, Tests, and Homelab/Dockge Deploy)
./00-iniciar.sh --start       # Start the FastAPI + Vanilla JS (PWA) app via Docker (aliases: -s, --run)
./00-iniciar.sh --scan        # Trigger a manual scan via container
./00-iniciar.sh --logs        # Show real-time container logs (alias: -l)
./00-iniciar.sh --rebuild     # Rebuild Docker image without cache (alias: -r)
./00-iniciar.sh --down        # Stop and remove containers (alias: --stop)
./00-iniciar.sh --deploy      # Deploy to Homelab / Mini PC via Dockge (alias: -dp)
./00-iniciar.sh --test        # Run the full automated test suite (alias: -t)
./00-iniciar.sh --help        # Show full CLI help (alias: -h)
```

### 🧪 4. Run the Automated Test Suite (with `uv`)
Validates isolated SQLite database, scrapers, amendments, SecOps security (`test_security.py`), and **Docs as Code** barrier (`test_docs_governance.py`):
```bash
uv sync
uv run pytest tests/ -v
```

---

## 🌟 Credits & Open Source Projects

This platform is built on top of outstanding open source projects:

| Project / Library | Usage in System | Official Link |
| :--- | :--- | :--- |
| **uv (Astral)** | Ultra-fast package, virtualenv, and lockfile (`uv.lock`) manager written in Rust | [astral-sh/uv](https://github.com/astral-sh/uv) |
| **FastAPI + Vanilla JS (PWA)** | High-performance REST API, ES Modules UI, and Offline-First Service Worker | [fastapi/fastapi](https://github.com/fastapi/fastapi) |
| **pdfplumber** | Structured text and table extraction from PDF exam notices | [jsvine/pdfplumber](https://github.com/jsvine/pdfplumber) |
| **Mozilla PDF.js** | Embedded local PDF viewer for exam notices and amendments | [mozilla/pdf.js](https://github.com/mozilla/pdf.js) |
| **BeautifulSoup 4** | HTML parsing for official gazettes and exam board scrapers | [Crummy BeautifulSoup](https://www.crummy.com/software/BeautifulSoup/) |
| **Loguru** | Structured, colored logging with automatic rotation | [Delgan/loguru](https://github.com/Delgan/loguru) |
| **pytest** | Unit, integration, SecOps audit, and Docs as Code test suite | [pytest-dev/pytest](https://github.com/pytest-dev/pytest) |
| **CallMeBot API** | Lightweight WhatsApp notifications and digests | [callmebot.com](https://www.callmebot.com) |
| **Docker & Dockge** | Hardened containerization and Homelab orchestration | [louislam/dockge](https://github.com/louislam/dockge) |

---

## 🤖 Governance & AI Agent Protocol

This repository adopts **Docs as Code** and a strict engineering protocol described in [AGENTS.md](AGENTS.md), ensuring every change maintains green tests (`0` failures), synchronized bilingual documentation, complete `.env-example`, and zero exposure of secrets or PII.
