// Heavy parsers (pdfjs-dist, mammoth, tesseract.js) are dynamically imported on demand
// so initial app boot stays fast on low-end devices.

export async function parseResumeFile(file: File, onProgress?: (msg: string) => void): Promise<string> {
  const fileType = file.name.split(".").pop()?.toLowerCase();
  
  if (fileType === "pdf") {
    onProgress?.("Reading PDF file structure...");
    try {
      const [pdfjsLib, workerMod] = await Promise.all([
        import("pdfjs-dist"),
        import("pdfjs-dist/build/pdf.worker.mjs?url"),
      ]);
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
      const arrayBuffer = await file.arrayBuffer();
      // Initialize loading task
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      
      let fullText = "";
      const totalPages = pdf.numPages;
      
      for (let i = 1; i <= totalPages; i++) {
        onProgress?.(`Extracting text from page ${i} of ${totalPages}...`);
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        
        // Reconstruct text using our robust column-aware layout algorithm
        const pageText = extractTextWithColumnAwareness(textContent.items);
        fullText += pageText + "\n";
      }
      
      if (!fullText.trim()) {
        onProgress?.("No readable text found. It seems to be a scanned PDF image. Initiating OCR fallback...");
        const { default: Tesseract } = await import("tesseract.js");
        let ocrText = "";
        for (let i = 1; i <= totalPages; i++) {
          onProgress?.(`Rendering page ${i} of ${totalPages} for OCR scan...`);
          const page = await pdf.getPage(i);
          
          // Render page to canvas for high quality OCR
          const viewport = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d");
          if (!context) {
            throw new Error("Could not create canvas context for OCR rendering.");
          }
          canvas.height = viewport.height;
          canvas.width = viewport.width;
          
          await page.render({
            canvasContext: context,
            viewport: viewport,
            canvas: canvas
          } as any).promise;
          
          const dataUrl = canvas.toDataURL("image/png");
          
          onProgress?.(`Performing OCR scan on page ${i} of ${totalPages}...`);
          const result = await Tesseract.recognize(
            dataUrl,
            "eng",
            {
              logger: (m) => {
                if (m.status === "recognizing text") {
                  const progress = Math.round(m.progress * 100);
                  onProgress?.(`OCR Scan Page ${i}: ${progress}%...`);
                }
              }
            }
          );
          
          ocrText += result.data.text + "\n";
        }
        
        if (!ocrText.trim()) {
          throw new Error("No readable text found in PDF. OCR scan failed to identify any text.");
        }
        
        return ocrText;
      }
      
      return fullText;
    } catch (e: any) {
      console.error("PDF Parsing failed", e);
      throw new Error(`PDF Parsing failed: ${e.message || e}`);
    }
  } 
  
  if (fileType === "docx" || fileType === "doc") {
    onProgress?.("Extracting text from Word document...");
    try {
      const mammothMod = await import("mammoth");
      const extractRawText =
        mammothMod.extractRawText || (mammothMod as any).default?.extractRawText;
      const arrayBuffer = await file.arrayBuffer();
      const result = await extractRawText({ arrayBuffer });
      if (!result.value.trim()) {
        throw new Error("No text found in Word document.");
      }
      return result.value;
    } catch (e: any) {
      console.error("DOCX Parsing failed", e);
      throw new Error(`Word Document Parsing failed: ${e.message || e}`);
    }
  } 
  
  if (["png", "jpg", "jpeg", "webp"].includes(fileType || "")) {
    onProgress?.("Initializing OCR engine (this may take a few seconds on first run)...");
    try {
      const { default: Tesseract } = await import("tesseract.js");
      const result = await Tesseract.recognize(
        file,
        "eng",
        {
          logger: (m) => {
            if (m.status === "recognizing text") {
              const progress = Math.round(m.progress * 100);
              onProgress?.(`Performing OCR scan: ${progress}% complete...`);
            }
          }
        }
      );
      
      const text = result.data.text;
      if (!text.trim()) {
        throw new Error("OCR finished, but no readable text was identified.");
      }
      return text;
    } catch (e: any) {
      console.error("OCR OCR scan failed", e);
      throw new Error(`OCR Text Scan failed: ${e.message || e}`);
    }
  }

  throw new Error("Unsupported file format. Please upload PDF, DOCX, or images (PNG, JPG, JPEG).");
}

function extractTextWithColumnAwareness(items: any[]): string {
  if (!items || items.length === 0) return "";

  // 1. Filter and normalize items (each text segment from pdfjs-dist)
  const normalized = items
    .map((item: any) => {
      // transform is [scaleX, skewX, skewY, scaleY, x, y]
      const x = item.transform ? item.transform[4] : 0;
      const y = item.transform ? item.transform[5] : 0;
      const width = item.width || 0;
      return {
        str: item.str || "",
        x,
        y,
        width,
        right: x + width,
      };
    })
    .filter((item) => item.str.trim().length > 0);

  if (normalized.length === 0) return "";

  // 2. Find page boundaries
  const minX = Math.min(...normalized.map(item => item.x));
  const maxX = Math.max(...normalized.map(item => item.right));
  const pageWidth = maxX - minX;

  // If active text area width is narrow, parse as single column
  if (pageWidth < 200) {
    return reconstructSimpleLines(normalized);
  }

  // Calculate the horizontal midpoint of active text area
  const centerX = minX + pageWidth / 2;

  // Count items starting in left/right halves
  const leftStartCount = normalized.filter(item => item.x < centerX - 20 && item.right < centerX + 50).length;
  const rightStartCount = normalized.filter(item => item.x > centerX - 20).length;
  const spanningCount = normalized.filter(item => item.x < centerX - 20 && item.right > centerX + 50).length;

  const totalSegmented = leftStartCount + rightStartCount;

  // Detect two-column layout: sufficient lines on left & right, and very few lines cross the center line
  const isTwoColumn = totalSegmented > 5 && (spanningCount / totalSegmented) < 0.25 && leftStartCount > 2 && rightStartCount > 2;

  if (!isTwoColumn) {
    return reconstructSimpleLines(normalized);
  }

  // 3. Segment items into Full-width Header, Left Column, Right Column, and Footer
  // We group text fragments by their vertical coordinate (y) with a small line threshold (e.g. 4 units)
  const yLines: { y: number; items: typeof normalized }[] = [];
  normalized.forEach(item => {
    let line = yLines.find(l => Math.abs(l.y - item.y) < 4);
    if (!line) {
      line = { y: item.y, items: [] };
      yLines.push(line);
    }
    line.items.push(item);
  });

  // Sort lines from top to bottom (y descending)
  yLines.sort((a, b) => b.y - a.y);

  const headerItems: typeof normalized = [];
  const leftColumnItems: typeof normalized = [];
  const rightColumnItems: typeof normalized = [];
  const footerItems: typeof normalized = [];

  yLines.forEach(line => {
    // Sort items in this line from left to right
    line.items.sort((a, b) => a.x - b.x);

    if (line.items.length === 1) {
      const item = line.items[0];
      if (item.x > centerX + 15) {
        rightColumnItems.push(item);
      } else if (item.right < centerX - 15) {
        leftColumnItems.push(item);
      } else {
        // Spans center: classify as header if we haven't seen columns yet, else footer
        if (leftColumnItems.length === 0 && rightColumnItems.length === 0) {
          headerItems.push(item);
        } else {
          footerItems.push(item);
        }
      }
    } else {
      // Multiple items on the same visual line
      const leftItems = line.items.filter(item => item.right < centerX + 20);
      const rightItems = line.items.filter(item => item.x > centerX - 20);

      const hasLeft = leftItems.length > 0;
      const hasRight = rightItems.length > 0;

      // If they are clearly separated horizontally on this line, split them
      if (hasLeft && hasRight && (leftItems[leftItems.length - 1].right < rightItems[0].x)) {
        leftColumnItems.push(...leftItems);
        rightColumnItems.push(...rightItems);
      } else {
        // Spanning line
        if (leftColumnItems.length === 0 && rightColumnItems.length === 0) {
          headerItems.push(...line.items);
        } else {
          footerItems.push(...line.items);
        }
      }
    }
  });

  // Reconstruct sections cleanly
  let result = "";
  
  if (headerItems.length > 0) {
    result += reconstructSimpleLines(headerItems) + "\n\n";
  }
  
  if (leftColumnItems.length > 0 || rightColumnItems.length > 0) {
    result += "--- EXPERIENCE & PROJECTS (COLUMN A) ---\n";
    result += reconstructSimpleLines(leftColumnItems) + "\n\n";
    result += "--- SKILLS, EDUCATION & OTHERS (COLUMN B) ---\n";
    result += reconstructSimpleLines(rightColumnItems) + "\n\n";
  }
  
  if (footerItems.length > 0) {
    result += reconstructSimpleLines(footerItems) + "\n";
  }

  return result;
}

function reconstructSimpleLines(items: { str: string; x: number; y: number; width: number }[]): string {
  const lines: { y: number; items: typeof items }[] = [];
  items.forEach(item => {
    let line = lines.find(l => Math.abs(l.y - item.y) < 4);
    if (!line) {
      line = { y: item.y, items: [] };
      lines.push(line);
    }
    line.items.push(item);
  });

  // Sort from top of page to bottom (y descending)
  lines.sort((a, b) => b.y - a.y);

  return lines
    .map(line => {
      // Sort within the line left to right (x ascending)
      line.items.sort((a, b) => a.x - b.x);
      return line.items.map(item => item.str).join(" ");
    })
    .join("\n");
}
