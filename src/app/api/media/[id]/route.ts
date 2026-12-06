import sharp from "sharp";
import { readPhoto } from "@/lib/media";

const headers = {
  "Cache-Control": "public, max-age=31536000, immutable",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await readPhoto(id);
  if (!data) return new Response(null, { status: 404 });

  // PDF itineraries can't embed WebP, so they ask for a resized JPEG copy.
  const search = new URL(request.url).searchParams;
  if (search.get("format") === "jpeg") {
    const width = Math.min(Math.max(Number(search.get("w")) || 1200, 200), 2000);
    const jpeg = await sharp(data).resize({ width, withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
    return new Response(new Uint8Array(jpeg), { headers: { ...headers, "Content-Type": "image/jpeg" } });
  }

  return new Response(new Uint8Array(data), { headers: { ...headers, "Content-Type": "image/webp" } });
}
