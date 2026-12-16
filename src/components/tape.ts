import { clamp } from "./dom";

export type TapeState = "queued" | "active" | "paused" | "done" | "failed" | "cancelled" | "loading";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const LEFT_CENTER = { x: 24, y: 42 };
const RIGHT_CENTER = { x: 96, y: 42 };
const PACK_MAX_RADIUS = 13.2;
const PACK_MIN_RADIUS = 7.6;

export interface TapeControl {
  element: SVGSVGElement;
  update(state: TapeState, percent: number): void;
}

/**
 * Raio dos dois pacotes de fita para um progresso de 0 a 1. A área de fita se conserva: o que
 * sai do pacote da esquerda entra no da direita, então a soma dos quadrados dos raios é constante.
 */
export function packRadii(progress: number): { left: number; right: number } {
  const radius = (share: number) => Math.sqrt(PACK_MIN_RADIUS ** 2 + (PACK_MAX_RADIUS ** 2 - PACK_MIN_RADIUS ** 2) * share);
  return { left: radius(1 - progress), right: radius(progress) };
}

const spokes = (cx: number, cy: number) =>
  [0, 60, 120].map((angle) => `<rect x="${cx - 0.8}" y="${cy - 5.2}" width="1.6" height="10.4" rx="0.8" transform="rotate(${angle} ${cx} ${cy})"/>`).join("");

const hub = (center: { x: number; y: number }, side: string) =>
  `<g class="tape__hub tape__hub--${side}"><circle class="tape__hub-ring" cx="${center.x}" cy="${center.y}" r="6.2"/><g class="tape__spokes">${spokes(center.x, center.y)}</g><circle class="tape__hub-core" cx="${center.x}" cy="${center.y}" r="1.9"/></g>`;

/**
 * Fita VHS fechada, vista de cima como na caixa de verdade: aba na borda de cima, etiqueta no
 * centro e uma janela de cada lado com um carretel. O progresso é a fita passando de um carretel
 * ao outro: o pacote da esquerda encolhe e o da direita cresce. Em movimento reduzido os
 * carretéis ficam parados, mas o tamanho dos pacotes continua dizendo quanto falta.
 */
export function createTape(format: string): TapeControl {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("viewBox", "0 0 120 76");
  svg.setAttribute("class", "tape");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.innerHTML = `
    <rect class="tape__shell" x="1" y="1" width="118" height="74" rx="6"/>
    <rect class="tape__flap" x="1.75" y="1.75" width="116.5" height="9" rx="5"/>
    <rect class="tape__notch" x="54" y="1.75" width="12" height="4" rx="1"/>
    <rect class="tape__panel" x="5" y="14" width="110" height="57" rx="4"/>
    <rect class="tape__window" x="8" y="24" width="32" height="36" rx="9"/>
    <rect class="tape__window" x="80" y="24" width="32" height="36" rx="9"/>
    <circle class="tape__pack tape__pack--left" cx="${LEFT_CENTER.x}" cy="${LEFT_CENTER.y}" r="${PACK_MAX_RADIUS}"/>
    <circle class="tape__pack tape__pack--right" cx="${RIGHT_CENTER.x}" cy="${RIGHT_CENTER.y}" r="${PACK_MIN_RADIUS}"/>
    ${hub(LEFT_CENTER, "left")}
    ${hub(RIGHT_CENTER, "right")}
    <rect class="tape__label" x="45" y="22" width="30" height="40" rx="2"/>
    <rect class="tape__label-band" x="45" y="22" width="30" height="5" rx="2"/>
    <rect class="tape__label-band" x="45" y="25" width="30" height="2"/>
    <rect class="tape__label-band" x="45" y="58" width="30" height="4" rx="2"/>
    <rect class="tape__label-band" x="45" y="58" width="30" height="2"/>
    <text class="tape__format" x="60" y="41" font-size="9" font-weight="800" text-anchor="middle">${format.replace(/[<>&"]/g, "")}</text>
    <rect class="tape__rule" x="49" y="46" width="22" height="1" rx="0.5"/>
    <rect class="tape__rule" x="49" y="50" width="22" height="1" rx="0.5"/>
    <path class="tape__loose" d="M24 60 C 24 70, 34 68, 38 73 S 52 76, 58 78"/>
  `;

  const left = svg.querySelector<SVGCircleElement>(".tape__pack--left")!;
  const right = svg.querySelector<SVGCircleElement>(".tape__pack--right")!;

  return {
    element: svg,
    update(state, percent) {
      const progress = state === "done" ? 1 : clamp(percent, 0, 100) / 100;
      const radii = packRadii(progress);
      left.setAttribute("r", radii.left.toFixed(2));
      right.setAttribute("r", radii.right.toFixed(2));
      svg.dataset.state = state;
    },
  };
}
