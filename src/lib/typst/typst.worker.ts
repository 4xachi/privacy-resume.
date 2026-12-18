import { $typst, loadFonts } from "@myriaddreamin/typst.ts";
import compilerWasmUrl from "@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm?url";
import rendererWasmUrl from "@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm?url";

const LOCAL_FONT_FILES = [
  "/fonts/Inter-Regular.ttf",
  "/fonts/Inter-Bold.ttf",
  "/fonts/Inter-Italic.ttf",
  "/fonts/Lora-Regular.ttf",
  "/fonts/Lora-Bold.ttf",
  "/fonts/Lora-Italic.ttf",
  "/fonts/JetBrainsMono-Regular.ttf",
  "/fonts/JetBrainsMono-Bold.ttf",
  "/fonts/PlusJakartaSans-Regular.ttf",
  "/fonts/PlusJakartaSans-Bold.ttf",
  "/fonts/PlusJakartaSans-Italic.ttf",
];

let initialized = false;

function ensureInit() {
  if (initialized) return;
  initialized = true;

  const fontUrls = LOCAL_FONT_FILES.map((p) =>
    new URL(p, self.location.origin).toString()
  );

  $typst.setCompilerInitOptions({
    beforeBuild: [loadFonts(fontUrls)],
    getModule: () => compilerWasmUrl,
  });
  $typst.setRendererInitOptions({
    getModule: () => rendererWasmUrl,
  });
}

type WorkerRequest =
  | { id: number; type: "svg"; mainContent: string; photoBytes?: Uint8Array | null }
  | { id: number; type: "pdf"; mainContent: string; photoBytes?: Uint8Array | null };

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, type, mainContent, photoBytes } = event.data;
  try {
    ensureInit();

    if (photoBytes && photoBytes.byteLength > 0) {
      await $typst.mapShadow("/avatar.jpg", photoBytes);
    } else {
      await $typst.unmapShadow("/avatar.jpg").catch(() => {});
    }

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
