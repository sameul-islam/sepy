import type { ProductDetail, ProductVariant } from "@/lib/api-types";

export type CheckoutProduct = {
  product: ProductDetail;
  variant: ProductVariant;
  quantity: number;
};
