import type { ProductActivity } from "@/constants/product-form";

export interface Category {
  _id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export interface ProductImage {
  url: string;
  alt: string;
  color: string;
  publicId?: string;
  width?: number;
  height?: number;
}

export interface ImageUploadState {
  status: "idle" | "uploading" | "uploaded" | "error";
  progress: number;
  error: string;
}

export interface CategoryResponse {
  success: boolean;
  message?: string;
  data: {
    categories: Category[];
  };
}

export interface VariantCombination {
  key: string;
  color: string;
  size: string;
}

export interface VariantDraft {
  id?: string;
  sku: string;
  price: string;
  costPrice: string;
  compareAtPrice: string;
  weightGrams?: string;
  stock: string;
  enabled: boolean;
}

export interface ProductDraft {
  version: 1;
  name: string;
  slug: string;
  slugManuallyEdited: boolean;
  description: string;
  category: string;
  audience: string;
  status: string;
  images: ProductImage[];
  colors: string[];
  newColor: string;
  sizes: string[];
  newSize: string;
  variantDrafts: Record<string, VariantDraft>;
  highlights?: string[];
  details?: ProductDetailsDraft;
  seo?: ProductSeoDraft;
  isFeatured?: boolean;
  featuredOrder?: string;
}

export interface ProductEditDraft extends ProductDraft {
  productId: string;
  baseFingerprint: string;
}

export interface ProductDetailsDraft {
  material: string;
  fit: string;
  careInstructions: string[];
  activity: ProductActivity[];
}

export interface ProductSeoDraft {
  title: string;
  description: string;
}
