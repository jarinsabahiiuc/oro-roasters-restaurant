// Image upload: validates type/size, downscales in the browser to fit the API body cap,
// then posts to the server-side upload procedure which writes to platform storage.
const ALLOWED = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_BYTES = 8 * 1024 * 1024;
const TARGET_BYTES = 90 * 1024; // base64 of this stays under the 128 KB tRPC body cap

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read the image file.")); };
    img.src = url;
  });
}

async function compress(file: File): Promise<{ dataBase64: string; contentType: string; name: string }> {
  const img = await loadImage(file);
  const maxDim = 1400;
  let scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  for (let attempt = 0; attempt < 6; attempt++) {
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image processing is not supported in this browser.");
    ctx.drawImage(img, 0, 0, w, h);
    for (const q of [0.82, 0.7, 0.58, 0.45]) {
      const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/jpeg", q));
      if (!blob) continue;
      if (blob.size <= TARGET_BYTES) {
        const dataBase64 = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => { if (typeof r.result !== "string") { reject(new Error("Could not read the image file.")); return; } const s = r.result; resolve(s.includes(",") ? s.slice(s.indexOf(",") + 1) : s); };
          r.onerror = () => reject(new Error("Could not read the image file."));
          r.readAsDataURL(blob);
        });
        return { dataBase64, contentType: "image/jpeg", name: file.name.replace(/\.[^.]+$/, "") + ".jpg" };
      }
    }
    scale *= 0.75;
  }
  throw new Error("Image could not be compressed enough. Try a smaller photo.");
}

export async function uploadImage(
  file: File,
  api: { upload: (i: { name: string; contentType: string; dataBase64: string }) => Promise<{ publicPath: string }> },
): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error("Only JPG, PNG or WebP images are allowed.");
  if (file.size > MAX_BYTES) throw new Error("Image is too large (max 8 MB).");
  const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(-80) || "photo.jpg";
  const payload = await compress(file);
  const { publicPath } = await api.upload({ name: payload.name || safeName, contentType: payload.contentType, dataBase64: payload.dataBase64 });
  return publicPath;
}
