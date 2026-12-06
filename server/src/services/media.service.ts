// Uploads files to any media provider that accepts a multipart POST and returns
// a URL (Cloudinary {secure_url}, Openinary {files:[{url}]}, or a plain-text URL).
// Configured per-provider in Settings; unset URL = local mode (nothing leaves the machine).

export interface MediaConfig {
  url: string;
  apiKey: string;
  field: string;
}

function absolutize(url: string, base: string): string {
  // providers like Openinary return root-relative delivery paths ("/t/photo.jpg")
  return /^https?:\/\//.test(url) ? url : new URL(url, base).toString();
}

export async function uploadMedia(
  buffer: Buffer,
  filename: string,
  mimetype: string,
  media: MediaConfig
): Promise<string | null> {
  const base = media.url.trim();
  if (!base) return null;

  const form = new FormData();
  form.append(media.field.trim() || "file", new Blob([new Uint8Array(buffer)], { type: mimetype }), filename);

  const res = await fetch(base, {
    method: "POST",
    body: form,
    ...(media.apiKey.trim() ? { headers: { Authorization: `Bearer ${media.apiKey.trim()}` } } : {}),
  });
  if (!res.ok) {
    // surface the provider's own message — it names the actual problem (bad key, unsupported type…)
    const detail = (await res.text()).slice(0, 300).replace(/\s+/g, " ").trim();
    throw new Error(`Media upload failed (${res.status} from media service)${detail ? `: ${detail}` : ""}`);
  }

  const text = await res.text();
  try {
    const body = JSON.parse(text) as {
      secure_url?: string;
      url?: string;
      data?: { url?: string };
      files?: { url?: string }[];
    };
    const raw = body.secure_url ?? body.url ?? body.data?.url ?? body.files?.[0]?.url;
    if (raw) return absolutize(raw, base);
  } catch {
    // not JSON — maybe the service returned the URL as plain text
  }
  if (/^https?:\/\//.test(text.trim())) return text.trim();
  throw new Error("Media service response did not contain a URL");
}
