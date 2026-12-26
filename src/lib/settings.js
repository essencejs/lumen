import { useEffect, useState } from "react";

export const defaults = {
  theme: "lumen", textSize: 14, font: "inherit", moduleWidth: 224, radius: 16, shadow: true,
  accent: "#ffffff", grid: "dots", gridGap: 20, gridColor: "#2a2a2a", zoomSpeed: 1, glide: true, reduceMotion: false,
  panelColor: "", canvasColor: "", wallpaper: "", wallDim: 20, wallBlur: 0, border: 0, opacity: 100, glass: 0,
};
export const wallpapers = [
  "",
  "linear-gradient(135deg, #0f2027, #2c5364)",
  "linear-gradient(160deg, #23074d, #cc5333)",
  "radial-gradient(circle at 20% 20%, #1d976c, #06140f 70%)",
  "linear-gradient(135deg, #41295a, #2f0743)",
  "radial-gradient(circle at 80% 10%, #355c7d, #101018 65%)",
];
// null keeps the colors from your CSS
export const themes = {
  lumen: null, midnight: ["#141b2d", "#0a0f1c"], forest: ["#16231d", "#0b120e"],
  plum: ["#231a2c", "#120c18"], black: ["#141414", "#000000"],
};

export default function useSettings() {
  const [settings, setSettings] = useState(() => {
    try { return { ...defaults, ...JSON.parse(localStorage.getItem("settings")) }; }
    catch { return defaults; }
  });

  // saving waits for a pause: writing on every slider step (with an image wallpaper) stutters
  useEffect(() => {
    const save = () => {
      try { localStorage.setItem("settings", JSON.stringify(settings)); } catch { /* storage full */ }
    };
    const timer = setTimeout(save, 250);
    window.addEventListener("pagehide", save);
    return () => { clearTimeout(timer); window.removeEventListener("pagehide", save); };
  }, [settings]);

  useEffect(() => {
    const s = settings;
    const panel = s.panelColor || themes[s.theme]?.[0];
    const canvas = s.canvasColor || themes[s.theme]?.[1];
    const surface = panel || "var(--color-panel, #171717)";
    let style = document.getElementById("user-settings");
    if (!style) style = document.head.appendChild(Object.assign(document.createElement("style"), { id: "user-settings" }));
    style.textContent = `
      ${panel ? `:root{--color-panel:${panel}}.bg-panel{background-color:${panel}!important}` : ""}
      ${canvas ? `.bg-canvas{background-color:${canvas}!important}` : ""}
      ${s.wallpaper ? ".bg-canvas{background-color:transparent!important}" : ""}
      [data-module-id]>div:first-child:not(.\\!bg-transparent){
        background-color:color-mix(in srgb, ${surface} ${s.opacity}%, transparent)!important;
        backdrop-filter:blur(${s.glass}px);border:${s.border}px solid rgb(255 255 255 / 0.12)}
      [data-module-id]{font-family:${s.font}}
      [data-module-id] .text-xs{font-size:${s.textSize - 2}px;line-height:1.4}
      [data-module-id] .text-sm{font-size:${s.textSize}px;line-height:1.45}
      [data-module-id] .text-base{font-size:${s.textSize + 2}px;line-height:1.4}
      [data-module-id] .ring-white\\/50{--tw-ring-color:${s.accent}!important}
      ${s.shadow ? "" : "[data-module-id]>div:first-child{--tw-shadow:0 0 #0000!important}"}`;
  }, [settings]);

  const set = (patch) => setSettings((old) => ({ ...old, ...patch }));
  return [settings, set];
}