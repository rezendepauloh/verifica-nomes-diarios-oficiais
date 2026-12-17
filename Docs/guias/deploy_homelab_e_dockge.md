🌐 **Language / Idioma:** **English** | [Português (PT-BR)](deploy_homelab_e_dockge.pt-BR.md)

# 🚀 Homelab / Mini PC Deploy Guide (Dockge)

This guide documents the automated deployment flow of **Official Gazettes Name Monitor & Exam Notices Hub** on the Mini PC homelab (`<HOMELAB_HOST>`) managed by Dockge/docker-compose.

---

## 🔑 Passwordless SSH Authentication

The deployment is designed to run end-to-end without any interactive password prompt and with **Fail-Closed** validation (aborts if required variables are missing in `.env`). Two pillars are used for this:

1. **Ed25519 SSH Key**:
   - Public/private key configured at `~/.ssh/id_ed25519`.
   - The [`00-iniciar.sh`](../../00-iniciar.sh) script automatically injects:
     ```bash
     -o BatchMode=yes -o PreferredAuthentications=publickey -i ~/.ssh/id_ed25519
     ```
     preventing SSH from prompting for an interactive password if authentication fails.

2. **Docker Permissions on Server (`<HOMELAB_USER>`)**:
   - The user configured in `HOMELAB_USER` on the remote server belongs to the `docker` group (`usermod -aG docker <HOMELAB_USER>`), allowing `docker compose` to be invoked without requiring `sudo` elevation or superuser passwords.

---

## ⚙️ Deploy Environment Variables (`.env`)

In the local project's `.env` file (with `chmod 600` permissions):

```env
# DEPLOY ON HOMELAB / MINI PC (DOCKGE) — Required (Fail-Closed)
HOMELAB_HOST=<SEU_IP_HOMELAB>
HOMELAB_USER=<SEU_USUARIO_SSH>
HOMELAB_PORT=22
HOMELAB_DEST_DIR=/caminho/absoluto/no/servidor/verifica-nomes-diarios-oficiais
HOMELAB_SSH_KEY=~/.ssh/id_ed25519
HOMELAB_PORT_APP=8093
```

---

## 🚀 How to Run the Deploy

1. Open the interactive launcher in the terminal:
   ```bash
   ./00-iniciar.sh
   ```
2. Choose the option corresponding to the Homelab / Mini PC deploy.
3. The pipeline executes 5 steps transparently:
   - **[1/5]** Server connectivity test (`ping`);
   - **[2/5]** Ensuring remote persistence directories (`data`, `logs`, `uploads`) with restricted permissions (`chmod 700`);
   - **[3/5]** Incremental source code synchronization via `rsync` over the authenticated SSH tunnel;
   - **[4/5]** Secure transfer (`mktemp` with `umask 077` and `chmod 600`) of production variables (`.env`) and the official compose stack (`docker-compose.server.yml`);
   - **[5/5]** Building and restarting containers via `docker compose up -d --build app`.

---

## 🌐 Homelab Access URLs

- **Local HTTPS Domain (via Reverse Proxy):** Defined in `APP_LOCAL_URL` in `.env`
- **Safe Local Host Bind:** `127.0.0.1:${PORT}:${PORT}` (exposed externally only via reverse proxy on `homelab_network`)
- **Dockge Panel:** `http://<HOMELAB_HOST>:5001`
- **Nginx Proxy Manager:** `http://<HOMELAB_HOST>:81`

---

## 🔌 Docker Network Integration (`homelab_network`)

For **Nginx Proxy Manager** (OpenResty) to resolve and forward requests directly to the `verifica-diarios-app` container without a **502 Bad Gateway** error, the server stack connects to the external `homelab_network` in [`docker-compose.server.yml`](../../docker-compose.server.yml):

```yaml
networks:
  default:
    name: homelab_network
    external: true
```

This way, the NPM reverse proxy communicates directly via the internal hostname `verifica-diarios-app:8093`.
