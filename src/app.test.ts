import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./bridge", () => ({
  bridge: {
    getFormats: vi.fn(),
    getPreview: vi.fn(),
  },
}));

import { bridge, type FormatsResult, type VideoPreview } from "./bridge";
import { buildApp, handleFetchFormats } from "./app";
import { setMode } from "./mode";
import { state } from "./state";
import { refs } from "./ui/refs";

const mocked = vi.mocked(bridge);

const FORMATS: FormatsResult = {
  formats: [{ id: "best", label: "Melhor", type: "best", ext: "mp4" } as FormatsResult["formats"][number]],
  title: "Título dos formatos",
  thumbnail: null,
  uploader: null,
};
const PREVIEW: VideoPreview = { title: "Me at the zoo", author: "jawed", thumbnail: "https://i.ytimg.com/x.jpg" };

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

function typeUrl(url: string) {
  refs.urlInput.value = url;
}

describe("prévia durante a busca de formatos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setMode("advanced");
    state.phase = "idle";
    const root = document.createElement("div");
    document.body.append(root);
    buildApp(root);
  });

  it("preenche o painel de carregamento enquanto os formatos não chegam", async () => {
    mocked.getFormats.mockReturnValue(new Promise(() => {}));
    mocked.getPreview.mockResolvedValue(PREVIEW);
    typeUrl("https://www.youtube.com/watch?v=jNQXAC9IVRw");

    void handleFetchFormats();
    await flush();

    expect(refs.loadingPanel.textContent).toContain("Me at the zoo");
    expect(refs.loadingPanel.textContent).toContain("jawed");
  });

  it("ignora a prévia que chega depois dos formatos", async () => {
    const preview = deferred<VideoPreview | null>();
    mocked.getFormats.mockResolvedValue(FORMATS);
    mocked.getPreview.mockReturnValue(preview.promise);
    typeUrl("https://www.youtube.com/watch?v=jNQXAC9IVRw");

    await handleFetchFormats();
    preview.resolve(PREVIEW);
    await flush();

    expect(refs.videoTitle.textContent).toBe("Título dos formatos");
    expect(refs.loadingPanel.textContent).not.toContain("Me at the zoo");
  });

  it("ignora a prévia de um link anterior", async () => {
    const firstPreview = deferred<VideoPreview | null>();
    const firstFormats = deferred<FormatsResult>();
    mocked.getFormats.mockReturnValueOnce(firstFormats.promise).mockReturnValueOnce(new Promise(() => {}));
    mocked.getPreview.mockReturnValueOnce(firstPreview.promise).mockResolvedValueOnce(null);

    typeUrl("https://www.youtube.com/watch?v=aaa");
    void handleFetchFormats();
    firstFormats.resolve({ ...FORMATS, formats: [] });
    await flush();

    typeUrl("https://www.youtube.com/watch?v=bbb");
    void handleFetchFormats();
    firstPreview.resolve(PREVIEW);
    await flush();

    expect(refs.loadingPanel.textContent).not.toContain("Me at the zoo");
  });
});
