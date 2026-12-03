import { useCommissioningTargetWeightShareTypeVariationAveragesRetrieve } from '@shared/api/generated/commissioning/commissioning';

interface TargetWeightAverageParams {
  year?: number;
  delivery_week?: number;
  /** Resolves the sizes server-side, as for the historical averages. */
  share_option?: string;
  active_at_date?: string;
  /** External gate, ANDed with the internal one. */
  enabled?: boolean;
}

/**
 * Each size's average contents since its current target weight began, and per
 * size that weight's start.
 */
export const useTargetWeightShareTypeVariationAverages = (
  params: TargetWeightAverageParams,
) => {
  const enabled = !!(
    (params.enabled ?? true) &&
    params.year &&
    params.delivery_week &&
    params.share_option
  );

  const { data } = useCommissioningTargetWeightShareTypeVariationAveragesRetrieve(
    {
      year: params.year!,
      delivery_week: params.delivery_week!,
      share_option: params.share_option,
      ...(params.active_at_date && { active_at_date: params.active_at_date }),
    } as Parameters<typeof useCommissioningTargetWeightShareTypeVariationAveragesRetrieve>[0],
    { query: { enabled } },
  );

  return data ?? null;
};
