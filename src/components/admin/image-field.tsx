"use client";

import { useState } from "react";
import { brandingPresets } from "../../lib/site-config";
import { uploadAdminImage } from "./types";

export function ImageField({
  label,
  value,
  onChange,
  bucket = "site-media",
  onUploaded,
  showPresets = true,
}: {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  bucket?: "product-media" | "site-media";
  onUploaded?: (result: { path: string; publicUrl: string }) => void;
  showPresets?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const result = await uploadAdminImage(file, bucket);
      onChange(result.publicUrl);
      onUploaded?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="admin-image-field">
      <div className="admin-image-preview">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={label} />
        ) : (
          <span>No image</span>
        )}
      </div>
      <div className="admin-image-controls">
        <label>
          {label}
          <input
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/branding/... or https://..."
          />
        </label>
        <div className="admin-image-actions">
          <label className="button secondary admin-upload-btn">
            {uploading ? "Uploading…" : "Upload Image"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              hidden
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
          </label>
          {showPresets && (
            <select
              aria-label={`Choose preset for ${label}`}
              value=""
              onChange={(e) => {
                if (e.target.value) onChange(e.target.value);
              }}
            >
              <option value="">Use branding preset…</option>
              {brandingPresets.map((preset) => (
                <option key={preset.url} value={preset.url}>
                  {preset.label}
                </option>
              ))}
            </select>
          )}
        </div>
        {error && <small className="admin-error">{error}</small>}
      </div>
    </div>
  );
}
