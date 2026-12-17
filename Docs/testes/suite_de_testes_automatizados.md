🌐 **Language / Idioma:** **English** | [Português (PT-BR)](suite_de_testes_automatizados.pt-BR.md)

# 🧪 Automated Test Suite

System stability is guaranteed by a complete automated test suite with **pytest**, covering the database, scraping engines, scheduling, exam notice extractors, and amendments.

---

## 1. Running the Tests

To run the entire suite:
```bash
pytest tests/ -v
```

Or directly via the unified CLI:
```bash
./00-iniciar.sh --test
```

To run only the Exam Notices Hub tests:
```bash
pytest tests/unit/test_editais.py -v
```

---

## 2. Test Structure

```text
tests/
├── conftest.py                   # Isolated test database setup
├── test_helpers.py               # Portable mock utilities (offline/sandbox)
├── run_all.py                    # Standalone test runner
├── unit/
│   ├── test_core_utils.py        # Core utilities (config.py and terminal.py)
│   ├── test_database.py          # SQLite persistence, names, and occurrences tests
│   ├── test_docs_governance.py   # Automatic Docs as Code barrier (indexes, links, H1, .env-example, i18n)
│   ├── test_editais.py           # Exam notices CRUD, amendments, Cebraspe/FAPEC/UFMS parsers, and .ics
│   ├── test_notifications.py     # Alert messages and CallMeBot WhatsApp
│   ├── test_pagination.py        # Pagination algorithm and item selectors
│   ├── test_scheduler.py         # Cron scheduling calculations and timezones
│   ├── test_scrapers.py          # Official gazettes search engines
│   └── test_security.py          # Continuous SecOps audit (secrets, Fail-Closed, SSRF, Auth)
└── integration/
    └── test_scan_flow.py         # End-to-end scan and notification flow
```

---

## 3. Guidelines for New Tests (AGENTS.md Protocol)

1. **No External Network Calls**:
   - Always use `monkeypatch` to mock HTTP requests (`requests.get`, exam board APIs, gazette portals).
2. **Zero Failing Tests**:
   - No delivery or code modification should be finalized with failing tests.
