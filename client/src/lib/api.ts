import type {
  ActivityOption,
  ApiResponse,
  Category,
  FeaturedProductsData,
  GeographyArea,
  HomepageActivity,
  HomepageCategory,
  ProductDetail,
  ProductListData,
  ProductSearchSuggestionsData,
  CreateShippingQuoteInput,
  ShippingQuote,
} from "./api-types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5000/api/v1";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function fetchApi<T>(
  path: string,
  signal?: AbortSignal,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    cache: "no-store",
    signal,
    headers: {
      Accept: "application/json",
      ...init?.headers,
    },
  });

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : `API request failed (${response.status})`;

    throw new ApiError(message, response.status);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("success" in body) ||
    body.success !== true ||
    !("data" in body)
  ) {
    throw new Error("Invalid API response");
  }

  return (body as ApiResponse<T>).data;
}

export async function getCategories(): Promise<Category[]> {
  return fetchApi<Category[]>("/categories");
}

export async function getActivities(): Promise<ActivityOption[]> {
  return fetchApi<ActivityOption[]>("/activities");
}

export async function getHomepageCategories(
  department: "women" | "men",
): Promise<HomepageCategory[]> {
  const searchParams = new URLSearchParams({ department });

  return fetchApi<HomepageCategory[]>(
    `/categories/homepage?${searchParams.toString()}`,
  );
}

export async function getHomepageActivities(): Promise<HomepageActivity[]> {
  return fetchApi<HomepageActivity[]>("/activities/homepage");
}

export async function getProducts(params: {
  page: number;
  limit?: number;
  search?: string;
  category?: string[];
  department?: "women" | "men";
  activity?: string[];
  size?: string[];
  color?: string[];
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: "featured" | "newest" | "price-asc" | "price-desc";
  signal?: AbortSignal;
}): Promise<ProductListData> {
  const searchParams = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit ?? 12),
  });

  if (params.search) {
    searchParams.set("search", params.search);
  }

  if (params.category?.length) {
    searchParams.set("category", params.category.join(","));
  }

  if (params.department) {
    searchParams.set("department", params.department);
  }

  if (params.activity?.length) {
    searchParams.set("activity", params.activity.join(","));
  }

  if (params.size?.length) {
    searchParams.set("size", params.size.join(","));
  }

  if (params.color?.length) {
    searchParams.set("color", params.color.join(","));
  }

  if (params.minPrice !== undefined) {
    searchParams.set("minPrice", String(params.minPrice));
  }

  if (params.maxPrice !== undefined) {
    searchParams.set("maxPrice", String(params.maxPrice));
  }

  if (params.inStock !== undefined) {
    searchParams.set("inStock", String(params.inStock));
  }

  if (params.sort) {
    searchParams.set("sort", params.sort);
  }

  return fetchApi<ProductListData>(
    `/products?${searchParams.toString()}`,
    params.signal,
  );
}

export async function getProductBySlug(slug: string): Promise<ProductDetail> {
  return fetchApi<ProductDetail>(`/products/${encodeURIComponent(slug)}`);
}

export async function getFeaturedProducts(): Promise<FeaturedProductsData> {
  return fetchApi<FeaturedProductsData>("/products/featured");
}

export async function getProductSearchSuggestions(
  query: string,
  signal?: AbortSignal,
): Promise<ProductSearchSuggestionsData> {
  const searchParams = new URLSearchParams({ q: query });

  return fetchApi<ProductSearchSuggestionsData>(
    `/products/search/suggestions?${searchParams.toString()}`,
    signal,
  );
}

export async function getDivisions(
  signal?: AbortSignal,
): Promise<GeographyArea[]> {
  return fetchApi<GeographyArea[]>("/geography/divisions", signal);
}

export async function getDistricts(
  parentCode: string,
  signal?: AbortSignal,
): Promise<GeographyArea[]> {
  const searchParams = new URLSearchParams({ parentCode });

  return fetchApi<GeographyArea[]>(
    `/geography/districts?${searchParams.toString()}`,
    signal,
  );
}

export async function getDeliveryAreas(
  parentCode: string,
  signal?: AbortSignal,
): Promise<GeographyArea[]> {
  const searchParams = new URLSearchParams({ parentCode });

  return fetchApi<GeographyArea[]>(
    `/geography/areas?${searchParams.toString()}`,
    signal,
  );
}

export async function createShippingQuote(
  input: CreateShippingQuoteInput,
  signal?: AbortSignal,
): Promise<ShippingQuote> {
  return fetchApi<ShippingQuote>("/shipping/quote", signal, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
}
