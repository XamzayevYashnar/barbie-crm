import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';
import { addWishlistApi, fetchWishlist, removeWishlistApi } from '../lib/shoppingApi';

export function useWishlist() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['wishlist'],
    queryFn: fetchWishlist,
    enabled: Boolean(user),
    staleTime: 60_000,
  });

  const wishlistedIds = useMemo(
    () => new Set((query.data ?? []).map((item) => item.productId)),
    [query.data],
  );

  const addMutation = useMutation({
    mutationFn: (productId: string) => addWishlistApi(productId),
    onSuccess: (updated) => {
      qc.setQueryData(['wishlist'], updated);
    },
  });

  const removeMutation = useMutation({
    mutationFn: (productId: string) => removeWishlistApi(productId),
    onSuccess: (updated) => {
      qc.setQueryData(['wishlist'], updated);
    },
  });

  const toggleWishlist = async (productId: string): Promise<boolean> => {
    if (wishlistedIds.has(productId)) {
      await removeMutation.mutateAsync(productId);
      return false;
    }
    await addMutation.mutateAsync(productId);
    return true;
  };

  return {
    items: query.data ?? [],
    isLoading: Boolean(user) && query.isLoading,
    wishlistedIds,
    isWishlisted: (productId: string) => wishlistedIds.has(productId),
    toggleWishlist,
    removeWishlist: (productId: string) => removeMutation.mutateAsync(productId),
    isToggling: addMutation.isPending || removeMutation.isPending,
  };
}
