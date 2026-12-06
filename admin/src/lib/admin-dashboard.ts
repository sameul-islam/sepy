export type ProductStatus = "active" | "draft" | "archived";

export interface DashboardProductSummary {
  total: number;
  active: number;
  draft: number;
  archived: number;
}

export interface DashboardCategorySummary {
  total: number;
  active: number;
  inactive: number;
}

export interface DashboardInventorySummary {
  inStockVariants: number;
  lowStockVariants: number;
  outOfStockVariants: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  lowStockThreshold: number;
}

export interface DashboardRecentProduct {
  id: string;
  name: string;
  slug?: string;
  status: ProductStatus;
  updatedAt: string;
  category: string | null;
  image: {
    url: string;
    alt?: string;
  } | null;
}

export interface AdminDashboardSummary {
  products: DashboardProductSummary;
  categories: DashboardCategorySummary;
  inventory: DashboardInventorySummary;
  recentProducts: DashboardRecentProduct[];
  generatedAt: string;
}

export class DashboardApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "DashboardApiError";
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function isValidDateString(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    !Number.isNaN(Date.parse(value))
  );
}

function isProductStatus(value: unknown): value is ProductStatus {
  return value === "active" || value === "draft" || value === "archived";
}

function isDashboardProductSummary(
  value: unknown,
): value is DashboardProductSummary {
  if (!isRecord(value)) return false;

  return (
    isNonNegativeInteger(value.total) &&
    isNonNegativeInteger(value.active) &&
    isNonNegativeInteger(value.draft) &&
    isNonNegativeInteger(value.archived)
  );
}

function isDashboardCategorySummary(
  value: unknown,
): value is DashboardCategorySummary {
  if (!isRecord(value)) return false;

  return (
    isNonNegativeInteger(value.total) &&
    isNonNegativeInteger(value.active) &&
    isNonNegativeInteger(value.inactive)
  );
}

function isDashboardInventorySummary(
  value: unknown,
): value is DashboardInventorySummary {
  if (!isRecord(value)) return false;

  return (
    isNonNegativeInteger(value.inStockVariants) &&
    isNonNegativeInteger(value.lowStockVariants) &&
    isNonNegativeInteger(value.outOfStockVariants) &&
    isNonNegativeInteger(value.lowStockProducts) &&
    isNonNegativeInteger(value.outOfStockProducts) &&
    isNonNegativeInteger(value.lowStockThreshold)
  );
}

function isDashboardRecentProduct(
  value: unknown,
): value is DashboardRecentProduct {
  if (!isRecord(value)) return false;

  const validImage =
    value.image === null ||
    (isRecord(value.image) &&
      typeof value.image.url === "string" &&
      value.image.url.length > 0 &&
      (value.image.alt === undefined || typeof value.image.alt === "string"));

  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.name === "string" &&
    value.name.length > 0 &&
    (value.slug === undefined || typeof value.slug === "string") &&
    isProductStatus(value.status) &&
    isValidDateString(value.updatedAt) &&
    (value.category === null || typeof value.category === "string") &&
    validImage
  );
}

function isAdminDashboardSummary(
  value: unknown,
): value is AdminDashboardSummary {
  if (!isRecord(value)) return false;

  return (
    isDashboardProductSummary(value.products) &&
    isDashboardCategorySummary(value.categories) &&
    isDashboardInventorySummary(value.inventory) &&
    Array.isArray(value.recentProducts) &&
    value.recentProducts.every(isDashboardRecentProduct) &&
    isValidDateString(value.generatedAt)
  );
}

export async function getAdminDashboardSummary(
  signal?: AbortSignal,
): Promise<AdminDashboardSummary> {
  let response: Response;

  try {
    response = await fetch("/api/admin/dashboard/summary", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
      signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }

    throw new DashboardApiError(
      "Unable to connect to the dashboard service.",
      0,
    );
  }

  let result: unknown;

  try {
    result = await response.json();
  } catch {
    throw new DashboardApiError(
      "The dashboard service returned an invalid response.",
      response.status,
    );
  }

  if (!response.ok) {
    const message =
      isRecord(result) && typeof result.message === "string"
        ? result.message
        : "Unable to retrieve dashboard data.";

    throw new DashboardApiError(message, response.status);
  }

  if (
    !isRecord(result) ||
    result.success !== true ||
    !isAdminDashboardSummary(result.data)
  ) {
    throw new DashboardApiError(
      "The dashboard response has an unexpected data structure.",
      502,
    );
  }

  return result.data;
}
