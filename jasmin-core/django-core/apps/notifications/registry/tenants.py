"""The emails about a tenant's own setup."""

from __future__ import annotations

from apps.notifications.template_spec import EmailTemplateSpec

from .variables import (
    TENANT_NAME,
)

TENANTS_SPECS: dict[str, EmailTemplateSpec] = {
    "tenants.smtp_test": EmailTemplateSpec(
        slug="tenants.smtp_test",
        label="SMTP-Test (interne Konfiguration)",
        description=(
            "Wird bei 'Test-Versand' aus der E-Mail-Konfiguration "
            "(Einstellungen → SMTP) gesendet. Inhaltlich nur eine "
            "Bestätigung, dass die SMTP-Anbindung funktioniert. "
            "Wenn ihr den Text anpasst, gilt das nur für eure "
            "eigenen Test-Mails — er erscheint nirgendwo sonst."
        ),
        default_template="tenants/emails/smtp_test",
        default_subject="Jasmin – Test-E-Mail von {{ tenant_name }}",
        default_subject_en="Jasmin – test email from {{ tenant_name }}",
        category="office",
        variables=[
            TENANT_NAME,
        ],
        sample={
            "tenant_name": "Beispiel-Solawi",
        },
    ),
}
