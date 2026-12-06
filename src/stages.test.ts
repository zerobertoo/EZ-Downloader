import { describe, expect, it } from "vitest";
import { formatElapsed, stageLabel } from "./stages";

describe("stageLabel", () => {
  it("traduz as etapas conhecidas", () => {
    expect(stageLabel("downloading", null)).toBe("Baixando");
    expect(stageLabel("merging", null)).toBe("Mesclando vídeo e áudio");
    expect(stageLabel("extracting-audio", null)).toBe("Extraindo o áudio");
    expect(stageLabel("embedding-thumbnail", null)).toBe("Embutindo a miniatura");
    expect(stageLabel("writing-metadata", null)).toBe("Gravando os metadados");
    expect(stageLabel("embedding-subtitles", null)).toBe("Embutindo as legendas");
    expect(stageLabel("sponsorblock", null)).toBe("Consultando o SponsorBlock");
    expect(stageLabel("editing-chapters", null)).toBe("Ajustando os capítulos");
    expect(stageLabel("moving", null)).toBe("Movendo para a pasta final");
    expect(stageLabel("fixing", null)).toBe("Corrigindo o arquivo");
    expect(stageLabel("reading-formats", null)).toBe("Lendo os formatos disponíveis");
  });

  it("cita o site na extração e o nome do processador desconhecido", () => {
    expect(stageLabel("extracting", "youtube")).toBe("Consultando youtube");
    expect(stageLabel("extracting", null)).toBe("Consultando o site");
    expect(stageLabel("processing", "NovoProcessador")).toBe("Processando (NovoProcessador)");
    expect(stageLabel("processing", null)).toBe("Processando");
  });

  it("explica que a verificação de segurança é a etapa mais demorada", () => {
    expect(stageLabel("solving-challenge", null)).toContain("verificação de segurança");
  });

  it("aceita uma chave que o app ainda não conhece", () => {
    expect(stageLabel("etapa-do-futuro", null)).toBe("Processando");
  });
});

describe("formatElapsed", () => {
  it("mostra segundos e depois minutos", () => {
    expect(formatElapsed(0)).toBe("0 s");
    expect(formatElapsed(4_900)).toBe("4 s");
    expect(formatElapsed(59_999)).toBe("59 s");
    expect(formatElapsed(65_000)).toBe("1 min 05 s");
    expect(formatElapsed(3_725_000)).toBe("62 min 05 s");
  });

  it("não aceita tempo negativo", () => {
    expect(formatElapsed(-500)).toBe("0 s");
  });
});
