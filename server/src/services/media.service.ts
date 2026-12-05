// Uploads files to a third-party media service when MEDIA_UPLOAD_URL is set.
// Unset = local mode: files stay in memory and nothing leaves the machine.
// Response parsing is Cloudinary-compatible (secure_url) with a plain {url} fallback.

export function getMediaUploadUrl(): string | undefined {
  const url = process.env.MEDIA_UPLOAD_URL?.trim();
  return url || undefined;
}

export async function uploadMedia(
  buffer: Buffer,
  filename: string,
  mimetype: string
): Promise<string | null> {
  const base = getMediaUploadUrl();
  if (!base) return null;

  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buffer)], { type: mimetype }), filename);

  const res = await fetch(base, { method: "POST", body: form });
  if (!res.ok) throw new Error(`Media upload failed (${res.status} from media service)`);

  const text = await res.text();
  try {
    const body = JSON.parse(text) as { secure_url?: string; url?: string; data?: { url?: string } };
    const url = body.secure_url ?? body.url ?? body.data?.url;
    if (url) return url;
  } catch {
    // not JSON — maybe the service returned the URL as plain text
  }
  if (/^https?:\/\//.test(text.trim())) return text.trim();
  throw new Error("Media service response did not contain a URL");
}
