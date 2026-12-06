interface SummarizableItem {
  phase: string;
  percent: number;
}

const SINGULAR_AND_PLURAL: Record<string, [string, string]> = {
  queued: ["na fila", "na fila"],
  paused: ["pausado", "pausados"],
  done: ["concluído", "concluídos"],
  failed: ["falhou", "falharam"],
  cancelled: ["cancelado", "cancelados"],
};

const DISPLAY_ORDER = ["queued", "paused", "done", "failed", "cancelled"];

export function queueSummary(items: SummarizableItem[]): string {
  const parts: string[] = [];
  const active = items.filter((item) => item.phase === "active");
  if (active.length > 0) {
    const average = Math.round(active.reduce((sum, item) => sum + item.percent, 0) / active.length);
    parts.push(`${active.length} baixando (${average}%)`);
  }
  for (const phase of DISPLAY_ORDER) {
    const count = items.filter((item) => item.phase === phase).length;
    if (count === 0) continue;
    const [singular, plural] = SINGULAR_AND_PLURAL[phase];
    parts.push(`${count} ${count === 1 ? singular : plural}`);
  }
  return parts.join(" · ");
}

export function countdownLabel(targetMilliseconds: number, nowMilliseconds: number): string {
  const totalSeconds = Math.floor((targetMilliseconds - nowMilliseconds) / 1000);
  if (totalSeconds <= 0) return "agora";
  if (totalSeconds < 60) return `em ${totalSeconds} s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) return `em ${totalMinutes} min`;
  const minutes = String(totalMinutes % 60).padStart(2, "0");
  return `em ${Math.floor(totalMinutes / 60)} h ${minutes} min`;
}
