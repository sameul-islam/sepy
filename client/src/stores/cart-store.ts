import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type CartItem = {
  variantId: string;
  productSlug: string;
  quantity: number;
};

type CartStore = {
  items: CartItem[];
  hasHydrated: boolean;
  isDrawerOpen: boolean;

  setHasHydrated: (value: boolean) => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (
    variantId: string,
    productSlug: string,
    maxStock: number,
  ) => boolean;
  updateQuantity: (
    variantId: string,
    quantity: number,
    maxStock: number,
  ) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
};

export const useCartStore = create<CartStore>()(
  persist(
    (set) => ({
      items: [],
      hasHydrated: false,
      isDrawerOpen: false,

      setHasHydrated: (value) => {
        set({ hasHydrated: value });
      },

      openDrawer: () => set({ isDrawerOpen: true }),

      closeDrawer: () => set({ isDrawerOpen: false }),

      addItem: (variantId, productSlug, maxStock) => {
        if (
          !variantId ||
          !productSlug ||
          !Number.isSafeInteger(maxStock) ||
          maxStock < 1
        ) {
          return false;
        }

        let added = false;

        set((state) => {
          const existingItem = state.items.find(
            (item) => item.variantId === variantId,
          );

          if (existingItem) {
            if (existingItem.quantity >= maxStock) {
              return {
                isDrawerOpen: true,
              };
            }

            added = true;

            return {
              isDrawerOpen: true,
              items: state.items.map((item) =>
                item.variantId === variantId
                  ? { ...item, quantity: item.quantity + 1 }
                  : item,
              ),
            };
          }

          added = true;

          return {
            isDrawerOpen: true,
            items: [
              ...state.items,
              {
                variantId,
                productSlug,
                quantity: 1,
              },
            ],
          };
        });

        return added;
      },

      updateQuantity: (variantId, quantity, maxStock) => {
        if (
          !Number.isSafeInteger(quantity) ||
          quantity < 1 ||
          !Number.isSafeInteger(maxStock) ||
          maxStock < 1
        ) {
          return;
        }

        set((state) => ({
          items: state.items.map((item) =>
            item.variantId === variantId
              ? {
                  ...item,
                  quantity: Math.min(quantity, maxStock),
                }
              : item,
          ),
        }));
      },

      removeItem: (variantId) => {
        set((state) => ({
          items: state.items.filter((item) => item.variantId !== variantId),
        }));
      },

      clearCart: () => {
        set({ items: [] });
      },
    }),
    {
      name: "sepy-cart-v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state) => ({
        items: state.items,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
