import { formatFileSize } from "./utils";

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
  if (key === "retrying") {
    return detail ? `Tentando de novo (${detail})` : "Tentando de novo";
  }
  if (key === "waiting") {
    const seconds = Math.round(Number(detail));
    return Number.isFinite(seconds) && detail
      ? `Aguardando ${seconds} s (pausa exigida pelo site)`
      : "Aguardando (pausa exigida pelo site)";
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

export interface ProgressDetailInput {
  downloadedBytes: number | null;
  totalBytes: number | null;
  fragments: [number, number] | null;
}

export function progressDetail({ downloadedBytes, totalBytes, fragments }: ProgressDetailInput): string | null {
  const parts: string[] = [];
  if (downloadedBytes !== null) {
    const size = formatFileSize(downloadedBytes);
    parts.push(totalBytes !== null ? `${size} de ${formatFileSize(totalBytes)}` : size);
  }
  if (fragments) parts.push(`fragmento ${fragments[0]}/${fragments[1]}`);
  return parts.length ? parts.join(" · ") : null;
}

export function itemLabel({ index, count }: { index: number; count: number }): string {
  return `Item ${index} de ${count}`;
}
