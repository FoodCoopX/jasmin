"""Weighted forecast split for harvest-share content.

Distributes a forecast total across physical ``ShareTypeVariation``s
proportional to each size's target weight in the week, weighted by the physical
variation counts (the same demand totals used everywhere), in the article's
packing step (``ShareArticle.packing_step``) so the split never over-allocates.

Wired into exactly one place — ``ForecastService._build_share_content_changes``
— where it REPLACES the resolved default amount when the tenant opted into
``distribute_forecast_by_weight``. Everything else about creating the
``ShareContent`` (and the recompute of theoreticals + movements) stays the same;
only the ``amount`` differs.
"""

from __future__ import annotations

from decimal import ROUND_FLOOR, Decimal
from typing import Any

# The step for a caller that names none; the forecast service passes the
# article's own (``ShareArticle.packing_step``).
_DEFAULT_STEP = Decimal("0.1")

# ``ShareContent.amount`` is a NUMERIC(5,3) column — max 99.999. A split larger
# than that means the forecast is huge relative to the number of shares; rather
# than overflow the save, cap it at 99.99.
_AMOUNT_CAP = Decimal("99.99")
_AMOUNT_CAP_THRESHOLD = Decimal("99.999")

# Sizes that lost the same share of a step count as a tie below this, so
# Decimal's last digits don't pick the one that gets the rest.
_LOSS_PRECISION = Decimal("1e-9")


def _floor_to_step(value: Decimal, step: Decimal) -> Decimal:
    return (value / step).to_integral_value(rounding=ROUND_FLOOR) * step


def split_forecast_amount_by_weight(
    forecast_amount: Decimal | int | float | None,
    variation_weights: dict[Any, Decimal | int | float | None],
    variation_counts: dict[Any, int],
    step: Decimal = _DEFAULT_STEP,
) -> dict[Any, Decimal]:
    """Split ``forecast_amount`` across variations proportional to each
    variation's target weight, weighted by its physical count, in ``step``s.

    Per-share amount for variation ``v``::

        k         = forecast_amount / Σ (count_v · weight_v)
        amount_v  = floor_to_step(weight_v · k)

    so each share's amount scales with its size's weight (a size that weighs half
    of another gets half the amount). What the rounding left over then goes to
    whole sizes the rounding shortened, one step for every share of the size:
    first to the size that lost most of a step (the heavier one on a tie), as
    long as the rest covers all of its shares. A rest too small for any size
    stays unassigned, so the total handed out —
    ``Σ count_v · amount_v`` — never exceeds ``forecast_amount``.

    Any amount over 99.999 is capped to 99.99 so it always fits the
    ``ShareContent.amount`` NUMERIC(5,3) column (a per-share amount that large
    means the forecast is huge relative to the shares).

    Returns ``{variation_id: Decimal}`` for the eligible variations only, or an
    empty dict when there is nothing to distribute:

    * ``forecast_amount`` is falsy / ≤ 0, or
    * every variation has a missing/≤ 0 target weight (such variations are
      skipped: no amount, and they don't consume any forecast), or
    * the weighted denominator ``Σ count_v · weight_v`` is 0 (e.g. all counts 0).

    Pure and side-effect-free — the caller supplies weights + counts, this only
    does the Decimal math.
    """
    if not forecast_amount or Decimal(str(forecast_amount)) <= 0:
        return {}
    total = Decimal(str(forecast_amount))

    denominator = Decimal(0)
    eligible: list[tuple[Any, Decimal, int]] = []
    for variation_id, weight in variation_weights.items():
        if weight is None:
            continue
        weight_dec = Decimal(str(weight))
        if weight_dec <= 0:
            continue
        count = int(variation_counts.get(variation_id, 0) or 0)
        denominator += count * weight_dec
        eligible.append((variation_id, weight_dec, count))

    if denominator <= 0:
        return {}

    per_weight_unit = total / denominator
    result: dict[Any, Decimal] = {}
    lost: dict[Any, Decimal] = {}
    for variation_id, weight_dec, _count in eligible:
        exact = weight_dec * per_weight_unit
        result[variation_id] = _floor_to_step(exact, step)
        lost[variation_id] = (exact - result[variation_id]).quantize(_LOSS_PRECISION)

    rest = total - sum(result[v] * count for v, _w, count in eligible)
    for variation_id, _weight, count in sorted(
        eligible, key=lambda entry: (lost[entry[0]], entry[1]), reverse=True
    ):
        if lost[variation_id] > 0 and count and count * step <= rest:
            result[variation_id] += step
            rest -= count * step

    return {
        variation_id: (_AMOUNT_CAP if amount > _AMOUNT_CAP_THRESHOLD else amount)
        for variation_id, amount in result.items()
    }
