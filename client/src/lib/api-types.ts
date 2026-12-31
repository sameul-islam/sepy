export type Category = {
  _id: string;
  name: string;
  slug: string;
  images?: {
    women?: string;
    men?: string;
    default?: string;
  };
};

export type HomepageCategory = {
  _id: string;
  name: string;
  slug: string;
  image: string;
};

export type ActivityImage = {
  url: string;
  alt: string;
  publicId: string;
  width: number;
  height: number;
};

export type HomepageActivity = {
  _id: string;
  name: string;
  slug: string;
  image: ActivityImage;
};

export type ActivityOption = {
  _id: string;
  name: string;
  slug: string;
};

export type ProductImage = {
  url: string;
  alt: string;
  color?: string;
  publicId?: string;
  width?: number;
  height?: number;
};

export type ProductDetailsInfo = {
  material?: string;
  fit?: string;
  careInstructions: string[];
  activity: string[];
};

export type ProductSEO = {
  title?: string;
  description?: string;
};

export type ProductVariant = {
  _id: string;
  sku: string;
  size?: string;
  color?: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  isActive: boolean;
};

export type Product = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compareAtPrice?: number | null;
  inStock: boolean;
  audience: "women" | "men" | "unisex";
  category: Category;
  images: ProductImage[];
  availableColors: string[];
  isFeatured: boolean;
  featuredOrder: number;
  highlights: string[];
  details: ProductDetailsInfo;
  seo: ProductSEO;
  status: "draft" | "active" | "archived";
  createdAt: string;
};

export type ProductDetail = Product & {
  variants: ProductVariant[];
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type ApiResponse<T> = {
  success: true;
  message: string;
  data: T;
};

export type ProductFilterOptions = {
  sizes: string[];
  colors: string[];
  priceRange: {
    min: number | null;
    max: number | null;
  };
};

export type ProductListData = {
  products: Product[];
  pagination: Pagination;
  filters: ProductFilterOptions;
};

export type FeaturedProductsData = {
  products: Product[];
};

export type ProductSearchSuggestion = {
  _id: string;
  name: string;
  slug: string;
  image?: ProductImage;
  price: number;
  compareAtPrice?: number | null;
  category: {
    name: string;
    slug: string;
  };
  score: number;
};

export type ProductSearchSuggestionsData = {
  suggestions: ProductSearchSuggestion[];
};

export type GeographyArea = {
  _id: string;
  code: string;
  level:
    | "division"
    | "district"
    | "upazila"
    | "city_corporation"
    | "metro_thana";
  parentCode: string | null;
  name: {
    local: string;
    en: string;
  };
  slug: string;
  sortOrder: number;
};

export type ShippingQuote = {
  available: true;
  area: {
    code: string;
    name: {
      local: string;
      en: string;
    };
    level: "upazila" | "city_corporation" | "metro_thana";
  };
  zone: {
    name: string;
  };
  itemSubtotal: number;
  totalWeightGrams: number;
  shippingCharge: number;
  freeShippingApplied: boolean;
  currency: string;
};

export type CreateShippingQuoteInput = {
  areaCode: string;
  items: {
    variantId: string;
    quantity: number;
  }[];
};
