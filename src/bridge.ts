import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export interface AppInfo {
  version: string;
  name: string;
  description: string;
  author: string;
  repository: string;
}

export interface FormatOption {
  id: string;
  type: "best" | "combined" | "video" | "audio";
  label: string;
  ext: string;
  height?: number;
  width?: number;
  fps?: number;
  abr?: number;
  filesize?: number;
}

export interface VideoPreview {
  title: string;
  author: string | null;
  thumbnail: string | null;
}

export interface FormatsResult {
  formats: FormatOption[];
  title: string | null;
  thumbnail: string | null;
  uploader: string | null;
}

export interface DownloadProgress {
  id: string;
  percent: number;
  speed: string | null;
  eta: string | null;
  downloadedBytes: number | null;
  totalBytes: number | null;
  fragments: [number, number] | null;
}

export interface DownloadItemPosition {
  id: string;
  index: number;
  count: number;
}

export interface StageUpdate {
  key: string;
  detail: string | null;
}

export interface DownloadStageEvent extends StageUpdate {
  id: string;
}

export interface DownloadFinished {
  id: string;
  status: "done" | "failed" | "cancelled";
  /** Pasta de destino. */
  path: string | null;
  /** Arquivo final baixado — base da conversão de codec. */
  filePath: string | null;
  error: string | null;
}

export interface MediaReport {
  videoCodec: string | null;
  audioCodec: string | null;
  needsConversion: boolean;
  /** Encoder que seria usado, ex: "GPU NVIDIA (NVENC)" ou "CPU (x264)". */
  encoder: string;
  gpu: boolean;
}

export interface ConversionProgress {
  id: string;
  percent: number;
}

export interface ConversionFinished {
  id: string;
  status: "done" | "failed" | "cancelled";
  path: string | null;
  error: string | null;
}

export interface StartDownloadOptions {
  sectionStart?: string;
  sectionEnd?: string;
  subLangs?: string;
  extraArgs?: string;
  cookiesBrowser?: string;
  limitRate?: string;
  nameTemplate?: string;
  embedThumbnail?: boolean;
  embedChapters?: boolean;
  embedMetadata?: boolean;
  sponsorblock?: "remove" | "mark";
  proxy?: string;
  /** Segundos Unix (UTC): o download só começa a partir desse instante. */
  scheduledAt?: number;
}

/** Item pendente da fila persistida no backend (terminados vão para o histórico). */
export interface QueueItem {
  id: string;
  url: string;
  format: string;
  title: string | null;
  outputDir: string;
  options: {
    section: [string, string] | null;
    subLangs: string | null;
    extraArgs: string | null;
    cookiesBrowser: string | null;
    limitRate: string | null;
    nameTemplate: string | null;
    embedThumbnail: boolean;
    embedChapters: boolean;
    embedMetadata: boolean;
    sponsorblock: "remove" | "mark" | null;
    proxy: string | null;
  };
  status: "queued" | "active" | "paused";
  scheduledAt: number | null;
}

export interface Preset {
  name: string;
  nameTemplate: string | null;
  embedThumbnail: boolean;
  embedChapters: boolean;
  embedMetadata: boolean;
  sponsorblock: "remove" | "mark" | null;
}

export interface Settings {
  maxConcurrent: number;
  downloadPath: string | null;
  clipboardMonitor: boolean;
  presets: Preset[];
  defaultProxy: string | null;
}

export interface PlaylistItem {
  url: string;
  title: string | null;
  durationSeconds: number | null;
}

export interface PlaylistResult {
  title: string | null;
  items: PlaylistItem[];
}

export interface DebugCommand {
  id: string;
  command: string;
}

export interface DebugLine {
  id: string;
  stream: "stdout" | "stderr";
  text: string;
}

export interface HistoryEntry {
  id: string;
  url: string;
  title: string | null;
  format: string;
  outputPath: string;
  status: "done" | "failed" | "cancelled";
  error: string | null;
  finishedAt: string;
}

export const bridge = {
  getVersion: (): Promise<string> => invoke("get_version"),

  getAppInfo: (): Promise<AppInfo> => invoke("get_app_info"),

  getFormats: (url: string): Promise<FormatsResult> => invoke("get_formats", { url }),

  getPreview: (url: string): Promise<VideoPreview | null> => invoke("get_preview", { url }),

  /** Retorna o id do download imediatamente — o fim chega via evento "download-finished". */
  startDownload: (
    url: string,
    format: string,
    outputPath: string,
    title?: string,
    options: StartDownloadOptions = {}
  ): Promise<string> =>
    invoke("start_download", {
      url,
      format,
      outputPath,
      title: title ?? null,
      sectionStart: options.sectionStart ?? null,
      sectionEnd: options.sectionEnd ?? null,
      subLangs: options.subLangs ?? null,
      extraArgs: options.extraArgs ?? null,
      cookiesBrowser: options.cookiesBrowser ?? null,
      limitRate: options.limitRate ?? null,
      nameTemplate: options.nameTemplate ?? null,
      embedThumbnail: options.embedThumbnail ?? null,
      embedChapters: options.embedChapters ?? null,
      embedMetadata: options.embedMetadata ?? null,
      sponsorblock: options.sponsorblock ?? null,
      proxy: options.proxy ?? null,
      scheduledAt: options.scheduledAt ?? null,
    }),

  selectDownloadPath: (): Promise<string | null> => invoke("select_download_path"),

  getDownloadsPath: (): Promise<string | null> => invoke("get_downloads_path"),

  openPath: (path: string): Promise<void> => invoke("open_path", { path }),

  cancelDownload: (id: string): Promise<void> => invoke("cancel_download", { id }),

  pauseDownload: (id: string): Promise<void> => invoke("pause_download", { id }),

  resumeDownload: (id: string): Promise<void> => invoke("resume_download", { id }),

  reorderDownload: (id: string, newIndex: number): Promise<void> => invoke("reorder_download", { id, newIndex }),

  getQueue: (): Promise<QueueItem[]> => invoke("get_queue"),

  getSettings: (): Promise<Settings> => invoke("get_settings"),

  setMaxConcurrent: (value: number): Promise<Settings> => invoke("set_max_concurrent", { value }),

  setDownloadPath: (path: string | null): Promise<Settings> => invoke("set_download_path", { path }),

  setClipboardMonitor: (enabled: boolean): Promise<Settings> => invoke("set_clipboard_monitor", { enabled }),

  savePreset: (preset: Preset): Promise<Settings> => invoke("save_preset", { preset }),

  deletePreset: (name: string): Promise<Settings> => invoke("delete_preset", { name }),

  setDefaultProxy: (proxy: string | null): Promise<Settings> => invoke("set_default_proxy", { proxy }),

  getPlaylist: (url: string, cookiesBrowser?: string): Promise<PlaylistResult> =>
    invoke("get_playlist", { url, cookiesBrowser: cookiesBrowser ?? null }),

  findDuplicates: (urls: string[]): Promise<number[]> => invoke("find_duplicates", { urls }),

  onQueueChanged: (callback: (items: QueueItem[]) => void): Promise<UnlistenFn> =>
    listen<QueueItem[]>("queue-changed", (event) => callback(event.payload)),

  getHistory: (): Promise<HistoryEntry[]> =>
    invoke<
      { id: string; url: string; title: string | null; format: string; output_path: string; status: string; error: string | null; finished_at: string }[]
    >("get_history").then((entries) =>
      entries.map((e) => ({
        id: e.id,
        url: e.url,
        title: e.title,
        format: e.format,
        outputPath: e.output_path,
        status: e.status as HistoryEntry["status"],
        error: e.error,
        finishedAt: e.finished_at,
      }))
    ),

  clearHistory: (): Promise<void> => invoke("clear_history"),

  analyzeMedia: (path: string): Promise<MediaReport> => invoke("analyze_media", { path }),

  /** `id` é o do download de origem; o fim chega via "conversion-finished". */
  startConversion: (id: string, path: string, outputDir?: string): Promise<void> =>
    invoke("start_conversion", { id, path, outputDir: outputDir ?? null }),

  cancelConversion: (id: string): Promise<void> => invoke("cancel_conversion", { id }),

  onConversionProgress: (callback: (progress: ConversionProgress) => void): Promise<UnlistenFn> =>
    listen<ConversionProgress>("conversion-progress", (event) => callback(event.payload)),

  onConversionFinished: (callback: (finished: ConversionFinished) => void): Promise<UnlistenFn> =>
    listen<ConversionFinished>("conversion-finished", (event) => callback(event.payload)),

  onDownloadProgress: (callback: (progress: DownloadProgress) => void): Promise<UnlistenFn> =>
    listen<DownloadProgress>("download-progress", (event) => callback(event.payload)),

  onDownloadStage: (callback: (stage: DownloadStageEvent) => void): Promise<UnlistenFn> =>
    listen<DownloadStageEvent>("download-stage", (event) => callback(event.payload)),

  onDownloadItem: (callback: (position: DownloadItemPosition) => void): Promise<UnlistenFn> =>
    listen<DownloadItemPosition>("download-item", (event) => callback(event.payload)),

  onFormatsStage: (callback: (stage: StageUpdate) => void): Promise<UnlistenFn> =>
    listen<StageUpdate>("formats-stage", (event) => callback(event.payload)),

  onDownloadFinished: (callback: (finished: DownloadFinished) => void): Promise<UnlistenFn> =>
    listen<DownloadFinished>("download-finished", (event) => callback(event.payload)),

  onDebugCommand: (callback: (command: DebugCommand) => void): Promise<UnlistenFn> =>
    listen<DebugCommand>("download-debug-command", (event) => callback(event.payload)),

  onDebugLine: (callback: (line: DebugLine) => void): Promise<UnlistenFn> =>
    listen<DebugLine>("download-debug-line", (event) => callback(event.payload)),
};
