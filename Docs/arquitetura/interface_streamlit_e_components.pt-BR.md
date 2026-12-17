🌐 **Idioma / Language:** [English](interface_streamlit_e_components.md) | **Português (PT-BR)**

# 🎨 Interface Streamlit, Tema Escuro e Componentes Modulares

<!-- doc-ref: src/components/pagination.py::paginate_items -->
<!-- doc-ref: src/config.py::get_concurso_slug -->

Este documento descreve a organização da camada de interface do usuário (UI) construída com **Streamlit** em `app.py`, `src/tabs/` e `src/components/`.

---

## 1. Ponto de Entrada e Navegação

- **`app.py`**: Inicializa o banco de dados (`init_db()`), aplica validações de segurança (`src/security.py`), carrega o CSS customizado (`assets/css/styles.css`) e orquestra a navegação entre as três abas principais:
  1. **Dashboard (`src/tabs/dashboard.py`)**: Visão geral de ocorrências em diários oficiais, histórico de varreduras e filtros.
  2. **Central de Editais (`src/tabs/editais.py`)**: Cadastro de concursos, cronograma, edital verticalizado, leitor de PDFs (Mozilla PDF.js via `src/setup_pdfjs.py`) e robô de retificações.
  3. **Configurações (`src/tabs/configuracoes.py`)**: Nomes monitorados, fontes, agendamentos cron, CallMeBot e sub-aba dedicada **Alertas de Concursos**.

---

## 2. Componentes Reutilizáveis (`src/components/`)

| Módulo | Responsabilidade |
| :--- | :--- |
| `header.py` | Cabeçalho principal com status do sistema, relógio e identidade visual. |
| `sidebar.py` | Barra lateral com filtros contextuais adaptados à aba/sub-aba ativa. |
| `subtabs.py` | Renderizador estilizado de sub-abas internas sem recarregar estado desnecessariamente. |
| `metric_cards.py` | Cards de estatísticas estilizados no padrão escuro. |
| `metrics.py` | Cálculo e agregação de métricas exibidas nos dashboards. |
| `pagination.py` | Controle de paginação (`paginate_items`) e seletor de itens por página. |
| `scan_control.py` | Controles de disparo manual e acompanhamento de varreduras. |
| `details_modal.py` | Modal de inspeção detalhada de ocorrências encontradas. |

---

## 3. Estética Visual e Boas Práticas HTML/JS

- **Paleta Oficial**: Fundo escuro (`#0e1117` / `#11141b`), azul de destaque (`#2563eb` / `#3b82f6`) e textos suaves (`#f3f4f6` / `#94a3b8`), definidos em `assets/css/styles.css`.
- **Isolamento de Componentes HTML**: Para evitar o `Minified React error #231` no Streamlit, componentes interativos complexos (como tabelas avançadas e o leitor PDF.js com carregamento via `postMessage` em base64) utilizam `streamlit.components.v1.html` com `addEventListener` nativo, evitando handlers inline (`onclick="..."`) em `st.markdown`.
- **Formatação PT-BR**: Números em cards e tabelas utilizam vírgula como separador decimal e ponto como separador de milhar.
