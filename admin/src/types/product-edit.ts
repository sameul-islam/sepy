import type {
  ProductDetailsDraft,
  ProductImage,
  ProductSeoDraft,
  VariantDraft,
} from "@/types/product-form";

export interface AdminProductVariant {
  _id: string;
  sku: string;
  size?: string;
  color?: string;
  price: number;
  costPrice?: number;
  compareAtPrice?: number | null;
  weightGrams?: number;
  stock: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminProductCategory {
  _id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export interface AdminProduct {
  _id: string;
  name: string;
  slug: string;
  description: string;
  category: AdminProductCategory;
  audience: "women" | "men" | "unisex";
  images: Array<
    Omit<ProductImage, "color"> & {
      color?: string;
    }
  >;
  options?: {
    colors: string[];
    sizes: string[];
  };
  isFeatured?: boolean;
  featuredOrder?: number;
  highlights?: string[];
  details?: Partial<ProductDetailsDraft>;
  seo?: Partial<ProductSeoDraft>;
  status: "draft" | "active" | "archived";
  variants: AdminProductVariant[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductDetailsResponse {
  success: true;
  message?: string;
  data: AdminProduct;
}

export interface EditableProductForm {
  name: string;
  slug: string;
  description: string;
  category: string;
  audience: string;
  status: string;
  images: ProductImage[];
  colors: string[];
  sizes: string[];
  variantDrafts: Record<string, VariantDraft>;
  highlights: string[];
  details: ProductDetailsDraft;
  seo: ProductSeoDraft;
  isFeatured: boolean;
  featuredOrder: string;
}
