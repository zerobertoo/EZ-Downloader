/** Textos de cada situação da página; o diagnóstico de cada uma é diferente. */
export const VIEW_COPY = {
  mobile: {
    note: "O EZ Downloader é um app para computador. Abra este site no Windows, no Mac ou no Linux para baixar.",
  },
  undetected: {
    note: "Não identificamos o seu sistema. Escolha o seu abaixo:",
  },
  "api-failed": {
    note: "Não consegui buscar a versão mais nova agora. Baixe pela página de versões no GitHub.",
  },
};

/**
 * Decide o que a página mostra. Celular vale mais que tudo (não há o que instalar),
 * e a falha da API vale mais que a detecção (sem versão não existe link direto).
 */
export function chooseDownloadView(release, detectedKey) {
  if (detectedKey === "mobile") return { view: "mobile" };
  if (!release) return { view: "api-failed" };
  if (!detectedKey) return { view: "undetected" };
  return { view: "direct", key: detectedKey };
}

/** fetch que desiste depois de `milliseconds`, para o botão nunca ficar preso em "procurando". */
export async function fetchWithTimeout(url, milliseconds, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), milliseconds);
  try {
    return await fetchImpl(url, { signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error(`Tempo esgotado depois de ${milliseconds} ms ao buscar ${url}`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
