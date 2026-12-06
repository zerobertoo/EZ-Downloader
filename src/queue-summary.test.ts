import { describe, expect, it } from "vitest";
import { countdownLabel, queueSummary } from "./queue-summary";

const item = (phase: string, percent = 0) => ({ phase, percent });

describe("queueSummary", () => {
  it("fica vazio sem itens", () => {
    expect(queueSummary([])).toBe("");
  });

  it("conta cada situação e omite as que não existem", () => {
    const text = queueSummary([item("active", 40), item("active", 60), item("queued"), item("queued"), item("queued"), item("done", 100), item("failed")]);
    expect(text).toBe("2 baixando (50%) · 3 na fila · 1 concluído · 1 falhou");
  });

  it("usa o plural certo", () => {
    expect(queueSummary([item("done", 100), item("done", 100)])).toBe("2 concluídos");
    expect(queueSummary([item("failed"), item("failed")])).toBe("2 falharam");
    expect(queueSummary([item("paused")])).toBe("1 pausado");
    expect(queueSummary([item("cancelled"), item("cancelled")])).toBe("2 cancelados");
  });
});

describe("countdownLabel", () => {
  it("mostra quanto falta para um agendamento", () => {
    expect(countdownLabel(1_000_000 + 45_000, 1_000_000)).toBe("em 45 s");
    expect(countdownLabel(1_000_000 + 12 * 60_000, 1_000_000)).toBe("em 12 min");
    expect(countdownLabel(1_000_000 + 125 * 60_000, 1_000_000)).toBe("em 2 h 05 min");
  });

  it("não mostra tempo negativo", () => {
    expect(countdownLabel(1_000_000, 2_000_000)).toBe("agora");
  });
});
