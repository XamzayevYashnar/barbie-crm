import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { CartDto } from '@bella/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';
import {
  addGuestCartItem,
  clearGuestCart,
  loadGuestCart,
  removeGuestCartItem,
  saveGuestCart,
  updateGuestCartItem,
  type GuestCartItem,
} from '../lib/guestCart';
import {
  addCartItemApi,
  fetchCart,
  mergeCartApi,
  quoteOrderApi,
  removeCartItemApi,
  updateCartItemApi,
} from '../lib/shoppingApi';

export interface UnifiedCartItem {
  key: string;
  cartItemId?: string;
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  imageUrl: string | null;
  size: string;
  color: string;
  sku: string;
  quantity: number;
  regularPrice: number;
  unitPrice: number;
  lineTotal: number;
  availableStock: number;
  stockIssue: 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK' | 'UNAVAILABLE' | null;
}

interface CartContextValue {
  items: UnifiedCartItem[];
  totalQuantity: number;
  subtotal: number;
  hasIssues: boolean;
  isLoading: boolean;
  mergeFailed: boolean;
  isMerging: boolean;
  addItem: (variantId: string, quantity: number, maxStock?: number) => Promise<void>;
  updateQuantity: (item: UnifiedCartItem, quantity: number) => Promise<void>;
  removeItem: (item: UnifiedCartItem) => Promise<void>;
  refreshCart: () => Promise<void>;
  retryMerge: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const qc = useQueryClient();

  const [guestItems, setGuestItems] = useState<GuestCartItem[]>(() => loadGuestCart());
  const [mergeFailed, setMergeFailed] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const mergingRef = useRef(false);

  const serverCartQuery = useQuery<CartDto>({
    queryKey: ['cart'],
    queryFn: fetchCart,
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const guestQuoteKey = useMemo(
    () => guestItems.map((i) => `${i.variantId}:${i.quantity}`).sort().join('|'),
    [guestItems],
  );

  const guestQuoteQuery = useQuery({
    queryKey: ['guest-cart-quote', guestQuoteKey],
    queryFn: () => quoteOrderApi({ items: guestItems }),
    enabled: !authLoading && !user && guestItems.length > 0,
    staleTime: 30_000,
  });

  // Persist guest items when modified while logged out
  useEffect(() => {
    if (!user) {
      saveGuestCart(guestItems);
    }
  }, [user, guestItems]);

  const performMerge = useCallback(async () => {
    const pending = loadGuestCart();
    if (pending.length === 0 || mergingRef.current) return;

    mergingRef.current = true;
    setIsMerging(true);
    setMergeFailed(false);
    try {
      const result = await mergeCartApi(pending);
      // Clear localStorage ONLY after merge succeeds so failed merges are safe to retry.
      clearGuestCart();
      setGuestItems([]);
      qc.setQueryData(['cart'], result.cart);
    } catch {
      // Keep localStorage items intact for retry; never silently drop user's cart.
      setMergeFailed(true);
    } finally {
      mergingRef.current = false;
      setIsMerging(false);
    }
  }, [qc]);

  // Trigger retry-safe merge whenever a user session becomes active with pending guest items.
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      qc.removeQueries({ queryKey: ['cart'] });
      return;
    }
    const pending = loadGuestCart();
    if (pending.length === 0 || mergingRef.current) return;

    mergingRef.current = true;
    mergeCartApi(pending)
      .then((result) => {
        // Clear localStorage ONLY after merge succeeds so failed merges are safe to retry.
        clearGuestCart();
        setGuestItems([]);
        setMergeFailed(false);
        qc.setQueryData(['cart'], result.cart);
      })
      .catch(() => {
        // Keep localStorage items intact for retry; never silently drop user's cart.
        setMergeFailed(true);
      })
      .finally(() => {
        mergingRef.current = false;
        setIsMerging(false);
      });
  }, [user, authLoading, qc]);

  const addItem = useCallback(
    async (variantId: string, quantity: number, maxStock?: number) => {
      if (user) {
        const updated = await addCartItemApi(variantId, quantity);
        qc.setQueryData(['cart'], updated);
      } else {
        setGuestItems((prev) => {
          const next = addGuestCartItem(prev, variantId, quantity, maxStock);
          saveGuestCart(next);
          return next;
        });
      }
    },
    [user, qc],
  );

  const updateQuantity = useCallback(
    async (item: UnifiedCartItem, quantity: number) => {
      if (user && item.cartItemId) {
        if (quantity <= 0) {
          const updated = await removeCartItemApi(item.cartItemId);
          qc.setQueryData(['cart'], updated);
        } else {
          const updated = await updateCartItemApi(item.cartItemId, quantity);
          qc.setQueryData(['cart'], updated);
        }
      } else {
        setGuestItems((prev) => {
          const next = updateGuestCartItem(prev, item.variantId, quantity, item.availableStock);
          saveGuestCart(next);
          return next;
        });
      }
    },
    [user, qc],
  );

  const removeItem = useCallback(
    async (item: UnifiedCartItem) => {
      if (user && item.cartItemId) {
        const updated = await removeCartItemApi(item.cartItemId);
        qc.setQueryData(['cart'], updated);
      } else {
        setGuestItems((prev) => {
          const next = removeGuestCartItem(prev, item.variantId);
          saveGuestCart(next);
          return next;
        });
      }
    },
    [user, qc],
  );

  const refreshCart = useCallback(async () => {
    if (user) {
      await qc.invalidateQueries({ queryKey: ['cart'] });
    } else {
      await qc.invalidateQueries({ queryKey: ['guest-cart-quote'] });
    }
  }, [user, qc]);

  const unified = useMemo(() => {
    if (user) {
      const data = serverCartQuery.data;
      const items: UnifiedCartItem[] = (data?.items ?? []).map((i) => ({
        key: i.id,
        cartItemId: i.id,
        variantId: i.variantId,
        productId: i.productId,
        productName: i.productName,
        productSlug: i.productSlug,
        imageUrl: i.imageUrl,
        size: i.size,
        color: i.color,
        sku: i.sku,
        quantity: i.quantity,
        regularPrice: i.regularPrice,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal,
        availableStock: i.availableStock,
        stockIssue: i.stockIssue,
      }));
      return {
        items,
        totalQuantity: data?.totalQuantity ?? 0,
        subtotal: data?.subtotal ?? 0,
        hasIssues: data?.hasIssues ?? false,
        isLoading: serverCartQuery.isLoading || isMerging,
      };
    }

    const quote = guestQuoteQuery.data;
    const items: UnifiedCartItem[] = (quote?.items ?? []).map((i) => ({
      key: i.variantId,
      variantId: i.variantId,
      productId: i.productId,
      productName: i.productName,
      productSlug: i.productSlug,
      imageUrl: i.imageUrl,
      size: i.size,
      color: i.color,
      sku: i.sku,
      quantity: i.quantity,
      regularPrice: i.regularPrice,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
      availableStock: i.availableStock,
      stockIssue: i.stockIssue,
    }));
    const totalQuantity =
      quote !== undefined
        ? quote.items.reduce((sum, i) => (i.stockIssue === 'UNAVAILABLE' ? sum : sum + i.quantity), 0)
        : guestItems.reduce((sum, i) => sum + i.quantity, 0);

    return {
      items,
      totalQuantity,
      subtotal: quote?.subtotal ?? 0,
      hasIssues: quote?.hasStockIssues ?? false,
      isLoading: guestItems.length > 0 && guestQuoteQuery.isLoading,
    };
  }, [user, serverCartQuery.data, serverCartQuery.isLoading, isMerging, guestQuoteQuery.data, guestQuoteQuery.isLoading, guestItems]);

  const value = useMemo<CartContextValue>(
    () => ({
      ...unified,
      mergeFailed: Boolean(user) && mergeFailed,
      isMerging,
      addItem,
      updateQuantity,
      removeItem,
      refreshCart,
      retryMerge: performMerge,
    }),
    [unified, user, mergeFailed, isMerging, addItem, updateQuantity, removeItem, refreshCart, performMerge],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
