export type CloudinaryImagePurpose = "product" | "category" | "activity";

export interface CloudinaryCleanupResult {
  queued: number;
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

    const expectedFolder =
      purpose === "product"
        ? "products"
        : purpose === "category"
          ? "categories"
          : "activities";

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
): Promise<{ queued: true }> {
  const expectedPrefix =
    purpose === "product"
      ? "sepy/products/"
      : purpose === "category"
        ? "sepy/categories/"
        : "sepy/activities/";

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
    throw new Error("Invalid image cleanup response.");
  }

  const responseObject =
    typeof result === "object" && result !== null ? result : null;

  const data =
    responseObject && "data" in responseObject
      ? responseObject.data
      : undefined;

  if (
    !response.ok ||
    !responseObject ||
    !("success" in responseObject) ||
    responseObject.success !== true ||
    typeof data !== "object" ||
    data === null ||
    !("queued" in data) ||
    data.queued !== true ||
    !("publicId" in data) ||
    data.publicId !== publicId
  ) {
    const message =
      responseObject &&
      "message" in responseObject &&
      typeof responseObject.message === "string"
        ? responseObject.message
        : "Unable to queue image cleanup.";

    throw new Error(message);
  }

  return { queued: true };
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
    queued: 0,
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
            : "Unable to queue image cleanup.",
      });

      return;
    }

    summary.queued += 1;
  });

  return summary;
}
