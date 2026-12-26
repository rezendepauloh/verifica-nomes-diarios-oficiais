import { apiRequest, flushOfflineQueue, getPendingQueueCount } from "./api.js";
import { mountConfiguracoesView } from "./views/configuracoes.js";
import { mountDashboardView } from "./views/dashboard.js";
import { mountEditaisView } from "./views/editais.js";

const PAGE_HEADER_INFO = {
  dashboard: {
    title: "📋 Monitoramento de Diários Oficiais",
    subtitle: "Rastreamento automatizado em tempo real de nomes de interesse no DOU, DOE/MS, IFMS, Sanesul e municípios.",
  },
  editais: {
    title: "📚 Central de Editais & Planejamento de Concursos",
    subtitle: "Gestão de editais em PDF, cronograma inteligente de prazos e edital verticalizado interativo.",
  },
  configuracoes: {
    title: "⚙️ Configurações do Sistema & Fontes",
    subtitle: "Gerenciamento de pessoas monitoradas, notificações via WhatsApp, agendamento de cron e fontes de dados.",
  },
};

const VALID_TABS = new Set(Object.keys(PAGE_HEADER_INFO));

function readUrlRoute() {
  const params = new URLSearchParams(window.location.search);
  const rawTab = (params.get("aba") || params.get("tab") || "dashboard").toLowerCase();
  const tab = VALID_TABS.has(rawTab) ? rawTab : "dashboard";
  const subtab = (params.get("subtab") || "").toLowerCase() || null;
  return { tab, subtab };
}

export function syncUrlParams(tab, subtab = null, replace = false) {
  const params = new URLSearchParams(window.location.search);
  params.delete("tab");
  params.set("aba", tab);
  if (subtab) params.set("subtab", subtab);
  else params.delete("subtab");
  const nextUrl = `${window.location.pathname}?${params.toString()}`;
  if (replace) window.history.replaceState({ tab, subtab }, "", nextUrl);
  else window.history.pushState({ tab, subtab }, "", nextUrl);
}

const initialRoute = readUrlRoute();
const state = {
  activeTab: initialRoute.tab,
  initialSubtab: initialRoute.subtab,
  authRequired: false,
  authenticated: false,
  version: "dev",
};

const els = {
  authGate: document.getElementById("auth-gate"),
  appShell: document.getElementById("app-shell"),
  loginForm: document.getElementById("login-form"),
  loginPassword: document.getElementById("login-password"),
  loginError: document.getElementById("login-error"),
  logoutBtn: document.getElementById("logout-btn"),
  appVersion: document.getElementById("app-version"),
  pageTitle: document.getElementById("page-title"),
  pageSubtitle: document.getElementById("page-subtitle"),
  clock: document.getElementById("clock"),
  netStatus: document.getElementById("net-status"),
  sidebar: document.getElementById("sidebar"),
  sidebarBackdrop: document.getElementById("sidebar-backdrop"),
  sidebarClose: document.getElementById("sidebar-close"),
  sidebarContent: document.getElementById("sidebar-content"),
  sidebarToggle: document.getElementById("sidebar-toggle"),
  mainContent: document.getElementById("main-content"),
  menuBtn: document.getElementById("menu-dropdown-btn"),
  menuPanel: document.getElementById("menu-dropdown-panel"),
  navTabs: document.querySelectorAll(".nav-tab"),
};

const drawerMediaQuery = window.matchMedia("(max-width: 1024px)");

function isDrawerViewport() {
  return drawerMediaQuery.matches;
}

function setSidebarDrawerOpen(open) {
  const shouldOpen = Boolean(open && isDrawerViewport());
  els.sidebar?.classList.toggle("drawer-open", shouldOpen);
  els.sidebarBackdrop?.classList.toggle("visible", shouldOpen);
  els.sidebarBackdrop?.setAttribute("aria-hidden", String(!shouldOpen));
  document.body.classList.toggle("drawer-open", shouldOpen);
  if (isDrawerViewport()) {
    els.sidebarToggle?.setAttribute("aria-expanded", String(shouldOpen));
  } else {
    els.sidebarToggle?.setAttribute("aria-expanded", String(!els.sidebar?.classList.contains("collapsed")));
  }
}

function closeDrawer() {
  setSidebarDrawerOpen(false);
}

function updateClock() {
  const now = new Date();
  els.clock.textContent = now.toLocaleTimeString("pt-BR");
}

async function updateNetworkStatus() {
  const online = navigator.onLine;
  const pending = await getPendingQueueCount();
  if (!online) {
    els.netStatus.textContent = pending ? `● Offline (${pending} pendente)` : "● Offline";
  } else if (pending) {
    els.netStatus.textContent = `● Sincronizando (${pending})...`;
  } else {
    els.netStatus.textContent = "● Online";
  }
  els.netStatus.classList.toggle("online", online && !pending);
  els.netStatus.classList.toggle("offline", !online || pending > 0);
}

async function syncPendingIfOnline() {
  if (!navigator.onLine) {
    await updateNetworkStatus();
    return;
  }
  const res = await flushOfflineQueue();
  await updateNetworkStatus();
  if (res.synced > 0) {
    const container = document.getElementById("toast-container");
    if (container) {
      const el = document.createElement("div");
      el.className = "toast";
      el.textContent = `🔄 ${res.synced} alteração(ões) offline sincronizada(s) com sucesso!`;
      container.appendChild(el);
      setTimeout(() => el.remove(), 3500);
    }
  }
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

function closeMenu() {
  els.menuPanel?.classList.add("hidden");
  els.menuBtn?.setAttribute("aria-expanded", "false");
}

async function renderActiveTab(subtabOverride = null) {
  const info = PAGE_HEADER_INFO[state.activeTab] || PAGE_HEADER_INFO.dashboard;
  if (els.pageTitle) els.pageTitle.textContent = info.title;
  if (els.pageSubtitle) els.pageSubtitle.textContent = info.subtitle;

  els.navTabs.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === state.activeTab);
    if (btn.classList.contains("bottom-nav-btn")) {
      if (btn.dataset.tab === state.activeTab) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    }
  });

  const subtab = subtabOverride ?? state.initialSubtab;
  state.initialSubtab = null;
  els.mainContent.dataset.activeView = state.activeTab;

  if (state.activeTab === "dashboard") {
    await mountDashboardView(els.mainContent, els.sidebarContent, subtab);
    return;
  }
  if (state.activeTab === "editais") {
    await mountEditaisView(els.mainContent, els.sidebarContent, subtab);
    return;
  }
  if (state.activeTab === "configuracoes") {
    await mountConfiguracoesView(els.mainContent, els.sidebarContent, subtab);
  }
}

async function bootstrap() {
  try {
    const status = await apiRequest("/api/auth/status");
    state.authRequired = Boolean(status.auth_required);
    state.authenticated = Boolean(status.authenticated);
    state.version = status.version || "dev";
    els.appVersion.textContent = `v${state.version}`;

    if (state.authRequired && !state.authenticated) {
      els.authGate.classList.remove("hidden");
      els.appShell.classList.add("hidden");
      return;
    }

    els.authGate.classList.add("hidden");
    els.appShell.classList.remove("hidden");
    els.logoutBtn.classList.toggle("hidden", !state.authRequired);
    setSidebarDrawerOpen(false);
    syncUrlParams(state.activeTab, state.initialSubtab, true);
    await renderActiveTab();
  } catch (err) {
    els.mainContent.innerHTML = `
      <div class="card">
        <h2>Erro ao conectar à API</h2>
        <p class="error-text">${err.message}</p>
      </div>
    `;
  }
}

els.loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  els.loginError.classList.add("hidden");
  try {
    await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ password: els.loginPassword.value }),
    });
    els.loginPassword.value = "";
    await bootstrap();
  } catch (err) {
    els.loginError.textContent = err.message;
    els.loginError.classList.remove("hidden");
  }
});

els.logoutBtn?.addEventListener("click", async () => {
  await apiRequest("/api/auth/logout", { method: "POST" });
  await bootstrap();
});

els.sidebarToggle?.addEventListener("click", () => {
  if (isDrawerViewport()) {
    const willOpen = !els.sidebar?.classList.contains("drawer-open");
    setSidebarDrawerOpen(willOpen);
  } else {
    els.sidebar?.classList.toggle("collapsed");
    els.sidebarToggle?.setAttribute("aria-expanded", String(!els.sidebar?.classList.contains("collapsed")));
  }
});

els.sidebarClose?.addEventListener("click", closeDrawer);
els.sidebarBackdrop?.addEventListener("click", closeDrawer);

drawerMediaQuery.addEventListener("change", () => {
  setSidebarDrawerOpen(false);
});

els.menuBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  const willOpen = els.menuPanel.classList.contains("hidden");
  els.menuPanel.classList.toggle("hidden", !willOpen);
  els.menuBtn.setAttribute("aria-expanded", String(willOpen));
});

document.addEventListener("click", (e) => {
  if (els.menuPanel && !els.menuPanel.contains(e.target) && e.target !== els.menuBtn) {
    closeMenu();
  }
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeMenu();
    closeDrawer();
  }
});

els.navTabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.activeTab = btn.dataset.tab;
    closeMenu();
    closeDrawer();
    syncUrlParams(state.activeTab, null, false);
    renderActiveTab(null);
  });
});

window.addEventListener("popstate", () => {
  const route = readUrlRoute();
  state.activeTab = route.tab;
  closeDrawer();
  renderActiveTab(route.subtab);
});

window.addEventListener("vdo:close-drawer", closeDrawer);
window.addEventListener("online", syncPendingIfOnline);
window.addEventListener("offline", updateNetworkStatus);
window.addEventListener("vdo:queue-changed", updateNetworkStatus);

updateClock();
setInterval(updateClock, 1000);
syncPendingIfOnline();
bootstrap();
