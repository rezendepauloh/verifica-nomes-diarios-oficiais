🌐 **Language / Idioma:** **English** | [Português (PT-BR)](ciclo_de_vida_scrapers_e_parsers.pt-BR.md)

# ⚙️ Scrapers, Parsers, and Input Security Lifecycle

<!-- doc-ref: src/scrapers/engine.py::AVAILABLE_SCRAPERS -->
<!-- doc-ref: src/scrapers/engine.py::safe_download -->
<!-- doc-ref: src/editais/updater.py::fetch_cebraspe_documents -->
<!-- doc-ref: src/editais/updater.py::fetch_fapec_documents -->

This document details the technical flow for collecting data from official gazettes (`src/scrapers/engine.py`) and extracting exam PDF documents (`src/editais/`).

---

## 1. Official Gazettes Scraping Engines (`src/scrapers/engine.py`)

Each monitored source has a dedicated scraper registered in `AVAILABLE_SCRAPERS`:

- **Supported Sources**: `dou` (DOU), `doms` (DO-MS), `ifms` (SUAP/IFMS), `sanesul`, `msgas`, `crbm` (CRBM 1st Region), `dourados` (DO-Dourados), and `mpms` (Ministério Público de MS).
- **Safe Download (`safe_download`)**:
  - Validates the URL against **SSRF** attacks via `src/security.py` before any request.
  - Respects `SSL_VERIFY_DEFAULT` (controlled by `ALLOW_INSECURE_SSL`, safe default `false`).
  - Enforces size limits and protection against **Path Traversal** (`get_local_file_path`) and **Zip-Bomb / Zip-Slip** when processing compressed files.
- **Cleaning and Extraction**:
  - `clean_text()` normalizes spaces and characters for reliable name searching.
  - `extract_json_array()` extracts structured payloads from APIs/HTML when needed.
  - Already-analyzed URLs are persisted in `processed_urls` to speed up subsequent runs.

---

## 2. Exam Notices Parsing Pipeline (`src/editais/`)

1. **Raw Extraction (`pdf_parser.py`)**: Reads pages, plain text, and structured tables with `pdfplumber`, using `resolve_pdf_path()` for transparent compatibility between Docker (`/app/uploads/editais/...`) and the local host.
2. **Local Extraction (`extractor_local.py`)**: Applies regex and heuristics to identify schedule dates (`parse_date_smart`), events (`clean_event_text`), and verticalized syllabus topics (`clean_topic_string`).
3. **AI Refinement (`extractor_ai.py`)**: Optionally uses the Google Gemini API (`GEMINI_API_KEY`) to structure complex notices.
4. **Amendment Bot (`updater.py`)**: Queries exam boards (Cebraspe API, FAPEC scraper, UFMS scraper, and generic crawler), downloads new PDFs, and applies **non-destructive** merging (preserving all user study progress).
5. **Calendar & Alerts (`calendar_utils.py`, `notifications.py`)**: Generates RFC-5545 `.ics` files and triggers upcoming deadline notifications via WhatsApp.
