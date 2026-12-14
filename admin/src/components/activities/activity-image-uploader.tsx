"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  LuImagePlus,
  LuUpload,
  LuX,
  LuCheck,
  LuRefreshCw,
} from "react-icons/lu";

import {
  uploadActivityImage,
  type UploadedProductImage,
} from "@/lib/cloudinary-upload";

export type ActivityImage = {
  url: string;
  alt: string;
  publicId: string;
  width: number;
  height: number;
};

interface ActivityImageUploaderProps {
  value: ActivityImage | null;
  onChange: (value: ActivityImage | null) => void;
  onUploadingChange: (uploading: boolean) => void;
  onUploadComplete?: (image: ActivityImage) => void;
  disabled?: boolean;
}

export default function ActivityImageUploader({
  value,
  onChange,
  onUploadingChange,
  onUploadComplete,
  disabled = false,
}: ActivityImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [uploaded, setUploaded] = useState(false);

  const controllerRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  async function handleFileChange(file?: File) {
    if (!file || controllerRef.current || disabled) return;

    const controller = new AbortController();
    controllerRef.current = controller;

    setUploading(true);
    setProgress(0);
    setError("");
    setUploaded(false);
    onUploadingChange(true);

    try {
      const result: UploadedProductImage = await uploadActivityImage(file, {
        signal: controller.signal,
        onProgress: setProgress,
      });

      const image: ActivityImage = {
        url: result.url,
        alt:
          file.name.replace(/\.[^.]+$/, "").slice(0, 200) || "Activity image",
        publicId: result.publicId,
        width: result.width,
        height: result.height,
      };

      onChange(image);
      onUploadComplete?.(image);
      setUploaded(true);
    } catch (err) {
      const aborted = err instanceof Error && err.name === "AbortError";

      setError(
        aborted
          ? ""
          : err instanceof Error
            ? err.message
            : "Image upload failed. Please try again.",
      );
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setUploading(false);
        onUploadingChange(false);
      }
    }
  }

  function cancelUpload() {
    controllerRef.current?.abort();
  }

  function removeImage() {
    if (uploading || disabled) return;

    onChange(null);
    setUploaded(false);
    setError("");

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <label className="text-xs font-bold text-[#252521]">
          Activity image
        </label>

        {value && (
          <button
            type="button"
            onClick={removeImage}
            disabled={disabled || uploading}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700 disabled:opacity-50"
          >
            <LuX size={13} />
            Remove image
          </button>
        )}
      </div>

      <div className="relative flex aspect-4/3 items-center justify-center overflow-hidden rounded-xl border border-dashed border-[#d8d8d1] bg-[#f8f8f6]">
        {value ? (
          <Image
            src={value.url}
            alt={value.alt}
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-contain p-2"
          />
        ) : (
          <div className="flex flex-col items-center px-4 text-center">
            <LuImagePlus size={30} className="text-[#aaa9a1]" />
            <p className="mt-2 text-xs font-semibold text-[#77776f]">
              No image selected
            </p>
            <p className="mt-1 text-[10px] text-[#999890]">
              Image is optional unless selected for Homepage
            </p>
          </div>
        )}
      </div>

      <label
        className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#e5e5e0] bg-white px-3 py-3 text-xs font-bold transition hover:bg-[#f7f7f5] ${
          disabled || uploading ? "pointer-events-none opacity-50" : ""
        }`}
      >
        {uploading ? (
          <LuRefreshCw size={15} className="animate-spin" />
        ) : (
          <LuUpload size={15} />
        )}

        {uploading ? "Uploading..." : value ? "Replace image" : "Choose image"}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled || uploading}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            void handleFileChange(file);
            event.currentTarget.value = "";
          }}
        />
      </label>

      {uploading && (
        <div className="space-y-2 rounded-lg border border-[#e5e5e0] bg-[#fafaf8] p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#55554f]">
              Uploading image
            </span>
            <span className="font-bold tabular-nums">{progress}%</span>
          </div>

          <div
            className="h-1.5 overflow-hidden rounded-full bg-[#e9e9e4]"
            role="progressbar"
            aria-label="Activity image upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div
              className="h-full rounded-full bg-[#252521] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>

          <button
            type="button"
            onClick={cancelUpload}
            className="text-[11px] font-semibold text-red-600 hover:text-red-700"
          >
            Cancel upload
          </button>
        </div>
      )}

      {uploaded && !uploading && (
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-green-700">
          <LuCheck size={14} />
          Image uploaded successfully.
        </p>
      )}

      {error && (
        <p role="alert" className="text-[11px] leading-5 text-red-600">
          {error}
        </p>
      )}

      <p className="text-[10px] leading-5 text-[#85857e]">
        JPEG, PNG or WebP · Maximum 10 MB
      </p>
    </div>
  );
}
