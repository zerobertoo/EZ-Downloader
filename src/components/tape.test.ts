import { describe, expect, it } from "vitest";
import { bottomTangent } from "./tape";

function parse(path: string): number[] {
  return path.match(/-?\d+(\.\d+)?/g)!.map(Number);
}

function distanceFromCenter(x: number, y: number, centerX: number) {
  return Math.hypot(x - centerX, y - 53);
}

describe("bottomTangent", () => {
  it("toca a borda dos dois pacotes e passa por baixo", () => {
    const [leftX, leftY, rightX, rightY] = parse(bottomTangent(14.2, 8.2));
    expect(distanceFromCenter(leftX, leftY, 42)).toBeCloseTo(14.2, 1);
    expect(distanceFromCenter(rightX, rightY, 78)).toBeCloseTo(8.2, 1);
    expect(leftY).toBeGreaterThan(53);
    expect(rightY).toBeGreaterThan(53);
  });

  it("fica horizontal quando os pacotes têm o mesmo tamanho", () => {
    const [, leftY, , rightY] = parse(bottomTangent(11, 11));
    expect(leftY).toBeCloseTo(rightY, 5);
  });

  it("sobe do lado do pacote menor", () => {
    const [, leftY, , rightY] = parse(bottomTangent(14.2, 8.2));
    expect(rightY).toBeLessThan(leftY);
  });
});
