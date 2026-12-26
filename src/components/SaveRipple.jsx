import { useEffect, useRef } from "react";
import { useReducedMotionConfig } from "motion/react";
import { Camera, Mesh, NoBlending, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderer } from "three";

// ——— tuning ———
const DURATION = 1800; // ms, wave and afterglow together
const SWEEP = 0.58; // fraction of that the wave takes to cross
const BEND = 64; // refraction scale in px as the wave passes
const SPLIT = 0.08; // how far red and blue part ways inside the glass
const GLOW = 1; // brightness of the edge glow

// shape of the wavefront in px, shared by the lens and the shader
const HALF = 110; // half the width of the glass band
const BOW = 170; // how far the top and bottom trail behind the middle
const LENS_WIDTH = BOW + HALF * 2;
// v is the height on screen, 0 to 1; the wave leads a little below the middle
const curve = (v) => BOW * ((v - 0.62) / 0.62) ** 2 + Math.sin(v * 14) * 7 + Math.sin(v * 31 + 2) * 3;

// Safari can't run this kind of filter on a web page, so it gets the glass light without the bending
const canRefract = () => !/^((?!chrome|android).)*safari/i.test(navigator.userAgent);

// a picture of which way the glass bends each pixel: red = sideways, green = up/down, grey = not at all
function lensMap(width = LENS_WIDTH, height = 256) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d");
  const image = context.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    for (let x = 0; x < width; x++) {
      const across = (x + 0.5 - HALF - curve(v)) / HALF; // -1..1 inside the band
      const bend = Math.abs(across) < 1 ? Math.sin(Math.PI * across) : 0;
      const i = (y * width + x) * 4;
      image.data[i] = 128 + 127 * bend;
      image.data[i + 1] = 128 - 127 * bend * (v - 0.62) * 0.6;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

const vertexShader = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const fragmentShader = `
  precision highp float;
  varying vec2 vUv;
  uniform vec2 size;
  uniform float front, time, fade, still;

  // purple, pink, orange, cyan, blue, and round again
  vec3 siri(float k) {
    k = fract(k) * 5.0;
    float f = smoothstep(0.0, 1.0, fract(k));
    vec3 a = vec3(0.66, 0.30, 1.00), b = vec3(1.00, 0.22, 0.56), c = vec3(1.00, 0.58, 0.22),
         d = vec3(0.30, 0.80, 1.00), e = vec3(0.24, 0.38, 1.00);
    if (k < 1.0) return mix(a, b, f);
    if (k < 2.0) return mix(b, c, f);
    if (k < 3.0) return mix(c, d, f);
    if (k < 4.0) return mix(d, e, f);
    return mix(e, a, f);
  }
  float soft(float x, float width) { return exp(-pow(x / width, 2.0)); }

  void main() {
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * size; // from the top left, like the page
    float v = p.y / size.y;

    // the wavefront, the same curve the lens uses; d > 0 means it has already passed
    float bow = ${BOW}.0 * pow((v - 0.62) / 0.62, 2.0) + sin(v * 14.0) * 7.0 + sin(v * 31.0 + 2.0) * 3.0;
    float d = p.x - front - bow;
    float passed = max(still, smoothstep(-30.0, 180.0, d));

    // ——— glow around the edge of the screen ———
    float radius = 28.0;
    vec2 q = abs(p - size * 0.5) - size * 0.5 + radius;
    float edge = max(0.0, radius - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0));
    vec2 c = (p - size * 0.5) / size;
    float around = atan(c.y, c.x) / 6.28318; // 0..1 once round the screen
    float turn = around * 6.28318;
    // colours drift round the border while its thickness swells and thins
    float swell = 1.0 + 0.3 * sin(turn * 3.0 + time * 4.0) + 0.2 * sin(turn * 5.0 - time * 3.0);
    vec3 hue = siri(around * 2.0 - time * 0.3 + 0.05 * sin(turn * 4.0 + time * 2.5));
    vec3 other = siri(around * 3.0 + time * 0.45);
    vec3 border = hue * (exp(-edge / 3.5) * 1.0 + exp(-edge / (16.0 * swell)) * 0.65)
                + mix(hue, other, 0.5) * exp(-edge / (60.0 * swell)) * 0.4
                + vec3(exp(-edge / 1.6) * 0.35);
    vec3 color = border * passed * ${GLOW.toFixed(2)};

    // ——— the wave ———
    if (still < 0.5) {
      vec3 tint = siri(v * 1.1 + time * 0.35);
      color += tint * soft(d, 60.0) * 0.5;
      color += vec3(soft(d + 16.0, 13.0), soft(d, 13.0), soft(d - 16.0, 13.0)) * 0.5; // chromatic crest
      color += siri(v * 0.8 + d / 420.0 + time * 0.3) * step(0.0, d) * exp(-d / 230.0) * 0.32; // wake
      color += tint * step(d, 0.0) * exp(d / 90.0) * 0.14; // light spilling ahead
    }

    color = clamp(color * fade, 0.0, 1.0);
    gl_FragColor = vec4(color, max(color.r, max(color.g, color.b))); // premultiplied
  }
`;

const only = {
  red: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
  green: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
  blue: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
};
const channels = [["red", 1 + SPLIT], ["green", 1], ["blue", 1 - SPLIT]];

// a wave of liquid glass and colour that wipes across the window each time `trigger` changes,
// bending `target` as it goes and leaving a glow round the edges
export default function SaveRipple({ trigger, target }) {
  const host = useRef(null);
  const filter = useRef(null);
  const play = useRef(null);
  const reduced = useReducedMotionConfig();

  useEffect(() => {
    const lens = filter.current;
    const ring = lens.querySelector("feImage");
    const bends = lens.querySelectorAll("feDisplacementMap");
    ring.setAttribute("href", lensMap());

    const layer = host.current;
    const uniforms = Object.fromEntries(["front", "time", "fade", "still"].map((key) => [key, { value: 0 }]));
    uniforms.size = { value: new Vector2() };
    let gl;
    try {
      const renderer = new WebGLRenderer({ alpha: true });
      const geometry = new PlaneGeometry(2, 2);
      const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, blending: NoBlending });
      gl = { renderer, geometry, material, scene: new Scene().add(new Mesh(geometry, material)), camera: new Camera() };
      layer.appendChild(renderer.domElement);
    } catch (error) {
      console.warn("The ripple's highlights need WebGL", error);
    }

    let frame;
    const stop = () => {
      cancelAnimationFrame(frame);
      layer.style.visibility = "hidden";
      if (target.current) target.current.style.filter = "";
    };

    // nothing runs between saves
    play.current = (still) => {
      stop();
      const width = window.innerWidth;
      const height = window.innerHeight;
      gl?.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      gl?.renderer.setSize(width, height);
      uniforms.size.value.set(width, height);
      uniforms.still.value = still ? 1 : 0;
      lens.setAttribute("width", width);
      lens.setAttribute("height", height);
      ring.setAttribute("y", 0);
      ring.setAttribute("width", LENS_WIDTH);
      ring.setAttribute("height", height);
      const refract = !still && canRefract() && target.current;

      let start;
      const tick = (now) => {
        start ??= now;
        const progress = Math.min(1, (now - start) / DURATION);
        if (progress === 1) return stop();
        const ease = (a, b) => {
          const t = Math.min(1, Math.max(0, (progress - a) / (b - a)));
          return t * t * (3 - 2 * t);
        };
        // from just off the right edge to just past the left
        const from = width + HALF;
        const to = -(BOW + HALF * 2);
        const travel = Math.min(1, progress / SWEEP);
        const front = from + (to - from) * (travel * 0.4 + 0.6 * travel * travel * (3 - 2 * travel));

        if (refract && travel < 1) {
          const scale = BEND * ease(0, 0.06) * (1 - ease(SWEEP * 0.85, SWEEP));
          ring.setAttribute("x", front - HALF);
          bends.forEach((bend, i) => bend.setAttribute("scale", scale * channels[i][1]));
          target.current.style.filter = "url(#save-ripple-lens)";
        } else if (refract) {
          target.current.style.filter = ""; // the glow alone doesn't need the filter
        }

        uniforms.front.value = front;
        // reduced motion: no wave and no drifting colours, the edges just breathe in and out
        uniforms.time.value = still ? 0 : (progress * DURATION) / 1000;
        uniforms.fade.value = still ? Math.sin(progress * Math.PI) : 1 - ease(0.68, 1);
        gl?.renderer.render(gl.scene, gl.camera);
        layer.style.visibility = "visible";
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    return () => {
      stop();
      play.current = null;
      if (!gl) return;
      gl.geometry.dispose();
      gl.material.dispose();
      gl.renderer.dispose();
      gl.renderer.forceContextLoss();
      gl.renderer.domElement.remove();
    };
  }, []);

  useEffect(() => {
    if (trigger) play.current?.(reduced);
  }, [trigger]);

  return (<>
    <svg aria-hidden width="0" height="0" className="absolute">
      <filter ref={filter} id="save-ripple-lens" x="0" y="0" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feFlood floodColor="rgb(128,128,128)" result="flat" />
        <feImage preserveAspectRatio="none" result="ring" />
        <feMerge result="map"><feMergeNode in="flat" /><feMergeNode in="ring" /></feMerge>
        {channels.map(([name]) => [
          <feDisplacementMap key={`bend-${name}`} in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G" scale="0" result={`bent-${name}`} />,
          <feColorMatrix key={name} in={`bent-${name}`} type="matrix" values={only[name]} result={name} />,
        ])}
        <feBlend in="red" in2="green" mode="screen" result="yellow" />
        <feBlend in="yellow" in2="blue" mode="screen" />
      </filter>
    </svg>
    <div ref={host} aria-hidden className="pointer-events-none fixed inset-0 z-[55] mix-blend-screen" style={{ visibility: "hidden" }} />
  </>);
}