"""``seed_dev_saturday_shifts`` gives every week of the year a Saturday shift,
passes over an absent employee, keeps a week already planned, refuses to run
outside DEBUG and adds nothing on a second run."""

from __future__ import annotations

from datetime import datetime
from io import StringIO

import pytest
import time_machine
from django.core.management import call_command
from django.core.management.base import CommandError

from apps.shared.query_params import weeks_in_iso_year
from apps.staff.models import (
    Absence,
    AbsenceCategory,
    Employee,
    WeeklyPlan,
    WeeklyPlanCategory,
)

pytestmark = pytest.mark.django_db

YEAR = 2033
SATURDAY = 5


@pytest.fixture(autouse=True)
def _in_year():
    with time_machine.travel(datetime(YEAR, 5, 2, 12, 0), tick=False):
        yield


def test_refuses_without_debug(tenant, settings):
    settings.DEBUG = False

    with pytest.raises(CommandError, match="DEBUG=False"):
        call_command("seed_dev_saturday_shifts")


def test_fills_every_week_once(tenant, settings):
    settings.DEBUG = True
    category = WeeklyPlanCategory.objects.create(name="Feld", max_lines=4)
    anna, ben, carla = (
        Employee.objects.create(short_name_for_weekly_plan=name)
        for name in ("Anna", "Ben", "Carla")
    )
    WeeklyPlan.objects.create(
        year=YEAR,
        week=1,
        day=SATURDAY,
        weekly_plan_category=category,
        employee=carla,
        row_index=0,
    )
    Absence.objects.create(
        year=YEAR,
        week=2,
        day=SATURDAY,
        employee=anna,
        absence_category=AbsenceCategory.default(),
    )

    call_command("seed_dev_saturday_shifts", stdout=StringIO())
    rows = set(
        WeeklyPlan.objects.filter(year=YEAR, day=SATURDAY).values_list(
            "week", "employee_id"
        )
    )
    call_command("seed_dev_saturday_shifts", stdout=StringIO())

    assert {week for week, _ in rows} == set(range(1, weeks_in_iso_year(YEAR) + 1))
    assert {employee for week, employee in rows if week == 1} == {carla.pk}
    assert (2, anna.pk) not in rows
    assert {employee for week, employee in rows if week == 3} == {
        anna.pk,
        ben.pk,
        carla.pk,
    }
    assert WeeklyPlan.objects.filter(year=YEAR, day=SATURDAY).count() == len(rows)
