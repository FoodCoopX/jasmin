import django.core.validators
from django.db import migrations, models


def pack_unassigned_articles_at_the_first_station(apps, schema_editor):
    """An article without a packing station of its own is packed at the first,
    which is what an empty value or 0 meant."""
    ShareArticle = apps.get_model("commissioning", "ShareArticle")
    ShareArticle.objects.filter(
        models.Q(default_packing_station__isnull=True)
        | models.Q(default_packing_station=0)
    ).update(default_packing_station=1)


class Migration(migrations.Migration):

    dependencies = [
        ("commissioning", "0042_label_template_printing"),
    ]

    operations = [
        migrations.RunPython(
            pack_unassigned_articles_at_the_first_station, migrations.RunPython.noop
        ),
        migrations.AlterField(
            model_name="sharearticle",
            name="default_packing_station",
            field=models.PositiveSmallIntegerField(
                db_default=1,
                default=1,
                validators=[django.core.validators.MinValueValidator(1)],
            ),
        ),
    ]
