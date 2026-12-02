"""Unit tests for ``split_forecast_amount_by_weight`` (pure Decimal math, no DB).

The office can opt a tenant into ``distribute_forecast_by_weight``: when a
ShareContent is created out of a forecast, the amount is this weighted split
instead of the DefaultShareArticleInShare / DefaultShareContent default — the
forecast total spread across the sizes proportional to their target weight and
their physical counts, in the article's packing step, with what the rounding
left over going to whole sizes.
"""

from decimal import Decimal

from apps.commissioning.utils import split_forecast_amount_by_weight


class TestSplitForecastAmountByWeight:
    def test_weighted_split_each_size_scales_with_its_weight(self):
        # S weighs 1kg, M weighs 2kg; 10 S-shares, 5 M-shares; forecast 100.
        # k = 100 / (10*1 + 5*2) = 5 -> each S = 5, each M = 10.
        result = split_forecast_amount_by_weight(
            forecast_amount=Decimal("100"),
            variation_weights={"S": Decimal("1"), "M": Decimal("2")},
            variation_counts={"S": 10, "M": 5},
        )
        assert result == {"S": Decimal("5.0"), "M": Decimal("10.0")}
        assert result["S"] * 2 == result["M"]

    def test_total_handed_out_equals_forecast_when_it_divides_cleanly(self):
        result = split_forecast_amount_by_weight(
            Decimal("100"),
            {"S": Decimal("1"), "M": Decimal("2")},
            {"S": 10, "M": 5},
        )
        assert result["S"] * 10 + result["M"] * 5 == Decimal("100")

    def test_the_rest_of_the_rounding_goes_to_the_size_that_lost_most(self):
        # k = 100 / (10*1 + 10*2) = 3.3333...  -> S floors to 3.3, M to 6.6,
        # leaving 1.0; M lost 0.0667 of a step, S 0.0333, so M's ten shares get
        # the next tenth.
        result = split_forecast_amount_by_weight(
            Decimal("100"),
            {"S": Decimal("1"), "M": Decimal("2")},
            {"S": 10, "M": 10},
        )
        assert result == {"S": Decimal("3.3"), "M": Decimal("6.7")}

    def test_floor_never_over_allocates(self):
        result = split_forecast_amount_by_weight(
            Decimal("100"),
            {"S": Decimal("1"), "M": Decimal("2")},
            {"S": 10, "M": 10},
        )
        assert result["S"] * 10 + result["M"] * 10 <= Decimal("100")

    def test_missing_weight_variation_is_skipped(self):
        result = split_forecast_amount_by_weight(
            Decimal("100"),
            {"S": Decimal("1"), "M": Decimal("2"), "NO_WEIGHT": None},
            {"S": 10, "M": 5, "NO_WEIGHT": 3},
        )
        assert "NO_WEIGHT" not in result
        assert result == {"S": Decimal("5.0"), "M": Decimal("10.0")}

    def test_non_positive_weight_is_skipped(self):
        result = split_forecast_amount_by_weight(
            Decimal("100"),
            {"S": Decimal("1"), "ZERO": Decimal("0"), "NEG": Decimal("-2")},
            {"S": 10, "ZERO": 5, "NEG": 5},
        )
        assert set(result) == {"S"}

    def test_zero_counts_give_empty(self):
        assert (
            split_forecast_amount_by_weight(
                Decimal("100"),
                {"S": Decimal("1"), "M": Decimal("2")},
                {"S": 0, "M": 0},
            )
            == {}
        )

    def test_no_forecast_gives_empty(self):
        assert (
            split_forecast_amount_by_weight(None, {"S": Decimal("1")}, {"S": 10}) == {}
        )
        assert (
            split_forecast_amount_by_weight(
                Decimal("0"), {"S": Decimal("1")}, {"S": 10}
            )
            == {}
        )

    def test_missing_count_treated_as_zero(self):
        # M has no count entry -> counts as 0 in the denominator, still gets its
        # weight-proportional per-share amount from the S-driven k.
        result = split_forecast_amount_by_weight(
            Decimal("50"),
            {"S": Decimal("1"), "M": Decimal("2")},
            {"S": 10},
        )
        assert result == {"S": Decimal("5.0"), "M": Decimal("10.0")}

    def test_float_inputs_are_decimal_safe(self):
        # floats route through str, not Decimal(float) -> no binary drift.
        result = split_forecast_amount_by_weight(
            100.0, {"S": 1.1, "M": 2.2}, {"S": 10, "M": 10}
        )
        assert result["S"] == Decimal("3.3")
        assert result["M"] == Decimal("6.7")

    def test_amount_over_99_999_is_capped_to_99_99(self):
        # forecast 200 over 1 share -> 200, which overflows NUMERIC(5,3) -> 99.99.
        result = split_forecast_amount_by_weight(
            Decimal("200"), {"S": Decimal("1")}, {"S": 1}
        )
        assert result["S"] == Decimal("99.99")

    def test_an_amount_that_fits_the_column_is_kept_in_finer_steps(self):
        # 99.95 is a whole number of 0.05 steps and fits NUMERIC(5,3).
        result = split_forecast_amount_by_weight(
            Decimal("99.95"), {"S": Decimal("1")}, {"S": 1}, step=Decimal("0.05")
        )
        assert result["S"] == Decimal("99.95")

    def test_the_reported_133_30_case_is_capped(self):
        # forecast 1333 / 10 shares -> 133.3 -> capped to 99.99.
        result = split_forecast_amount_by_weight(
            Decimal("1333"), {"S": Decimal("1")}, {"S": 10}
        )
        assert result["S"] == Decimal("99.99")

    def test_exactly_99_90_is_not_capped(self):
        result = split_forecast_amount_by_weight(
            Decimal("99.90"), {"S": Decimal("1")}, {"S": 1}
        )
        assert result["S"] == Decimal("99.9")

    def test_lettuce_comes_in_whole_heads_and_the_rest_fills_a_whole_size(self):
        # 500 heads over 100 small (2.5 kg) and 100 large (5 kg) shares:
        # exactly 1.67 and 3.33 heads; whole heads give 1 and 3 (400 heads),
        # and the 100 left over give each small share one more.
        result = split_forecast_amount_by_weight(
            Decimal("500"),
            {"small": Decimal("2.5"), "large": Decimal("5")},
            {"small": 100, "large": 100},
            step=Decimal("1"),
        )
        assert result == {"small": Decimal("2"), "large": Decimal("3")}
        assert result["small"] * 100 + result["large"] * 100 == Decimal("500")

    def test_a_rest_too_small_for_every_share_of_a_size_stays(self):
        # 450 heads: exactly 1.5 and 3 heads; 1 and 3 hand out 400, and the 50
        # left over can't give all 100 small shares one more.
        result = split_forecast_amount_by_weight(
            Decimal("450"),
            {"small": Decimal("2.5"), "large": Decimal("5")},
            {"small": 100, "large": 100},
            step=Decimal("1"),
        )
        assert result == {"small": Decimal("1"), "large": Decimal("3")}

    def test_each_size_gets_at_most_one_step_more(self):
        # 253.9 heads over 1 small (3.9) and 100 large (2.5) shares: exactly 3.9
        # and 2.5 heads; whole heads give 3 and 2 (203). The small share lost
        # more and takes one more; the 49.9 left over can't give all 100 large
        # shares one more, and stay rather than give the small one a second.
        result = split_forecast_amount_by_weight(
            Decimal("253.9"),
            {"small": Decimal("3.9"), "large": Decimal("2.5")},
            {"small": 1, "large": 100},
            step=Decimal("1"),
        )
        assert result == {"small": Decimal("4"), "large": Decimal("2")}

    def test_on_a_tie_the_heavier_size_gets_the_rest(self):
        # 6 pumpkins over one small (1) and one large (3) share: exactly 1.5
        # and 4.5, so both lose half a pumpkin; the one left over goes to the
        # large share, whichever size comes first.
        result = split_forecast_amount_by_weight(
            Decimal("6"),
            {"small": Decimal("1"), "large": Decimal("3")},
            {"small": 1, "large": 1},
            step=Decimal("1"),
        )
        assert result == {"small": Decimal("1"), "large": Decimal("5")}

    def test_a_size_the_rounding_left_whole_gets_nothing_more(self):
        # Exactly 5 and 10 kg in steps of 2: S rounds down to 4, M stays at 10.
        # The 10 kg left over can't give all ten S-shares 2 kg more, and M,
        # which lost nothing, doesn't take them.
        result = split_forecast_amount_by_weight(
            Decimal("100"),
            {"S": Decimal("1"), "M": Decimal("2")},
            {"S": 10, "M": 5},
            step=Decimal("2"),
        )
        assert result == {"S": Decimal("4"), "M": Decimal("10")}

    def test_pumpkins_may_come_in_halves(self):
        # 15 pumpkins over 10 small (1 kg) and 10 large (2 kg) shares: k = 0.5.
        result = split_forecast_amount_by_weight(
            Decimal("15"),
            {"small": Decimal("1"), "large": Decimal("2")},
            {"small": 10, "large": 10},
            step=Decimal("0.5"),
        )
        assert result == {"small": Decimal("0.5"), "large": Decimal("1.0")}

    def test_saffron_may_come_in_grams(self):
        # 0.3 kg over 10 small (1) and 10 large (2) shares: exactly 0.01 and
        # 0.02 kg, which a step of 0.001 keeps.
        result = split_forecast_amount_by_weight(
            Decimal("0.3"),
            {"small": Decimal("1"), "large": Decimal("2")},
            {"small": 10, "large": 10},
            step=Decimal("0.001"),
        )
        assert result == {"small": Decimal("0.010"), "large": Decimal("0.020")}

    def test_only_the_oversized_variation_is_capped(self):
        # k = 200 / (1*1 + 1*100) = 1.98..  -> S=1.9, M=198.0; the 0.1 left
        # goes to S, which lost more of a step: S=2.0 (kept), M -> 99.99.
        result = split_forecast_amount_by_weight(
            Decimal("200"),
            {"S": Decimal("1"), "M": Decimal("100")},
            {"S": 1, "M": 1},
        )
        assert result["M"] == Decimal("99.99")
        assert result["S"] == Decimal("2.0")
