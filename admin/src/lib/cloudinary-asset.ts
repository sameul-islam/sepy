export type CloudinaryImagePurpose = "product" | "category";

interface DeleteImageResponse {
  success: true;
  message: string;
  data: {
    deleted: boolean;
    alreadyDeleted: boolean;
  };
}

export async function deleteUnusedCloudinaryImage(
  purpose: CloudinaryImagePurpose,
  publicId: string,
): Promise<DeleteImageResponse["data"]> {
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
