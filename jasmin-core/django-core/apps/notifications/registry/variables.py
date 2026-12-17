"""The placeholders several templates share."""

from __future__ import annotations

from apps.notifications.template_spec import EmailVariable

TENANT_NAME = EmailVariable(
    name="tenant_name",
    label="Name der Genossenschaft",
    description="Der angezeigte Name eurer Solawi.",
)
USER_FIRST = EmailVariable(
    name="user.first_name",
    label="Vorname Empfänger:in",
    description="Vorname der Person, die die E-Mail erhält.",
)
USER_EMAIL = EmailVariable(
    name="user.email",
    label="E-Mail Empfänger:in",
    description="E-Mail-Adresse der Person, die die E-Mail erhält.",
)
APPLICANT_FIRST = EmailVariable(
    name="applicant.first_name",
    label="Vorname Antragsteller:in",
    description="Vorname der Person, die den Antrag gestellt hat.",
)
# The member-application lifecycle templates (received / approved / rejected)
# are rendered with a ``member.*`` context built by the registration and
# member services — the shipped default templates reference these directly.
# They must be declared so a tenant override that copies the default isn't
# rejected as referencing an undeclared placeholder.
MEMBER_FIRST = EmailVariable(
    name="member.first_name",
    label="Vorname Mitglied",
    description="Vorname der antragstellenden Person.",
)
MEMBER_EMAIL = EmailVariable(
    name="member.email",
    label="E-Mail Mitglied",
    description="E-Mail-Adresse der antragstellenden Person.",
)
MEMBER_NUMBER = EmailVariable(
    name="member.member_number",
    label="Mitgliedsnummer",
    description="Mitgliedsnummer der antragstellenden Person (falls vergeben).",
)
MEMBER_REJECTION_REASON = EmailVariable(
    name="member.admin_rejection_reason",
    label="Ablehnungsgrund",
    description="Vom Büro hinterlegte Begründung einer Ablehnung (falls vorhanden).",
)
RESELLER_NAME = EmailVariable(
    name="reseller.name",
    label="Name Wiederverkäufer",
    description="Geschäftsname des Wiederverkäufers.",
)
INVOICE_NUMBER = EmailVariable(
    name="invoice.number",
    label="Rechnungsnummer",
    description="Eindeutige Rechnungsnummer.",
)
INVOICE_TOTAL = EmailVariable(
    name="invoice.total",
    label="Rechnungsbetrag",
    description="Gesamtbetrag inklusive Währung.",
)
TENANT_BANK = EmailVariable(
    name="tenant.bank_details",
    label="Bankverbindung",
    description="Bankverbindung der Solawi für die Überweisung.",
)
