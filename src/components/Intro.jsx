import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotionConfig } from "motion/react";
import { Camera, CanvasTexture, Color, DataTexture, LinearFilter, LinearSRGBColorSpace, Mesh, NoBlending, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from "three";
import logoUrl from "../assets/lumenlogo.svg";

const NAME = "Lumen";
const SIZE = 72; // logo height in px
const OWN_COLORS = false; // false: the logo in solid white; true: the SVG's own colours

// timeline, in seconds
const FORM_FOR = 1.7; // droplets swirl in and melt into the logo
const EXIT_AT = 2.7;
const EXIT_FOR = 1.15;

const PAD = 48; // room around the logo for the liquid, in px
const DROPS = 14;

// shown on the first visit; add ?intro to the address to watch it again
const alreadySeen = () => {
  try {
    return Boolean(localStorage.getItem("intro-seen")) && !new URLSearchParams(window.location.search).has("intro");
  } catch {
    return false;
  }
};
const markSeen = () => {
  try { localStorage.setItem("intro-seen", "1"); } catch { /* private window */ }
};

const vertexShader = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const fragmentShader = `
  precision highp float;
  #define DROPS ${DROPS}
  #define PAD ${PAD}.0
  varying vec2 vUv;
  uniform vec2 size, box;
  uniform sampler2D word, field;
  uniform vec3 background;
  uniform vec3 drops[DROPS]; // x, y (from the centre), radius
  uniform float time, form, opening;

  vec3 palette(float k) {
    k = fract(k) * 4.0;
    float f = smoothstep(0.0, 1.0, fract(k));
    vec3 a = vec3(0.55, 0.36, 1.00), b = vec3(1.00, 0.32, 0.62), c = vec3(1.00, 0.66, 0.36), d = vec3(0.26, 0.78, 1.00);
    if (k < 1.0) return mix(a, b, f);
    if (k < 2.0) return mix(b, c, f);
    if (k < 3.0) return mix(c, d, f);
    return mix(d, a, f);
  }

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  // union of two distances that flows together like liquid
  float melt(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }
  // signed distance to the logo, v measured from its centre
  float logoDistance(vec2 v) {
    vec2 area = box + PAD * 2.0;
    vec2 q = v / area + 0.5;
    vec2 c = clamp(q, 0.0, 1.0);
    return (texture2D(field, c).r - 0.5) * PAD * 2.0 + length((q - c) * area);
  }
  vec4 ink(vec2 v) {
    vec2 q = v / box + 0.5;
    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return vec4(0.0);
    return texture2D(word, vec2(q.x, 1.0 - q.y));
  }

  void main() {
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * size;
    vec2 v = p - size * 0.5;
    float r = length(v);
    vec2 dir = v / max(r, 0.001);

    // the exit: a ripple leaves the logo and the screen parts behind it
    float eased = opening * opening * (3.0 - 2.0 * opening);
    float reach = length(size) * 0.62;
    float hole = eased * eased * reach + eased * 40.0;
    float wobble = (noise(dir * 2.2 + time * 0.9) - 0.5) * (30.0 + hole * 0.16);
    float edge = opening > 0.0 ? r - hole - wobble : 1.0;
    float ripple = opening > 0.0 ? exp(-pow((edge - 40.0) / 55.0, 2.0)) * (1.0 - opening) : 0.0;

    // slow coloured light drifting behind the logo
    vec2 w = v / 260.0;
    w += 0.55 * vec2(noise(w * 1.6 + time * 0.35), noise(w * 1.6 - time * 0.3 + 7.0));
    float glow = exp(-dot(v / vec2(300.0, 190.0), v / vec2(300.0, 190.0)));
    vec3 aura = palette(noise(w * 1.3) * 1.4 + time * 0.09) * glow * smoothstep(0.0, 1.2, time) * 0.17;
    vec3 color = 1.0 - (1.0 - background) * (1.0 - aura);

    // where the logo is sampled from: swaying while liquid, pushed out by the ripple
    float loose = 1.0 - form;
    vec2 sway = (vec2(noise(v / 22.0 + time * 1.4), noise(v / 22.0 - time * 1.2 + 3.0)) - 0.5) * 18.0 * loose;
    vec2 s = (v + sway - dir * ripple * 30.0) / (1.0 + eased * 0.22);

    // liquid: the droplets melt into each other and into the swelling logo
    float d = logoDistance(s) + mix(16.0, 0.0, smoothstep(0.15, 0.92, form));
    d = mix(60.0, d, smoothstep(0.05, 0.4, form));
    for (int i = 0; i < DROPS; i++) {
      if (drops[i].z > 0.05) d = melt(d, length(v + sway * 0.4 - drops[i].xy) - drops[i].z, 16.0);
    }
    float liquid = 1.0 - smoothstep(-0.8, 0.8, d);

    float crisp = smoothstep(0.82, 1.0, form); // hand over to the sharp logo
    float split = loose * 2.0 + ripple * 7.0;
    vec4 red = ink(s + dir * split), green = ink(s), blue = ink(s - dir * split);
    vec3 covered = vec3(red.a, green.a, blue.a);

    // iridescent while moving, then settles to the logo colour
    float settle = smoothstep(0.55, 1.0, form);
    vec3 hue = palette((v.x + v.y * 0.6) / 190.0 - time * 0.45 + noise(v / 40.0 + time) * 0.3);
    vec3 body = mix(hue, ${OWN_COLORS ? "green.rgb" : "vec3(1.0)"}, settle);
    float gloss = exp(-pow((d + 3.0) / 2.2, 2.0)) * (1.0 - settle);
    body = mix(body, vec3(1.0), gloss * 0.55);

    // one glint across the finished logo
    float sweep = mix(-box.x, box.x, clamp((time - ${(FORM_FOR - 0.15).toFixed(2)}) / 0.8, 0.0, 1.0));
    float glint = exp(-pow((v.x + v.y * 0.5 - sweep) / 14.0, 2.0));

    float fade = 1.0 - smoothstep(0.1, 0.65, opening);
    float halo = exp(-max(d, 0.0) / 14.0) * (1.0 - liquid) * smoothstep(0.1, 0.6, form);
    color += hue * halo * mix(0.34, 0.1, settle) * fade;
    color = mix(color, body, liquid * (1.0 - crisp) * fade);
    vec3 finalInk = ${OWN_COLORS ? "vec3(red.r, green.g, blue.b)" : "vec3(1.0)"};
    finalInk = mix(finalInk, palette(v.x / 120.0 - time * 0.4), glint * 0.65);
    color = mix(color, finalInk, covered * crisp * fade);

    // open the screen; the rim of the liquid catches the light
    float solid = opening > 0.0 ? smoothstep(-1.2, 1.2, edge) : 1.0;
    vec3 rim = vec3(0.0);
    if (opening > 0.0) {
      float life = smoothstep(0.0, 0.1, opening) * (1.0 - smoothstep(0.65, 1.0, opening));
      rim = palette(atan(v.y, v.x) / 6.28318 + time * 0.2) * life
          * (exp(-pow(edge / 3.0, 2.0)) * 0.8 + exp(-abs(edge) / 26.0) * 0.32);
    }
    color += (hash(p + fract(time)) - 0.5) / 255.0; // dither, so the glow does not band

    float alpha = max(solid, max(rim.r, max(rim.g, rim.b)));
    vec3 result = clamp(color, 0.0, 1.0) * solid;
    result += rim * (1.0 - result);
    gl_FragColor = vec4(min(result, vec3(alpha)), alpha); // premultiplied, so the app shows through
  }
`;

// 1D squared distance transform (Felzenszwalb & Huttenlocher)
function transform1d(f, n) {
  const out = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  let k = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s;
    while ((s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])) <= z[k]) k--;
    v[++k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    out[q] = (q - v[k]) ** 2 + f[v[k]];
  }
  return out;
}

// squared distance from every pixel to the nearest pixel where hit() is true
function distances(width, height, hit) {
  const grid = new Float64Array(width * height);
  for (let i = 0; i < grid.length; i++) grid[i] = hit(i) ? 0 : 1e10;
  for (let x = 0; x < width; x++) {
    const column = new Float64Array(height);
    for (let y = 0; y < height; y++) column[y] = grid[y * width + x];
    transform1d(column, height).forEach((d, y) => (grid[y * width + x] = d));
  }
  for (let y = 0; y < height; y++) grid.set(transform1d(grid.slice(y * width, (y + 1) * width), width), y * width);
  return grid;
}

// the logo as a sharp texture, a distance field, and places for the droplets to land
function prepareLogo(image) {
  const ratio = 2;
  const shape = image.naturalWidth / image.naturalHeight || 1;
  const height = SIZE;
  const width = Math.round(SIZE * shape);
  const paint = (pad) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: (width + pad * 2) * ratio, height: (height + pad * 2) * ratio });
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, pad * ratio, pad * ratio, width * ratio, height * ratio);
    if (!OWN_COLORS) {
      context.globalCompositeOperation = "source-in"; // paint only where the logo is
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    return { canvas, context };
  };

  const word = new CanvasTexture(paint(0).canvas);
  word.minFilter = LinearFilter;
  word.generateMipmaps = false;

  const padded = paint(PAD);
  const w = padded.canvas.width, h = padded.canvas.height;
  const pixels = padded.context.getImageData(0, 0, w, h).data;
  const inside = (i) => pixels[i * 4 + 3] > 127;
  const toShape = distances(w, h, inside);
  const toEmpty = distances(w, h, (i) => !inside(i));
  const data = new Uint8Array(w * h * 4);
  const points = [];
  for (let i = 0; i < w * h; i++) {
    const d = (Math.sqrt(toShape[i]) - Math.sqrt(toEmpty[i])) / ratio; // below zero: inside
    data.fill(Math.round(255 * Math.min(1, Math.max(0, 0.5 + d / (PAD * 2)))), i * 4, i * 4 + 4);
    if (inside(i)) points.push([(i % w) / ratio - PAD - width / 2, Math.floor(i / w) / ratio - PAD - height / 2]);
  }
  const field = new DataTexture(data, w, h);
  field.minFilter = field.magFilter = LinearFilter;
  field.needsUpdate = true;

  // spread the landing spots left to right across the logo
  points.sort((a, b) => a[0] - b[0]);
  const targets = Array.from({ length: DROPS }, (_, i) => points[Math.floor(((i + 0.5) / DROPS) * points.length)] ?? [0, 0]);
  return { word, field, targets, width, height };
}

// each droplet spirals in from outside, lands on its spot and is absorbed
function moveDrops(drops, targets, progress) {
  targets.forEach(([tx, ty], i) => {
    const seed = (i * 0.618034) % 1;
    const local = Math.min(1, Math.max(0, (progress - seed * 0.22) / 0.7));
    const travel = 1 - (1 - local) ** 3;
    const angle = i * 2.39996 + (1 - travel) * 2.6;
    const distance = (1 - travel) * (150 + seed * 130);
    const radius = (7 + seed * 9) * Math.min(1, local * 5) * (1 - Math.min(1, Math.max(0, (local - 0.6) / 0.4)));
    drops[i].set(tx * travel + Math.cos(angle) * distance, ty * travel + Math.sin(angle) * distance * 0.7, radius);
  });
}

export default function Intro({ background = "#0a0a0a" }) {
  const [show, setShow] = useState(() => !alreadySeen());
  const [noGl, setNoGl] = useState(false);
  const reduced = useReducedMotionConfig();
  const plain = reduced || noGl; // no shader: just the name, fading
  const overlay = useRef(null);
  const cover = useRef(null);
  const host = useRef(null);
  const skip = useRef(() => {});

  // any key skips; once the exit is under way, keys go to the app again
  useEffect(() => {
    if (!show) return;
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || overlay.current.style.pointerEvents === "none") return;
      e.preventDefault();
      e.stopPropagation();
      skip.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [show]);

  useEffect(() => {
    if (!show) return;
    const finish = () => {
      markSeen();
      setShow(false);
    };
    if (plain) {
      skip.current = finish;
      const timer = setTimeout(finish, 1600);
      return () => clearTimeout(timer);
    }

    let renderer;
    try {
      renderer = new WebGLRenderer({ alpha: true });
    } catch (error) {
      console.warn("Intro needs WebGL", error);
      setNoGl(true);
      return;
    }
    const uniforms = {
      size: { value: new Vector2() }, box: { value: new Vector2() }, word: { value: null }, field: { value: null },
      background: { value: new Color().setStyle(background, LinearSRGBColorSpace) },
      drops: { value: Array.from({ length: DROPS }, () => new Vector3()) },
      time: { value: 0 }, form: { value: 0 }, opening: { value: 0 },
    };
    const geometry = new PlaneGeometry(2, 2);
    const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, blending: NoBlending });
    const scene = new Scene().add(new Mesh(geometry, material));
    const camera = new Camera();
    host.current.appendChild(renderer.domElement);
    const logo = new window.Image();

    const resize = () => {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setSize(window.innerWidth, window.innerHeight);
      uniforms.size.value.set(window.innerWidth, window.innerHeight);
    };

    let frame;
    let start;
    let prepared;
    let elapsed = 0;
    let exitAt = EXIT_AT;
    // skipping goes straight to the exit, so it never just vanishes
    skip.current = () => { exitAt = Math.min(exitAt, elapsed); };

    const tick = (now) => {
      start ??= now;
      elapsed = (now - start) / 1000;
      const opening = Math.min(1, Math.max(0, (elapsed - exitAt) / EXIT_FOR));
      // a skip also hurries the logo into shape
      const form = Math.min(1, elapsed / FORM_FOR + opening * 3);

      uniforms.time.value = elapsed;
      uniforms.form.value = form;
      uniforms.opening.value = opening;
      moveDrops(uniforms.drops.value, prepared.targets, form);
      renderer.render(scene, camera);
      cover.current.style.display = "none";

      if (opening > 0) overlay.current.style.pointerEvents = "none"; // the app is usable as it appears
      if (opening === 1) return finish();
      frame = requestAnimationFrame(tick);
    };
    // the timeline starts once the logo has loaded
    logo.onload = () => {
      prepared = prepareLogo(logo);
      uniforms.word.value = prepared.word;
      uniforms.field.value = prepared.field;
      uniforms.box.value.set(prepared.width, prepared.height);
      resize();
      window.addEventListener("resize", resize);
      frame = requestAnimationFrame(tick);
    };
    logo.onerror = () => setNoGl(true);
    logo.src = logoUrl;

    return () => {
      logo.onload = logo.onerror = null;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      prepared?.word.dispose();
      prepared?.field.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [show, plain]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div ref={overlay} role="dialog" aria-label={`Welcome to ${NAME}`} onPointerDown={() => skip.current()}
          className="fixed inset-0 z-[70] select-none text-white"
          exit={{ opacity: 0, pointerEvents: "none", transition: { duration: plain ? 0.6 : 0 } }}>
          {/* solid colour until the first frame is drawn, so the app never flashes through */}
          <div ref={cover} className="absolute inset-0 grid place-items-center" style={{ background }}>
            {plain && (
              <motion.img src={logoUrl} alt={NAME} style={{ height: SIZE, filter: OWN_COLORS ? "none" : "brightness(0) invert(1)" }}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.7 }} />
            )}
          </div>
          <div ref={host} aria-hidden className="absolute inset-0" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}