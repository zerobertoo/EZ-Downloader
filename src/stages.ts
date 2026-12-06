const STAGE_LABELS: Record<string, string> = {
  downloading: "Baixando",
  merging: "Mesclando vídeo e áudio",
  "extracting-audio": "Extraindo o áudio",
  "embedding-thumbnail": "Embutindo a miniatura",
  "writing-metadata": "Gravando os metadados",
  "embedding-subtitles": "Embutindo as legendas",
  sponsorblock: "Consultando o SponsorBlock",
  "editing-chapters": "Ajustando os capítulos",
  moving: "Movendo para a pasta final",
  fixing: "Corrigindo o arquivo",
  "reading-formats": "Lendo os formatos disponíveis",
  "solving-challenge":
    "Resolvendo a verificação de segurança do site (a etapa mais demorada)",
};

export function stageLabel(key: string, detail: string | null): string {
  if (key === "extracting") {
    return detail ? `Consultando ${detail}` : "Consultando o site";
  }
  const known = STAGE_LABELS[key];
  if (known) return known;
  return detail ? `Processando (${detail})` : "Processando";
}

export function formatElapsed(milliseconds: number): string {
  const totalSeconds = Math.floor(Math.max(0, milliseconds) / 1000);
  if (totalSeconds < 60) return `${totalSeconds} s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes} min ${seconds} s`;
}
