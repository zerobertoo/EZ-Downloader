import { ASSET_PATTERNS, pickAsset, detectOS } from "./asset-picker.js";
import { VIEW_COPY, chooseDownloadView, fetchWithTimeout } from "./download-state.js";

const REPO = "zerobertoo/EZ-Downloader";
const RELEASES_URL = `https://github.com/${REPO}/releases`;
const CACHE_KEY = "ez-latest-release";
const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 6000;
// Formatos que já têm um irmão "padrão" na mesma família de SO: aparecem com
// menos peso pra não competir com a opção que a maioria já usa.
const SECONDARY_ASSET_KEYS = new Set(["mac-intel", "linux-deb", "linux-rpm"]);
const DIRECT_HINT = "Gratuito e de código aberto. O Windows pode pedir uma confirmação na primeira vez.";
const DOWNLOAD_STARTED_HINT = "Download iniciado. Confira a sua pasta de Downloads.";

const byId = (id) => document.getElementById(id);

async function fetchLatestRelease() {
  const cached = readCache();
  if (cached) return cached;

  const res = await fetchWithTimeout(`https://api.github.com/repos/${REPO}/releases/latest`, FETCH_TIMEOUT_MS);
  if (!res.ok) throw new Error(`GitHub API respondeu ${res.status}`);
  const data = await res.json();
  const release = {
    version: data.tag_name,
    assets: data.assets.map((a) => ({ name: a.name, browser_download_url: a.browser_download_url })),
  };
  writeCache(release);
  return release;
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { savedAt, release } = JSON.parse(raw);
    if (Date.now() - savedAt > CACHE_TTL_MS) return null;
    return release;
  } catch {
    return null;
  }
}

function writeCache(release) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), release }));
  } catch {
    // o cache é só otimização: sem localStorage a página segue funcionando
  }
}

// "Confira sua pasta de Downloads" só faz sentido quando o botão baixa o instalador.
let isDirectDownload = false;

function setButton({ url, label, loading = false }) {
  const btn = byId("downloadBtn");
  btn.hidden = false;
  btn.href = url ?? "#";
  byId("downloadBtnLabel").textContent = label;
  btn.classList.toggle("is-loading", loading);
  btn.setAttribute("aria-disabled", String(loading));
  btn.tabIndex = loading ? -1 : 0;
}

function setNote(text) {
  const note = byId("detectNote");
  note.textContent = text ?? "";
  note.hidden = !text;
}

function setDirectCta(picked, version, key) {
  const versionSuffix = version ? ` (${version})` : "";
  setButton({ url: picked.url, label: `Baixar para ${picked.label}${versionSuffix}` });
  byId("downloadHint").textContent = DIRECT_HINT;
  byId("windowsHelp").hidden = key !== "win";
  setNote("");
  isDirectDownload = true;
}

function setReleasesCta(label) {
  setButton({ url: RELEASES_URL, label });
  byId("downloadHint").textContent = "";
  byId("windowsHelp").hidden = true;
  isDirectDownload = false;
}

function hideCta() {
  byId("downloadBtn").hidden = true;
  byId("downloadHint").textContent = "";
  byId("windowsHelp").hidden = true;
  isDirectDownload = false;
}

function confirmDownloadStarted(event) {
  const btn = byId("downloadBtn");
  if (btn.getAttribute("aria-disabled") === "true") {
    event.preventDefault();
    return;
  }
  if (isDirectDownload) byId("downloadHint").textContent = DOWNLOAD_STARTED_HINT;
}

function renderSwitcher(release, activeKey) {
  const wrap = byId("osSwitcher");
  wrap.innerHTML = "";
  for (const p of ASSET_PATTERNS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "os-pill" + (p.key === activeKey ? " is-active" : "") + (SECONDARY_ASSET_KEYS.has(p.key) ? " is-secondary" : "");
    btn.setAttribute("aria-pressed", String(p.key === activeKey));
    btn.textContent = p.label;
    btn.addEventListener("click", () => selectOS(release, p.key));
    wrap.appendChild(btn);
  }
}

function setSwitcherOpen(open, release, activeKey) {
  byId("osSwitcher").hidden = !open;
  byId("osToggle").setAttribute("aria-expanded", String(open));
  if (open) renderSwitcher(release, activeKey);
}

function selectOS(release, key) {
  const picked = pickAsset(release.assets, key);
  if (picked) setDirectCta(picked, release.version, key);
  else setReleasesCta("Ver versões no GitHub");
  if (!byId("osSwitcher").hidden) renderSwitcher(release, key);
}

function showMobileView() {
  hideCta();
  setNote(VIEW_COPY.mobile.note);
  byId("copyLinkBtn").hidden = false;
}

function showApiFailedView() {
  setReleasesCta("Ver versões no GitHub");
  setNote(VIEW_COPY["api-failed"].note);
}

function showUndetectedView(release) {
  hideCta();
  setNote(VIEW_COPY.undetected.note);
  setSwitcherOpen(true, release, null);
}

function showDirectView(release, key) {
  selectOS(release, key);
  const toggle = byId("osToggle");
  toggle.hidden = false;
  let open = false;
  toggle.addEventListener("click", () => {
    open = !open;
    setSwitcherOpen(open, release, key);
  });
}

function wireCopyLink() {
  const btn = byId("copyLinkBtn");
  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      btn.textContent = "Endereço copiado";
    } catch {
      btn.textContent = "Não deu para copiar. Copie o endereço pela barra do navegador.";
    }
  });
}

async function init() {
  byId("downloadBtn").addEventListener("click", confirmDownloadStarted);
  wireCopyLink();

  const detectedKey = detectOS(navigator.userAgent, navigator.platform);
  if (detectedKey === "mobile") {
    showMobileView();
    return;
  }

  let release = null;
  try {
    release = await fetchLatestRelease();
  } catch {
    release = null;
  }

  const choice = chooseDownloadView(release, detectedKey);
  if (choice.view === "api-failed") showApiFailedView();
  else if (choice.view === "undetected") showUndetectedView(release);
  else showDirectView(release, choice.key);
}

init();
