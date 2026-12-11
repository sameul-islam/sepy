export type CloudinaryImagePurpose = "product" | "category";

interface DeleteImageResponse {
  success: true;
  message: string;
  data: {
    deleted: boolean;
    alreadyDeleted: boolean;
  };
}

export interface CloudinaryCleanupResult {
  deleted: number;
  alreadyDeleted: number;
  failed: Array<{
    publicId: string;
    message: string;
  }>;
}

const UUID_PATTERN =
  "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";

export function getCloudinaryPublicIdFromUrl(
  imageUrl: string,
  purpose: CloudinaryImagePurpose,
): string | null {
  try {
    const url = new URL(imageUrl);

    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com") {
      return null;
    }

    const segments = decodeURIComponent(url.pathname)
      .split("/")
      .filter(Boolean);

    const uploadIndex = segments.indexOf("upload");

    if (uploadIndex === -1) return null;

    const assetSegments = segments.slice(uploadIndex + 1);

    // Skip Cloudinary transformation and version segments.
    const versionIndex = assetSegments.findIndex((segment) =>
      /^v\d+$/.test(segment),
    );

    const pathSegments =
      versionIndex >= 0 ? assetSegments.slice(versionIndex + 1) : assetSegments;

    const assetPath = pathSegments.join("/");

    const expectedFolder = purpose === "product" ? "products" : "categories";

    const pattern = new RegExp(
      `^sepy/${expectedFolder}/(${UUID_PATTERN})(?:\\.[a-z0-9]+)?$`,
      "i",
    );

    const match = assetPath.match(pattern);

    if (!match) return null;

    return `sepy/${expectedFolder}/${match[1]}`;
  } catch {
    return null;
  }
}

export async function deleteUnusedCloudinaryImage(
  purpose: CloudinaryImagePurpose,
  publicId: string,
): Promise<DeleteImageResponse["data"]> {
  const expectedPrefix =
    purpose === "product" ? "sepy/products/" : "sepy/categories/";

  if (
    !publicId.startsWith(expectedPrefix) ||
    !new RegExp(`^${expectedPrefix}${UUID_PATTERN}$`, "i").test(publicId)
  ) {
    throw new Error("Invalid Cloudinary image reference.");
  }

  const response = await fetch("/api/uploads/delete", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ purpose, publicId }),
    cache: "no-store",
  });

  let result: unknown;

  try {
    result = await response.json();
  } catch {
    throw new Error("Invalid image deletion response.");
  }

  const responseObject =
    typeof result === "object" && result !== null ? result : null;

  const data =
    responseObject && "data" in responseObject
      ? responseObject.data
      : undefined;

  const deleted =
    typeof data === "object" && data !== null && "deleted" in data
      ? data.deleted
      : undefined;

  const alreadyDeleted =
    typeof data === "object" && data !== null && "alreadyDeleted" in data
      ? data.alreadyDeleted
      : undefined;

  if (
    !response.ok ||
    !responseObject ||
    !("success" in responseObject) ||
    responseObject.success !== true ||
    typeof deleted !== "boolean" ||
    typeof alreadyDeleted !== "boolean"
  ) {
    const message =
      responseObject &&
      "message" in responseObject &&
      typeof responseObject.message === "string"
        ? responseObject.message
        : "Unable to delete image.";

    throw new Error(message);
  }

  return {
    deleted,
    alreadyDeleted,
  };
}

export async function cleanupUnusedCloudinaryImages(
  purpose: CloudinaryImagePurpose,
  publicIds: string[],
): Promise<CloudinaryCleanupResult> {
  const uniquePublicIds = [...new Set(publicIds)];

  const results = await Promise.allSettled(
    uniquePublicIds.map((publicId) =>
      deleteUnusedCloudinaryImage(purpose, publicId),
    ),
  );

  const summary: CloudinaryCleanupResult = {
    deleted: 0,
    alreadyDeleted: 0,
    failed: [],
  };

  results.forEach((result, index) => {
    const publicId = uniquePublicIds[index];

    if (result.status === "rejected") {
      summary.failed.push({
        publicId,
        message:
          result.reason instanceof Error
            ? result.reason.message
            : "Unable to delete image.",
      });

      return;
    }

    if (result.value.deleted) {
      summary.deleted += 1;
    } else if (result.value.alreadyDeleted) {
      summary.alreadyDeleted += 1;
    }
  });

  return summary;
}
