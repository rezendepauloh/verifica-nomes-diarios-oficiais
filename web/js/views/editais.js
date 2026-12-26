import { apiRequest } from "../api.js";

const edState = {
  editais: [],
  selectedId: null,
  detail: null,
  subtab: "cronograma", // cronograma | verticalizado | pdf | retificacoes
  filtroInteressado: "Todos",
  filtroStatus: "Todos",
  filtroDisciplina: "Todas",
  selectedDocId: null,
  showNewForm: false,
  pdfMaximized: false,
  checkedDocs: null,
};

function escapeHtml(val) {
  return String(val ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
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

async function fetchList() {
  const params = new URLSearchParams({
    interessado: edState.filtroInteressado,
    status: edState.filtroStatus,
  });
  const res = await apiRequest(`/api/editais?${params.toString()}`);
  edState.editais = res.editais || [];
  if (!edState.editais.some((e) => e.id === edState.selectedId)) {
    edState.selectedId = edState.editais.length ? edState.editais[0].id : null;
    edState.detail = null;
    edState.selectedDocId = null;
    edState.checkedDocs = null;
  }
}

async function fetchDetail() {
  if (!edState.selectedId) {
    edState.detail = null;
    return;
  }
  edState.detail = await apiRequest(`/api/editais/${edState.selectedId}`);
}

export async function mountEditaisView(mainEl, sidebarEl, initialSubtab = null) {
  if (initialSubtab && ["cronograma", "verticalizado", "pdf", "retificacoes"].includes(initialSubtab)) {
    edState.subtab = initialSubtab;
  }
  mainEl.innerHTML = `<div class="card"><p class="muted">Carregando Central de Editais...</p></div>`;
  try {
    await fetchList();
    if (edState.selectedId) await fetchDetail();
  } catch (err) {
    mainEl.innerHTML = `<div class="card"><h2>Erro ao carregar Editais</h2><p class="error-text">${escapeHtml(err.message)}</p></div>`;
    return;
  }
  renderAll(mainEl, sidebarEl);
}

function renderAll(mainEl, sidebarEl) {
  renderSidebar(mainEl, sidebarEl);
  renderMain(mainEl, sidebarEl);
}

function renderSidebar(mainEl, sidebarEl) {
  const disciplinas = Array.from(
    new Set((edState.detail?.verticalizado || []).map((t) => t.disciplina).filter(Boolean))
  ).sort();

  const docs = edState.detail?.documentos || [];

  sidebarEl.innerHTML = `
    <div class="sidebar-section">
      <h3>📚 Gestão de Editais</h3>
      <button id="btn-toggle-new-edital" class="btn btn-primary full-width">
        ➕ Novo Edital (Upload)
      </button>
    </div>

    <div class="sidebar-section">
      <label style="display:block; margin-bottom:0.6rem;">
        <span class="muted">Candidato(a)</span>
        <select id="ed-f-int" class="input-select">
          ${["Todos", "Paulo", "Kamila", "Ambos"].map((v) => `<option value="${v}" ${edState.filtroInteressado === v ? "selected" : ""}>${v}</option>`).join("")}
        </select>
      </label>
      <label style="display:block; margin-bottom:0.6rem;">
        <span class="muted">Status</span>
        <select id="ed-f-status" class="input-select">
          ${["Todos", "Em Andamento", "Finalizado", "Cancelado"].map((v) => `<option value="${v}" ${edState.filtroStatus === v ? "selected" : ""}>${v}</option>`).join("")}
        </select>
      </label>
      <label style="display:block;">
        <span class="muted">Concurso Ativo</span>
        <select id="ed-select-active" class="input-select">
          ${edState.editais.length ? edState.editais.map((e) => `
            <option value="${e.id}" ${e.id === edState.selectedId ? "selected" : ""}>
              ${escapeHtml(e.titulo)} (${escapeHtml(e.ano)})
            </option>
          `).join("") : `<option value="">Nenhum edital</option>`}
        </select>
      </label>
    </div>

    ${edState.subtab === "verticalizado" && disciplinas.length ? `
      <div class="sidebar-section">
        <label style="display:block;">
          <span class="muted">Filtrar Disciplina</span>
          <select id="ed-f-disc" class="input-select">
            <option value="Todas">Todas (${disciplinas.length})</option>
            ${disciplinas.map((d) => `<option value="${escapeHtml(d)}" ${edState.filtroDisciplina === d ? "selected" : ""}>${escapeHtml(d)}</option>`).join("")}
          </select>
        </label>
      </div>
    ` : ""}

    ${edState.subtab === "pdf" && edState.detail ? `
      <div class="sidebar-section">
        <label style="display:block;">
          <span class="muted">Documento no Leitor</span>
          <select id="ed-select-doc" class="input-select">
            <option value="">📄 Edital Principal</option>
            ${docs.map((doc) => `
              <option value="${doc.id}" ${String(edState.selectedDocId) === String(doc.id) ? "selected" : ""}>
                📎 ${escapeHtml(doc.titulo || doc.arquivo_nome)}
              </option>
            `).join("")}
          </select>
        </label>
      </div>
    ` : ""}
  `;

  sidebarEl.querySelector("#btn-toggle-new-edital")?.addEventListener("click", () => {
    window.dispatchEvent(new CustomEvent("vdo:close-drawer"));
    openNewEditalModal(mainEl, sidebarEl);
  });

  sidebarEl.querySelector("#ed-f-int")?.addEventListener("change", async (e) => {
    edState.filtroInteressado = e.target.value;
    await fetchList();
    if (edState.selectedId) await fetchDetail();
    renderAll(mainEl, sidebarEl);
  });

  sidebarEl.querySelector("#ed-f-status")?.addEventListener("change", async (e) => {
    edState.filtroStatus = e.target.value;
    await fetchList();
    if (edState.selectedId) await fetchDetail();
    renderAll(mainEl, sidebarEl);
  });

  sidebarEl.querySelector("#ed-select-active")?.addEventListener("change", async (e) => {
    edState.selectedId = e.target.value ? Number(e.target.value) : null;
    edState.filtroDisciplina = "Todas";
    edState.selectedDocId = null;
    edState.checkedDocs = null;
    await fetchDetail();
    renderAll(mainEl, sidebarEl);
  });

  sidebarEl.querySelector("#ed-f-disc")?.addEventListener("change", (e) => {
    edState.filtroDisciplina = e.target.value;
    renderMain(mainEl, sidebarEl);
  });

  sidebarEl.querySelector("#ed-select-doc")?.addEventListener("change", (e) => {
    edState.selectedDocId = e.target.value ? Number(e.target.value) : null;
    renderMain(mainEl, sidebarEl);
  });
}

function getOrCreateEditalModal() {
  let overlay = document.getElementById("edital-modal-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "edital-modal-overlay";
    overlay.className = "modal-overlay hidden";
    document.body.appendChild(overlay);
  }
  return overlay;
}

function openNewEditalModal(mainEl, sidebarEl) {
  const overlay = getOrCreateEditalModal();
  overlay.innerHTML = `
    <div class="modal-card modal-card-lg" role="dialog" aria-modal="true" aria-label="Cadastrar Novo Edital">
      <div class="modal-header">
        <h3>➕ Cadastrar Novo Edital (Upload PDF)</h3>
        <button class="icon-btn" id="ed-modal-close" aria-label="Fechar">✕</button>
      </div>
      <form id="form-new-edital" style="margin-top:1rem;">
        <div class="form-grid-2">
          <label><span class="muted">Título do Concurso *</span><input class="input-select" name="titulo" required placeholder="Ex: TJ-MS Analista" /></label>
          <label><span class="muted">Cargo</span><input class="input-select" name="cargo" placeholder="Ex: Analista Judiciário" /></label>
          <label><span class="muted">Banca</span><input class="input-select" name="banca" placeholder="Ex: Cebraspe / FGV / FAPEC" /></label>
          <label><span class="muted">Ano</span><input class="input-select" name="ano" type="number" value="2026" /></label>
          <label><span class="muted">Candidato(a)</span>
            <select class="input-select" name="interessado">
              <option value="Ambos">Ambos</option>
              <option value="Paulo">Paulo</option>
              <option value="Kamila">Kamila</option>
            </select>
          </label>
          <label><span class="muted">Arquivo PDF *</span><input class="input-select" name="file" type="file" accept="application/pdf,.pdf" required /></label>
          <label class="form-span-full"><span class="muted">Link Oficial (para robô de retificações)</span><input class="input-select" name="link_oficial" placeholder="https://..." /></label>
        </div>
        <div class="modal-footer">
          <button type="button" id="ed-modal-cancel" class="btn btn-ghost">Cancelar</button>
          <button type="submit" class="btn btn-primary">📤 Enviar e Extrair Edital</button>
        </div>
      </form>
    </div>
  `;
  const close = () => overlay.classList.add("hidden");
  overlay.classList.remove("hidden");
  overlay.querySelector("#ed-modal-close").addEventListener("click", close);
  overlay.querySelector("#ed-modal-cancel").addEventListener("click", close);
  overlay.onclick = (e) => { if (e.target === overlay) close(); };

  overlay.querySelector("#form-new-edital").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    showToast("📤 Enviando PDF e extraindo dados...");
    try {
      const res = await apiRequest("/api/editais", { method: "POST", body: fd });
      close();
      edState.selectedId = res.id;
      await fetchList();
      await fetchDetail();
      showToast(`✅ Edital cadastrado! (${res.cronograma_extraido} eventos, ${res.verticalizado_extraido} tópicos)`);
      renderAll(mainEl, sidebarEl);
    } catch (err) {
      showToast(`❌ Erro no upload: ${err.message}`);
    }
  });
}

function openEditEditalModal(edital, mainEl, sidebarEl) {
  const overlay = getOrCreateEditalModal();
  overlay.innerHTML = `
    <div class="modal-card modal-card-lg" role="dialog" aria-modal="true" aria-label="Editar Dados do Concurso">
      <div class="modal-header">
        <h3>✏️ Editar Dados do Concurso</h3>
        <button class="icon-btn" id="ed-modal-close" aria-label="Fechar">✕</button>
      </div>
      <form id="form-edit-edital" style="margin-top:1rem;">
        <div class="form-grid-2">
          <label><span class="muted">Título do Concurso *</span><input class="input-select" name="titulo" required value="${escapeHtml(edital.titulo || "")}" /></label>
          <label><span class="muted">Cargo</span><input class="input-select" name="cargo" value="${escapeHtml(edital.cargo || "")}" /></label>
          <label><span class="muted">Banca</span><input class="input-select" name="banca" value="${escapeHtml(edital.banca || "")}" /></label>
          <label><span class="muted">Ano</span><input class="input-select" name="ano" type="number" value="${escapeHtml(edital.ano || 2026)}" /></label>
          <label><span class="muted">Candidato(a)</span>
            <select class="input-select" name="interessado">
              ${["Ambos", "Paulo", "Kamila"].map((v) => `<option value="${v}" ${edital.interessado === v ? "selected" : ""}>${v}</option>`).join("")}
            </select>
          </label>
          <label><span class="muted">Status</span>
            <select class="input-select" name="status">
              ${["Em Andamento", "Finalizado", "Cancelado"].map((v) => `<option value="${v}" ${edital.status === v ? "selected" : ""}>${v}</option>`).join("")}
            </select>
          </label>
          <label class="form-span-full"><span class="muted">Link Oficial (Banca)</span><input class="input-select" name="link_oficial" value="${escapeHtml(edital.link_oficial || "")}" placeholder="https://..." /></label>
          <label class="form-span-full"><span class="muted">Link de Inscrição</span><input class="input-select" name="link_inscricao" value="${escapeHtml(edital.link_inscricao || "")}" placeholder="https://..." /></label>
          <label class="form-span-full"><span class="muted">Observações</span><textarea class="input-select" name="observacoes" rows="3">${escapeHtml(edital.observacoes || "")}</textarea></label>
        </div>
        <div class="modal-footer">
          <button type="button" id="ed-modal-cancel" class="btn btn-ghost">Cancelar</button>
          <button type="submit" class="btn btn-primary">💾 Salvar Alterações</button>
        </div>
      </form>
    </div>
  `;
  const close = () => overlay.classList.add("hidden");
  overlay.classList.remove("hidden");
  overlay.querySelector("#ed-modal-close").addEventListener("click", close);
  overlay.querySelector("#ed-modal-cancel").addEventListener("click", close);
  overlay.onclick = (e) => { if (e.target === overlay) close(); };

  overlay.querySelector("#form-edit-edital").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      titulo: String(fd.get("titulo") || "").trim(),
      cargo: String(fd.get("cargo") || "").trim(),
      banca: String(fd.get("banca") || "").trim(),
      ano: Number(fd.get("ano") || 2026),
      interessado: String(fd.get("interessado") || "Ambos"),
      status: String(fd.get("status") || "Em Andamento"),
      link_oficial: String(fd.get("link_oficial") || "").trim(),
      link_inscricao: String(fd.get("link_inscricao") || "").trim(),
      observacoes: String(fd.get("observacoes") || "").trim(),
    };
    try {
      await apiRequest(`/api/editais/${edital.id}`, { method: "PUT", body: JSON.stringify(payload) });
      close();
      await fetchList();
      await fetchDetail();
      showToast("✅ Dados do concurso atualizados!");
      renderAll(mainEl, sidebarEl);
    } catch (err) {
      showToast(`❌ Erro ao atualizar: ${err.message}`);
    }
  });
}

function renderMain(mainEl, sidebarEl) {
  let html = "";

  if (!edState.detail) {
    html += `
      <section class="card">
        <h2>📚 Central de Editais &amp; Concursos</h2>
        <p class="muted">Nenhum edital selecionado. Clique em <strong>➕ Novo Edital (Upload)</strong> na barra lateral para cadastrar.</p>
      </section>
    `;
    mainEl.innerHTML = html;
    bindEvents(mainEl, sidebarEl);
    return;
  }

  const { edital, cronograma, verticalizado, documentos, metricas_estudo: m, has_pdf } = edState.detail;

  const subtabs = [
    ["cronograma", `📅 Cronograma (${cronograma.length})`],
    ["verticalizado", `📋 Verticalizado (${verticalizado.length})`],
    ["pdf", "📖 Leitor PDF"],
    ["retificacoes", `🔄 Retificações (${documentos.length})`],
  ];

  let subHtml = "";
  if (edState.subtab === "cronograma") subHtml = renderCronograma(edital, cronograma);
  else if (edState.subtab === "verticalizado") subHtml = renderVerticalizado(verticalizado, m);
  else if (edState.subtab === "pdf") subHtml = renderPdfViewer(edital, has_pdf);
  else subHtml = renderRetificacoes(edital, documentos);

  html += `
    <section class="card">
      <div class="edital-card-header">
        <div class="edital-header-info">
          <h2 style="margin:0;">${escapeHtml(edital.titulo)} <span class="badge">${escapeHtml(edital.ano)}</span></h2>
          <p class="muted" style="margin:0.25rem 0 0;">
            ${escapeHtml(edital.cargo || "Cargo não informado")} • Banca: <strong>${escapeHtml(edital.banca || "-")}</strong> • Candidato(a): <strong>${escapeHtml(edital.interessado || "Ambos")}</strong>
          </p>
        </div>
        <div class="edital-header-actions">
          ${edital.link_oficial ? `<a class="btn btn-oficial" href="${escapeHtml(edital.link_oficial)}" target="_blank" rel="noopener noreferrer">🌐 Página Oficial ↗</a>` : ""}
          ${edital.link_inscricao ? `<a class="btn btn-inscricao" href="${escapeHtml(edital.link_inscricao)}" target="_blank" rel="noopener noreferrer">📝 Portal de Inscrição ↗</a>` : ""}
          <button id="btn-edit-edital" class="btn" title="Editar Dados do Concurso">✏️ Editar</button>
          <button id="btn-del-edital" class="btn btn-ghost" title="Excluir Edital">🗑️</button>
        </div>
      </div>

      <div class="subtabs" style="margin-top:1rem;">
        ${subtabs.map(([slug, label]) => `
          <button class="subtab-btn ${edState.subtab === slug ? "active" : ""}" data-ed-subtab="${slug}">${label}</button>
        `).join("")}
      </div>

      ${subHtml}
    </section>
  `;

  mainEl.innerHTML = html;
  bindEvents(mainEl, sidebarEl);
}

function getCronoBadgeClass(situacao) {
  const s = String(situacao || "").toLowerCase();
  if (s.includes("hoje")) return "crono-badge-hoje";
  if (s.includes("andamento")) return "crono-badge-andamento";
  if (s.includes("conclu")) return "crono-badge-concluido";
  return "crono-badge-previsto";
}

function isDiaProvaEvent(evento) {
  const s = String(evento || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const hasProva = /\bprova(s)?\b/.test(s);
  const isAplicacao = /\b(aplicac|realizac|data da prova|provas objetiv|provas discursiv|prova objetiv|prova discursiv|prova pratic|prova oral)/.test(s);
  const isExcluido = /\b(resultado|gabarito|recurso|local de prova|locais de prova|divulgac|consulta|espelho|nota|isenc|cartao|vista|correcao|atendimento)/.test(s);
  return hasProva && isAplicacao && !isExcluido;
}

function renderCronograma(edital, cronograma) {
  return `
    <div class="actions-row">
      <a class="btn btn-primary" href="/api/editais/${edital.id}/cronograma.ics" download>📥 Exportar .ics (Google Agenda)</a>
    </div>
    <div class="table-wrap has-cards">
      <table class="data-table crono-table responsive-cards">
        <thead><tr><th>Atividade / Etapa</th><th>Início</th><th>Fim</th><th>Situação</th><th>Google Agenda</th></tr></thead>
        <tbody>
          ${cronograma.length ? cronograma.map((c) => {
            const isRetif = String(c.evento || "").includes("[Retificado]");
            const isHoje = String(c.situacao || "").toLowerCase().includes("hoje");
            const isDiaProva = isDiaProvaEvent(c.evento);
            const badgeCls = getCronoBadgeClass(c.situacao);
            const gcalBtns = (c.gcal_links || []).map((g) => `
              <a class="btn btn-gcal" href="${escapeHtml(g.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(g.label)}</a>
            `).join("");
            return `
            <tr class="${isRetif ? "is-retificado" : ""} ${isHoje ? "is-hoje" : ""} ${isDiaProva ? "is-dia-prova" : ""}">
              <td class="cell-card-title" data-label="Atividade / Etapa"><strong>${escapeHtml(c.evento)}</strong>${isDiaProva ? ` <span class="prova-tag">🎯 Dia de Prova</span>` : ""}</td>
              <td data-label="Início"><code>${escapeHtml(c.data_inicio || "-")}</code></td>
              <td data-label="Fim"><code>${escapeHtml(c.data_fim || "-")}</code></td>
              <td data-label="Situação"><span class="crono-status-badge ${badgeCls}">${escapeHtml(c.situacao_emoji || c.situacao || "-")}</span></td>
              <td data-label="Google Agenda"><div class="gcal-cell">${gcalBtns || `<span class="muted">-</span>`}</div></td>
            </tr>
          `;
          }).join("") : `<tr><td colspan="5" class="muted cell-empty">Nenhum evento de cronograma extraído.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

const DISC_PALETTE = [
  { color: "#60a5fa", bg: "rgba(59, 130, 246, 0.16)", border: "rgba(59, 130, 246, 0.45)" }, // azul
  { color: "#34d399", bg: "rgba(16, 185, 129, 0.16)", border: "rgba(16, 185, 129, 0.45)" }, // esmeralda
  { color: "#fbbf24", bg: "rgba(245, 158, 11, 0.16)", border: "rgba(245, 158, 11, 0.45)" }, // âmbar
  { color: "#a78bfa", bg: "rgba(139, 92, 246, 0.16)", border: "rgba(139, 92, 246, 0.45)" }, // violeta
  { color: "#f472b6", bg: "rgba(236, 72, 153, 0.16)", border: "rgba(236, 72, 153, 0.45)" }, // rosa
  { color: "#22d3ee", bg: "rgba(6, 182, 212, 0.16)", border: "rgba(6, 182, 212, 0.45)" },   // ciano
  { color: "#fb923c", bg: "rgba(249, 115, 22, 0.16)", border: "rgba(249, 115, 22, 0.45)" }, // laranja
  { color: "#2dd4bf", bg: "rgba(20, 184, 166, 0.16)", border: "rgba(20, 184, 166, 0.45)" }, // teal
  { color: "#818cf8", bg: "rgba(99, 102, 241, 0.16)", border: "rgba(99, 102, 241, 0.45)" }, // índigo
  { color: "#fb7185", bg: "rgba(244, 63, 94, 0.16)", border: "rgba(244, 63, 94, 0.45)" },   // rose
];

function getDisciplinaStyle(disc) {
  const s = String(disc || "Geral");
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  const p = DISC_PALETTE[hash % DISC_PALETTE.length];
  return `color:${p.color}; background:${p.bg}; border-color:${p.border};`;
}

const VERT_FIELDS = [
  ["teoria_concluida", "Teoria"],
  ["resumo_concluido", "Resumo"],
  ["questoes_feitas", "Questões"],
  ["revisao_1", "Rev 1"],
  ["revisao_2", "Rev 2"],
];

function renderVerticalizado(verticalizado, m) {
  const filtered = edState.filtroDisciplina === "Todas"
    ? verticalizado
    : verticalizado.filter((t) => t.disciplina === edState.filtroDisciplina);

  return `
    <div class="metrics-grid" style="margin-bottom:1rem;">
      <div class="metric-card" style="border-top-color:#3b82f6">
        <span class="metric-label">Progresso Teoria</span>
        <strong class="metric-value" id="vert-pct">${Number(m.percentual_teoria || 0).toLocaleString("pt-BR")}%</strong>
      </div>
      <div class="metric-card" style="border-top-color:#10b981">
        <span class="metric-label">Teoria / Resumo</span>
        <strong class="metric-value" id="vert-tr">${m.teoria} / ${m.resumo}</strong>
      </div>
      <div class="metric-card" style="border-top-color:#f59e0b">
        <span class="metric-label">Questões / Revisões</span>
        <strong class="metric-value" id="vert-qr">${m.questoes} / ${m.revisao_1 + m.revisao_2}</strong>
      </div>
    </div>

    <div class="table-wrap has-cards">
      <table class="data-table responsive-cards vert-table">
        <thead>
          <tr>
            <th>Disciplina</th>
            <th>Tópico</th>
            <th>Teoria</th>
            <th>Resumo</th>
            <th>Questões</th>
            <th>Rev 1</th>
            <th>Rev 2</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length ? filtered.map((t) => {
            const topicoTxt = String(t.topico || "").trim();
            const subTxt = String(t.subtopico || "").trim();
            const showSub = subTxt && subTxt !== topicoTxt;
            const topicHtml = showSub
              ? `<div class="vert-parent">${escapeHtml(topicoTxt)}</div><div class="vert-sub">↳ ${escapeHtml(subTxt)}</div>`
              : `<span>${escapeHtml(topicoTxt)}</span>`;
            return `
            <tr>
              <td class="cell-disc" data-label="Disciplina"><span class="disc-badge" style="${getDisciplinaStyle(t.disciplina)}">${escapeHtml(t.disciplina || "Geral")}</span></td>
              <td class="cell-topic" data-label="Tópico">${topicHtml}</td>
              ${VERT_FIELDS.map(([field, label]) => `
                <td class="cell-check" data-label="${label}">
                  <input type="checkbox" class="vert-chk" aria-label="${label}: ${escapeHtml(subTxt || topicoTxt)}" data-item-id="${t.id}" data-field="${field}" ${t[field] ? "checked" : ""} />
                </td>
              `).join("")}
            </tr>
          `;
          }).join("") : `<tr><td colspan="7" class="muted cell-empty">Nenhum tópico no edital verticalizado.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function renderPdfViewer(edital, hasPdf) {
  if (!hasPdf && !edState.selectedDocId) {
    return `<p class="muted">Arquivo PDF não encontrado no servidor para este edital.</p>`;
  }
  const pdfEndpoint = edState.selectedDocId
    ? `/api/editais/${edital.id}/pdf?doc_id=${edState.selectedDocId}`
    : `/api/editais/${edital.id}/pdf`;
  const viewerUrl = `/static/pdfjs/web/viewer.html?file=${encodeURIComponent(pdfEndpoint)}`;

  return `
    <div class="pdf-container ${edState.pdfMaximized ? "pdf-maximized" : ""}" id="pdf-container">
      <div class="pdf-toolbar">
        <button id="btn-pdf-max" class="btn btn-primary">
          ${edState.pdfMaximized ? "✕ Restaurar Janela (Esc)" : "🖥️ Maximizar Janela (Tela Cheia)"}
        </button>
        <a class="btn" href="${escapeHtml(pdfEndpoint)}" target="_blank" rel="noopener noreferrer">📥 Baixar PDF</a>
      </div>
      <iframe class="pdf-frame" src="${escapeHtml(viewerUrl)}" title="Leitor de Edital PDF"></iframe>
    </div>
  `;
}

function renderRetificacoes(edital, documentos) {
  const checked = edState.checkedDocs;
  return `
    <div class="actions-row">
      <button id="btn-check-retif" class="btn btn-primary" ${edital.link_oficial ? "" : "disabled"}>
        🔍 Verificar Novas Retificações na Banca
      </button>
      ${!edital.link_oficial ? `<span class="muted">Configure o Link Oficial do edital para usar o robô.</span>` : ""}
    </div>

    ${checked ? `
      <div class="card" style="margin-top:0.75rem; background:var(--bg-base);">
        <h4>Novos documentos encontrados (${checked.new_docs.length})</h4>
        ${checked.new_docs.length ? checked.new_docs.map((d, idx) => `
          <div class="retif-row">
            <div class="retif-title"><strong>${escapeHtml(d.titulo)}</strong> <span class="badge">${escapeHtml(d.tipo || "Retificação")}</span></div>
            <button class="btn btn-primary retif-btn" data-apply-retif="${idx}">⬇️ Baixar &amp; Aplicar</button>
          </div>
        `).join("") : `<p class="muted">Nenhuma retificação pendente encontrada.</p>`}
      </div>
    ` : ""}

    <h4 style="margin-top:1rem;">📎 Documentos já vinculados (${documentos.length})</h4>
    <div class="table-wrap has-cards">
      <table class="data-table responsive-cards">
        <thead><tr><th>Título</th><th>Tipo</th><th>Arquivo</th></tr></thead>
        <tbody>
          ${documentos.length ? documentos.map((doc) => `
            <tr>
              <td class="cell-card-title" data-label="Título"><strong>${escapeHtml(doc.titulo)}</strong></td>
              <td data-label="Tipo">${escapeHtml(doc.tipo || "-")}</td>
              <td data-label="Arquivo">${escapeHtml(doc.arquivo_nome || "-")}</td>
            </tr>
          `).join("") : `<tr><td colspan="3" class="muted cell-empty">Nenhum documento adicional vinculado.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function recomputeStudyMetrics() {
  const v = edState.detail?.verticalizado || [];
  const total = v.length;
  const teoria = v.filter((t) => t.teoria_concluida).length;
  const resumo = v.filter((t) => t.resumo_concluido).length;
  const questoes = v.filter((t) => t.questoes_feitas).length;
  const rev1 = v.filter((t) => t.revisao_1).length;
  const rev2 = v.filter((t) => t.revisao_2).length;
  const pct = total ? Math.round((teoria / total) * 1000) / 10 : 0;
  edState.detail.metricas_estudo = {
    total, teoria, resumo, questoes, revisao_1: rev1, revisao_2: rev2, percentual_teoria: pct,
  };
  const pctEl = document.getElementById("vert-pct");
  const trEl = document.getElementById("vert-tr");
  const qrEl = document.getElementById("vert-qr");
  if (pctEl) pctEl.textContent = `${pct.toLocaleString("pt-BR")}%`;
  if (trEl) trEl.textContent = `${teoria} / ${resumo}`;
  if (qrEl) qrEl.textContent = `${questoes} / ${rev1 + rev2}`;
}

function bindEvents(mainEl, sidebarEl) {
  mainEl.querySelector("#btn-cancel-new-edital")?.addEventListener("click", () => {
    edState.showNewForm = false;
    renderAll(mainEl, sidebarEl);
  });

  mainEl.querySelector("#form-new-edital")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    showToast("📤 Enviando PDF e extraindo dados...");
    try {
      const res = await apiRequest("/api/editais", { method: "POST", body: fd });
      edState.showNewForm = false;
      edState.selectedId = res.id;
      await fetchList();
      await fetchDetail();
      showToast(`✅ Edital cadastrado! (${res.cronograma_extraido} eventos, ${res.verticalizado_extraido} tópicos)`);
      renderAll(mainEl, sidebarEl);
    } catch (err) {
      showToast(`❌ Erro no upload: ${err.message}`);
    }
  });

  mainEl.querySelector("#btn-edit-edital")?.addEventListener("click", () => {
    if (edState.detail?.edital) openEditEditalModal(edState.detail.edital, mainEl, sidebarEl);
  });

  mainEl.querySelectorAll("[data-ed-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      edState.subtab = btn.dataset.edSubtab;
      edState.pdfMaximized = false;
      const params = new URLSearchParams(window.location.search);
      params.set("aba", "editais");
      params.set("subtab", edState.subtab);
      window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
      renderAll(mainEl, sidebarEl);
    });
  });

  mainEl.querySelector("#btn-del-edital")?.addEventListener("click", async () => {
    if (!confirm("Deseja realmente excluir este edital e todos os seus dados?")) return;
    await apiRequest(`/api/editais/${edState.selectedId}`, { method: "DELETE" });
    showToast("Edital excluído.");
    edState.selectedId = null;
    await fetchList();
    if (edState.selectedId) await fetchDetail();
    renderAll(mainEl, sidebarEl);
  });

  // Marcação otimista instantânea no Edital Verticalizado
  mainEl.querySelectorAll(".vert-chk").forEach((chk) => {
    chk.addEventListener("change", async () => {
      const itemId = Number(chk.dataset.itemId);
      const field = chk.dataset.field;
      const val = chk.checked ? 1 : 0;
      const topic = (edState.detail?.verticalizado || []).find((t) => t.id === itemId);
      if (topic) topic[field] = val;
      recomputeStudyMetrics();
      try {
        await apiRequest(`/api/editais/${edState.selectedId}/verticalizado/${itemId}`, {
          method: "PATCH",
          body: JSON.stringify({ field, value: val }),
        });
      } catch (err) {
        if (topic) topic[field] = val ? 0 : 1;
        chk.checked = !chk.checked;
        recomputeStudyMetrics();
        showToast(`Erro ao salvar tópico: ${err.message}`);
      }
    });
  });

  // Modo Maximizar Janela (100vw / 100vh) do Leitor PDF.js
  mainEl.querySelector("#btn-pdf-max")?.addEventListener("click", () => {
    edState.pdfMaximized = !edState.pdfMaximized;
    renderMain(mainEl, sidebarEl);
  });

  // Retificações
  mainEl.querySelector("#btn-check-retif")?.addEventListener("click", async () => {
    showToast("🔍 Consultando página oficial da banca...");
    try {
      edState.checkedDocs = await apiRequest(`/api/editais/${edState.selectedId}/retificacoes/check`, { method: "POST" });
      renderMain(mainEl, sidebarEl);
    } catch (err) {
      showToast(`Erro ao verificar retificações: ${err.message}`);
    }
  });

  mainEl.querySelectorAll("[data-apply-retif]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.dataset.applyRetif);
      const doc = edState.checkedDocs?.new_docs?.[idx];
      if (!doc) return;
      showToast(`⬇️ Baixando e aplicando ${doc.titulo}...`);
      try {
        await apiRequest(`/api/editais/${edState.selectedId}/retificacoes/apply`, {
          method: "POST",
          body: JSON.stringify({ url: doc.url, titulo: doc.titulo, tipo: doc.tipo || "Retificação" }),
        });
        edState.checkedDocs = null;
        await fetchDetail();
        showToast("✅ Retificação aplicada com mesclagem não-destrutiva!");
        renderAll(mainEl, sidebarEl);
      } catch (err) {
        showToast(`Erro ao aplicar retificação: ${err.message}`);
      }
    });
  });
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && edState.pdfMaximized) {
    edState.pdfMaximized = false;
    const container = document.getElementById("pdf-container");
    if (container) container.classList.remove("pdf-maximized");
    const maxBtn = document.getElementById("btn-pdf-max");
    if (maxBtn) maxBtn.textContent = "🖥️ Maximizar Janela (Tela Cheia)";
  }
});
