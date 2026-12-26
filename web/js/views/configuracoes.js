import { apiRequest } from "../api.js";

const cfgState = {
  subtab: "nomes",
  data: null,
  historyPage: 1,
  historyPerPage: 10,
  alertsPage: 1,
  alertsPerPage: 10,
};

function escapeHtml(val) {
  return String(val ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatBrDate(val) {
  const s = String(val ?? "").trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return s || "-";
}

function showToast(message) {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function getOrCreateConfigModal() {
  let overlay = document.getElementById("cfg-modal-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "cfg-modal-overlay";
    overlay.className = "modal-overlay hidden";
    document.body.appendChild(overlay);
  }
  return overlay;
}

function openNameModal(editing, refresh) {
  const overlay = getOrCreateConfigModal();
  overlay.innerHTML = `
    <div class="modal-card modal-card-md" role="dialog" aria-modal="true" aria-label="Gestão de Nome Monitorado">
      <div class="modal-header">
        <h3>${editing ? `✏️ Editar Nome: ${escapeHtml(editing.name)}` : "➕ Novo Nome Monitorado"}</h3>
        <button class="icon-btn" id="cfg-modal-close" aria-label="Fechar">✕</button>
      </div>
      <form id="form-modal-name" style="margin-top:1rem;">
        <div class="form-grid-2">
          <label><span class="muted">Nome Completo *</span><input class="input-select" name="name" required value="${escapeHtml(editing?.name || "")}" placeholder="Ex: Nome Completo" /></label>
          <label><span class="muted">WhatsApp (com DDD)</span><input class="input-select" name="phone" value="${escapeHtml(editing?.phone || "")}" placeholder="(67) 99999-0000" /></label>
          <label><span class="muted">API Key CallMeBot ${editing?.has_apikey ? "(configurada)" : ""}</span><input class="input-select" name="apikey" type="password" placeholder="${editing?.has_apikey ? "Deixe vazio para manter" : "Ex: 1234567"}" /></label>
          <label><span class="muted">Status</span>
            <select class="input-select" name="active">
              <option value="true" ${!editing || editing.active ? "selected" : ""}>Ativo</option>
              <option value="false" ${editing && !editing.active ? "selected" : ""}>Inativo</option>
            </select>
          </label>
        </div>
        <div class="modal-footer">
          <button type="button" id="btn-modal-test-wa" class="btn">📲 Testar WhatsApp</button>
          <button type="button" id="cfg-modal-cancel" class="btn btn-ghost">Cancelar</button>
          <button type="submit" class="btn btn-primary">${editing ? "💾 Atualizar" : "➕ Cadastrar"}</button>
        </div>
      </form>
    </div>
  `;

  const close = () => overlay.classList.add("hidden");
  overlay.classList.remove("hidden");
  overlay.querySelector("#cfg-modal-close").addEventListener("click", close);
  overlay.querySelector("#cfg-modal-cancel").addEventListener("click", close);
  overlay.onclick = (e) => { if (e.target === overlay) close(); };

  overlay.querySelector("#btn-modal-test-wa").addEventListener("click", async () => {
    const fd = new FormData(overlay.querySelector("#form-modal-name"));
    try {
      const res = await apiRequest("/api/config/names/test-whatsapp", {
        method: "POST",
        body: JSON.stringify({
          name_id: editing?.id ?? null,
          name: String(fd.get("name") || "Teste"),
          phone: String(fd.get("phone") || ""),
          apikey: String(fd.get("apikey") || ""),
        }),
      });
      showToast(res.ok ? "✅ Mensagem de teste enviada!" : `❌ ${res.message}`);
    } catch (err) {
      showToast(`Erro no teste: ${err.message}`);
    }
  });

  overlay.querySelector("#form-modal-name").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      name: String(fd.get("name") || "").trim(),
      phone: String(fd.get("phone") || "").trim(),
      callmebot_apikey: String(fd.get("apikey") || "").trim(),
      active: fd.get("active") === "true",
    };
    try {
      if (editing) {
        await apiRequest(`/api/config/names/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("✅ Nome atualizado!");
      } else {
        await apiRequest("/api/config/names", { method: "POST", body: JSON.stringify(payload) });
        showToast("✅ Nome cadastrado!");
      }
      close();
      await refresh();
    } catch (err) {
      showToast(`❌ Erro: ${err.message}`);
    }
  });
}

function openSourceModal(editing, refresh) {
  const overlay = getOrCreateConfigModal();
  overlay.innerHTML = `
    <div class="modal-card modal-card-md" role="dialog" aria-modal="true" aria-label="Gestão de Fonte Oficial">
      <div class="modal-header">
        <h3>${editing ? `✏️ Editar Fonte: ${escapeHtml(editing.name)}` : "➕ Nova Fonte Oficial"}</h3>
        <button class="icon-btn" id="cfg-modal-close" aria-label="Fechar">✕</button>
      </div>
      <form id="form-modal-source" style="margin-top:1rem;">
        <div class="form-grid-2">
          <label><span class="muted">Slug *</span><input class="input-select" name="slug" required value="${escapeHtml(editing?.slug || "")}" placeholder="dom_cg" /></label>
          <label><span class="muted">Nome *</span><input class="input-select" name="name" required value="${escapeHtml(editing?.name || "")}" placeholder="DOM-CG" /></label>
          <label class="form-span-full"><span class="muted">URL *</span><input class="input-select" name="url" required value="${escapeHtml(editing?.url || "")}" placeholder="https://..." /></label>
          <label><span class="muted">Status</span>
            <select class="input-select" name="active">
              <option value="true" ${!editing || editing.active ? "selected" : ""}>Ativa</option>
              <option value="false" ${editing && !editing.active ? "selected" : ""}>Inativa</option>
            </select>
          </label>
          <label><span class="muted">Descrição</span><input class="input-select" name="description" value="${escapeHtml(editing?.description || "")}" /></label>
        </div>
        <div class="modal-footer">
          <button type="button" id="cfg-modal-cancel" class="btn btn-ghost">Cancelar</button>
          <button type="submit" class="btn btn-primary">${editing ? "💾 Atualizar" : "➕ Cadastrar"}</button>
        </div>
      </form>
    </div>
  `;

  const close = () => overlay.classList.add("hidden");
  overlay.classList.remove("hidden");
  overlay.querySelector("#cfg-modal-close").addEventListener("click", close);
  overlay.querySelector("#cfg-modal-cancel").addEventListener("click", close);
  overlay.onclick = (e) => { if (e.target === overlay) close(); };

  overlay.querySelector("#form-modal-source").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      slug: String(fd.get("slug") || "").trim(),
      name: String(fd.get("name") || "").trim(),
      url: String(fd.get("url") || "").trim(),
      description: String(fd.get("description") || "").trim(),
      active: fd.get("active") === "true",
    };
    try {
      if (editing) {
        await apiRequest(`/api/config/sources/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("✅ Fonte atualizada!");
      } else {
        await apiRequest("/api/config/sources", { method: "POST", body: JSON.stringify(payload) });
        showToast("✅ Fonte cadastrada!");
      }
      close();
      await refresh();
    } catch (err) {
      showToast(`❌ Erro: ${err.message}`);
    }
  });
}

async function loadOverview() {
  cfgState.data = await apiRequest("/api/config/overview");
}

export async function mountConfiguracoesView(mainEl, sidebarEl, initialSubtab = null) {
  if (initialSubtab && ["nomes", "fontes", "agendamento", "alertas", "backup"].includes(initialSubtab)) {
    cfgState.subtab = initialSubtab;
  }
  sidebarEl.innerHTML = `
    <div class="sidebar-section">
      <h3>⚙️ Configurações</h3>
      <p class="muted">Gerencie nomes monitorados, fontes oficiais, horários automáticos e alertas de concursos.</p>
    </div>
  `;

  mainEl.innerHTML = `<div class="card"><p class="muted">Carregando configurações...</p></div>`;
  try {
    await loadOverview();
  } catch (err) {
    mainEl.innerHTML = `<div class="card"><h2>Erro ao carregar Configurações</h2><p class="error-text">${escapeHtml(err.message)}</p></div>`;
    return;
  }

  renderConfig(mainEl, sidebarEl);
}

function renderConfig(mainEl, sidebarEl) {
  const d = cfgState.data;
  const subtabs = [
    ["nomes", `👥 Nomes (${d.names.length})`],
    ["fontes", `🌐 Fontes (${d.sources.length})`],
    ["agendamento", "⏰ Agendamento"],
    ["alertas", `📅 Alertas (${d.alert_history.length})`],
    ["backup", "💾 Sincronização"],
  ];

  let bodyHtml = "";
  if (cfgState.subtab === "nomes") bodyHtml = renderNamesSubtab(d.names);
  else if (cfgState.subtab === "fontes") bodyHtml = renderSourcesSubtab(d.sources);
  else if (cfgState.subtab === "agendamento") bodyHtml = renderScheduleSubtab(d.schedule, d.scan_history);
  else if (cfgState.subtab === "alertas") bodyHtml = renderAlertsSubtab(d.alert_history);
  else bodyHtml = renderBackupSubtab(d);

  mainEl.innerHTML = `
    <section class="card">
      <div class="subtabs">
        ${subtabs.map(([slug, label]) => `
          <button class="subtab-btn ${cfgState.subtab === slug ? "active" : ""}" data-subtab="${slug}">${label}</button>
        `).join("")}
      </div>
      ${bodyHtml}
    </section>
  `;

  mainEl.querySelectorAll(".subtab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      cfgState.subtab = btn.dataset.subtab;
      const params = new URLSearchParams(window.location.search);
      params.set("aba", "configuracoes");
      params.set("subtab", cfgState.subtab);
      window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
      renderConfig(mainEl, sidebarEl);
    });
  });

  bindSubtabEvents(mainEl, sidebarEl);
}

function renderNamesSubtab(names) {
  return `
    <div class="actions-row actions-row-between">
      <h3 style="margin:0;">👥 Nomes Monitorados</h3>
      <button id="btn-new-name" class="btn btn-primary">➕ Novo Nome</button>
    </div>

    <div class="table-wrap has-cards">
      <table class="data-table responsive-cards">
        <thead><tr><th>Nome</th><th>Telefone</th><th>CallMeBot</th><th>Status</th><th>Ações</th></tr></thead>
        <tbody>
          ${names.map((n) => `
            <tr>
              <td class="cell-card-title" data-label="Nome"><strong>${escapeHtml(n.name)}</strong></td>
              <td data-label="Telefone">${escapeHtml(n.phone || "-")}</td>
              <td data-label="CallMeBot">${n.has_apikey ? "✓ Configurada" : "—"}</td>
              <td data-label="Status"><span class="pill ${n.active ? "pill-ok" : "pill-warn"}">${n.active ? "Ativo" : "Inativo"}</span></td>
              <td class="cell-card-actions" data-label="Ações">
                <div class="actions-row actions-row-tight">
                  <button class="btn" data-edit-name="${n.id}">✏️ Editar</button>
                  <button class="btn btn-ghost" data-del-name="${n.id}" title="Excluir" aria-label="Excluir">🗑️</button>
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderSourcesSubtab(sources) {
  return `
    <div class="actions-row actions-row-between">
      <h3 style="margin:0;">🌐 Fontes &amp; Diários Oficiais</h3>
      <button id="btn-new-source" class="btn btn-primary">➕ Nova Fonte</button>
    </div>

    <div class="table-wrap has-cards">
      <table class="data-table responsive-cards">
        <thead><tr><th>Nome</th><th>Slug</th><th>Scraper</th><th>Status</th><th>Ações</th></tr></thead>
        <tbody>
          ${sources.map((s) => `
            <tr>
              <td class="cell-card-title" data-label="Nome"><strong>${escapeHtml(s.name)}</strong></td>
              <td data-label="Slug"><code>${escapeHtml(s.slug)}</code></td>
              <td data-label="Scraper">${s.implemented ? "✓ Ativo" : "❌ Sem Scraper"}</td>
              <td data-label="Status"><span class="pill ${s.active ? "pill-ok" : "pill-warn"}">${s.active ? "Ativa" : "Inativa"}</span></td>
              <td class="cell-card-actions" data-label="Ações">
                <div class="actions-row actions-row-tight">
                  <button class="btn" data-edit-source="${s.id}">✏️ Editar</button>
                  <button class="btn btn-ghost" data-del-source="${s.id}" title="Excluir" aria-label="Excluir">🗑️</button>
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderScheduleSubtab(sched, history) {
  const dayEntries = Object.entries(sched.day_labels || {
    mon: "Segunda-feira", tue: "Terça-feira", wed: "Quarta-feira",
    thu: "Quinta-feira", fri: "Sexta-feira", sat: "Sábado", sun: "Domingo",
  });
  const times = sched.times || [];
  const freqLabel = times.length ? `${times.length}x ao dia (${times.join(", ")})` : "Nenhum horário";
  const lastRun = sched.last_run_at && sched.last_run_at !== "-"
    ? sched.last_run_at
    : (history[0]?.executed_at || "-");

  const totalHist = history.length;
  const totalHistPages = Math.max(1, Math.ceil(totalHist / cfgState.historyPerPage));
  if (cfgState.historyPage > totalHistPages) cfgState.historyPage = totalHistPages;
  const histStart = (cfgState.historyPage - 1) * cfgState.historyPerPage;
  const histSlice = history.slice(histStart, histStart + cfgState.historyPerPage);

  return `
    <div style="margin-bottom:1.25rem;">
      <h3 style="margin:0 0 0.25rem;">⏰ Agendamento Automático de Varreduras</h3>
      <p class="muted" style="margin:0;">Programe os dias da semana e os horários em que o sistema deve coletar os diários e editais em segundo plano de forma autônoma.</p>
    </div>

    <div class="kpi-grid-4">
      <div class="metric-card ${sched.enabled ? "kpi-active" : ""}" style="border-top-color:${sched.enabled ? "#22c55e" : "#9ca3af"}">
        <span class="metric-label">STATUS DO AGENDADOR</span>
        <strong class="kpi-value-sm">${sched.enabled ? "🟢 Ativo (Background)" : "⏸️ Pausado"}</strong>
      </div>
      <div class="metric-card" style="border-top-color:#3b82f6">
        <span class="metric-label">FREQUÊNCIA CONFIGURADA</span>
        <strong class="kpi-value-sm">${escapeHtml(freqLabel)}</strong>
      </div>
      <div class="metric-card" style="border-top-color:#f59e0b">
        <span class="metric-label">PRÓXIMA VARREDURA PREVISTA</span>
        <strong class="kpi-value-sm"><code>${escapeHtml(sched.next_run_at || "-")}</code></strong>
      </div>
      <div class="metric-card" style="border-top-color:#8b5cf6">
        <span class="metric-label">ÚLTIMA EXECUÇÃO</span>
        <strong class="kpi-value-sm"><code>${escapeHtml(lastRun)}</code></strong>
      </div>
    </div>

    <div class="sched-grid">
      <div class="sched-box">
        <h4 style="margin:0 0 0.9rem;">⚙️ Configurar Parâmetros de Disparo</h4>
        <form id="form-schedule">
          <label class="check-item" style="margin-bottom:1rem;">
            <input type="checkbox" name="enabled" ${sched.enabled ? "checked" : ""} />
            <strong>Ativar Agendamento Automático de Varreduras</strong>
          </label>

          <div style="margin-bottom:1rem;">
            <div class="muted" style="margin-bottom:0.45rem; font-size:0.85rem;">📅 Dias da Semana Permitidos:</div>
            <div class="day-chips">
              ${dayEntries.map(([code, label]) => `
                <label class="day-chip">
                  <input type="checkbox" name="days" value="${escapeHtml(code)}" ${sched.days_of_week.includes(code) ? "checked" : ""} />
                  <span>${escapeHtml(label)}</span>
                </label>
              `).join("")}
            </div>
          </div>

          <label style="display:block; margin-bottom:1rem;">
            <span class="muted" style="font-size:0.85rem;">🕒 Horários de Varredura (24h, separados por vírgula — ex: <code>08:00, 13:00, 18:00</code>)</span>
            <input class="input-select" style="margin-top:0.35rem;" name="times" value="${escapeHtml(times.join(", "))}" />
          </label>

          <button type="submit" class="btn btn-primary full-width">💾 Salvar Agendamento</button>
        </form>
      </div>

      <div class="sched-box">
        <h4 style="margin:0 0 0.9rem;">⚡ Ações Rápidas &amp; Teste</h4>
        <div class="info-callout">
          <strong>💡 Como Funciona:</strong>
          <ul>
            <li>O motor de agendamento monitora os horários no relógio interno do container.</li>
            <li>Não trava a interface web — você pode navegar normalmente.</li>
            <li>Se já houver uma varredura em execução, evita disparos duplicados.</li>
          </ul>
        </div>
        <button id="btn-sched-run-now" class="btn full-width" style="margin-top:0.9rem;">🚀 Disparar Teste Imediato Agora</button>
      </div>
    </div>

    <div class="actions-row" style="justify-content:space-between; margin-top:1.5rem;">
      <h4 style="margin:0;">📜 Histórico de Execuções do Agendador (Cron)</h4>
      <button id="btn-refresh-history" class="btn">🔄 Atualizar Histórico</button>
    </div>
    <p class="table-wrap-scroll-hint">↔ Deslize horizontalmente para ver todas as colunas.</p>
    <div class="table-wrap">
      <table class="data-table history-table">
        <thead><tr><th>Horário</th><th>Tipo de Disparo</th><th>Novos Registros</th><th>Status</th><th>Detalhes da Execução</th></tr></thead>
        <tbody>
          ${histSlice.length ? histSlice.map((h) => `
            <tr>
              <td><code>${escapeHtml(h.executed_at)}</code></td>
              <td>${escapeHtml(h.trigger_type)}</td>
              <td>${h.new_records ? `<strong>${escapeHtml(h.new_records)}</strong>` : `<span class="muted">0 (Nenhum)</span>`}</td>
              <td><span class="pill ${h.success ? "pill-ok" : "pill-warn"}">${h.success ? "✅ Sucesso" : "❌ Erro"}</span></td>
              <td>${escapeHtml(h.details || "-")}</td>
            </tr>
          `).join("") : `<tr><td colspan="5" class="muted">Nenhuma varredura registrada.</td></tr>`}
        </tbody>
      </table>
    </div>
    ${totalHist > 0 ? `
      <div class="pagination-bar">
        <span class="muted">Exibindo <strong>${histStart + 1}</strong> até <strong>${Math.min(histStart + cfgState.historyPerPage, totalHist)}</strong> de <strong>${totalHist}</strong> registros • Página ${cfgState.historyPage} de ${totalHistPages}</span>
        <div class="pagination-btns">
          <button class="btn" id="hist-pg-prev" ${cfgState.historyPage <= 1 ? "disabled" : ""}>← Anterior</button>
          <button class="btn" id="hist-pg-next" ${cfgState.historyPage >= totalHistPages ? "disabled" : ""}>Próxima →</button>
        </div>
      </div>
    ` : ""}
  `;
}

function renderAlertsSubtab(alerts) {
  const total = alerts.length;
  const hoje = alerts.filter((a) => String(a.tipo_alerta || "").toLowerCase().includes("hoje")).length;
  const amanha = alerts.filter((a) => String(a.tipo_alerta || "").toLowerCase().includes("amanh")).length;
  const manual = total - hoje - amanha;

  const totalPages = Math.max(1, Math.ceil(total / cfgState.alertsPerPage));
  if (cfgState.alertsPage > totalPages) cfgState.alertsPage = totalPages;
  const start = (cfgState.alertsPage - 1) * cfgState.alertsPerPage;
  const slice = alerts.slice(start, start + cfgState.alertsPerPage);

  return `
    <div style="margin-bottom:1.1rem;">
      <h3 style="margin:0 0 0.25rem;">📅 Alertas de Concursos &amp; Prazos (WhatsApp)</h3>
      <p class="muted" style="margin:0;">Acompanhe o histórico de lembretes e avisos de prazos de editais enviados aos candidatos via CallMeBot.</p>
    </div>

    <div class="sched-grid" style="margin-bottom:1.25rem;">
      <div class="info-callout" style="margin:0;">
        <strong>💡 Rotina Autônoma de Prazos:</strong>
        <ul>
          <li>O sistema executa diariamente às <strong>07:30</strong> no container.</li>
          <li>Identifica etapas de editais ativos que <strong>vencem hoje</strong> ou <strong>encerram amanhã</strong>.</li>
          <li>Notifica cada candidato no WhatsApp com links de acesso direto.</li>
        </ul>
      </div>
      <div class="sched-box" style="display:flex; flex-direction:column; justify-content:center;">
        <h4 style="margin:0 0 0.75rem;">⚡ Ações Imediatas</h4>
        <div class="actions-row" style="margin:0;">
          <button id="btn-alerts-check" class="btn btn-primary" style="flex:1;">🚀 Verificar Hoje</button>
          <button id="btn-alerts-test" class="btn" style="flex:1;">📲 Teste de Alerta</button>
        </div>
      </div>
    </div>

    <div class="kpi-grid-4">
      <div class="metric-card" style="border-top-color:#3b82f6">
        <span class="metric-label">TOTAL DE ALERTAS ENVIADOS</span>
        <strong class="metric-value">${total.toLocaleString("pt-BR")}</strong>
      </div>
      <div class="metric-card" style="border-top-color:#ef4444">
        <span class="metric-label">ALERTAS DE VENCIMENTO HOJE</span>
        <strong class="metric-value">${hoje.toLocaleString("pt-BR")}</strong>
      </div>
      <div class="metric-card" style="border-top-color:#f59e0b">
        <span class="metric-label">LEMBRETES (AMANHÃ)</span>
        <strong class="metric-value">${amanha.toLocaleString("pt-BR")}</strong>
      </div>
      <div class="metric-card" style="border-top-color:#8b5cf6">
        <span class="metric-label">DISPAROS DE TESTE / MANUAL</span>
        <strong class="metric-value">${manual.toLocaleString("pt-BR")}</strong>
      </div>
    </div>

    <div class="actions-row" style="justify-content:space-between; margin-top:1.25rem;">
      <h4 style="margin:0;">📜 Registro de Notificações Enviadas</h4>
      <button id="btn-refresh-alerts" class="btn">🔄 Atualizar Registros</button>
    </div>

    <p class="table-wrap-scroll-hint">↔ Deslize horizontalmente para ver todas as colunas.</p>
    <div class="table-wrap">
      <table class="data-table history-table">
        <thead>
          <tr>
            <th>Horário do Envio</th>
            <th>Concurso</th>
            <th>Cargo</th>
            <th>Candidato(a)</th>
            <th>Etapa / Atividade</th>
            <th>Prazo / Data</th>
            <th>Tipo de Alerta</th>
            <th>Destinatário</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${slice.length ? slice.map((a) => `
            <tr>
              <td><code>${escapeHtml(a.enviado_em)}</code></td>
              <td><strong>${escapeHtml(a.edital_titulo || `#${a.edital_id}`)}</strong></td>
              <td>${escapeHtml(a.edital_cargo || "-")}</td>
              <td>${escapeHtml(a.edital_interessado || "-")}</td>
              <td>${escapeHtml(a.evento)}</td>
              <td><code>${escapeHtml(formatBrDate(a.data_evento))}</code></td>
              <td><span class="pill pill-warn">${escapeHtml(a.tipo_alerta)}</span></td>
              <td><code>${escapeHtml(a.phone || "-")}</code></td>
              <td><span class="pill pill-ok">✅ Entregue</span></td>
            </tr>
          `).join("") : `<tr><td colspan="9" class="muted">Nenhum alerta enviado até o momento.</td></tr>`}
        </tbody>
      </table>
    </div>
    ${total > 0 ? `
      <div class="pagination-bar">
        <span class="muted">Exibindo <strong>${start + 1}</strong> até <strong>${Math.min(start + cfgState.alertsPerPage, total)}</strong> de <strong>${total}</strong> registros • Página ${cfgState.alertsPage} de ${totalPages}</span>
        <div class="pagination-btns">
          <button class="btn" id="alerts-pg-prev" ${cfgState.alertsPage <= 1 ? "disabled" : ""}>← Anterior</button>
          <button class="btn" id="alerts-pg-next" ${cfgState.alertsPage >= totalPages ? "disabled" : ""}>Próxima →</button>
        </div>
      </div>
    ` : ""}
  `;
}

function renderBackupSubtab(d) {
  const totalNames = (d.names || []).length;
  const totalSources = (d.sources || []).length;
  return `
    <div style="margin-bottom:1.25rem;">
      <h3 style="margin:0 0 0.25rem;">💾 Sincronização &amp; Migração de Dados</h3>
      <p class="muted" style="margin:0;">Ferramentas de sincronização com o arquivo <code>.env</code> e persistência do banco relacional.</p>
    </div>

    <div class="sched-grid sched-grid-equal">
      <div class="sched-box">
        <h4 style="margin:0 0 0.5rem;">🔄 Reimportar Definições do <code>.env</code></h4>
        <p class="muted" style="margin:0 0 1rem;">Recarrega os nomes de <code>MONITOR_NAMES</code> e as URLs padrões existentes no arquivo <code>.env</code> para o banco SQLite.</p>
        <button id="btn-seed-env" class="btn full-width">Reimportar do .env Agora</button>
      </div>

      <div class="sched-box">
        <h4 style="margin:0 0 0.5rem;">📊 Status da Persistência</h4>
        <p class="muted" style="margin:0 0 1rem;">Banco de dados SQLite ativo: <code>data/results.db</code>.</p>
        <div class="metrics-grid-2">
          <div class="metric-card" style="border-top-color:#3b82f6">
            <span class="metric-label">TOTAL DE NOMES CADASTRADOS</span>
            <strong class="metric-value">${totalNames.toLocaleString("pt-BR")}</strong>
          </div>
          <div class="metric-card" style="border-top-color:#10b981">
            <span class="metric-label">TOTAL DE FONTES CADASTRADAS</span>
            <strong class="metric-value">${totalSources.toLocaleString("pt-BR")}</strong>
          </div>
        </div>
      </div>
    </div>
  `;
}

function bindSubtabEvents(mainEl, sidebarEl) {
  const refresh = async () => {
    await loadOverview();
    renderConfig(mainEl, sidebarEl);
  };

  mainEl.querySelector("#btn-new-name")?.addEventListener("click", () => openNameModal(null, refresh));

  mainEl.querySelectorAll("[data-edit-name]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = cfgState.data.names.find((n) => n.id === Number(btn.dataset.editName));
      if (item) openNameModal(item, refresh);
    });
  });

  mainEl.querySelectorAll("[data-del-name]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Deseja realmente excluir este nome monitorado?")) return;
      await apiRequest(`/api/config/names/${btn.dataset.delName}`, { method: "DELETE" });
      showToast("Nome excluído.");
      await refresh();
    });
  });

  mainEl.querySelector("#btn-new-source")?.addEventListener("click", () => openSourceModal(null, refresh));

  mainEl.querySelectorAll("[data-edit-source]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = cfgState.data.sources.find((s) => s.id === Number(btn.dataset.editSource));
      if (item) openSourceModal(item, refresh);
    });
  });

  mainEl.querySelectorAll("[data-del-source]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Deseja realmente excluir esta fonte?")) return;
      await apiRequest(`/api/config/sources/${btn.dataset.delSource}`, { method: "DELETE" });
      showToast("Fonte excluída.");
      await refresh();
    });
  });

  mainEl.querySelector("#form-schedule")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const enabled = fd.get("enabled") === "on";
    const days_of_week = fd.getAll("days").map(String);
    const times = String(fd.get("times") || "").split(",").map((s) => s.trim()).filter(Boolean);
    try {
      const res = await apiRequest("/api/config/schedule", {
        method: "PUT",
        body: JSON.stringify({ enabled, days_of_week, times }),
      });
      showToast(`Agendamento salvo! Próxima execução: ${res.next_run_at}`);
      await refresh();
    } catch (err) {
      showToast(`Erro: ${err.message}`);
    }
  });

  mainEl.querySelector("#btn-sched-run-now")?.addEventListener("click", async () => {
    try {
      const activeNames = (cfgState.data?.names || []).filter((n) => n.active).map((n) => n.name);
      const selectedSources = {};
      for (const s of cfgState.data?.sources || []) selectedSources[s.slug] = Boolean(s.active);
      await apiRequest("/api/dashboard/scan", {
        method: "POST",
        body: JSON.stringify({ selected_sources: selectedSources, active_names: activeNames }),
      });
      showToast("🚀 Varredura disparada em segundo plano!");
    } catch (err) {
      showToast(`❌ ${err.message}`);
    }
  });

  mainEl.querySelector("#btn-refresh-history")?.addEventListener("click", async () => {
    cfgState.historyPage = 1;
    await refresh();
    showToast("Histórico atualizado.");
  });

  mainEl.querySelector("#hist-pg-prev")?.addEventListener("click", () => {
    if (cfgState.historyPage > 1) {
      cfgState.historyPage -= 1;
      renderConfig(mainEl, sidebarEl);
    }
  });

  mainEl.querySelector("#hist-pg-next")?.addEventListener("click", () => {
    const totalPages = Math.max(1, Math.ceil((cfgState.data?.scan_history?.length || 0) / cfgState.historyPerPage));
    if (cfgState.historyPage < totalPages) {
      cfgState.historyPage += 1;
      renderConfig(mainEl, sidebarEl);
    }
  });

  mainEl.querySelector("#btn-alerts-check")?.addEventListener("click", async () => {
    showToast("🚀 Verificando prazos de hoje e amanhã...");
    try {
      await apiRequest("/api/config/alerts/check?force_all=false", { method: "POST" });
      cfgState.alertsPage = 1;
      await refresh();
      showToast("✅ Verificação de alertas concluída!");
    } catch (err) {
      showToast(`❌ ${err.message}`);
    }
  });

  mainEl.querySelector("#btn-alerts-test")?.addEventListener("click", async () => {
    showToast("📲 Disparando alerta de teste...");
    try {
      await apiRequest("/api/config/alerts/check?force_all=true", { method: "POST" });
      cfgState.alertsPage = 1;
      await refresh();
      showToast("✅ Teste de alerta concluído!");
    } catch (err) {
      showToast(`❌ ${err.message}`);
    }
  });

  mainEl.querySelector("#btn-refresh-alerts")?.addEventListener("click", async () => {
    cfgState.alertsPage = 1;
    await refresh();
    showToast("Registros de alertas atualizados.");
  });

  mainEl.querySelector("#alerts-pg-prev")?.addEventListener("click", () => {
    if (cfgState.alertsPage > 1) {
      cfgState.alertsPage -= 1;
      renderConfig(mainEl, sidebarEl);
    }
  });

  mainEl.querySelector("#alerts-pg-next")?.addEventListener("click", () => {
    const totalPages = Math.max(1, Math.ceil((cfgState.data?.alert_history?.length || 0) / cfgState.alertsPerPage));
    if (cfgState.alertsPage < totalPages) {
      cfgState.alertsPage += 1;
      renderConfig(mainEl, sidebarEl);
    }
  });

  mainEl.querySelector("#btn-seed-env")?.addEventListener("click", async () => {
    await apiRequest("/api/config/seed-env", { method: "POST" });
    showToast("Configurações sincronizadas a partir do .env!");
    await refresh();
  });
}
