🌐 **Idioma / Language:** [English](ciclo_de_vida_scrapers_e_parsers.md) | **Português (PT-BR)**

# ⚙️ Ciclo de Vida dos Scrapers, Parsers e Segurança de Entrada

<!-- doc-ref: src/scrapers/engine.py::AVAILABLE_SCRAPERS -->
<!-- doc-ref: src/scrapers/engine.py::safe_download -->
<!-- doc-ref: src/editais/updater.py::fetch_cebraspe_documents -->
<!-- doc-ref: src/editais/updater.py::fetch_fapec_documents -->

Este documento detalha o fluxo técnico de coleta de dados em diários oficiais (`src/scrapers/engine.py`) e de extração de documentos PDF de concursos (`src/editais/`).

---

## 1. Motores de Raspagem de Diários Oficiais (`src/scrapers/engine.py`)

Cada fonte monitorada possui um scraper dedicado registrado em `AVAILABLE_SCRAPERS`:

- **Fontes Suportadas**: `dou` (DOU), `doms` (DO-MS), `ifms` (SUAP/IFMS), `sanesul`, `msgas`, `crbm` (CRBM 1ª Região), `dourados` (DO-Dourados) e `mpms` (Ministério Público de MS).
- **Download Seguro (`safe_download`)**:
  - Valida a URL contra ataques **SSRF** via `src/security.py` antes de qualquer requisição.
  - Respeita `SSL_VERIFY_DEFAULT` (controlado por `ALLOW_INSECURE_SSL`, padrão seguro `false`).
  - Aplica limites de tamanho e proteção contra **Path Traversal** (`get_local_file_path`) e **Zip-Bomb / Zip-Slip** ao processar arquivos compactados.
- **Limpeza e Extração**:
  - `clean_text()` normaliza espaços e caracteres para busca confiável de nomes.
  - `extract_json_array()` extrai payloads estruturados de APIs/HTML quando necessário.
  - URLs já analisadas são persistidas em `processed_urls` para acelerar execuções subsequentes.

---

## 2. Pipeline de Parsing de Editais (`src/editais/`)

1. **Extração Bruta (`pdf_parser.py`)**: Lê páginas, texto corrido e tabelas estruturadas com `pdfplumber`, usando `resolve_pdf_path()` para compatibilidade transparente entre Docker (`/app/uploads/editais/...`) e host local.
2. **Extração Local (`extractor_local.py`)**: Aplica regex e heurísticas para identificar datas de cronograma (`parse_date_smart`), eventos (`clean_event_text`) e tópicos do edital verticalizado (`clean_topic_string`).
3. **Refinamento com IA (`extractor_ai.py`)**: Opcionalmente utiliza a API do Google Gemini (`GEMINI_API_KEY`) para estruturar editais complexos.
4. **Robô de Retificações (`updater.py`)**: Consulta bancas (Cebraspe API, FAPEC scraper, UFMS scraper e crawler genérico), baixa novos PDFs e aplica mesclagem **não-destrutiva** (preservando todo o progresso de estudo do usuário).
5. **Calendário e Alertas (`calendar_utils.py`, `notifications.py`)**: Gera arquivos `.ics` RFC-5545 e dispara notificações de prazos próximos via WhatsApp.
