🌐 **Language / Idioma:** **English** | [Português (PT-BR)](limpeza_processed_urls.pt-BR.md)

# 🧹 Processed URLs Cleanup Guide (`processed_urls`)

This guide explains the purpose of the `processed_urls` table in SQLite (`results.db`) and documents the equivalent commands to clear this cache both in the **Docker environment (container)** and **locally**.

---

## 📌 What is the `processed_urls` table for?

During official gazette scans (DOM-CG, DOE-MS, DOU, AMEMS, Diário da Justiça, etc.), each edition or document URL already downloaded and analyzed for a given name is recorded in `processed_urls`.

* **Goal:** Avoid repeated downloads and optimize time and resources.
* **When to clear:** If you need to force the bot to **re-read all official gazettes from the beginning**, simply truncate/clear this table. Already-found occurrences (`occurrences`) will remain preserved.

---

## 🐳 1. Running in Docker (When the application is running)

> **⚠️ Attention:** To run commands inside the container, make sure the application is started (e.g., via `./00-iniciar.sh` on your machine or server). If the container is stopped, use the **Local (Host)** option described in section 2 or the disposable `docker run` command.

### Option A: With the container already running (`verifica-diarios-app`)
```bash
docker exec -it verifica-diarios-app python3 -c "import sqlite3; conn = sqlite3.connect('data/results.db'); conn.cursor().execute('DELETE FROM processed_urls'); conn.commit(); print('✅ processed_urls limpo com sucesso no container!'); conn.close()"
```

### Option B: With the container stopped (using docker compose run)
If the application is down, you can run the command without starting the web server:
```bash
docker compose run --rm app python3 -c "from src.database.db import get_connection; conn = get_connection(); conn.cursor().execute('DELETE FROM processed_urls'); conn.commit(); print('✅ processed_urls limpo com sucesso!'); conn.close()"
```

---

## 🖥️ 2. Running Locally on the Host (Faster and Direct)

Since the SQLite database is persisted directly in the local `./data/results.db` file on your machine, **you do not need Docker** to clear this table. You can run it directly in your terminal:

### A. Clear all processed URLs (Read Reset)
```bash
python3 -c "from src.database.db import get_connection; conn = get_connection(); conn.cursor().execute('DELETE FROM processed_urls'); conn.commit(); print('✅ processed_urls limpo com sucesso!'); conn.close()"
```

### B. Query how many URLs are registered
```bash
python3 -c "from src.database.db import get_connection; conn = get_connection(); print('Total registrado:', conn.cursor().execute('SELECT COUNT(*) FROM processed_urls').fetchone()[0]); conn.close()"
```

---

## ☁️ 3. On Mini PC / Homelab (Remote Server)

If the stack is running on the Mini PC server (Dockge/Homelab):

### A. Query how many URLs are registered on the server
```bash
ssh "${HOMELAB_USER}@${HOMELAB_HOST}" "docker exec verifica-diarios-app python3 -c \"import sqlite3; conn = sqlite3.connect('data/results.db'); print('Total registrado no servidor:', conn.cursor().execute('SELECT COUNT(*) FROM processed_urls').fetchone()[0]); conn.close()\""
```

### B. Clear all processed URLs on the server (Read Reset)
```bash
ssh "${HOMELAB_USER}@${HOMELAB_HOST}" "docker exec verifica-diarios-app python3 -c \"import sqlite3; conn = sqlite3.connect('data/results.db'); conn.cursor().execute('DELETE FROM processed_urls'); conn.commit(); print('✅ processed_urls limpo no servidor!'); conn.close()\""
```
