import html2canvas from "html2canvas";
import jsPDF from "jspdf";

export async function downloadReportPdf(
  reportRoot: HTMLElement,
  filename: string,
) {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  const pdf = new jsPDF("p", "mm", "a4");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  const contentHeight = pageHeight - margin * 2;
  const sectionGap = 8;
  let y = margin;

  const sections = Array.from(
    reportRoot.querySelectorAll<HTMLElement>("[data-pdf-section]"),
  );

  for (const section of sections) {
    const canvas = await html2canvas(section, {
      scale: 1.5,
      useCORS: true,
      backgroundColor: "#ffffff",
      ignoreElements: (element) => element.classList?.contains("no-export"),
      onclone: (clonedDocument) => {
        const style = clonedDocument.createElement("style");
        style.innerHTML = `
          * {
            color: #111827 !important;
            border-color: #e5e7eb !important;
            box-shadow: none !important;
            text-shadow: none !important;
          }
          body { background-color: #ffffff !important; }
          p, span, text, h1, h2, h3, h4, h5, h6 {
            color: #111827 !important;
            fill: #111827 !important;
          }
          svg text { fill: #111827 !important; }
        `;
        clonedDocument.head.appendChild(style);
      },
    });

    if (!canvas.width || !canvas.height) continue;

    const fullImageHeight = (canvas.height * contentWidth) / canvas.width;

    if (fullImageHeight <= contentHeight) {
      if (y > margin && y + fullImageHeight > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }

      pdf.addImage(
        canvas.toDataURL("image/png"),
        "PNG",
        margin,
        y,
        contentWidth,
        fullImageHeight,
      );
      y += fullImageHeight + sectionGap;
      continue;
    }

    let sourceY = 0;
    while (sourceY < canvas.height) {
      if (y > margin && pageHeight - margin - y < 20) {
        pdf.addPage();
        y = margin;
      }

      const availableHeight =
        y === margin ? contentHeight : pageHeight - margin - y;
      const sourceHeight = Math.min(
        canvas.height - sourceY,
        Math.floor((availableHeight * canvas.width) / contentWidth),
      );

      if (sourceHeight <= 0) {
        pdf.addPage();
        y = margin;
        continue;
      }

      const pageCanvas = document.createElement("canvas");
      pageCanvas.width = canvas.width;
      pageCanvas.height = sourceHeight;
      const context = pageCanvas.getContext("2d");
      if (!context) break;

      context.drawImage(
        canvas,
        0,
        sourceY,
        canvas.width,
        sourceHeight,
        0,
        0,
        canvas.width,
        sourceHeight,
      );

      const imageHeight = (sourceHeight * contentWidth) / canvas.width;
      pdf.addImage(
        pageCanvas.toDataURL("image/png"),
        "PNG",
        margin,
        y,
        contentWidth,
        imageHeight,
      );

      sourceY += sourceHeight;
      if (sourceY < canvas.height) {
        pdf.addPage();
        y = margin;
      } else {
        y += imageHeight + sectionGap;
      }
    }
  }

  pdf.save(filename);
}