"""``enqueue_job``: a background job belongs to a tenant schema, and an
exclusive one runs alone of its kind."""

from __future__ import annotations

import pytest
from django_tenants.utils import get_public_schema_name, schema_context

from apps.notifications.errors import JobAlreadyRunning
from apps.notifications.jobs import enqueue_job
from apps.notifications.models import BackgroundJob


def _task(**kwargs) -> None:
    """Stands in for a Huey task; enqueue_job runs it only on commit."""


@pytest.mark.django_db
class TestEnqueueJob:
    def test_in_a_tenant_schema_queues_the_job(self, tenant):
        job = enqueue_job(kind="test.job", task=_task, task_kwargs={})

        assert BackgroundJob.objects.get(pk=job.pk).status == (
            BackgroundJob.STATUS_QUEUED
        )

    def test_outside_a_tenant_schema_is_refused(self, tenant):
        with (
            schema_context(get_public_schema_name()),
            pytest.raises(RuntimeError, match="outside a tenant schema"),
        ):
            enqueue_job(kind="test.job", task=_task, task_kwargs={})


@pytest.mark.django_db
class TestExclusiveJob:
    """An exclusive job waits for the last one of its kind to end."""

    @pytest.mark.parametrize(
        "status", [BackgroundJob.STATUS_QUEUED, BackgroundJob.STATUS_RUNNING]
    )
    def test_it_is_refused_while_one_of_its_kind_is_open(self, tenant, status):
        BackgroundJob.objects.create(kind="offer.bulk_send", status=status)

        with pytest.raises(JobAlreadyRunning):
            enqueue_job(
                kind="offer.bulk_send", task=_task, task_kwargs={}, exclusive=True
            )

    @pytest.mark.parametrize(
        "status", [BackgroundJob.STATUS_DONE, BackgroundJob.STATUS_FAILED]
    )
    def test_it_starts_once_the_last_one_ended(self, tenant, status):
        BackgroundJob.objects.create(kind="offer.bulk_send", status=status)

        job = enqueue_job(
            kind="offer.bulk_send", task=_task, task_kwargs={}, exclusive=True
        )

        assert job.status == BackgroundJob.STATUS_QUEUED

    def test_a_job_of_another_kind_does_not_hold_it_up(self, tenant):
        BackgroundJob.objects.create(
            kind="invoice.bulk_send", status=BackgroundJob.STATUS_RUNNING
        )

        job = enqueue_job(
            kind="offer.bulk_send", task=_task, task_kwargs={}, exclusive=True
        )

        assert job.status == BackgroundJob.STATUS_QUEUED
