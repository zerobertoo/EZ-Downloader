import { describe, expect, it } from "vitest";
import { packRadii } from "./tape";

describe("packRadii", () => {
  it("começa com o pacote da esquerda cheio e o da direita vazio", () => {
    const { left, right } = packRadii(0);
    expect(left).toBeGreaterThan(right);
  });

  it("termina com o pacote da direita cheio e o da esquerda vazio", () => {
    const { left, right } = packRadii(1);
    expect(right).toBeGreaterThan(left);
  });

  it("conserva a área da fita enrolada em qualquer ponto", () => {
    const area = (progress: number) => {
      const { left, right } = packRadii(progress);
      return left ** 2 + right ** 2;
    };
    expect(area(0.37)).toBeCloseTo(area(0), 5);
    expect(area(0.8)).toBeCloseTo(area(0), 5);
  });

  it("nunca passa do tamanho da janela", () => {
    expect(Math.max(packRadii(0).left, packRadii(1).right)).toBeLessThanOrEqual(13.2);
  });
});
