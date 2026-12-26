import { apiRequest } from "../api.js";

const dashState = {
  loaded: false,
  summary: null,
  subtab: "lista", // "lista" | "grafico"
  filters: {
    nome: "Todos",
    fonte: "Todas",
    mes: "Todos",
    status: "Pendente",
  },
  itemsPerPage: 20,
  page: 1,
  selectedNames: new Set(),
  selectedSources: {},
  scanRunning: false,
  scanLogs: "",
  logsOpen: false,
  scanPollTimer: null,
};

function escapeHtml(val) {
  return String(val ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function highlightNameInText(text, targetName) {
  const raw = String(text ?? "");
  const name = String(targetName ?? "").trim();
  if (!raw || !name) return escapeHtml(raw);

  // Matching accent-insensitive e case-insensitive seguro (escapa HTML antes de inserir <mark>)
  const stripAccents = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const normText = stripAccents(raw);
  const normName = stripAccents(name);
  if (!normName) return escapeHtml(raw);

  let out = "";
  let pos = 0;
  let idx = normText.indexOf(normName, pos);
  while (idx !== -1) {
    out += escapeHtml(raw.slice(pos, idx));
    out += `<mark class="highlight-name">${escapeHtml(raw.slice(idx, idx + name.length))}</mark>`;
    pos = idx + name.length;
    idx = normText.indexOf(normName, pos);
  }
  out += escapeHtml(raw.slice(pos));
  return out;
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString("pt-BR");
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

function getFilteredOccurrences() {
  const all = dashState.summary?.occurrences || [];
  return all.filter((item) => {
    if (dashState.filters.nome !== "Todos" && item.nome !== dashState.filters.nome) return false;
    if (dashState.filters.fonte !== "Todas" && item.fonte !== dashState.filters.fonte) return false;
    if (dashState.filters.mes !== "Todos" && item.mes_ano !== dashState.filters.mes) return false;
    if (dashState.filters.status !== "Todos" && item.status !== dashState.filters.status) return false;
    return true;
  });
}

function exportCsv(rows) {
  const headers = ["ID", "Nome", "Fonte", "Data da Busca", "Link", "Contexto", "Status", "Registrado em"];
  const lines = [headers.join(",")];
  for (const r of rows) {
    const vals = [r.id, r.nome, r.fonte, r.data_busca, r.link_highlight || r.link, r.contexto, r.status, r.registrado_em]
      .map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`);
    lines.push(vals.join(","));
  }
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ocorrencias_${new Date().toISOString().slice(0, 19).replaceAll(":", "-")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function openOccurrenceModal(item, rerender) {
  let overlay = document.getElementById("occ-modal-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "occ-modal-overlay";
    overlay.className = "modal-overlay";
    document.body.appendChild(overlay);
  }

  const nextStatus = item.status === "Pendente" ? "Lido" : "Pendente";
  overlay.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Detalhes da Ocorrência">
      <div class="modal-header">
        <h3>🔎 Detalhes da Ocorrência #${escapeHtml(item.id)}</h3>
        <button class="icon-btn" id="occ-modal-close" aria-label="Fechar">✕</button>
      </div>
      <div class="modal-body">
        <div class="detail-grid">
          <div><span class="muted">Nome:</span> <strong>${escapeHtml(item.nome)}</strong></div>
          <div><span class="muted">Fonte:</span> <strong>${escapeHtml(item.fonte)}</strong></div>
          <div><span class="muted">Data da Busca:</span> <strong>${escapeHtml(item.data_busca)}</strong></div>
          <div><span class="muted">Status:</span> <span class="pill ${item.status === "Pendente" ? "pill-warn" : "pill-ok"}">${escapeHtml(item.status)}</span></div>
        </div>
        <div class="detail-context">
          <span class="muted">Contexto / Trecho:</span>
          <pre>${highlightNameInText(item.contexto || "Sem trecho disponível.", item.nome)}</pre>
        </div>
      </div>
      <div class="modal-footer">
        ${item.link_highlight ? `<a class="btn btn-primary" href="${escapeHtml(item.link_highlight)}" target="_blank" rel="noopener noreferrer">🔗 Abrir Diário</a>` : ""}
        <button class="btn" id="occ-modal-toggle-status">Marcar como ${nextStatus}</button>
        <button class="btn btn-ghost" id="occ-modal-cancel">Fechar</button>
      </div>
    </div>
  `;

  overlay.classList.remove("hidden");
  const close = () => overlay.classList.add("hidden");
  overlay.querySelector("#occ-modal-close").addEventListener("click", close);
  overlay.querySelector("#occ-modal-cancel").addEventListener("click", close);
  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };

  overlay.querySelector("#occ-modal-toggle-status").addEventListener("click", async () => {
    try {
      await apiRequest("/api/dashboard/occurrences/status", {
        method: "PATCH",
        body: JSON.stringify({ ids: [item.id], status: nextStatus }),
      });
      item.status = nextStatus;
      recomputeMetrics();
      close();
      showToast(`Ocorrência #${item.id} marcada como ${nextStatus}.`);
      rerender();
    } catch (err) {
      showToast(`Erro ao atualizar status: ${err.message}`);
    }
  });
}

function recomputeMetrics() {
  const all = dashState.summary?.occurrences || [];
  const pendentes = all.filter((x) => x.status === "Pendente").length;
  dashState.summary.metrics = {
    total: all.length,
    pendentes,
    lidos: all.length - pendentes,
  };
}

function renderSidebar(sidebarEl, rerender) {
  const names = dashState.summary?.sidebar?.monitored_names || [];
  const sources = dashState.summary?.sidebar?.monitored_sources || [];

  sidebarEl.innerHTML = `
    <div class="sidebar-section">
      <h3>🔍 Filtros do Monitor</h3>
      <h4>👥 Nomes Ativos</h4>
      <div class="check-list" id="sb-names">
        ${names.length ? names.map((n) => `
          <label class="check-item">
            <input type="checkbox" data-name="${escapeHtml(n.name)}" ${dashState.selectedNames.has(n.name) ? "checked" : ""} />
            <span>${escapeHtml(n.name)}</span>
          </label>
        `).join("") : "<p class='muted'>Nenhum nome cadastrado.</p>"}
      </div>
    </div>

    <div class="sidebar-section">
      <h4>🔗 Fontes de Dados</h4>
      <div class="check-list" id="sb-sources">
        ${sources.length ? sources.map((s) => `
          <label class="check-item" title="Slug: ${escapeHtml(s.slug)}">
            <input type="checkbox" data-slug="${escapeHtml(s.slug)}" ${dashState.selectedSources[s.slug] ? "checked" : ""} />
            <span>${escapeHtml(s.label)} [${s.implemented ? "✓" : "❌"}]</span>
          </label>
        `).join("") : "<p class='muted'>Nenhuma fonte cadastrada.</p>"}
      </div>
    </div>

    <div class="sidebar-section">
      <h4>📄 Ocorrências por página</h4>
      <select id="sb-per-page" class="input-select">
        ${[10, 20, 50, 100, "Todos"].map((opt) => `
          <option value="${opt}" ${String(dashState.itemsPerPage) === String(opt) ? "selected" : ""}>${opt}</option>
        `).join("")}
      </select>
    </div>
  `;

  sidebarEl.querySelectorAll("#sb-names input").forEach((chk) => {
    chk.addEventListener("change", () => {
      if (chk.checked) dashState.selectedNames.add(chk.dataset.name);
      else dashState.selectedNames.delete(chk.dataset.name);
    });
  });

  sidebarEl.querySelectorAll("#sb-sources input").forEach((chk) => {
    chk.addEventListener("change", () => {
      dashState.selectedSources[chk.dataset.slug] = chk.checked;
    });
  });

  sidebarEl.querySelector("#sb-per-page")?.addEventListener("change", (e) => {
    dashState.itemsPerPage = e.target.value === "Todos" ? "Todos" : Number(e.target.value);
    dashState.page = 1;
    rerender();
  });
}

function renderChartHtml(filtered) {
  if (!filtered.length) {
    return `<p class="muted">Nenhum dado com os filtros aplicados para exibir no gráfico.</p>`;
  }
  const counts = new Map();
  let maxTotal = 1;
  for (const row of filtered) {
    const entry = counts.get(row.fonte) || { pendente: 0, lido: 0 };
    if (row.status === "Pendente") entry.pendente += 1;
    else entry.lido += 1;
    counts.set(row.fonte, entry);
    maxTotal = Math.max(maxTotal, entry.pendente + entry.lido);
  }

  return `
    <div class="bar-chart">
      ${Array.from(counts.entries()).map(([fonte, c]) => {
        const total = c.pendente + c.lido;
        const pctPend = (c.pendente / maxTotal) * 100;
        const pctLido = (c.lido / maxTotal) * 100;
        return `
          <div class="bar-row">
            <div class="bar-label">${escapeHtml(fonte)} <span class="muted">(${formatNumber(total)})</span></div>
            <div class="bar-track">
              ${c.pendente ? `<div class="bar-seg bar-warn" style="width:${pctPend}%" title="Pendentes: ${c.pendente}"></div>` : ""}
              ${c.lido ? `<div class="bar-seg bar-ok" style="width:${pctLido}%" title="Lidos: ${c.lido}"></div>` : ""}
            </div>
          </div>
        `;
      }).join("")}
      <div class="bar-legend">
        <span><i class="dot dot-warn"></i> Pendente</span>
        <span><i class="dot dot-ok"></i> Lido</span>
      </div>
    </div>
  `;
}

export async function mountDashboardView(mainEl, sidebarEl, initialSubtab = null) {
  if (initialSubtab && ["lista", "grafico"].includes(initialSubtab)) {
    dashState.subtab = initialSubtab;
  }
  const rerender = () => renderMain(mainEl, sidebarEl, rerender);

  if (!dashState.loaded) {
    mainEl.innerHTML = `<div class="card"><p class="muted">Carregando ocorrências e métricas...</p></div>`;
    try {
      const data = await apiRequest("/api/dashboard/summary");
      dashState.summary = data;
      dashState.scanRunning = Boolean(data.scan?.running);
      dashState.selectedNames = new Set(
        (data.sidebar?.monitored_names || []).filter((n) => n.active).map((n) => n.name)
      );
      dashState.selectedSources = {};
      for (const s of data.sidebar?.monitored_sources || []) {
        dashState.selectedSources[s.slug] = Boolean(s.active);
      }
      dashState.loaded = true;
    } catch (err) {
      mainEl.innerHTML = `<div class="card"><h2>Erro ao carregar Dashboard</h2><p class="error-text">${escapeHtml(err.message)}</p></div>`;
      return;
    }
  }

  renderSidebar(sidebarEl, rerender);
  rerender();

  if (dashState.scanRunning) {
    startScanPolling(mainEl, rerender);
  }
}

function startScanPolling(mainEl, rerender) {
  if (dashState.scanPollTimer) clearInterval(dashState.scanPollTimer);
  const poll = async () => {
    try {
      const st = await apiRequest("/api/dashboard/scan/status");
      dashState.scanRunning = Boolean(st.running);
      dashState.scanLogs = st.logs || "";

      if (!dashState.scanRunning) {
        clearInterval(dashState.scanPollTimer);
        dashState.scanPollTimer = null;
        dashState.loaded = false;
        showToast("✅ Varredura finalizada! Dados atualizados no Dashboard.");
        const data = await apiRequest("/api/dashboard/summary");
        dashState.summary = data;
        dashState.loaded = true;
        if (mainEl.dataset.activeView === "dashboard") {
          rerender();
        }
        return;
      }

      // Enquanto estiver rodando, atualiza apenas o <pre> de logs in-place sem re-renderizar a tela
      if (mainEl.dataset.activeView === "dashboard") {
        const pre = mainEl.querySelector("#scan-logs-pre");
        if (pre) {
          pre.textContent = dashState.scanLogs || "Iniciando varredura...";
          pre.scrollTop = pre.scrollHeight;
        }
      }
    } catch {
      // ignora erro transitório de polling
    }
  };
  poll();
  dashState.scanPollTimer = setInterval(poll, 3000);
}

function renderMain(mainEl, sidebarEl, rerender) {
  const m = dashState.summary?.metrics || { total: 0, pendentes: 0, lidos: 0 };
  const f = dashState.summary?.filters || { nomes: [], fontes: [], meses: [] };
  const filtered = getFilteredOccurrences();
  const pendingFiltered = filtered.filter((x) => x.status === "Pendente");

  const perPage = dashState.itemsPerPage === "Todos" ? Math.max(filtered.length, 1) : Number(dashState.itemsPerPage);
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  if (dashState.page > totalPages) dashState.page = totalPages;
  const startIdx = (dashState.page - 1) * perPage;
  const pageItems = filtered.slice(startIdx, startIdx + perPage);

  mainEl.innerHTML = `
    <section class="metrics-grid">
      <div class="metric-card" style="border-top-color:#3b82f6">
        <span class="metric-label">Total Detectado</span>
        <strong class="metric-value">${formatNumber(m.total)}</strong>
      </div>
      <div class="metric-card" style="border-top-color:#f59e0b">
        <span class="metric-label">Alertas Pendentes</span>
        <strong class="metric-value">${formatNumber(m.pendentes)}</strong>
      </div>
      <div class="metric-card" style="border-top-color:#10b981">
        <span class="metric-label">Acompanhados / Lidos</span>
        <strong class="metric-value">${formatNumber(m.lidos)}</strong>
      </div>
    </section>

    <section class="card scan-bar">
      <div class="scan-bar-row">
        <button id="btn-start-scan" class="btn btn-primary" ${dashState.scanRunning ? "disabled" : ""}>
          ${dashState.scanRunning ? "🤖 Varredura em Execução..." : "🚀 Iniciar Nova Varredura Completa"}
        </button>
        <button id="btn-refresh-dash" class="btn">🔄 Atualizar Dados</button>
      </div>
      ${dashState.scanRunning ? `
        <details class="scan-logs" id="scan-logs-details" ${dashState.logsOpen ? "open" : ""}>
          <summary>Acompanhar progresso em tempo real</summary>
          <pre id="scan-logs-pre">${escapeHtml(dashState.scanLogs || "Iniciando varredura...")}</pre>
        </details>
      ` : ""}
    </section>

    <section class="card">
      <div class="filters-grid">
        <label>
          <span class="muted">Nome</span>
          <select id="f-nome" class="input-select">
            <option value="Todos">Todos</option>
            ${f.nomes.map((n) => `<option value="${escapeHtml(n)}" ${dashState.filters.nome === n ? "selected" : ""}>${escapeHtml(n)}</option>`).join("")}
          </select>
        </label>
        <label>
          <span class="muted">Fonte</span>
          <select id="f-fonte" class="input-select">
            <option value="Todas">Todas</option>
            ${f.fontes.map((s) => `<option value="${escapeHtml(s)}" ${dashState.filters.fonte === s ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
          </select>
        </label>
        <label>
          <span class="muted">Mês/Ano</span>
          <select id="f-mes" class="input-select">
            <option value="Todos">Todos</option>
            ${f.meses.map((ms) => `<option value="${escapeHtml(ms)}" ${dashState.filters.mes === ms ? "selected" : ""}>${escapeHtml(ms)}</option>`).join("")}
          </select>
        </label>
        <label>
          <span class="muted">Status</span>
          <select id="f-status" class="input-select">
            ${["Pendente", "Lido", "Todos"].map((st) => `<option value="${st}" ${dashState.filters.status === st ? "selected" : ""}>${st}</option>`).join("")}
          </select>
        </label>
      </div>

      <div class="subtabs">
        <button class="subtab-btn ${dashState.subtab === "lista" ? "active" : ""}" data-subtab="lista">📋 Lista de Ocorrências (${formatNumber(filtered.length)})</button>
        <button class="subtab-btn ${dashState.subtab === "grafico" ? "active" : ""}" data-subtab="grafico">📊 Gráfico por Fonte</button>
      </div>

      ${dashState.subtab === "lista" ? `
        <div class="actions-row">
          <button id="btn-mark-read" class="btn btn-primary" ${pendingFiltered.length ? "" : "disabled"}>
            ${pendingFiltered.length ? `✅ Marcar estes ${formatNumber(pendingFiltered.length)} como Lidos` : "✅ Sem pendências nesta visualização"}
          </button>
          <button id="btn-export-csv" class="btn" ${filtered.length ? "" : "disabled"}>📥 Exportar para CSV</button>
        </div>

        ${pageItems.length ? `
          <div class="table-wrap has-cards">
            <table class="data-table responsive-cards">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Fonte</th>
                  <th>Data</th>
                  <th>Status</th>
                  <th>Link</th>
                </tr>
              </thead>
              <tbody>
                ${pageItems.map((item) => `
                  <tr class="clickable-row" data-occ-id="${item.id}">
                    <td class="cell-card-title" data-label="Nome"><strong>${escapeHtml(item.nome)}</strong></td>
                    <td data-label="Fonte">${escapeHtml(item.fonte)}</td>
                    <td data-label="Data">${escapeHtml(item.data_busca)}</td>
                    <td data-label="Status"><span class="pill ${item.status === "Pendente" ? "pill-warn" : "pill-ok"}">${escapeHtml(item.status)}</span></td>
                    <td data-label="Link">${item.link_highlight ? `<a href="${escapeHtml(item.link_highlight)}" target="_blank" rel="noopener noreferrer" class="table-link">Abrir ↗</a>` : "-"}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
          <div class="pagination-bar">
            <span class="muted">Página ${dashState.page} de ${totalPages} (${formatNumber(filtered.length)} registros)</span>
            <div class="pagination-btns">
              <button class="btn" id="pg-prev" ${dashState.page <= 1 ? "disabled" : ""}>← Anterior</button>
              <button class="btn" id="pg-next" ${dashState.page >= totalPages ? "disabled" : ""}>Próxima →</button>
            </div>
          </div>
        ` : `<p class="muted">Nenhuma ocorrência corresponde aos filtros aplicados.</p>`}
      ` : `
        <h3>📊 Ocorrências por Fonte e Status</h3>
        ${renderChartHtml(filtered)}
      `}
    </section>
  `;

  mainEl.querySelector("#btn-start-scan")?.addEventListener("click", async () => {
    try {
      await apiRequest("/api/dashboard/scan", {
        method: "POST",
        body: JSON.stringify({
          selected_sources: dashState.selectedSources,
          active_names: Array.from(dashState.selectedNames),
        }),
      });
      dashState.scanRunning = true;
      showToast("🚀 Varredura iniciada em segundo plano! Você pode navegar normalmente.");
      rerender();
      startScanPolling(mainEl, rerender);
    } catch (err) {
      showToast(`Erro ao iniciar varredura: ${err.message}`);
    }
  });

  mainEl.querySelector("#scan-logs-details")?.addEventListener("toggle", (e) => {
    dashState.logsOpen = e.target.open;
  });

  mainEl.querySelector("#btn-refresh-dash")?.addEventListener("click", async () => {
    dashState.loaded = false;
    await mountDashboardView(mainEl, sidebarEl);
    showToast("Dados atualizados.");
  });

  const bindFilter = (id, key) => {
    mainEl.querySelector(id)?.addEventListener("change", (e) => {
      dashState.filters[key] = e.target.value;
      dashState.page = 1;
      rerender();
    });
  };
  bindFilter("#f-nome", "nome");
  bindFilter("#f-fonte", "fonte");
  bindFilter("#f-mes", "mes");
  bindFilter("#f-status", "status");

  mainEl.querySelectorAll(".subtab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      dashState.subtab = btn.dataset.subtab;
      const params = new URLSearchParams(window.location.search);
      params.set("aba", "dashboard");
      params.set("subtab", dashState.subtab);
      window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
      rerender();
    });
  });

  mainEl.querySelector("#btn-mark-read")?.addEventListener("click", async () => {
    const ids = pendingFiltered.map((x) => x.id);
    if (!ids.length) return;
    try {
      await apiRequest("/api/dashboard/occurrences/status", {
        method: "PATCH",
        body: JSON.stringify({ ids, status: "Lido" }),
      });
      for (const item of pendingFiltered) item.status = "Lido";
      recomputeMetrics();
      showToast(`✅ ${ids.length} ocorrências marcadas como Lidas!`);
      rerender();
    } catch (err) {
      showToast(`Erro ao atualizar: ${err.message}`);
    }
  });

  mainEl.querySelector("#btn-export-csv")?.addEventListener("click", () => exportCsv(filtered));

  mainEl.querySelector("#pg-prev")?.addEventListener("click", () => {
    if (dashState.page > 1) {
      dashState.page -= 1;
      rerender();
    }
  });

  mainEl.querySelector("#pg-next")?.addEventListener("click", () => {
    if (dashState.page < totalPages) {
      dashState.page += 1;
      rerender();
    }
  });

  mainEl.querySelectorAll("tr.clickable-row").forEach((tr) => {
    tr.addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const occId = Number(tr.dataset.occId);
      const item = filtered.find((x) => x.id === occId);
      if (item) openOccurrenceModal(item, rerender);
    });
  });
}
