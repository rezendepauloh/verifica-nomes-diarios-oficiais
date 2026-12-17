🌐 **Language / Idioma:** **English** | [Português (PT-BR)](monitoramento_diarios_e_whatsapp.pt-BR.md)

# 📡 Official Gazettes Monitoring, Cron, and WhatsApp (CallMeBot)

<!-- doc-ref: src/notifications/callmebot.py::send_whatsapp_message -->
<!-- doc-ref: src/editais/notifications.py::check_and_notify_cronograma_deadlines -->
<!-- doc-ref: src/scheduler/engine.py::calculate_next_run -->

This guide documents how to register monitored names and sources, configure automatic scan scheduling, and enable instant notifications via **WhatsApp (CallMeBot)** — both for official gazette occurrences and for exam deadline alerts.

---

## 1. Registering Names and Official Sources

Management is done directly through the web interface in the **Configurações** tab (`src/tabs/configuracoes.py`):

- **Monitored Names**: Register each full name and, optionally, individual phone number and CallMeBot key. Initial names can also be defined via the `MONITOR_NAMES` variable in `.env`.
- **Official Sources**: The SQLite database (`src/database/db.py`) automatically initializes supported sources (`dou`, `doms`, `ifms`, `sanesul`, `msgas`, `crbm`, `dourados`, `mpms`). You can enable/disable sources individually.
- **Manual or CLI Execution**:
  - From the Dashboard (`src/components/scan_control.py`), clicking **Executar Varredura**.
  - Via command line with `python3 src/run_scan.py`.

---

## 2. WhatsApp Configuration (CallMeBot)

Notification delivery is managed by `src/notifications/callmebot.py` (official gazettes) and `src/editais/notifications.py` (exam schedule deadline alerts).

### Step by Step
1. Save the official **CallMeBot** contact on WhatsApp and send the activation message to receive your `apikey`.
2. Register the number (with country/area code) and `apikey` in **Configurações → Nomes Monitorados**, or configure a global fallback key in `.env`:
   ```env
   CALLMEBOT_API_KEY="sua_chave_aqui"
   APP_LOCAL_URL="http://127.0.0.1:8504"
   APP_PUBLIC_URL="https://seu-dominio-publico"
   ```
3. **Consolidated (Digest) & Rate Limit**: The module consolidates multiple occurrences per person into a single message and handles CallMeBot API rate limits to avoid blocks.
4. **Exam Alerts**: In the **Alertas de Concursos** sub-tab (under Settings), you can track the history of sent deadline alerts and trigger manual tests.

---

## 3. Automatic Scheduling (Cron)

The scheduling engine (`src/scheduler/engine.py`) runs in the background respecting the timezone configured in `TZ` (default: `America/Campo_Grande`).

- **Scheduled Times**: Configurable in the **Configurações** tab (e.g., `08:00`, `14:00`, `19:00`).
- **Execution History**: Each scan records start, end, status, total sources checked, and occurrences found in the SQLite execution history table.
- **Duplicate Control**: Already-processed URLs are recorded in the `processed_urls` table to avoid unnecessary reprocessing (see also [Processed URLs Cleanup](limpeza_processed_urls.md)).
