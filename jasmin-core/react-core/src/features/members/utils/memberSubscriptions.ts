import type { Subscription } from "@shared/api/generated/models";
import { todayApiDate } from "@shared/utils/apiDate";

export interface SubscriptionBuckets {
  /** Confirmed, started and not ended. */
  active: Subscription[];
  /** Confirmed, not started yet. */
  coming: Subscription[];
  /** Not confirmed yet; rejected and cancelled ones are left out. */
  pending: Subscription[];
  /** Ended, whatever their confirmation. */
  past: Subscription[];
}

/** A member's subscriptions by where they stand on ``today``. */
export function bucketSubscriptions(
  subscriptions: readonly Subscription[],
  today = todayApiDate(),
): SubscriptionBuckets {
  const buckets: SubscriptionBuckets = {
    active: [],
    coming: [],
    pending: [],
    past: [],
  };
  for (const subscription of subscriptions) {
    if (subscription.valid_until && subscription.valid_until < today) {
      buckets.past.push(subscription);
    } else if (!subscription.admin_confirmed) {
      if (!subscription.admin_rejected_at && !subscription.cancelled_at) {
        buckets.pending.push(subscription);
      }
    } else if (subscription.valid_from > today) {
      buckets.coming.push(subscription);
    } else {
      buckets.active.push(subscription);
    }
  }
  return buckets;
}
