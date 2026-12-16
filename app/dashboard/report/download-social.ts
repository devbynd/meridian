import jsPDF from "jspdf";
import html2canvas from "html2canvas";

export async function downloadSocialReport(sheet: HTMLElement, name: string, platform: string) {
  await document.fonts.ready;
  // Allow ResponsiveContainer to measure the fixed-width print layout.
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const width = 180;
  const top = 20;
  const bottom = 277;
  let y = top;
  // Rasterize once, then paginate at card boundaries.
  const scale = 2;
  const image = await html2canvas(sheet, {
    scale,
    backgroundColor: "#ffffff",
    logging: false,
    onclone(doc) {
      // SVG images are serialized separately and lose inherited theme variables.
      doc.querySelectorAll<SVGElement>(".social-report .print svg").forEach(svg => {
        svg.style.setProperty("--quiet", "#52525b");
        svg.style.setProperty("--line", "#e4e2de");
      });
    },
  });
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  const ctx = canvas.getContext("2d");
  if (!ctx || !image.width || !image.height) throw new Error("Could not render the report");
  const blocks = Array.from(sheet.children);
  const mm = width / sheet.getBoundingClientRect().width;
  for (const [index, block] of blocks.entries()) {
    const rect = block.getBoundingClientRect();
    const offset = Math.round((rect.top - sheet.getBoundingClientRect().top) * scale);
    canvas.height = Math.ceil(rect.height * scale);
    ctx.drawImage(image, 0, -offset);
    const h = canvas.height * width / canvas.width;
    // Keep section headings with the first figure. Move the entire section
    // when it fits on a fresh page but would otherwise be split.
    let required = h;
    if (block.tagName === "H2") {
      let end = index + 1;
      while (end < blocks.length && blocks[end].tagName !== "H2") end++;
      const sectionHeight = (blocks[end - 1].getBoundingClientRect().bottom - rect.top) * mm;
      required = sectionHeight <= bottom - top ? sectionHeight :
        h + 5 + (blocks[index + 1]?.getBoundingClientRect().height ?? 0) * mm;
    }
    if (y > top && y + required > bottom) {
      pdf.addPage();
      y = top;
    }
    const height = Math.min(h, bottom - top);
    const w = width * height / h;
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.96), "JPEG", (210 - w) / 2, y, w, height);
    y += height + 24 * mm;
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setTextColor(24, 24, 27);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.setFillColor(255, 90, 78);
    pdf.roundedRect(15, 8, 6, 6, 1.6, 1.6, "F");
    pdf.text("M", 18, 12.3, { align: "center" });
    pdf.text("Meridian", 23, 12.3);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(82, 82, 91);
    pdf.text("BYND Digital   /   Social performance", 195, 12.3, { align: "right" });
    pdf.setDrawColor(220, 218, 214);
    pdf.line(15, 282, 195, 282);
    const channel = platform === "instagram" ? "Instagram" : "Facebook";
    const period = sheet.querySelector(".date")?.textContent || "All time";
    pdf.text(`${channel}   /   ${period}`, 15, 288);
    pdf.text(`${String(page).padStart(2, "0")}   /   ${String(pages).padStart(2, "0")}`, 195, 288, { align: "right" });
  }
  pdf.save(`BYND-${name}-${platform}.pdf`);
}
