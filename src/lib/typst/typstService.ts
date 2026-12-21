type PendingJob = {
  resolve: (value: any) => void;
  reject: (err: Error) => void;
};

export function dataUrlToBytes(dataUrl?: string | null): Uint8Array | null {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  try {
    const base64 = dataUrl.slice(commaIdx + 1);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

class TypstService {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, PendingJob>();
  private latestSvgRequestId = 0;

  private getWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL("./typst.worker.ts", import.meta.url), {
        type: "module",
      });
      this.worker.onmessage = (event) => {
        const { id, ok, svg, pdf, error } = event.data;
        const job = this.pending.get(id);
        if (!job) return;
        this.pending.delete(id);
        if (ok) {
          job.resolve(svg !== undefined ? svg : new Uint8Array(pdf));
        } else {
          job.reject(new Error(error || "Typst compilation failed"));
        }
      };
      this.worker.onerror = (err) => {
        for (const [, job] of this.pending) {
          job.reject(new Error(err.message || "Typst worker crashed"));
        }
        this.pending.clear();
        this.worker?.terminate();
        this.worker = null;
      };
    }
    return this.worker;
  }

  async compileToSvg(mainContent: string, photoDataUrl?: string): Promise<string | null> {
    const id = this.nextId++;
    this.latestSvgRequestId = id;
    const photoBytes = dataUrlToBytes(photoDataUrl);

    const svg = await new Promise<string>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.getWorker().postMessage({ id, type: "svg", mainContent, photoBytes });
    });

    if (id !== this.latestSvgRequestId) {
      return null;
    }
    return svg;
  }

  async compileToPdf(mainContent: string, photoDataUrl?: string): Promise<Uint8Array> {
    const id = this.nextId++;
    const photoBytes = dataUrlToBytes(photoDataUrl);
    return new Promise<Uint8Array>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.getWorker().postMessage({ id, type: "pdf", mainContent, photoBytes });
    });
  }

  async exportPdfDirect(
    mainContent: string,
    filename: string,
    photoDataUrl?: string
  ): Promise<void> {
    const [pdfjsLib, workerMod] = await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.mjs?url"),
    ]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
    const pdfBytes = await this.compileToPdf(mainContent, photoDataUrl);
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /**
   * Renders the compiled Typst PDF via pdfjs-dist onto an offscreen 2D canvas.
   * Avoids SVG <img> canvas tainting in Brave/Chromium and guarantees 1:1 parity with PDF.
   */
  async exportPngFromPdf(
    mainContent: string,
    filename: string,
    photoDataUrl?: string,
    scale = 2.5
  ): Promise<void> {
    const [pdfjsLib, workerMod] = await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.mjs?url"),
    ]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
    const pdfBytes = await this.compileToPdf(mainContent, photoDataUrl);
    const pdf = await pdfjsLib.getDocument({ data: pdfBytes }).promise;
    const pageCanvases: HTMLCanvasElement[] = [];

    let totalHeight = 0;
    let maxWidth = 0;
    const gap = 24;

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not create 2D canvas context.");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        viewport,
        canvas,
      } as any).promise;

      pageCanvases.push(canvas);
      maxWidth = Math.max(maxWidth, canvas.width);
      totalHeight += canvas.height + (i > 1 ? gap : 0);
    }

    let finalCanvas: HTMLCanvasElement;
    if (pageCanvases.length === 1) {
      finalCanvas = pageCanvases[0];
    } else {
      finalCanvas = document.createElement("canvas");
      finalCanvas.width = maxWidth;
      finalCanvas.height = totalHeight;
      const ctx = finalCanvas.getContext("2d");
      if (!ctx) throw new Error("Could not create 2D canvas context.");
      ctx.fillStyle = "#f4f4f0";
      ctx.fillRect(0, 0, maxWidth, totalHeight);

      let y = 0;
      for (const pc of pageCanvases) {
        ctx.drawImage(pc, 0, y);
        y += pc.height + gap;
      }
    }

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      finalCanvas.toBlob(resolve, "image/png")
    );
    if (!pngBlob) throw new Error("Failed to encode PNG.");

    const pngUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = filename.endsWith(".png") ? filename : `${filename}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
  }
}

export const typstService = new TypstService();
