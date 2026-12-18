import { $typst } from "@myriaddreamin/typst.ts";
import compilerWasmUrl from "@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm?url";
import rendererWasmUrl from "@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm?url";

let initialized = false;

function ensureInit() {
  if (initialized) return;
  initialized = true;
  $typst.setCompilerInitOptions({
    getModule: () => compilerWasmUrl,
  });
  $typst.setRendererInitOptions({
    getModule: () => rendererWasmUrl,
  });
}

type WorkerRequest =
  | { id: number; type: "svg"; mainContent: string }
  | { id: number; type: "pdf"; mainContent: string };

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, type, mainContent } = event.data;
  try {
    ensureInit();
    if (type === "svg") {
      const svg = await $typst.svg({ mainContent });
      self.postMessage({ id, ok: true, svg });
    } else if (type === "pdf") {
      const pdfBytes = await $typst.pdf({ mainContent });
      if (!pdfBytes) {
        throw new Error("Typst returned empty PDF output.");
      }
      const buffer = pdfBytes.buffer.slice(
        pdfBytes.byteOffset,
        pdfBytes.byteOffset + pdfBytes.byteLength
      );
      (self as unknown as Worker).postMessage(
        { id, ok: true, pdf: buffer },
        [buffer]
      );
    }
  } catch (err: any) {
    self.postMessage({
      id,
      ok: false,
      error: err?.message || String(err),
    });
  }
};
