import { describe, expect, it } from "vitest";
import { tapePath } from "./tape";

function points(path: string): Array<{ x: number; y: number }> {
  const numbers = path.match(/-?\d+(\.\d+)?/g)!.map(Number);
  return [0, 2, 4, 6].map((index) => ({ x: numbers[index], y: numbers[index + 1] }));
}

describe("tapePath", () => {
  it("passa pelos dois pinos-guia da frente, de um canto ao outro, em linha reta", () => {
    const [, leftGuide, rightGuide] = points(tapePath(14.2, 8.2));
    expect(leftGuide.y).toBeCloseTo(rightGuide.y, 5);
    expect(leftGuide.x).toBeLessThan(rightGuide.x);
  });

  it("encosta na borda de cada pacote, pelo lado de fora", () => {
    const [leftPoint, , , rightPoint] = points(tapePath(14.2, 8.2));
    expect(Math.hypot(leftPoint.x - 42, leftPoint.y - 53)).toBeCloseTo(14.2, 1);
    expect(Math.hypot(rightPoint.x - 78, rightPoint.y - 53)).toBeCloseTo(8.2, 1);
    expect(leftPoint.x).toBeLessThan(42);
    expect(rightPoint.x).toBeGreaterThan(78);
  });

  it("é tangente ao pacote: o trecho até o pino é perpendicular ao raio", () => {
    const [leftPoint, leftGuide] = points(tapePath(14.2, 8.2));
    const radius = { x: leftPoint.x - 42, y: leftPoint.y - 53 };
    const segment = { x: leftGuide.x - leftPoint.x, y: leftGuide.y - leftPoint.y };
    // o caminho SVG é arredondado a 2 casas, o que desvia o produto escalar em centésimos
    expect(Math.abs(radius.x * segment.x + radius.y * segment.y)).toBeLessThan(0.2);
  });
});
