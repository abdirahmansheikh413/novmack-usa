"use client";

import { useId } from "react";
import { Camera, X } from "lucide-react";

export const MAX_PHOTOS = 5;
const ACCEPT = "image/jpeg,image/png,image/webp";

/** Lets people take or choose up to five photos; previews them with object URLs (nothing leaves the device until submit). */
export function PhotoPicker({ files, onChange, disabled }: { files: File[]; onChange: (f: File[]) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium" id={`${id}-label`}>
        Photos (optional, up to {MAX_PHOTOS})
      </span>
      {files.length ? (
        <ul className="grid grid-cols-3 gap-2" aria-labelledby={`${id}-label`}>
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="relative overflow-hidden rounded-lg border">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
              <img src={URL.createObjectURL(f)} alt={`Photo ${i + 1}`} className="aspect-square w-full object-cover" />
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                aria-label={`Remove photo ${i + 1}`}
                className="absolute top-1 right-1 grid size-9 place-items-center rounded-full bg-black/70 text-white"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {files.length < MAX_PHOTOS ? (
        <label
          htmlFor={id}
          className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed bg-background font-medium text-primary hover:bg-primary/5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"
        >
          <Camera className="size-5" aria-hidden /> {files.length ? "Add another photo" : "Take or choose photos"}
          <input
            id={id}
            type="file"
            accept={ACCEPT}
            multiple
            disabled={disabled}
            className="sr-only"
            onChange={(e) => {
              const picked = Array.from(e.target.files ?? []).filter((f) => ACCEPT.includes(f.type));
              onChange([...files, ...picked].slice(0, MAX_PHOTOS));
              e.target.value = "";
            }}
          />
        </label>
      ) : null}
    </div>
  );
}
