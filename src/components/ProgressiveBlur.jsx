const layers = [
  { blur: 1, end: 100 },
  { blur: 2, end: 80 },
  { blur: 4, end: 60 },
  { blur: 8, end: 40 },
];

export default function ProgressiveBlur() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-24">
      {layers.map(({ blur, end }) => {
        const mask = `linear-gradient(to bottom, black ${end / 2}%, transparent ${end}%)`;
        return (
          <div
            key={blur}
            className="absolute inset-0"
            style={{
              backdropFilter: `blur(${blur}px)`,
              WebkitBackdropFilter: `blur(${blur}px)`,
              maskImage: mask,
              WebkitMaskImage: mask,
            }}
          />
        );
      })}
      <div className="absolute inset-0 bg-gradient-to-b from-canvas to-transparent" />
    </div>
  );
}