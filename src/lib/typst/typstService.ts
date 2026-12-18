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

  async exportPngFromSvg(
    svgMarkup: string,
    filename: string,
    scale = 3
  ): Promise<void> {
    if (!svgMarkup) throw new Error("No preview available to export.");
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgMarkup, "image/svg+xml");
    const svgEl = doc.querySelector("svg");
    if (!svgEl) throw new Error("Invalid Typst SVG output.");

    const vb = svgEl.getAttribute("viewBox")?.split(/\s+/).map(Number);
    const width =
      vb && vb.length === 4 ? vb[2] : parseFloat(svgEl.getAttribute("width") || "612");
    const height =
      vb && vb.length === 4 ? vb[3] : parseFloat(svgEl.getAttribute("height") || "792");

    svgEl.setAttribute("width", String(width));
    svgEl.setAttribute("height", String(height));

    const serialized = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([serialized], {
      type: "image/svg+xml;charset=utf-8",
    });
    const svgUrl = URL.createObjectURL(svgBlob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("Failed to rasterize SVG."));
        image.src = svgUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not create 2D canvas context.");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png")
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
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  }
}

export const typstService = new TypstService();
