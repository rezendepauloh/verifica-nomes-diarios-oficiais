🌐 **Idioma / Language:** [English](monitoramento_diarios_e_whatsapp.md) | **Português (PT-BR)**

# 📡 Monitoramento de Diários Oficiais, Cron e WhatsApp (CallMeBot)

<!-- doc-ref: src/notifications/callmebot.py::send_whatsapp_message -->
<!-- doc-ref: src/editais/notifications.py::check_and_notify_cronograma_deadlines -->
<!-- doc-ref: src/scheduler/engine.py::calculate_next_run -->

Este guia documenta como cadastrar nomes e fontes monitoradas, configurar o agendamento automático de varreduras e ativar notificações instantâneas via **WhatsApp (CallMeBot)** — tanto para ocorrências em diários oficiais quanto para alertas de prazos de concursos.

---

## 1. Cadastro de Nomes e Fontes Oficiais

O gerenciamento é feito diretamente pela interface web na aba **Configurações** (`src/tabs/configuracoes.py`):

- **Nomes Monitorados**: Cadastre cada nome completo e, opcionalmente, telefone e chave CallMeBot individuais. Também é possível definir nomes iniciais via variável `MONITOR_NAMES` no `.env`.
- **Fontes Oficiais**: O banco SQLite (`src/database/db.py`) inicializa automaticamente as fontes suportadas (`dou`, `doms`, `ifms`, `sanesul`, `msgas`, `crbm`, `dourados`, `mpms`). Você pode ativar/desativar fontes individualmente.
- **Execução Manual ou via CLI**:
  - Pelo Dashboard (`src/components/scan_control.py`), clicando em **Executar Varredura**.
  - Via linha de comando com `python3 src/run_scan.py`.

---

## 2. Configuração do WhatsApp (CallMeBot)

O envio de notificações é gerenciado por `src/notifications/callmebot.py` (diários oficiais) e `src/editais/notifications.py` (alertas de prazos de cronogramas de concursos).

### Passo a passo
1. Salve o contato oficial do **CallMeBot** no WhatsApp e envie a mensagem de ativação para receber sua `apikey`.
2. Cadastre o número (com DDI/DDD) e a `apikey` na aba **Configurações → Nomes Monitorados**, ou configure uma chave global de fallback no `.env`:
   ```env
   CALLMEBOT_API_KEY="sua_chave_aqui"
   APP_LOCAL_URL="http://127.0.0.1:8504"
   APP_PUBLIC_URL="https://seu-dominio-publico"
   ```
3. **Consolidado (Digest) & Rate Limit**: O módulo consolida múltiplas ocorrências por pessoa em uma única mensagem e trata limites de taxa da API do CallMeBot para evitar bloqueios.
4. **Alertas de Concursos**: Na sub-aba **Alertas de Concursos** (em Configurações), é possível acompanhar o histórico de alertas de prazos enviados e disparar testes manuais.

---

## 3. Agendamento Automático (Cron)

O motor de agendamento (`src/scheduler/engine.py`) executa em segundo plano respeitando o fuso horário configurado em `TZ` (padrão: `America/Campo_Grande`).

- **Horários Programados**: Configuráveis na aba **Configurações** (ex.: `08:00`, `14:00`, `19:00`).
- **Histórico de Execuções**: Cada varredura registra início, fim, status, total de fontes verificadas e ocorrências encontradas na tabela de histórico de execuções do SQLite.
- **Controle de Duplicidade**: URLs já processadas são registradas na tabela `processed_urls` para evitar reprocessamento desnecessário (veja também [Limpeza de URLs Processadas](limpeza_processed_urls.pt-BR.md)).
