🌐 **Language / Idioma:** **English** | [Português (PT-BR)](README.pt-BR.md)

# 📚 Technical Documentation — Official Gazettes Monitor & Exam Notices Hub

> **Unified hub for engineering documentation, architecture, operational manuals, and practical system guides.**  
> Intelligent name monitoring in official gazettes and complete public exam notice planning for **Paulo** and **Kamila**.

---

## 🗂️ Documentation Structure & Navigation Map

```text
Docs/
├── README.md                                  # This unified central index
│
├── 📖 guias/                                  # Practical operation and usage manuals
│   ├── central_editais_e_concursos.md         # How to register notices, verticalize, and use the reader
│   ├── cronograma_e_google_agenda.md          # RFC-5545 (.ics) calendar generation, events, and status
│   ├── retificacoes_e_robos_de_bancas.md      # Cebraspe bot (API), FAPEC (scraper), and non-destructive merge
│   ├── monitoramento_diarios_e_whatsapp.md    # How to register names, sources, cron routines, and CallMeBot
│   ├── deploy_homelab_e_dockge.md             # Local orchestration (docker-compose) and Mini PC deploy (Dockge)
│   └── limpeza_processed_urls.md              # Cleaning and resetting processed URLs cache in SQLite via Docker/local
│
├── 🏛️ arquitetura/                            # Core engineering and modeling decisions
│   ├── modelagem_banco_de_dados.md            # SQLite schema (results.db), tables, and defensive migrations
│   ├── estrutura_de_diretorios_slugs.md       # /uploads/editais/{slug}/ organization and path resolution
│   ├── interface_streamlit_e_components.md    # Dark theme, custom CSS, and isolated HTML components
│   └── ciclo_de_vida_scrapers_e_parsers.md    # Scraper engineering (BeautifulSoup, pdfplumber, APIs)
│
├── 🧪 testes/                                 # Automated test suite and integrity
│   └── suite_de_testes_automatizados.md       # Pytest manual, fixtures, network mocks, and CLI runner
│
└── 🚨 issues/                                 # Roadmap, pending items, and improvements record
    └── convidados_google_agenda.md            # Technical documentation for Issue #1 (Google Calendar Guests)
```

---

## 🚀 Most Used Quick Links

### 1. Exam Notices & Contests Hub
- **How to register an exam and extract subjects:** [Exam Notices Hub Guide](guias/central_editais_e_concursos.md)
- **How to sync dates with Google Calendar:** [Schedule & Google Calendar (.ics)](guias/cronograma_e_google_agenda.md)
- **How to check automatic board amendments:** [Amendments & Exam Board Bots](guias/retificacoes_e_robos_de_bancas.md)

### 2. Gazettes Monitoring & Notifications
- **How to configure CallMeBot WhatsApp:** [Monitoring & WhatsApp](guias/monitoramento_diarios_e_whatsapp.md#2-configuração-do-whatsapp-callmebot)
- **How to schedule scan times:** [Automatic Scheduling (Cron)](guias/monitoramento_diarios_e_whatsapp.md#3-agendamento-automático-cron)

### 3. Architecture & Engineering
- **SQLite Modeling:** [Database Modeling](arquitetura/modelagem_banco_de_dados.md)
- **Exam Notices Folder Structure:** [Slugs & Uploads Structure](arquitetura/estrutura_de_diretorios_slugs.md)
- **Streamlit UI and Components:** [Streamlit UI & Components](arquitetura/interface_streamlit_e_components.md)
- **Scrapers and PDF Parsers:** [Scrapers & Parsers Lifecycle](arquitetura/ciclo_de_vida_scrapers_e_parsers.md)

### 4. Technical Operations, Tests & Issues
- **How to run all automated tests:** [Automated Test Suite](testes/suite_de_testes_automatizados.md)
- **Start app via Docker / Homelab:** [Homelab & Dockge Deploy](guias/deploy_homelab_e_dockge.md)
- **Reset official gazettes reading cache:** [Processed URLs Cleanup](guias/limpeza_processed_urls.md)
- **Issue #1 (Google Calendar Guests):** [Google Calendar Guests (.ics)](issues/convidados_google_agenda.md)
