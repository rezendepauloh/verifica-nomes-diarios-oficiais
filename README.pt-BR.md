🌐 **Idioma / Language:** [English](README.md) | **Português (PT-BR)**

# 🔍 Verifica Nomes em Diários Oficiais & Central de Editais

[![Python](https://img.shields.io/badge/Python-3.12%2B-3776AB.svg)](https://www.python.org)
[![FastAPI](https://img.shields.io/badge/API-FastAPI%20%2B%20PWA-009688.svg)](https://fastapi.tiangolo.com)
[![Database](https://img.shields.io/badge/Database-SQLite%203-003B57.svg)](https://www.sqlite.org)
[![Docker](https://img.shields.io/badge/Docker-Compose%20%2B%20Dockge-2496ED.svg)](https://www.docker.com)
[![SecOps](https://img.shields.io/badge/SecOps-Fail--Closed-2ea44f.svg)](#6-segurança-hardening--secops)
[![Docs as Code](https://img.shields.io/badge/Governance-Docs%20as%20Code-6f42c1.svg)](Docs/README.pt-BR.md)

> Plataforma completa em **Python + FastAPI + Vanilla JS (PWA) + SQLite** para monitoramento automatizado de nomes em diários oficiais e planejamento inteligente de editais de concursos públicos — com robô de retificações multi-bancas, leitor embutido Mozilla PDF.js, exportação `.ics` para Google Agenda, alertas consolidados no WhatsApp (CallMeBot), suporte Offline-First e arquitetura endurecida **SecOps Fail-Closed**.

---

## 📋 Sumário
1. [Destaques & Funcionalidades](#-destaques--funcionalidades)
   - [1. Monitoramento Automatizado de Diários Oficiais](#1-monitoramento-automatizado-de-diários-oficiais)
   - [2. Central de Editais & Planejamento de Concursos](#2-central-de-editais--planejamento-de-concursos)
   - [3. Robô de Retificações & Integração com Bancas](#3-robô-de-retificações--integração-com-bancas)
   - [4. Cronograma Inteligente & Google Agenda (.ics)](#4-cronograma-inteligente--google-agenda-ics)
   - [5. Notificações WhatsApp (CallMeBot) & Cron](#5-notificações-whatsapp-callmebot--cron)
   - [6. Segurança, Hardening & SecOps](#6-segurança-hardening--secops)
2. [Central de Documentação Técnica (`Docs/`)](#-central-de-documentação-técnica-docs)
3. [Estrutura do Repositório & Módulos](#️-estrutura-do-repositório--módulos)
4. [Guia de Uso, Instalação & Execução](#️-guia-de-uso-instalação--execução)
5. [Créditos & Projetos de Código Aberto](#-créditos--projetos-de-código-aberto)
6. [Governança & Protocolo para Agentes de IA](#-governança--protocolo-para-agentes-de-ia)

---

## 🚀 Destaques & Funcionalidades

### 1. Monitoramento Automatizado de Diários Oficiais
* **Múltiplas Fontes Oficiais**: Varredura incremental em diários oficiais da União, estados, municípios e portais de concursos/atos normativos (`src/scrapers/engine.py`).
* **Persistência Incremental & Cache**: Ocorrências, histórico de execuções e URLs já processadas (`processed_urls`) armazenados em SQLite relacional (`data/results.db`) com migrações defensivas.
* **Dashboard Interativo**: Paginação configurável, filtros contextuais na barra lateral, cards métricos em formato PT-BR e modal de inspeção detalhada (`src/components/details_modal.py`).

### 2. Central de Editais & Planejamento de Concursos
* **Extração Híbrida (Local + IA)**: Parsing de textos e tabelas via `pdfplumber` (`src/editais/pdf_parser.py`), heurísticas/regex locais (`src/editais/extractor_local.py`) e refinamento opcional com **Google Gemini API** (`src/editais/extractor_ai.py`).
* **Edital Verticalizado Interativo**: Controle granular por tópico (Teoria, Resumo, Questões e Revisões) com métricas de progresso em tempo real.
* **Leitor de PDFs Embutido**: Integração local com **Mozilla PDF.js** (`src/setup_pdfjs.py`), carregamento seguro em base64 via `postMessage` e modo **Maximizar Janela** (`100vw`/`100vh`).

### 3. Robô de Retificações & Integração com Bancas
* **APIs & Scrapers Especializados**: Integração com APIs REST oficiais de bancas, scrapers dedicados para portais de concursos e crawler genérico com `BeautifulSoup`.
* **Mesclagem Não-Destrutiva**: Atualiza apenas eventos retificados (marcando `[Retificado]`) e anexa novos tópicos sem **jamais** zerar o progresso de estudo concluído.

### 4. Cronograma Inteligente & Google Agenda (.ics)
* **Situação Dinâmica**: Cálculo automático de status (*Concluído*, *Em Andamento*, *Hoje*, *Previsto*) com fatiamento semântico de períodos.
* **Exportação RFC-5545**: Geração de arquivos `.ics` prontos para o Google Agenda, exportação `.csv` e atalhos de 1 clique para agendamento web (`src/editais/calendar_utils.py`).

### 5. Notificações WhatsApp (CallMeBot) & Cron
* **Alertas Consolidados (Digest)**: Agrupa múltiplas ocorrências por pessoa em uma única mensagem e trata rate limits da API do CallMeBot (`src/notifications/callmebot.py`).
* **Alertas de Prazos de Concursos**: Monitoramento automático de datas críticas do cronograma com sub-aba dedicada **Alertas de Concursos** em Configurações (`src/editais/notifications.py`).
* **Agendador Autônomo**: Execução periódica em segundo plano respeitando o fuso horário configurado em `TZ` (`src/scheduler/engine.py`).

### 6. Segurança, Hardening & SecOps
* **Zero Secrets/PII no Git**: Chaves CallMeBot/Gemini, telefones, e-mails, IDs de agenda e IPs de Homelab ficam exclusivamente no `.env` (`chmod 600`), auditado continuamente por `tests/unit/test_security.py`.
* **Travas Fail-Closed**: `Dockerfile`, `docker-compose.yml`, `00-iniciar.sh` e `src/security.py` recusam inicialização ou deploy caso variáveis obrigatórias (`PORT`, credenciais quando `APP_AUTH_REQUIRED=true` ou `HOMELAB_*`) estejam ausentes.
* **Container & WebUI Endurecidos**: Bind estrito em `127.0.0.1:${PORT}:${PORT}`, usuário não-privilegiado (`appuser`), `no-new-privileges:true`, XSRF/CORS habilitados, validação de `Host` header, Rate Limiting (`HTTP 429`), anti-SSRF, anti-Path Traversal e anti-Zip-Bomb/Zip-Slip.

---

## 📚 Central de Documentação Técnica (`Docs/`)

Toda a engenharia, arquitetura e operação do projeto está organizada no diretório [`Docs/`](Docs/README.pt-BR.md) sob governança automática **Docs as Code**:

| Categoria | Documento | Descrição |
| :--- | :--- | :--- |
| 📖 **Guias** | [Central de Editais e Concursos](Docs/guias/central_editais_e_concursos.pt-BR.md) | Cadastro de concursos, verticalização e leitor de PDFs |
| 📅 **Guias** | [Cronograma & Google Agenda](Docs/guias/cronograma_e_google_agenda.pt-BR.md) | Fatiamento de períodos, padrão de títulos e exportação `.ics` |
| 🤖 **Guias** | [Robô de Retificações & Bancas](Docs/guias/retificacoes_e_robos_de_bancas.pt-BR.md) | APIs de bancas, scrapers dedicados e mesclagem não-destrutiva |
| 📡 **Guias** | [Monitoramento, Cron & WhatsApp](Docs/guias/monitoramento_diarios_e_whatsapp.pt-BR.md) | Nomes monitorados, agendamento cron e alertas CallMeBot |
| 🚀 **Guias** | [Deploy Homelab & Dockge](Docs/guias/deploy_homelab_e_dockge.pt-BR.md) | Fluxo automatizado de deploy no Mini PC via Docker Compose |
| 🧹 **Guias** | [Limpeza de URLs Processadas](Docs/guias/limpeza_processed_urls.pt-BR.md) | Reset do cache `processed_urls` no SQLite via Docker ou local |
| 🏛️ **Arquitetura** | [Estrutura de Slugs & Uploads](Docs/arquitetura/estrutura_de_diretorios_slugs.pt-BR.md) | Organização em `uploads/editais/{slug}/` e nomes amigáveis |
| 🏛️ **Arquitetura** | [Modelagem do Banco de Dados](Docs/arquitetura/modelagem_banco_de_dados.pt-BR.md) | Schemas SQLite (`results.db`) e histórico de documentos |
| 🎨 **Arquitetura** | [Interface Web (FastAPI + Vanilla JS PWA)](Docs/arquitetura/interface_fastapi_pwa.pt-BR.md) | Tema escuro, API REST, UI em ES Modules e PWA Offline-First |
| ⚙️ **Arquitetura** | [Ciclo de Vida de Scrapers & Parsers](Docs/arquitetura/ciclo_de_vida_scrapers_e_parsers.pt-BR.md) | Motores de raspagem, segurança de entrada e pipeline de PDFs |
| 🧪 **Testes** | [Suíte de Testes Automatizados](Docs/testes/suite_de_testes_automatizados.pt-BR.md) | Execução com pytest, mocks offline, SecOps e Docs as Code |
| 🚨 **Issues** | [Issue #1 — Convidados Google Agenda](Docs/issues/convidados_google_agenda.pt-BR.md) | Registro técnico da pendência de convidados via `.ics` |
| 🤖 **Agentes** | [Diretrizes para Agentes de IA (AGENTS.md)](AGENTS.md) | Protocolo de engenharia, regras críticas e Definition of Done |

---

## 🗂️ Estrutura do Repositório & Módulos

```text
├── web/                        # Frontend Vanilla JS (ES Modules) + CSS + PWA (manifest e sw.js)
├── AGENTS.md                   # Protocolo obrigatório para agentes de IA (Antigravity/Claude/Gemini)
├── Docs/                       # Central unificada de documentação técnica e guias
├── .env-example                # Template documentado de todas as variáveis de ambiente
├── 00-iniciar.sh               # CLI unificado para Linux/WSL (Docker, Testes e Homelab)
├── 00-iniciar.cmd              # Script de inicialização rápida para Windows
├── pyproject.toml              # Manifesto de dependências e grupos dev gerenciado pelo uv
├── uv.lock                     # Lockfile determinístico de dependências Python (uv)
├── Dockerfile                  # Imagem Docker endurecida (uv sync --frozen, Fail-Closed PORT)
├── docker-compose.yml          # Orquestrador local com bind restrito (127.0.0.1:${PORT}:${PORT})
├── docker-compose.server.yml   # Orquestrador para deploy no Homelab / Mini PC (Dockge)
├── data/
│   └── results.db              # Banco de dados SQLite persistente (permissão 0600)
├── uploads/
│   └── editais/
│       └── {slug_concurso}/    # Editais originais e retificações organizados por concurso
├── assets/
│   └── css/styles.css          # Folhas de estilo personalizadas (Tema escuro)
├── tests/                      # Suíte de testes automatizados (pytest + SecOps + Docs as Code)
│   ├── conftest.py             # Fixtures e isolamento de banco temporário
│   ├── test_helpers.py         # Mocks universais portáveis para execução offline/sandbox
│   ├── run_all.py              # Runner de testes standalone colorido
│   ├── unit/                   # Testes unitários (segurança, governança docs, core, editais, banco, scrapers, scheduler)
│   └── integration/            # Testes de integração de fluxo
└── src/
    ├── config.py               # Constantes, timezone, slugs validados e diretórios
    ├── security.py             # Núcleo SecOps (Fail-Closed, SSRF, Zip-Bomb, Path Traversal, Auth/RateLimit)
    ├── logger.py               # Logging centralizado com loguru
    ├── terminal.py             # Utilitários de saída colorida ANSI
    ├── run_scan.py             # Executor CLI de varreduras em diários oficiais
    ├── setup_pdfjs.py          # Instalador local seguro do visualizador Mozilla PDF.js
    ├── components/             # Componentes modulares (header, sidebar, subtabs, metric_cards, metrics, pagination, scan_control, details_modal)
    ├── database/               # Camada SQLite (CRUD de ocorrências, nomes e editais)
    ├── scrapers/               # Motores de busca em diários oficiais e portais públicos
    ├── notifications/          # Integração com WhatsApp (callmebot.py)
    ├── scheduler/              # Agendador cron autônomo em segundo plano (engine.py)
    ├── editais/                # Módulo da Central de Editais
    │   ├── pdf_parser.py       # Extração de textos e tabelas via pdfplumber
    │   ├── extractor_local.py  # Regex e heurísticas para cronograma e verticalizado
    │   ├── extractor_ai.py     # Refinamento opcional com Gemini IA
    │   ├── calendar_utils.py   # Gerador .ics RFC-5545 e status dinâmico
    │   ├── notifications.py    # Alertas automáticos de prazos de cronograma via WhatsApp
    │   └── updater.py          # Robô multi-bancas (APIs/scrapers) e mesclagem não-destrutiva
    └── api/                    # Camada REST FastAPI (main, auth, dashboard, editais, configuracoes)
```

---

## ⚙️ Guia de Uso, Instalação & Execução

### 🚀 1. Clonar e Configurar o Ambiente (`.env` restrito)
```bash
git clone https://github.com/rezendepauloh/verifica-nomes-diarios-oficiais
cd verifica-nomes-diarios-oficiais
cp .env-example .env
chmod 600 .env
```

### 🐳 2. Iniciar com Docker Compose
```bash
docker compose up -d --build
```
Acesse o painel web em: `http://127.0.0.1:8504` (ou `http://localhost:8504`).

### 🛠️ 3. CLI Unificado (`00-iniciar.sh`)
```bash
./00-iniciar.sh               # Menu interativo (Docker, Logs, Testes e Deploy Homelab/Dockge)
./00-iniciar.sh --start       # Inicia a aplicação FastAPI + Vanilla JS (PWA) via Docker (aliases: -s, --run)
./00-iniciar.sh --scan        # Dispara uma varredura manual via container
./00-iniciar.sh --logs        # Exibe os logs em tempo real do container (alias: -l)
./00-iniciar.sh --rebuild     # Reconstrói a imagem Docker sem cache (alias: -r)
./00-iniciar.sh --down        # Para e remove os containers (alias: --stop)
./00-iniciar.sh --deploy      # Executa deploy no Homelab / Mini PC via Dockge (alias: -dp)
./00-iniciar.sh --test        # Executa a suíte completa de testes automatizados (alias: -t)
./00-iniciar.sh --help        # Exibe a ajuda completa da CLI (alias: -h)
```

### 🧪 4. Executar a Suíte de Testes Automatizados (com `uv`)
Valida banco SQLite isolado, scrapers, retificações, segurança SecOps (`test_security.py`) e barreira **Docs as Code** (`test_docs_governance.py`):
```bash
uv sync
uv run pytest tests/ -v
```

---

## 🌟 Créditos & Projetos de Código Aberto

Esta plataforma é construída sobre projetos de código aberto de excelência:

| Projeto / Biblioteca | Uso no Sistema | Link Oficial |
| :--- | :--- | :--- |
| **uv (Astral)** | Gerenciamento ultrarrápido de pacotes, ambientes virtuais e lockfile (`uv.lock`) escrito em Rust | [astral-sh/uv](https://github.com/astral-sh/uv) |
| **FastAPI + Vanilla JS (PWA)** | API REST de alta performance, UI em ES Modules e Service Worker Offline-First | [fastapi/fastapi](https://github.com/fastapi/fastapi) |
| **pdfplumber** | Extração estruturada de textos e tabelas de editais em PDF | [jsvine/pdfplumber](https://github.com/jsvine/pdfplumber) |
| **Mozilla PDF.js** | Visualizador local embutido de PDFs de editais e retificações | [mozilla/pdf.js](https://github.com/mozilla/pdf.js) |
| **BeautifulSoup 4** | Parsing HTML para scrapers de diários oficiais e bancas organizadoras | [Crummy BeautifulSoup](https://www.crummy.com/software/BeautifulSoup/) |
| **Loguru** | Logging estruturado, colorido e com rotação automática | [Delgan/loguru](https://github.com/Delgan/loguru) |
| **pytest** | Suíte de testes unitários, integração, auditoria SecOps e Docs as Code | [pytest-dev/pytest](https://github.com/pytest-dev/pytest) |
| **CallMeBot API** | Envio leve de notificações e digests no WhatsApp | [callmebot.com](https://www.callmebot.com) |
| **Docker & Dockge** | Containerização endurecida e orquestração no Homelab | [louislam/dockge](https://github.com/louislam/dockge) |

---

## 🤖 Governança & Protocolo para Agentes de IA

Este repositório adota **Docs as Code** e um protocolo rígido de engenharia descrito em [AGENTS.md](AGENTS.md), garantindo que toda alteração mantenha testes verdes (`0` falhas), documentação sincronizada, `.env-example` completo e zero exposição de segredos ou PII.
