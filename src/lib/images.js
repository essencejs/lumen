const KEY = import.meta.env.VITE_UNSPLASH_KEY?.trim();
const cache = new Map(); // repeat searches don't use up the hourly limit

export async function searchPhotos(query, page, signal) {
  if (!KEY)
    throw new Error("No key found. In Lumen/lumen/.env add VITE_UNSPLASH_KEY=your_key, then restart tauri dev.");

  const id = `${query}|${page}`;
  if (cache.has(id)) return cache.get(id);

  const headers = { Authorization: `Client-ID ${KEY}` };
  const path = query ? `search/photos?query=${encodeURIComponent(query)}&` : "photos?";
  let res;
  try {
    res = await fetch(`https://api.unsplash.com/${path}per_page=30&page=${page}`, { headers, signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error("Can't reach Unsplash. Check your internet and the CSP in tauri.conf.json.");
  }
  if (res.status === 401) throw new Error("Unsplash rejected the key. Use the Access Key, not the Secret Key.");
  if (res.status === 403 || res.status === 429)
    throw new Error("Unsplash refused the request. You may have hit the hourly limit.");
  if (!res.ok) throw new Error(`Search failed (${res.status}).`);

  const data = await res.json();
  const photos = data.results ?? data;
  const result = {
    more: data.results ? page < data.total_pages : photos.length === 30,
    items: photos.map((p) => ({
      id: p.id, thumb: p.urls.small, src: p.urls.regular, width: p.width, height: p.height,
      color: p.color, name: p.user.name,
      alt: p.alt_description || "Photo", credit: `${p.user.name} / Unsplash`,
      link: `${p.user.links.html}?utm_source=planner&utm_medium=referral`,
      // Unsplash requires this ping when a photo is used
      used: () => fetch(p.links.download_location, { headers }).catch(() => {}),
    })),
  };
  cache.set(id, result);
  return result;
}

const readAsDataURL = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

// shrinks big photos so the board stays fast and easy to save
export async function fileToImage(file, max = 1600) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  let src;
  if (scale === 1 || file.type === "image/gif") {
    src = await readAsDataURL(file);
  } else {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
    src = canvas.toDataURL("image/webp", 0.88);
  }
  bitmap.close();
  return { src, width, height, alt: file.name || "Pasted image" };
}