🌐 **Language / Idioma:** **English** | [Português (PT-BR)](cronograma_e_google_agenda.pt-BR.md)

# 📅 Schedule & Google Calendar Integration Guide

The system offers seamless integration between official exam notice dates and your daily workflow in **Google Calendar**.

---

## 1. Semantic Date Splitting (`split_period_into_events`)

Many exam stages are published as date ranges (periods), such as:
> *"Período de solicitação de inscrições: 10/10/2026 a 04/11/2026"*

To keep your calendar clean with clear alerts on the dates that truly matter, the generator splits the period into **two independent events**:
1. **`[CGU] Início das inscrições`** on 10/10/2026 at 10:00 (all day or exam board time).
2. **`[CGU] Fim das inscrições`** on 04/11/2026 with a description warning that it is the final day.

---

## 2. Visual Naming Standard

Following the style of your "Concursos" calendar:
- Concise, direct titles with the agency acronym in brackets:
  - `[CGU] Início das inscrições`
  - `[CGU] Consulta aos locais de provas`
  - `[CGU] Aplicação das provas objetivas e discursiva`
  - `[CGU] Recursos contra prova objetiva`
- **Formatted Descriptions**:
  - Spaced paragraphs with double line breaks.
  - Official exam board page link right at the top.
  - Literal text extracted from the notice for quick reference.

---

## 3. Usage Options

### Option A: Quick Table Shortcuts (1-Click)
In the **Google Agenda** column of the schedule table:
- **`[Início]`** and **`[Fim]`** (or **`[+ Adicionar]`**) buttons:
  - Directly open the Google Calendar web creation screen (`calendar.google.com/calendar/render?action=TEMPLATE...`) with title, dates, links, and details pre-filled.

### Option B: Full Export as `.ics` File
In the sidebar of the `crono` sub-tab:
- Click **`📅 Exportar (.ics Google)`**.
- A standardized RFC-5545 file is downloaded containing all exam events.
- In Google Calendar, go to **Settings > Import & Export**, select your "Concursos" calendar, and upload the file. All deadlines will appear organized instantaneously.

---

## 4. Automatic WhatsApp Alerts (CallMeBot)

The system has a smart bot that monitors schedule deadlines daily at **07:30 AM** (and on demand via the **`📲 Testar Alertas no WhatsApp`** button):
- **Notification Triggers**:
  - `🚨 Vence Hoje!`: Point-in-time stages due on the current day.
  - `🚨 Último dia Hoje!` / `🟢 Começa Hoje!`: Periods ending or starting on the same day.
  - `⏳ Encerra Amanhã` / `⏳ Prazo Amanhã`: 24-hour advance notice so you don't miss critical deadlines (GRU payment, registration closing, appeals, etc.).
- **Segmentation by Candidate**:
  - Respects the exam's candidate field (*Paulo*, *Kamila*, or *Ambos*).
- **Direct Links in Message**:
  - Sends the links configured in `APP_LOCAL_URL` and `APP_PUBLIC_URL` in `.env` for quick access.
- **Duplicate Prevention (Idempotency)**:
  - Records sent alerts in the `cronograma_alert_history` SQLite table, ensuring you never receive the same alert twice on the same day.
