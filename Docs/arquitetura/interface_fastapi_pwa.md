🌐 **Language / Idioma:** **English** | [Português (PT-BR)](interface_fastapi_pwa.pt-BR.md)

# 🎨 Web UI Architecture (FastAPI + Vanilla JS PWA)

<!-- doc-ref: src/api/main.py::create_app -->
<!-- doc-ref: src/config.py::get_concurso_slug -->

This document describes the organization of the user interface (UI) layer built with **FastAPI** (`src/api/`) and **HTML/CSS/JS Vanilla (ES Modules + PWA Offline-First)** in `web/`.

---

## 1. Entry Point and Navigation

- **`app.py`**: Initializes the database (`init_db()`), applies security validations (`src/security.py`), loads custom CSS (`assets/css/styles.css`), and orchestrates navigation across the three main tabs:
  1. **Dashboard (`src/tabs/dashboard.py`)**: Overview of occurrences in official gazettes, scan history, and filters.
  2. **Exam Notices Hub (`src/tabs/editais.py`)**: Exam registration, schedule, verticalized syllabus, PDF reader (Mozilla PDF.js via `src/setup_pdfjs.py`), and amendment bot.
  3. **Settings (`src/tabs/configuracoes.py`)**: Monitored names, sources, cron schedules, CallMeBot, and dedicated **Alertas de Concursos** sub-tab.

---

## 2. Reusable Components (`src/components/`)

| Module | Responsibility |
| :--- | :--- |
| `header.py` | Main header with system status, clock, and visual identity. |
| `sidebar.py` | Sidebar with contextual filters adapted to the active tab/sub-tab. |
| `subtabs.py` | Styled renderer for internal sub-tabs without unnecessary state reloads. |
| `metric_cards.py` | Styled statistics cards in the dark theme standard. |
| `metrics.py` | Calculation and aggregation of metrics displayed on dashboards. |
| `pagination.py` | Pagination control (`paginate_items`) and items-per-page selector. |
| `scan_control.py` | Manual trigger controls and scan progress tracking. |
| `details_modal.py` | Detailed inspection modal for found occurrences. |

---

## 3. Visual Aesthetics and HTML/JS Best Practices

- **Official Palette**: Dark background (`#0e1117` / `#11141b`), accent blue (`#2563eb` / `#3b82f6`), and soft text (`#f3f4f6` / `#94a3b8`), defined in `assets/css/styles.css`.
- **FastAPI + Vanilla JS (PWA)**: Interactive views (occurrences table, schedule, optimistic verticalized syllabus, and native Mozilla PDF.js reader with `100vw`/`100vh` maximize mode) are built with native ES Modules, `addEventListener`, IndexedDB offline sync queue, and a Service Worker (`web/sw.js`).
- **PT-BR Formatting**: Numbers in cards and tables use a comma as the decimal separator and a dot as the thousands separator.
