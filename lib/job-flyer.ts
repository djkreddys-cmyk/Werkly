import type { JobSummary } from "./jobs";
import { isJobIndexable } from "./seo";

export async function renderJobFlyer(job: JobSummary): Promise<HTMLCanvasElement> {
  const QRCode = (await import("qrcode")).default;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser cannot create a flyer.");
  const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error("Unable to load flyer artwork.")); image.src = src;
  });
  const live = isJobIndexable(job) && Boolean(job.slug);
  const url = live ? `https://www.werkly.in/jobs/${encodeURIComponent(job.slug)}` : "https://www.werkly.in/jobs";
  const [logo, qr] = await Promise.all([load("/werkly-logo-compact.webp"), load(await QRCode.toDataURL(url, { width: 240, margin: 4, errorCorrectionLevel: "M" }))]);
  ctx.fillStyle = "#0b2832"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#f1b965"; ctx.fillRect(0, 0, 1080, 14);
  ctx.drawImage(logo, 380, 70, 320, 91);
  const text = (value: string, x: number, y: number, size: number, color = "#ffffff", bold = false) => {
    ctx.font = `${bold ? "700" : "400"} ${size}px Arial`; ctx.fillStyle = color; ctx.fillText(value, x, y);
  };
  const lines = (value: string, x: number, y: number, width: number, size: number, limit: number, color = "#ffffff") => {
    ctx.font = `700 ${size}px Arial`;
    const words = value.replace(/\s+/g, " ").trim().split(" "); const rows: string[] = []; let row = "";
    for (const word of words) {
      if (ctx.measureText(`${row} ${word}`.trim()).width > width && row) { rows.push(row); row = ""; }
      for (const char of word) { if (ctx.measureText(row + char).width > width) { rows.push(row); row = ""; } row += char; }
      row += " ";
    }
    if (row.trim()) rows.push(row.trim());
    rows.slice(0, limit).forEach((line, i) => {
      if (i === limit - 1 && rows.length > limit) { while (ctx.measureText(line + "…").width > width) line = line.slice(0, -1); line += "…"; }
      text(line, x, y + i * size * 1.25, size, color, true);
    });
  };
  ctx.textAlign = "center";
  text(live ? "WE ARE HIRING" : "JOB PREVIEW · NOT OPEN FOR APPLICATIONS", 540, 225, 25, "#f1b965", true);
  lines(job.title, 540, 305, 840, 58, 3);
  text(`JOB ID  ${job.jobCode || job.id}`, 540, 505, 24, "#bdcdd0");
  const fields = [["LOCATION", job.location], ["EXPERIENCE", job.experience], ["EMPLOYMENT", job.employmentType], ["SALARY", job.packagePerAnnum || job.salary || "Not disclosed"]];
  fields.forEach(([label, value], index) => {
    const x = 320 + (index % 2) * 440; const y = 570 + Math.floor(index / 2) * 115;
    text(label, x, y, 22, "#f1b965", true); lines(value || "Not specified", x, y + 42, 390, 30, 2);
  });
  const skills = (job.skills || []).filter(Boolean).slice(0, 5).join(" · ");
  if (skills) lines(skills, 540, 815, 840, 23, 2, "#bdcdd0");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 875, canvas.width, canvas.height - 875);
  text(live ? "Apply now" : "Explore live jobs", 540, 945, 48, "#0b2832", true);
  text("www.werkly.in/jobs", 540, 990, 30, "#08606c", true);
  if (live && job.lastDateToApply && !Number.isNaN(Date.parse(job.lastDateToApply))) text(`Apply by ${new Date(job.lastDateToApply).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}`, 540, 1025, 22, "#0b2832");
  ctx.drawImage(qr, 420, 1045);
  text(live ? "Scan for job details and application" : "Scan for other current openings", 540, 1325, 25, "#0b2832");
  text("Werkly does not charge candidates for job offers.", 540, 1370, 20, "#48616a");
  return canvas;
}
