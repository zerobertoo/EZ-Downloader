import { clamp } from "./dom";

export type TapeState = "queued" | "active" | "paused" | "done" | "failed" | "cancelled" | "loading";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const LEFT_CENTER = { x: 42, y: 53 };
const RIGHT_CENTER = { x: 78, y: 53 };
const PACK_MAX_RADIUS = 14.2;
const PACK_MIN_RADIUS = 8.2;

const GUIDE_LEFT = { x: 25, y: 65 };
const GUIDE_RIGHT = { x: 95, y: 65 };
const GUIDE_RADIUS = 2.2;

type Point = { x: number; y: number };

/**
 * Caminho da fita como numa VHS real: sai do pacote esquerdo pelo lado de fora, contorna o
 * pino-guia do canto da frente, atravessa a abertura em linha reta e sobe pelo outro pino até
 * o pacote direito. O pino fica à esquerda/direita do pacote, então cada pacote tem duas
 * tangentes até ele e vale a que encosta mais para fora.
 */
export function tapePath(leftRadius: number, rightRadius: number): string {
  const outerTangent = (center: Point, radius: number, guide: Point, outwardSign: 1 | -1): Point => {
    const dx = guide.x - center.x;
    const dy = guide.y - center.y;
    const base = Math.atan2(dy, dx);
    const spread = Math.acos(radius / Math.hypot(dx, dy));
    const candidates = [base - spread, base + spread].map((angle) => ({
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle),
    }));
    return candidates.reduce((best, next) => (next.x * outwardSign > best.x * outwardSign ? next : best));
  };
  const format = (point: Point) => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  const from = outerTangent(LEFT_CENTER, leftRadius, GUIDE_LEFT, -1);
  const to = outerTangent(RIGHT_CENTER, rightRadius, GUIDE_RIGHT, 1);
  return `M${format(from)} L${format(GUIDE_LEFT)} L${format(GUIDE_RIGHT)} L${format(to)}`;
}

export interface TapeControl {
  element: SVGSVGElement;
  update(state: TapeState, percent: number): void;
}

const spokes = (cx: number, cy: number) =>
  [0, 60, 120].map((angle) => `<rect x="${cx - 0.9}" y="${cy - 6}" width="1.8" height="12" rx="0.9" transform="rotate(${angle} ${cx} ${cy})"/>`).join("");

/**
 * Fita VHS desenhada à mão em SVG. O progresso é a fita passando de um carretel ao outro:
 * o pacote da esquerda encolhe e o da direita cresce. Em movimento reduzido os carretéis ficam
 * parados, mas o tamanho dos pacotes continua dizendo quanto falta.
 */
export function createTape(format: string): TapeControl {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("viewBox", "0 0 120 76");
  svg.setAttribute("class", "tape");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.innerHTML = `
    <rect class="tape__shell" x="1" y="1" width="118" height="74" rx="8"/>
    <rect class="tape__screw" x="5" y="5" width="3" height="3" rx="1.5"/>
    <rect class="tape__screw" x="112" y="5" width="3" height="3" rx="1.5"/>
    <rect class="tape__label" x="9" y="8" width="102" height="24" rx="3"/>
    <rect class="tape__label-band" x="9" y="8" width="102" height="7" rx="3"/>
    <rect class="tape__label-band tape__label-band--flat" x="9" y="12" width="102" height="3"/>
    <text class="tape__format" x="14" y="27" font-size="9" font-weight="800">${format.replace(/[<>&"]/g, "")}</text>
    <rect class="tape__rule" x="46" y="22" width="58" height="1.2" rx="0.6"/>
    <rect class="tape__rule" x="46" y="26.5" width="42" height="1.2" rx="0.6"/>
    <rect class="tape__window" x="21" y="38" width="78" height="31" rx="15.5"/>
    <path class="tape__run" d="${tapePath(PACK_MAX_RADIUS, PACK_MIN_RADIUS)}"/>
    <circle class="tape__guide" cx="${GUIDE_LEFT.x}" cy="${GUIDE_LEFT.y}" r="${GUIDE_RADIUS}"/>
    <circle class="tape__guide" cx="${GUIDE_RIGHT.x}" cy="${GUIDE_RIGHT.y}" r="${GUIDE_RADIUS}"/>
    <circle class="tape__pack tape__pack--left" cx="${LEFT_CENTER.x}" cy="${LEFT_CENTER.y}" r="${PACK_MAX_RADIUS}"/>
    <circle class="tape__pack tape__pack--right" cx="${RIGHT_CENTER.x}" cy="${RIGHT_CENTER.y}" r="${PACK_MIN_RADIUS}"/>
    <path class="tape__strand" d="${tapePath(PACK_MAX_RADIUS, PACK_MIN_RADIUS)}"/>
    <circle class="tape__roller" cx="60" cy="${GUIDE_LEFT.y}" r="2"/>
    <g class="tape__hub tape__hub--left"><circle class="tape__hub-ring" cx="${LEFT_CENTER.x}" cy="${LEFT_CENTER.y}" r="7.4"/><g class="tape__spokes">${spokes(LEFT_CENTER.x, LEFT_CENTER.y)}</g><circle class="tape__hub-core" cx="${LEFT_CENTER.x}" cy="${LEFT_CENTER.y}" r="2.1"/></g>
    <g class="tape__hub tape__hub--right"><circle class="tape__hub-ring" cx="${RIGHT_CENTER.x}" cy="${RIGHT_CENTER.y}" r="7.4"/><g class="tape__spokes">${spokes(RIGHT_CENTER.x, RIGHT_CENTER.y)}</g><circle class="tape__hub-core" cx="${RIGHT_CENTER.x}" cy="${RIGHT_CENTER.y}" r="2.1"/></g>
    <path class="tape__loose" d="M78 67 C 70 76, 60 70, 52 74 S 36 72, 30 75"/>
  `;

  const left = svg.querySelector<SVGCircleElement>(".tape__pack--left")!;
  const right = svg.querySelector<SVGCircleElement>(".tape__pack--right")!;

  const run = svg.querySelector<SVGPathElement>(".tape__run")!;
  const strand = svg.querySelector<SVGPathElement>(".tape__strand")!;

  return {
    element: svg,
    update(state, percent) {
      const progress = state === "done" ? 1 : clamp(percent, 0, 100) / 100;
      // área da fita se conserva: o raio acompanha a raiz do que sobra e do que foi enrolado
      const radius = (share: number) => Math.sqrt(PACK_MIN_RADIUS ** 2 + (PACK_MAX_RADIUS ** 2 - PACK_MIN_RADIUS ** 2) * share);
      const leftRadius = radius(1 - progress);
      const rightRadius = radius(progress);
      left.setAttribute("r", leftRadius.toFixed(2));
      right.setAttribute("r", rightRadius.toFixed(2));
      const path = tapePath(leftRadius, rightRadius);
      run.setAttribute("d", path);
      strand.setAttribute("d", path);
      svg.dataset.state = state;
    },
  };
}
