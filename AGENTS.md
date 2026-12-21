# 🤖 AGENTS.md — Diretrizes para Agentes de IA & Engenharia Autônoma

> **Instruções operacionais, arquitetura do sistema, convenções de código e protocolo obrigatório de desenvolvimento para Antigravity, Claude Code, Gemini e assistentes de código que operam neste repositório.**  
> *Leia com atenção antes de criar, alterar ou refatorar qualquer arquivo neste projeto.*

---

## 🎯 1. Filosofia e Visão Geral do Sistema
O **Verifica Nomes em Diários Oficiais & Central de Editais de Concursos** é uma plataforma Python/Streamlit voltada ao monitoramento automatizado de nomes em diários oficiais e ao planejamento inteligente de editais de concursos públicos para **Paulo** e **Kamila**.

### Módulos Principais:
1. **Monitoramento de Diários Oficiais**: Varredura periódica e inteligente (DOM-CG, DOE-MS, DOU, AMEMS, Diário da Justiça, etc.) com detecção de nomes monitorados, histórico de ocorrências e notificações via WhatsApp (CallMeBot).
2. **Central de Editais & Planejamento de Concursos**:
   - Cadastro e upload de editais (.pdf).
   - Cronograma interativo com cálculo dinâmico de situação (Concluído, Em Andamento, Hoje, Previsto), exportação `.ics` para Google Agenda e `.csv`.
   - Edital verticalizado com controle interativo de tópicos estudados (Teoria, Resumo, Questões, Revisões) e métricas de estudo em tempo real.
   - Leitor embutido de PDFs com seletor contextual na barra lateral e modo **Maximizar Janela** (`100vw`/`100vh`).
   - Robô de verificação e aplicação de **Retificações** com suporte nativo a APIs (Cebraspe) e scrapers (FAPEC e bancas genéricas), garantindo a mesclagem inteligente de datas e tópicos sem perda de progresso.

---

## 🏗️ 2. Arquitetura do Repositório e Estrutura de Diretórios

```text
.
├── app.py                      # Ponto de entrada Streamlit (navegação entre abas)
├── 00-iniciar.sh               # CLI unificado Linux/WSL (Docker, Testes e Deploy Homelab)
├── 00-iniciar.cmd              # Script de inicialização rápida Windows
├── .env-example                # Template documentado de todas as variáveis de ambiente
├── Docs/                       # Central unificada de documentação técnica (indexada em Docs/README.md)
├── src/
│   ├── config.py               # Constantes globais, caminhos (DB_PATH, EDITAIS_DIR) e variáveis de ambiente
│   ├── security.py             # Guardas Fail-Closed, anti-SSRF, anti-Path Traversal, anti-Zip-Bomb, Auth e Rate Limiting
│   ├── logger.py               # Configuração unificada do loguru com logs coloridos e rotação
│   ├── terminal.py             # Helpers de saída colorida ANSI para o terminal
│   ├── run_scan.py             # Executor CLI de varreduras em diários oficiais
│   ├── setup_pdfjs.py          # Instalador local seguro do visualizador Mozilla PDF.js
│   ├── api/                    # Camada HTTP/REST FastAPI e autenticação WebUI
│   │   ├── main.py             # App FastAPI, lifespan, /api/health e arquivos estáticos
│   │   ├── auth.py             # Sessão cookie HttpOnly/SameSite + CSRF Fail-Closed
│   │   └── routers/
│   │       ├── configuracoes.py # Endpoints de nomes, fontes, agendamento, alertas e .env
│   │       ├── dashboard.py    # Endpoints de ocorrências, métricas e controle de varredura
│   │       └── editais.py      # Endpoints de editais, cronograma, verticalizado, PDF e retificações
│   ├── components/             # Componentes modulares reutilizáveis de interface
│   │   ├── header.py           # Cabeçalho com status, relógio e tema
│   │   ├── sidebar.py          # Barra lateral com filtros contextuais para cada sub-aba
│   │   ├── subtabs.py          # Renderizador estilizado de sub-abas internas
│   │   ├── metric_cards.py     # Cards de estatísticas
│   │   ├── metrics.py          # Cálculo e agregação de métricas dos dashboards
│   │   ├── pagination.py       # Controle de paginação com seletor de itens por página
│   │   ├── scan_control.py     # Controles de disparo manual e acompanhamento de varreduras
│   │   └── details_modal.py    # Modal de inspeção detalhada de ocorrências
│   ├── database/               # Camada de persistência SQLite
│   │   ├── db.py               # Schemas DDL, migrações defensivas e queries CRUD
│   │   └── __init__.py         # Exportação pública das funções do banco
│   ├── scrapers/               # Motores de busca em diários oficiais
│   │   └── engine.py           # Download seguro, limpeza de texto e scrapers específicos
│   ├── notifications/          # Notificações externas
│   │   └── callmebot.py        # Formatação de mensagens, digest e integração com CallMeBot API
│   ├── scheduler/              # Agendamento em segundo plano
│   │   └── engine.py           # Cálculo de próxima execução e runner do scanner
│   ├── editais/                # Módulo da Central de Editais e Concursos
│   │   ├── pdf_parser.py       # Extração de páginas, texto e tabelas via pdfplumber
│   │   ├── extractor_local.py  # Regex/heurísticas para cronograma e edital verticalizado
│   │   ├── extractor_ai.py     # Refinamento opcional com Google Gemini API
│   │   ├── calendar_utils.py   # Gerador RFC-5545 (.ics), fatiamento semântico e status
│   │   ├── notifications.py    # Alertas automáticos de prazos de cronograma via WhatsApp
│   │   └── updater.py          # Robô de retificações (Cebraspe API, FAPEC/UFMS scrapers, merge semântico)
│   └── tabs/                   # Telas principais renderizadas pelo Streamlit
│       ├── dashboard.py        # Dashboard de ocorrências e diários oficiais
│       ├── editais.py          # Aba da Central de Editais & Concursos
│       └── configuracoes.py    # Gerenciamento de nomes, fontes, horários, WhatsApp e Alertas de Concursos
├── tests/                      # Suíte de Testes Automatizados (pytest)
│   ├── conftest.py             # Fixtures compartilhadas e setup de ambiente
│   ├── test_helpers.py         # Mocks portáveis (offline/sandbox) e utilitários de asserção
│   ├── run_all.py              # Runner de testes standalone
│   ├── unit/                   # Testes unitários, SecOps e governança Docs as Code
│   │   ├── test_api_configuracoes.py # Testes da API de Configurações (CRUD nomes/fontes/agenda)
│   │   ├── test_api_core.py    # Testes da fundação FastAPI (health, auth Fail-Closed, headers e shell)
│   │   ├── test_api_dashboard.py # Testes da API do Dashboard e controle de varredura
│   │   ├── test_api_editais.py # Testes da API da Central de Editais (upload, verticalizado, .ics)
│   │   ├── test_core_utils.py  # Utilitários centrais (config.py e terminal.py)
│   │   ├── test_database.py
│   │   ├── test_docs_governance.py # Barreira automática Docs as Code (índices, links, H1, .env-example)
│   │   ├── test_editais.py     # Testes de CRUD, retificações, parsers de bancas e .ics
│   │   ├── test_notifications.py
│   │   ├── test_pagination.py
│   │   ├── test_scheduler.py
│   │   ├── test_scrapers.py
│   │   ├── test_security.py    # Auditoria contínua de segredos git, Fail-Closed, permissões e Auth/SSRF/XSS
│   │   └── test_versioning.py  # Validação SemVer de VERSION, manifestos e bump em mudanças funcionais
│   └── integration/            # Testes de integração end-to-end
│       └── test_scan_flow.py
├── uploads/                    # Diretório de persistência de PDFs originais e retificações
│   └── editais/
├── data/                       # Diretório do banco de dados SQLite (results.db)
├── assets/                     # Folhas de estilo CSS personalizadas
│   └── css/styles.css
├── pyproject.toml              # Manifesto de dependências e grupos dev (uv)
├── uv.lock                     # Lockfile determinístico de dependências Python (uv)
├── Dockerfile                  # Imagem Docker da aplicação (uv sync --frozen)
├── docker-compose.yml          # Orquestração local do container verifica-diarios-app
└── docker-compose.server.yml   # Orquestração para deploy no Homelab / Mini PC (Dockge)
```

---

## ⚠️ 3. Regras Críticas de Engenharia (NÃO VIOLE)

1. **Persistência e Mesclagem Não-Destrutiva**:
   - **Cronograma**: Ao processar retificações, atualize apenas os eventos que foram explicitamente retificados, marcando-os com `[Retificado]`. Nunca apague o cronograma completo nem duplique eventos sem necessidade.
   - **Edital Verticalizado**: Retificações que adicionam novas matérias ou tópicos devem ser anexadas. **JAMAIS zere ou sobrescreva o status de estudo já concluído** (`teoria_concluida`, `resumo_concluido`, etc.).
   - **Semântica Rígida no Matching**: Eventos de *"atendimento especializado"* nunca podem casar com *"isenção de taxa"*; recursos de prova nunca podem casar com recursos de isenção.
2. **Componentes HTML e Streamlit (`streamlit.components.v1.html`)**:
   - Evite injetar HTML complexo ou scripts interativos com eventos inline (`onclick="..."`) diretamente no `st.markdown` do Streamlit para não acionar o `Minified React error #231`.
   - Para tabelas dinâmicas ou visualizadores complexos, use `components.html()` com eventos vinculados via `addEventListener` nativo e cálculo proporcional de altura (`calc_height` + `postMessage: streamlit:setFrameHeight`).
3. **Padrão de Cores e Estética Visual**:
   - Paleta oficial: Tema escuro (#0e1117 / #11141b) com azul de destaque (#2563eb / #3b82f6) e textos suaves (#f3f4f6 / #94a3b8).
   - Mantenha menus contextuais integrados na barra lateral e divididos por subtab ativa (`st.session_state["editais_internal_subtabs"]`).
4. **Resolução de Caminhos de Arquivo (Docker vs Host)**:
   - Use sempre `resolve_pdf_path()` para lidar com arquivos salvos tanto dentro do container (`/app/uploads/editais/...`) quanto no host (`uploads/editais/...`).
5. **Formatação PT-BR e Números**:
   - Números nos cards, tabelas e gráficos devem usar vírgula como separador decimal e ponto como separador de milhar.
6. **Comunicação Objetiva e Foco Técnico**:
   - Vá direto ao ponto, priorizando códigos limpos, testes automatizados e dados estruturados, sem explicações prolixas desnecessárias.
7. **Segurança e Governança SecOps (Obrigatório)**:
   - **Zero Segredos/PII no Git**: Nunca inclua chaves reais CallMeBot/Gemini, telefones pessoais, e-mails reais, hashes de agenda ou IPs internos em código, testes ou documentação. Centralize tudo no `.env` (`chmod 600`).
   - **Fail-Closed e Bind Local**: Mantenha os binds Docker restritos a `127.0.0.1:${PORT:?...}:${PORT:?...}`, XSRF/CORS habilitados em `.streamlit/config.toml` e valide entradas externas com `src/security.py`.

---

## 🔄 4. Ciclo Obrigatório de Toda Mudança (Checklist do Agente)

Antes de concluir qualquer resposta onde houve alteração de código ou configuração, o agente **DEVE obrigatoriamente** seguir este protocolo:

1. **Criar ou Atualizar Testes Unitários**:
   - Ao adicionar novos módulos, scrapers de bancas ou parsers, crie testes correspondentes em `tests/unit/` com mocks adequados (sem chamadas de rede externas nos testes automáticos).
2. **Executar a Suíte Completa de Testes**:
   - Execute sempre `pytest tests/ -v`.
   - **Nenhuma alteração deve ser finalizada com testes falhando.**
3. **Reiniciar o Container Docker (quando houver alterações em execução)**:
   - Execute `docker restart verifica-diarios-app` para aplicar as modificações no ambiente local ativo em `http://localhost:8504`.
4. **Manter a Documentação Sincronizada ("Docs as Code")**:
   - A suíte inclui a barreira automática `tests/unit/test_docs_governance.py`, que falha imediatamente caso existam documentos órfãos em `Docs/`, módulos/scripts/testes não listados em `README.md`/`AGENTS.md`/`Docs/testes/suite_de_testes_automatizados.md`, links Markdown relativos quebrados, arquivos em `Docs/` sem `# H1`, variáveis de ambiente ausentes no `.env-example`, referências `<!-- doc-ref: caminho/arquivo::simbolo -->` quebradas (validadas via AST/regex) ou flags CLI (`--flag`) de `00-iniciar.sh` não documentadas no `README.md`.
5. **Incrementar `VERSION` (SemVer)**:
   - Sempre incremente `VERSION` (e manifestos sincronizados, se houver) seguindo SemVer:
     - **Patch (`0.0.X`)**: correções de bug, ajustes de texto, documentação ou refatorações internas sem novos recursos.
     - **Minor (`0.X.0`)**: nova funcionalidade compatível.
     - **Major (`X.0.0`)**: mudança incompatível (*breaking change*) ou alteração estrutural grande.

### ✅ Definition of Done (DoD)
Antes de encerrar qualquer tarefa de alteração no repositório, confirme obrigatoriamente:
- [ ] **Versionamento SemVer**: `VERSION` incrementado conforme o tipo de mudança (Patch/Minor/Major).
- [ ] **Permissões executáveis**: novos scripts `.sh` criados possuem `chmod +x` quando aplicável.
- [ ] **Suíte de testes verde**: `pytest tests/ -v` executado com **0 falhas e 0 erros** (incluindo SecOps e `test_docs_governance.py`).
- [ ] **Sincronia de guias (`doc-ref`)**: se `git diff` alterou comportamento visível, verifique `rg 'doc-ref:' Docs/` e atualize os guias impactados.
- [ ] **Documentação Bilíngue Obrigatória (EN + PT-BR)**: toda nova documentação ou alteração em arquivos `.md` (`README.md` e `Docs/`) **DEVE** ser mantida sincronizada nos dois idiomas (**inglês** padrão + **português** `.pt-BR.md`), com seletor de idioma no topo e validação automatizada via `./scripts/check-docs-i18n.sh` e `tests/unit/test_docs_governance.py` antes de concluir qualquer tarefa.
- [ ] **Conferência de workspace**: revisão de `git status -sb` e `git diff --stat`.
- [ ] **Controle de versão manual**: **nunca executar `git commit` nem `git push` automaticamente** — sempre aguardar solicitação explícita do usuário.

---

## 🧪 5. Comandos Chave de Referência Rápida

```bash
# 1. Sincronizar dependências e executar a suíte completa de testes automatizados
uv sync && uv run pytest tests/ -v

# 2. Executar apenas os testes de editais e retificações
uv run pytest tests/unit/test_editais.py -v

# 3. Reiniciar o container da aplicação em background
docker restart verifica-diarios-app

# 4. Inspecionar logs em tempo real do container
docker logs -f verifica-diarios-app

# 5. Inspecionar o status das migrações do banco de dados SQLite
python3 -c "from src.database.db import init_db; init_db()"
```

