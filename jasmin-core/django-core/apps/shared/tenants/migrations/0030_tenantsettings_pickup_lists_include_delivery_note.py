from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tenants", "0029_retire_tenant_days_until_payment_due"),
    ]

    operations = [
        migrations.AddField(
            model_name="tenantsettings",
            name="pickup_lists_include_delivery_note",
            field=models.BooleanField(db_default=True, default=True),
        ),
    ]
