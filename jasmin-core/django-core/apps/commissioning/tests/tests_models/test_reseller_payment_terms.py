"""A reseller's payment terms: the reseller's own (NULL = not set), else the
tenant's from the current ``TenantSettings``, else 14 days."""

from __future__ import annotations

import pytest
from django.utils import timezone

from apps.commissioning.tests.factories import ResellerFactory
from apps.shared.tenants.models import TenantSettings


@pytest.fixture()
def settings_row(tenant):
    """A current TenantSettings row for the test tenant.

    The shared ``tenant`` fixture doesn't auto-create one, so tests that
    exercise the per-reseller → tenant-default fallback need this.
    """
    return TenantSettings.objects.create(tenant=tenant, valid_from=timezone.now())


@pytest.mark.django_db
class TestGetPaymentTermsDays:
    def test_returns_reseller_override_when_set(self, tenant, settings_row):
        reseller = ResellerFactory(payment_terms_in_days=21)
        # Tenant default (14) is ignored when the reseller has its own.
        assert reseller.get_payment_terms_days() == 21

    def test_falls_back_to_tenant_default_when_reseller_value_is_null(
        self, tenant, settings_row
    ):
        settings_row.payment_terms_reseller_in_days = 30
        settings_row.save(update_fields=["payment_terms_reseller_in_days"])

        reseller = ResellerFactory(payment_terms_in_days=None)
        assert reseller.get_payment_terms_days() == 30

    def test_falls_back_to_14_when_no_tenant_settings(self, tenant):
        # No ``settings_row`` fixture — the helper hits its hard-coded
        # safety value because ``get_current_settings`` returns None.
        reseller = ResellerFactory(payment_terms_in_days=None)
        assert reseller.get_payment_terms_days() == 14
