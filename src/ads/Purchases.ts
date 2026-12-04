/**
 * In-app purchases: NOT used. Ashen Oath has no real-money purchases; every item is earned by
 * playing. This interface exists so a portal's IAP SDK could be plugged in later without
 * touching game code. The only implementation sells nothing.
 */
export interface Product {
  id: string;
  title: string;
  price: string;
}

export interface PurchaseService {
  readonly enabled: boolean;
  products(): Promise<Product[]>;
  /** Resolves true when the purchase completed. */
  buy(productId: string): Promise<boolean>;
  /** Re-grant owned non-consumables (account restore). */
  restore(): Promise<string[]>;
}

export const purchases: PurchaseService = {
  enabled: false,
  products: async () => [],
  buy: async () => false,
  restore: async () => [],
};
