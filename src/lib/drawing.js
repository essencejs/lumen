import { getStroke } from "perfect-freehand";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";

const f = (n) => Math.round(n * 10) / 10;

function path({ type, points: p }) {
  const a = p[0], b = p.at(-1);
  if (type === "line") return `M${a.x},${a.y}L${b.x},${b.y}`;
  if (type === "arrow") {
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const head = Math.min(24, Math.hypot(b.x - a.x, b.y - a.y) / 3);
    const tip = (turn) => `${f(b.x - head * Math.cos(angle + turn))},${f(b.y - head * Math.sin(angle + turn))}`;
    return `M${a.x},${a.y}L${b.x},${b.y}M${tip(0.5)}L${b.x},${b.y}L${tip(-0.5)}`;
  }
  if (type === "rect") return `M${a.x},${a.y}H${b.x}V${b.y}H${a.x}Z`;
  if (type === "ellipse") {
    const rx = Math.abs(b.x - a.x) / 2, ry = Math.abs(b.y - a.y) / 2;
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    return `M${cx - rx},${cy}a${rx},${ry} 0 1,0 ${rx * 2},0a${rx},${ry} 0 1,0 ${-rx * 2},0`;
  }
  // freehand: curve through the midpoints
  let d = `M${a.x},${a.y}`;
  for (let i = 1; i < p.length - 1; i++)
    d += `Q${p[i].x},${p[i].y} ${f((p[i].x + p[i + 1].x) / 2)},${f((p[i].y + p[i + 1].y) / 2)}`;
  return `${d}L${b.x},${b.y}`;
}

// pen: a filled outline that gets thinner the faster you move
function ink({ points, size }) {
  const outline = getStroke(points.map((p) => [p.x, p.y, p.pressure ?? 0.5]), {
    size: size * 1.8, thinning: 0.6, smoothing: 0.65, streamline: 0.4,
    simulatePressure: points[0].pressure === undefined,
  });
  if (!outline.length) return "";
  return outline.reduce((d, [x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length];
    return `${d} ${f(x)},${f(y)} ${f((x + nx) / 2)},${f((y + ny) / 2)}`;
  }, `M${f(outline[0][0])},${f(outline[0][1])}Q`) + "Z";
}

export function strokeSvg(s, i) {
  if (s.type === "pen") return `<path data-i="${i}" d="${ink(s)}" fill="${s.color}"/>`;
  const width = s.type === "marker" ? s.size * 2 : s.type === "highlight" ? s.size * 4 : s.size;
  const extra =
    s.type === "highlight" ? 'opacity="0.35"'
    : s.type === "dashed" ? `stroke-dasharray="${s.size * 3} ${s.size * 3}"`
    : s.type === "neon" ? `style="filter:drop-shadow(0 0 ${s.size * 1.5}px ${s.color})"` : "";
  return `<path data-i="${i}" d="${path(s)}" fill="none" stroke="${s.color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
}

export function toSvg({ width, height, strokes, background }) {
  const bg = background ? `<rect width="100%" height="100%" rx="12" fill="${background}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${bg}${strokes.map(strokeSvg).join("")}</svg>`;
}

export const mapStrokes = (strokes, scale, dx, dy) =>
  strokes.map((s) => ({
    ...s, size: s.size * scale,
    points: s.points.map((p) => ({ x: f(p.x * scale + dx), y: f(p.y * scale + dy) })),
  }));

export function bounds(strokes) {
  const pads = strokes.flatMap((s) => {
    const pad = s.size * 4 + 8;
    return s.points.flatMap((p) => [[p.x - pad, p.y - pad], [p.x + pad, p.y + pad]]);
  });
  const xs = pads.map((p) => p[0]), ys = pads.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

async function toPng(drawing) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(toSvg(drawing))}`;
  await img.decode();
  const canvas = Object.assign(document.createElement("canvas"), { width: drawing.width * 2, height: drawing.height * 2 });
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  return new Uint8Array(await blob.arrayBuffer());
}

export async function exportDrawing(drawing, type) {
  try {
    const file = await save({ defaultPath: `drawing.${type}`, filters: [{ name: type.toUpperCase(), extensions: [type] }] });
    if (!file) return;
    const bytes = type === "svg" ? new TextEncoder().encode(toSvg(drawing)) : await toPng(drawing);
    await writeFile(file, bytes);
  } catch (error) {
    console.error("Export failed", error);
  }
}