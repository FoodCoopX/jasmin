# A host's user model imports this module while the apps are still loading, so it
# must not import a model.
from django.db import models


class ThemeChoices(models.TextChoices):
    # Follow the device's light or dark setting — the default, until the user
    # picks one of the other two.
    SYSTEM = "system", "System"
    LIGHT = "light", "Light"
    DARK = "dark", "Dark"


class EditModeChoices(models.TextChoices):
    INLINE = "inline", "Inline Editing"
    MODAL = "modal", "Modal Editing"
