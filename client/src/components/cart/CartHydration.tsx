"use client";

import { useEffect } from "react";
import { useCartStore } from "@/stores/cart-store";

export default function CartHydration() {
  useEffect(() => {
    void useCartStore.persist.rehydrate();
  }, []);

  return null;
}
