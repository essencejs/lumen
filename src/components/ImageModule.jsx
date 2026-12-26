export default function ImageModule({ image }) {
  return (
    <figure>
      <img src={image.src} alt={image.alt} draggable={false} className="w-full rounded-xl"
        style={image.width ? { aspectRatio: `${image.width} / ${image.height}` } : undefined} />
      {image.credit && (
        <figcaption className="truncate px-1 pt-1 text-[10px] text-neutral-500">
          <a href={image.link} target="_blank" rel="noreferrer" onPointerDown={(e) => e.stopPropagation()}>{image.credit}</a>
        </figcaption>
      )}
    </figure>
  );
}