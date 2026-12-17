"""Move the two-factor devices out of django-otp's plaintext tables.

Copies the authenticators and unused recovery codes the two-factor code reads
(the lowest id per user and state) into the encrypted ``TwoFactorDevice`` and
``RecoveryCode`` rows, checks the copy, and then empties the three django-otp
tables, so that no secret stays in clear.

The old tables are read with raw SQL and the migration declares no dependency
on the django-otp plugins, so the graph still loads once they are uninstalled.
A schema without those tables, or with nothing in them, is left alone.
"""

from django.db import migrations

_TOTP_TABLE = "otp_totp_totpdevice"
_STATIC_TABLES = ("otp_static_statictoken", "otp_static_staticdevice")

# The rows the two-factor code reaches: the lowest id per user and state.
_TOTP_ROWS = """
    SELECT DISTINCT ON (user_id, confirmed)
        user_id, name, confirmed, key, step, t0, digits, tolerance, drift,
        last_t, throttling_failure_timestamp, throttling_failure_count,
        created_at, last_used_at
    FROM otp_totp_totpdevice
    ORDER BY user_id, confirmed, id
"""
_TOTP_COLUMNS = (
    "user_id",
    "name",
    "confirmed",
    "key",
    "step",
    "t0",
    "digits",
    "tolerance",
    "drift",
    "last_t",
    "throttling_failure_timestamp",
    "throttling_failure_count",
    "created_at",
    "last_used_at",
)

# The unused codes of each user's first confirmed recovery-code device.
_RECOVERY_CODE_ROWS = """
    SELECT device.user_id, token.token
    FROM otp_static_statictoken token
    JOIN (
        SELECT DISTINCT ON (user_id) id, user_id
        FROM otp_static_staticdevice
        WHERE confirmed
        ORDER BY user_id, id
    ) device ON device.id = token.device_id
"""


def _has_rows(cursor, table):
    cursor.execute(f"SELECT EXISTS (SELECT 1 FROM {table})")
    return cursor.fetchone()[0]


def move_two_factor_devices(apps, schema_editor):
    connection = schema_editor.connection
    # django-tenants lists the tables of the tenant's own schema only.
    tables = set(connection.introspection.table_names())
    if _TOTP_TABLE not in tables:
        return
    has_static_tables = set(_STATIC_TABLES) <= tables
    with connection.cursor() as cursor:
        if not _has_rows(cursor, _TOTP_TABLE) and not (
            has_static_tables and _has_rows(cursor, "otp_static_staticdevice")
        ):
            return
        cursor.execute(_TOTP_ROWS)
        totp_rows = [dict(zip(_TOTP_COLUMNS, row)) for row in cursor.fetchall()]
        recovery_code_rows = []
        if has_static_tables:
            cursor.execute(_RECOVERY_CODE_ROWS)
            recovery_code_rows = cursor.fetchall()

    two_factor_device = apps.get_model("accounts", "TwoFactorDevice")
    recovery_code = apps.get_model("accounts", "RecoveryCode")

    expected_keys = {}
    confirmed_device_ids = {}
    for row in totp_rows:
        device = two_factor_device.objects.create(
            **{name: value for name, value in row.items() if name != "created_at"}
        )
        # ``auto_now_add`` stamped the copy with the time of the migration.
        two_factor_device.objects.filter(pk=device.pk).update(
            created_at=row["created_at"]
        )
        expected_keys[device.pk] = row["key"]
        if row["confirmed"]:
            confirmed_device_ids[row["user_id"]] = device.pk

    # A user without a confirmed authenticator can't use a code today either.
    expected_codes = {}
    for user_id, token in recovery_code_rows:
        device_id = confirmed_device_ids.get(user_id)
        if device_id is not None:
            expected_codes.setdefault(device_id, set()).add(token.lower())
    recovery_code.objects.bulk_create(
        recovery_code(device_id=device_id, code=code)
        for device_id, codes in expected_codes.items()
        for code in codes
    )

    _check_copy(
        connection, two_factor_device, recovery_code, expected_keys, expected_codes
    )

    schema = connection.ops.quote_name(connection.schema_name)
    emptied = [_TOTP_TABLE, *(_STATIC_TABLES if has_static_tables else ())]
    with connection.cursor() as cursor:
        # Django creates foreign keys deferred: a check still pending on one
        # of these tables would make TRUNCATE refuse.
        cursor.execute("SET CONSTRAINTS ALL IMMEDIATE")
        # TRUNCATE, not DELETE: a deleted row stays in the table file until a
        # vacuum, and autovacuum never comes to tables this small.
        cursor.execute(
            "TRUNCATE "
            + ", ".join(f"{schema}.{connection.ops.quote_name(t)}" for t in emptied)
        )


def _check_copy(
    connection, two_factor_device, recovery_code, expected_keys, expected_codes
):
    """Refuse to empty the old tables unless every secret arrived, decrypts to
    what it was, and is stored as ciphertext. The error names user ids only."""
    devices = {
        pk: (user_id, key)
        for pk, user_id, key in two_factor_device.objects.values_list(
            "pk", "user_id", "key"
        )
    }
    if devices.keys() != expected_keys.keys():
        raise RuntimeError("Two-factor copy: the device count doesn't match.")
    for pk, (user_id, key) in devices.items():
        if key != expected_keys[pk]:
            raise RuntimeError(f"Two-factor copy: the key of user {user_id} differs.")

    copied_codes = {}
    for device_id, code in recovery_code.objects.values_list("device_id", "code"):
        copied_codes.setdefault(device_id, set()).add(code)
    if copied_codes != expected_codes:
        raise RuntimeError("Two-factor copy: the recovery codes don't match.")

    plaintext = set(expected_keys.values()).union(*expected_codes.values())
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT key FROM accounts_twofactordevice"
            " UNION ALL SELECT code FROM accounts_recoverycode"
        )
        if any(stored in plaintext for (stored,) in cursor.fetchall()):
            raise RuntimeError("Two-factor copy: a secret is stored in clear.")


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0007_twofactordevice_recoverycode"),
    ]

    operations = [
        # No reverse: writing the secrets back would put them in clear again,
        # and production migrates forward only.
        migrations.RunPython(move_two_factor_devices, migrations.RunPython.noop),
    ]
