import type {
  ProductDetailsDraft,
  ProductImage,
  ProductSeoDraft,
} from "@/types/product-form";

export interface AdminProductVariant {
  _id: string;
  sku: string;
  size?: string;
  color?: string;
  price: number;
  compareAtPrice?: number | null;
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
  isFeatured: boolean;
  featuredOrder: number;
  highlights: string[];
  details: ProductDetailsDraft;
  seo: ProductSeoDraft;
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

export type EditableProductForm = {
  name: string;
  slug: string;
  description: string;
  category: string;
  audience: string;
  status: string;
  images: ProductImage[];
  colors: string[];
  sizes: string[];
  variantDrafts: Record<
    string,
    {
      id?: string;
      sku: string;
      price: string;
      compareAtPrice: string;
      stock: string;
      enabled: boolean;
    }
  >;
  highlights: string[];
  details: ProductDetailsDraft;
  seo: ProductSeoDraft;
  isFeatured: boolean;
  featuredOrder: string;
};
