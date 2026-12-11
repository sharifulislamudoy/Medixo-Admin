"use client";

import { useState } from "react";
import { ImagePlus, Images, X } from "lucide-react";
import MediaLibraryModal from "./MediaLibraryModal";

interface Props {
  label: string;
  value: string;
  onChange: (url: string) => void;
  required?: boolean;
  /** Tailwind classes for the preview box, e.g. "h-40" for banners. */
  previewClassName?: string;
  hint?: string;
}

/** Form field that picks an image from the shared Media Library (upload happens inside the library). */
export default function ImagePickerField({ label, value, onChange, required, previewClassName = "h-32", hint }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <label className="mb-1 block text-sm font-medium text-gray-700">
        {label} {required && "*"}
      </label>

      {value ? (
        <div className={`group relative w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-50 ${previewClassName}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt={label} className="h-full w-full object-contain" />
          <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-gradient-to-t from-black/50 to-transparent p-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex items-center gap-1 rounded-md bg-white/95 px-2.5 py-1 text-xs font-medium text-gray-800 hover:bg-white"
            >
              <Images size={14} /> Change
            </button>
            <button
              type="button"
              onClick={() => onChange("")}
              className="flex items-center gap-1 rounded-md bg-white/95 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-white"
            >
              <X size={14} /> Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`flex w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 text-sm text-gray-500 hover:border-[#0F9D8F] hover:text-[#0F9D8F] ${previewClassName}`}
        >
          <ImagePlus size={24} />
          Choose from Media Library
        </button>
      )}

      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}

      {/* Keeps native "required" validation working for the form */}
      {required && (
        <input tabIndex={-1} aria-hidden required value={value} onChange={() => {}} className="pointer-events-none absolute h-0 w-0 opacity-0" />
      )}

      <MediaLibraryModal isOpen={open} onClose={() => setOpen(false)} onSelect={onChange} currentUrl={value} />
    </div>
  );
}
