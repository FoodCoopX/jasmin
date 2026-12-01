import dayjs from "dayjs";
import type { ChargeSchedule } from "@shared/api/generated/models";

export interface PaymentLineItem {
  label: string;
  amount: number;
  status: string;
}

export interface PaymentGroup {
  date: dayjs.Dayjs;
  /** The due date lies before today. */
  isPast: boolean;
  /** Every charge due that date is settled (status PAID): the ledger's own
   *  state, not a date heuristic. */
  isPaid: boolean;
  items: PaymentLineItem[];
  /** What is owed that date. A WAIVED charge is forgiven: shown, not owed. */
  total: number;
  /** The recap window the group falls in (future groups only). */
  windowIndex?: number;
}

/**
 * A member's charges grouped by due date, oldest first. The charge ledger is
 * the source of truth: ``expected_amount`` already accounts for jokers,
 * opt-outs and the billing strategy.
 */
export function groupChargesByDueDate(
  rows: readonly ChargeSchedule[],
  today = dayjs(),
): PaymentGroup[] {
  const byDate = new Map<string, PaymentGroup>();
  for (const charge of rows) {
    let group = byDate.get(charge.due_date);
    if (!group) {
      group = {
        date: dayjs(charge.due_date),
        isPast: dayjs(charge.due_date).isBefore(today, "day"),
        isPaid: true,
        items: [],
        total: 0,
      };
      byDate.set(charge.due_date, group);
    }
    group.items.push({
      label: charge.subscription_label ?? "",
      amount: Number.parseFloat(charge.expected_amount),
      status: charge.status ?? "PLANNED",
    });
    if (charge.status !== "PAID") group.isPaid = false;
  }

  const groups = [...byDate.values()].sort((a, b) => a.date.diff(b.date));
  for (const group of groups) {
    group.total = group.items.reduce(
      (sum, item) => sum + (item.status === "WAIVED" ? 0 : item.amount),
      0,
    );
  }
  return groups;
}

/**
 * The first due date from today on with money still owed, or null when nothing
 * more is due. A date paid ahead of time, or with every charge waived, owes
 * nothing.
 */
export function nextPaymentGroup(
  groups: readonly PaymentGroup[],
): PaymentGroup | null {
  return (
    groups.find(
      (group) => !group.isPast && !group.isPaid && group.total > 0,
    ) ?? null
  );
}
