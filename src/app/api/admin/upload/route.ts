import { requireAdmin } from "../../../../lib/admin-auth";
import { reply, sameOrigin } from "../../../../lib/commerce-request";
import { savePreviewUpload } from "../../../../lib/preview-admin";
import { serviceDatabase } from "../../../../lib/supabase/server";

const allowedTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  if (!sameOrigin(request, "multipart/form-data"))
    return reply({ error: "Invalid origin." }, 403);
  const access = await requireAdmin();
  if (!access) return reply({ error: "Administrator access required." }, 403);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return reply({ error: "Invalid upload payload." }, 400);
  }

  const file = formData.get("file");
  const bucket =
    formData.get("bucket") === "product-media" ? "product-media" : "site-media";

  if (!(file instanceof File)) {
    return reply({ error: "Please choose an image file." }, 400);
  }
  const ext = allowedTypes[file.type];
  if (!ext) {
    return reply(
      { error: "Only JPG, PNG, and WebP images are supported." },
      400,
    );
  }
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
    return reply({ error: "Image must be under 5 MB." }, 400);
  }

  const baseName = file.name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "image";
  const fileName = `${baseName}-${Date.now()}.${ext}`;
  const storagePath =
    bucket === "product-media" ? `products/${fileName}` : `site/${fileName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (access.mode === "preview") {
    const publicUrl = savePreviewUpload(fileName, buffer);
    return reply({ path: storagePath, publicUrl });
  }

  const db = serviceDatabase();
  const { error } = await db.storage
    .from(bucket)
    .upload(storagePath, buffer, { contentType: file.type, upsert: true });

  if (error) {
    return reply({ error: "Could not upload image to storage." }, 502);
  }

  const {
    data: { publicUrl },
  } = db.storage.from(bucket).getPublicUrl(storagePath);

  return reply({ path: storagePath, publicUrl });
}
