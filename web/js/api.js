/**
 * Cliente HTTP leve para a API FastAPI com:
 * - Envio automático de cookie e header CSRF
 * - Fila Offline-First (IndexedDB) para mutações PATCH quando sem conexão
 */
import { enqueueMutation, listQueuedMutations, removeQueuedMutation } from "./offline-db.js";

function getCookie(name) {
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return "";
}

async function rawFetch(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});

  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = getCookie("vdo_csrf");
    if (csrf) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    method,
    headers,
  });

  const isJson = (response.headers.get("content-type") || "").includes("application/json");
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    if (typeof data === "object" && data?.detail) {
      if (Array.isArray(data.detail)) {
        detail = data.detail.map((d) => d?.msg || JSON.stringify(d)).join("; ");
      } else if (typeof data.detail === "string") {
        detail = data.detail;
      } else {
        detail = JSON.stringify(data.detail);
      }
    }
    const err = new Error(detail);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export async function apiRequest(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const isQueueable = method === "PATCH" && typeof options.body === "string";

  try {
    return await rawFetch(path, options);
  } catch (err) {
    // Se for erro de rede (sem status HTTP) em uma mutação PATCH, enfileira no IndexedDB
    if (isQueueable && (err.status === undefined || !navigator.onLine)) {
      await enqueueMutation({ path, method, body: options.body });
      window.dispatchEvent(new CustomEvent("vdo:queue-changed"));
      return { queued: true, offline: true };
    }
    throw err;
  }
}

export async function flushOfflineQueue() {
  if (!navigator.onLine) return { synced: 0, pending: (await listQueuedMutations()).length };
  const items = await listQueuedMutations();
  let synced = 0;

  for (const item of items) {
    try {
      await rawFetch(item.path, { method: item.method, body: item.body });
      await removeQueuedMutation(item.id);
      synced += 1;
    } catch (err) {
      if (err.status === undefined) break; // rede caiu novamente
      // Erro 4xx permanente: descarta para não travar a fila
      if (err.status >= 400 && err.status < 500) {
        await removeQueuedMutation(item.id);
      }
    }
  }

  const remaining = (await listQueuedMutations()).length;
  window.dispatchEvent(new CustomEvent("vdo:queue-changed"));
  return { synced, pending: remaining };
}

export async function getPendingQueueCount() {
  try {
    return (await listQueuedMutations()).length;
  } catch {
    return 0;
  }
}
