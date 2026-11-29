/* Arena Verde — gerenciador de pacotes de regiões. */
(() => {
  "use strict";
  const CACHE_NAME = "arenaverde-regions-v1";
  const MANIFEST_URL = "/regions/manifest.json";
  const root = document.getElementById("regionManager");
  if (!root) return;
  const list = document.getElementById("rmList");
  const storage = document.getElementById("rmStorage");
  const notice = document.getElementById("rmNotice");
  let manifest = null;
  let busy = false;
  let manifestPromise = null;
  const prefetching = new Set();
  const prefetchAttempted = new Set();

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
  const bytes = (n) => {
    if (!Number.isFinite(n) || n <= 0) return "—";
    return n < 1024 * 1024 ? Math.round(n / 1024) + " KB" : (n / 1024 / 1024).toFixed(1).replace(".", ",") + " MB";
  };
  const setNotice = (message, error = false) => {
    notice.textContent = message;
    notice.classList.toggle("error", error);
  };
  const getCache = () => caches.open(CACHE_NAME);

  async function isInstalled(region) {
    if (!region.files?.length) return false;
    const cache = await getCache();
    for (const path of region.files) {
      if (!(await cache.match(new URL(path, location.origin).href))) return false;
    }
    return true;
  }

  async function updateStorage() {
    if (!navigator.storage?.estimate) {
      storage.textContent = "Armazenamento do dispositivo: informação indisponível neste navegador.";
      return;
    }
    try {
      const estimate = await navigator.storage.estimate();
      const used = bytes(estimate.usage || 0);
      const quota = bytes(estimate.quota || 0);
      let persistent = "";
      if (navigator.storage.persisted) {
        const saved = await navigator.storage.persisted();
        persistent = saved ? " · armazenamento protegido" : "";
      }
      storage.textContent = "Usado pelo site: " + used + " de " + quota + persistent;
    } catch {
      storage.textContent = "Não foi possível consultar o espaço do dispositivo.";
    }
  }

  async function render() {
    if (!manifest) {
      list.innerHTML = '<div class="rm-loading">Carregando catálogo de regiões…</div>';
      return;
    }
    const cards = await Promise.all(manifest.regions.map(async (region) => {
      const installed = await isInstalled(region);
      const planned = region.status !== "available";
      const state = planned ? "EM PRODUÇÃO" : installed ? "SALVA NESTE DISPOSITIVO" : "DISPONÍVEL PARA DOWNLOAD";
      const action = planned
        ? '<button class="rm-action" disabled>EM BREVE</button>'
        : installed
          ? '<button class="rm-action installed" disabled>BAIXADA ✓</button>'
          : '<button class="rm-action" data-rm-download="' + esc(region.id) + '">BAIXAR REGIÃO</button>';
      return '<article class="rm-card ' + (planned ? "planned" : "") + '">' +
        '<div class="rm-art rm-art-' + esc(region.id) + '"><span>' + esc(region.number || "—") + '</span></div>' +
        '<div class="rm-copy"><div class="rm-state">' + state + '</div><h3>' + esc(region.name) + '</h3>' +
        '<p>' + esc(region.description) + '</p><small>' + (planned ? "Pacote em preparação" : bytes(region.bytes) + " · " + region.files.length + " arquivo(s)") + '</small></div>' +
        action + '</article>';
    }));
    list.innerHTML = cards.join("");
  }

  async function loadManifest() {
    if (manifest) return manifest;
    if (!manifestPromise) {
      manifestPromise = fetch(MANIFEST_URL, { cache: "no-cache" }).then(async (response) => {
        if (!response.ok) throw new Error("Não foi possível carregar o catálogo.");
        const data = await response.json();
        if (!Array.isArray(data.regions)) throw new Error("Catálogo de regiões inválido.");
        manifest = data;
        return manifest;
      }).catch((error) => {
        manifestPromise = null;
        throw error;
      });
    }
    await manifestPromise;
    if (!root.hidden) await render();
    return manifest;
  }

  function canPrefetch() {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (connection?.saveData) return false;
    if (["slow-2g", "2g"].includes(connection?.effectiveType)) return false;
    return true;
  }

  // Download antecipado, sequencial e de baixa prioridade. Nunca bloqueia o loop do jogo.
  async function prefetch(id) {
    if (!id || busy || prefetchAttempted.has(id) || prefetching.has(id) || !canPrefetch()) return;
    prefetchAttempted.add(id);
    prefetching.add(id);
    try {
      await loadManifest();
      const region = manifest.regions.find((item) => item.id === id);
      if (!region || region.status !== "available" || !region.files?.length) return;
      const cache = await getCache();
      const missing = [];
      for (const path of region.files) {
        const url = new URL(path, location.origin);
        if (url.origin !== location.origin || !path.startsWith("/")) continue;
        if (!(await cache.match(url.href))) missing.push(url.href);
      }
      for (const url of missing) {
        if (!canPrefetch()) break;
        const response = await fetch(url, { cache: "no-store", priority: "low" });
        if (!response.ok) throw new Error("Falha no pré-download de " + url);
        await cache.put(url, response.clone());
      }
      if (!root.hidden) {
        await render();
        await updateStorage();
      }
    } catch (error) {
      // Pré-download é oportunista: uma falha não interrompe nem avisa durante a batalha.
      console.debug("Arena Verde: pré-download adiado", error);
    } finally {
      prefetching.delete(id);
    }
  }

  async function download(id) {
    if (busy) return;
    const region = manifest?.regions.find((item) => item.id === id);
    if (!region || region.status !== "available" || !region.files?.length) return;
    busy = true;
    const button = list.querySelector('[data-rm-download="' + CSS.escape(id) + '"]');
    if (button) { button.disabled = true; button.textContent = "PREPARANDO…"; }
    setNotice("Preparando o download de " + region.name + "…");
    try {
      if (navigator.storage?.persist) {
        try { await navigator.storage.persist(); } catch {}
      }
      const cache = await getCache();
      let done = 0;
      for (const path of region.files) {
        if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) {
          throw new Error("O pacote contém um caminho inválido.");
        }
        const url = new URL(path, location.origin);
        if (url.origin !== location.origin) throw new Error("Pacote de outra origem bloqueado.");
        const response = await fetch(url.href, { cache: "no-store" });
        if (!response.ok) throw new Error("Falha ao baixar " + path + " (" + response.status + ").");
        await cache.put(url.href, response.clone());
        done++;
        setNotice("Baixando " + region.name + " · " + done + "/" + region.files.length + " arquivos");
      }
      setNotice(region.name + " foi salva neste dispositivo.");
      await render();
      await updateStorage();
    } catch (error) {
      setNotice(error?.message || "Não foi possível baixar a região.", true);
      await render();
    } finally {
      busy = false;
    }
  }

  function open() {
    root.hidden = false;
    root.setAttribute("aria-hidden", "false");
    document.body.classList.add("region-manager-open");
    setNotice("Os downloads precisam de internet.");
    loadManifest().catch((error) => setNotice(error.message, true));
    updateStorage();
  }
  function close() {
    if (busy) return;
    root.hidden = true;
    root.setAttribute("aria-hidden", "true");
    document.body.classList.remove("region-manager-open");
  }

  root.addEventListener("click", (event) => {
    if (event.target.closest("[data-rm-close]")) { close(); return; }
    const button = event.target.closest("[data-rm-download]");
    if (button) download(button.dataset.rmDownload);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !root.hidden) close();
  });
  window.ArenaRegions = { open, close, prefetch };
})();
