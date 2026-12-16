export const THEMES = [
  { id: "ember", label: "Brasa", accent: "#f97316", accentBright: "#fb923c" },
  { id: "azure", label: "Azul", accent: "#38bdf8", accentBright: "#7dd3fc" },
  { id: "verdant", label: "Verde", accent: "#34d399", accentBright: "#6ee7b7" },
  { id: "violet", label: "Violeta", accent: "#a78bfa", accentBright: "#c4b5fd" },
  { id: "rose", label: "Rosa", accent: "#fb7185", accentBright: "#fda4af" },
];

export function findTheme(id) {
  return THEMES.find((theme) => theme.id === id) ?? null;
}

/** Brasa é a cor do banner, do ícone e do app: quem chega pelo link vê a mesma marca. */
export function resolveInitialTheme(savedId) {
  return findTheme(savedId) ?? THEMES[0];
}
