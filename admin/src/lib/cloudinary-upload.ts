const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const UPLOAD_TIMEOUT = 120_000;

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

interface UploadSignatureResponse {
  success: true;
  data: {
    cloudName: string;
    apiKey: string;
    timestamp: number;
    folder: string;
    publicId: string;
    signature: string;
    overwrite: false;
  };
}

export interface UploadedProductImage {
  url: string;
  publicId: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
}

interface UploadOptions {
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateImageFile(file: File): void {
  if (
    !ALLOWED_IMAGE_TYPES.includes(
      file.type as (typeof ALLOWED_IMAGE_TYPES)[number],
    )
  ) {
    throw new Error("Only JPEG, PNG and WebP images are supported.");
  }

  if (file.size <= 0) {
    throw new Error("The selected image is empty.");
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Image size cannot exceed 10 MB.");
  }
}

async function getUploadSignature(
  signal?: AbortSignal,
  purpose: "product" | "category" | "activity" = "product",
): Promise<UploadSignatureResponse["data"]> {
  const response = await fetch("/api/uploads/signature", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ purpose }),
    cache: "no-store",
    signal,
  });

  let result: unknown;

  try {
    result = await response.json();
  } catch {
    throw new Error("Invalid upload authorization response.");
  }

  if (
    !response.ok ||
    !isRecord(result) ||
    result.success !== true ||
    !isRecord(result.data)
  ) {
    const message =
      isRecord(result) && typeof result.message === "string"
        ? result.message
        : "Unable to authorize image upload.";

    throw new Error(message);
  }

  const data = result.data;

  if (
    typeof data.cloudName !== "string" ||
    typeof data.apiKey !== "string" ||
    !Number.isSafeInteger(data.timestamp) ||
    data.folder !==
      (purpose === "product"
        ? "sepy/products"
        : purpose === "category"
          ? "sepy/categories"
          : "sepy/activities") ||
    typeof data.publicId !== "string" ||
    typeof data.signature !== "string" ||
    data.overwrite !== false
  ) {
    throw new Error("Invalid upload authorization data.");
  }

  return data as UploadSignatureResponse["data"];
}

function uploadToCloudinary(
  file: File,
  signature: UploadSignatureResponse["data"],
  options: UploadOptions,
): Promise<UploadedProductImage> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    const formData = new FormData();

    formData.append("file", file);
    formData.append("api_key", signature.apiKey);
    formData.append("timestamp", String(signature.timestamp));
    formData.append("signature", signature.signature);
    formData.append("folder", signature.folder);
    formData.append("public_id", signature.publicId);
    formData.append("overwrite", "false");

    let settled = false;

    const cleanup = () => {
      options.signal?.removeEventListener("abort", handleAbort);
    };

    const finish = (callback: () => void) => {
      if (settled) return;

      settled = true;
      cleanup();
      callback();
    };

    const handleAbort = () => {
      xhr.abort();
    };

    if (options.signal?.aborted) {
      reject(new DOMException("Upload aborted.", "AbortError"));
      return;
    }

    options.signal?.addEventListener("abort", handleAbort, {
      once: true,
    });

    xhr.open(
      "POST",
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        signature.cloudName,
      )}/image/upload`,
    );

    xhr.timeout = UPLOAD_TIMEOUT;

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;

      const progress = Math.round((event.loaded / event.total) * 100);

      options.onProgress?.(progress);
    };

    xhr.onload = () => {
      let result: unknown;

      try {
        result = JSON.parse(xhr.responseText);
      } catch {
        finish(() => reject(new Error("Invalid Cloudinary response.")));
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300 || !isRecord(result)) {
        const cloudinaryError =
          isRecord(result) && isRecord(result.error) ? result.error : null;

        const message =
          cloudinaryError && typeof cloudinaryError.message === "string"
            ? cloudinaryError.message
            : "Image upload failed.";

        finish(() => reject(new Error(message)));
        return;
      }

      if (
        result.resource_type !== "image" ||
        typeof result.secure_url !== "string" ||
        typeof result.public_id !== "string" ||
        result.public_id !== `${signature.folder}/${signature.publicId}` ||
        !Number.isSafeInteger(result.width) ||
        !Number.isSafeInteger(result.height) ||
        !Number.isSafeInteger(result.bytes) ||
        typeof result.format !== "string"
      ) {
        finish(() => reject(new Error("Invalid uploaded image metadata.")));
        return;
      }

      let imageUrl: URL;

      try {
        imageUrl = new URL(result.secure_url);
      } catch {
        finish(() => reject(new Error("Invalid uploaded image URL.")));
        return;
      }

      if (
        imageUrl.protocol !== "https:" ||
        imageUrl.hostname !== "res.cloudinary.com"
      ) {
        finish(() => reject(new Error("Unexpected image delivery URL.")));
        return;
      }

      finish(() =>
        resolve({
          url: result.secure_url as string,
          publicId: result.public_id as string,
          width: result.width as number,
          height: result.height as number,
          format: result.format as string,
          bytes: result.bytes as number,
        }),
      );
    };

    xhr.onerror = () => {
      finish(() => reject(new Error("Network error while uploading image.")));
    };

    xhr.ontimeout = () => {
      finish(() =>
        reject(new Error("Image upload timed out. Please try again.")),
      );
    };

    xhr.onabort = () => {
      finish(() => reject(new DOMException("Upload aborted.", "AbortError")));
    };

    xhr.send(formData);
  });
}

export async function uploadProductImage(
  file: File,
  options: UploadOptions = {},
): Promise<UploadedProductImage> {
  validateImageFile(file);

  if (options.signal?.aborted) {
    throw new DOMException("Upload aborted.", "AbortError");
  }

  const signature = await getUploadSignature(options.signal);

  return uploadToCloudinary(file, signature, options);
}

export async function uploadCategoryImage(
  file: File,
  options: UploadOptions = {},
): Promise<UploadedProductImage> {
  validateImageFile(file);

  if (options.signal?.aborted) {
    throw new DOMException("Upload aborted.", "AbortError");
  }

  const signature = await getUploadSignature(options.signal, "category");

  return uploadToCloudinary(file, signature, options);
}

export async function uploadActivityImage(
  file: File,
  options: UploadOptions = {},
): Promise<UploadedProductImage> {
  validateImageFile(file);

  if (options.signal?.aborted) {
    throw new DOMException("Upload aborted.", "AbortError");
  }

  const signature = await getUploadSignature(options.signal, "activity");

  return uploadToCloudinary(file, signature, options);
}
