import { faviconHref } from "./favicon.js";
import { THEMES, findTheme, resolveInitialTheme } from "./theme-choice.js";

const STORAGE_KEY = "ez-theme";

function readSavedThemeId() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveThemeId(id) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // armazenamento indisponível: o tema só não é lembrado na próxima visita
  }
}

function updateFavicon(theme) {
  const link = document.getElementById("favicon");
  if (link) link.href = faviconHref(theme.accent);
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme.id);
  updateFavicon(theme);
}

function currentThemeId() {
  return document.documentElement.getAttribute("data-theme") ?? THEMES[0].id;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const CIRCLE_SIZE = 300; // precisa bater com o width/height de .theme-circle
const CIRCLE_SWAP_AT = 400; // troca as cores do site enquanto a onda passa
const CIRCLE_FADE_AT = 600; // começa a dissolver, tema real já aplicado
const CIRCLE_REMOVE_AT = 950;

let activeCircle = null;
const circleTimers = [];

function clearPendingCircle() {
  while (circleTimers.length) clearTimeout(circleTimers.pop());
  activeCircle?.remove();
  activeCircle = null;
}

function setTheme(id, swatch) {
  const theme = findTheme(id);
  if (!theme || theme.id === currentThemeId()) return;
  saveThemeId(id);

  const swap = () => {
    applyTheme(theme);
    updateActiveSwatch();
  };

  if (prefersReducedMotion()) {
    swap();
    return;
  }

  clearPendingCircle();

  // Sai do centro do próprio swatch, não do ponteiro: o círculo nasce
  // exatamente de onde a cor foi escolhida.
  const rect = swatch.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;

  // Distância até o canto mais longe, pra garantir que cobre a tela inteira.
  const maxDistance = Math.max(
    Math.hypot(x, y),
    Math.hypot(window.innerWidth - x, y),
    Math.hypot(x, window.innerHeight - y),
    Math.hypot(window.innerWidth - x, window.innerHeight - y),
  );

  const circle = document.createElement("div");
  circle.className = "theme-circle";
  circle.style.left = `${x}px`;
  circle.style.top = `${y}px`;
  // Tom fechado do accent (40% sobre preto): forte o bastante pra leitura da
  // onda, escuro o bastante pro texto por cima continuar com contraste AA.
  circle.style.background = `color-mix(in srgb, ${theme.accent} 40%, #0b0b0e)`;
  circle.style.setProperty("--scale", (maxDistance * 2) / CIRCLE_SIZE);
  document.body.appendChild(circle);
  activeCircle = circle;

  // Dois frames: o primeiro registra o estado inicial (scale 0), o segundo
  // dispara a transition. Sem isso o navegador agrupa as duas mudanças e
  // o círculo aparece já expandido.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => circle.classList.add("is-animating"));
  });

  circleTimers.push(
    setTimeout(swap, CIRCLE_SWAP_AT),
    setTimeout(() => circle.classList.add("is-fading"), CIRCLE_FADE_AT),
    setTimeout(() => {
      circle.remove();
      if (activeCircle === circle) activeCircle = null;
    }, CIRCLE_REMOVE_AT),
  );
}

/* Os swatches são criados uma vez só. Trocar de tema apenas alterna classe e
   aria: reconstruir os 5 botões no meio da animação custava layout + paint
   justo no frame em que o tema já estava repintando a página inteira.

   O picker fica recolhido atrás de um botão de alternância (mesmo padrão
   aria-pressed do os-switcher, em vez do antigo role="radio"): a cor não é
   uma decisão que o visitante precisa resolver antes do download, então não
   compete o tempo todo com o CTA por atenção. */
function renderSwatches() {
  const wrap = document.getElementById("themePicker");
  if (!wrap) return;
  const active = currentThemeId();

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "theme-toggle";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Escolher tema de cor");
  const setOpen = (open) => {
    wrap.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => setOpen(!wrap.classList.contains("is-open")));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && wrap.classList.contains("is-open")) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!wrap.contains(event.target)) setOpen(false);
  });
  wrap.appendChild(toggle);

  const list = document.createElement("div");
  list.className = "theme-swatches";
  wrap.appendChild(list);

  for (const theme of THEMES) {
    const swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "theme-swatch" + (theme.id === active ? " is-active" : "");
    swatch.dataset.theme = theme.id;
    swatch.style.background = `linear-gradient(135deg, ${theme.accent}, ${theme.accentBright})`;
    swatch.setAttribute("aria-pressed", String(theme.id === active));
    swatch.setAttribute("aria-label", theme.label);
    swatch.addEventListener("click", () => setTheme(theme.id, swatch));
    list.appendChild(swatch);
  }
}

function updateActiveSwatch() {
  const active = currentThemeId();
  for (const swatch of document.querySelectorAll(".theme-swatch")) {
    const isActive = swatch.dataset.theme === active;
    swatch.classList.toggle("is-active", isActive);
    swatch.setAttribute("aria-pressed", String(isActive));
  }
}

applyTheme(resolveInitialTheme(readSavedThemeId()));
renderSwatches();
