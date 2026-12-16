"""Why an entry of a bulk email send didn't go out."""

from __future__ import annotations

from typing import Any

from django.db import models

from apps.shared.host_capabilities import has_email_records

from ..models import Order


class SendFailure(models.TextChoices):
    """The value is the code the browser translates
    (``job_progress.reasons.<code>``), the label the text for a client that
    doesn't know the code."""

    ORDER_NOT_FOUND = "order_not_found", "Order not found"
    NO_DELIVERY_NOTE = "no_delivery_note", "No delivery note found for this order"
    NO_INVOICE = "no_invoice", "No invoice found for this delivery note"
    DELIVERY_NOTE_NOT_FINALIZED = (
        "delivery_note_not_finalized",
        "Delivery note is not finalized",
    )
    INVOICE_NOT_FINALIZED = "invoice_not_finalized", "Invoice is not finalized"
    INVOICE_CANCELLED = "invoice_cancelled", "Invoice has been cancelled"
    INVOICE_PAID = "invoice_paid", "Invoice has already been paid"
    PDF_MISSING = "pdf_missing", "PDF not yet uploaded"
    NO_EMAIL_ADDRESS = "no_email_address", "No email address found for reseller"
    PAPER_INVOICES_ONLY = (
        "paper_invoices_only",
        "Reseller takes invoices on paper only",
    )
    NOT_IN_OFFER_GROUP = "not_in_offer_group", "Reseller not in this offer group"
    NO_OFFERS = "no_offers", "No offers found for this week"
    NO_OFFER_FOR_RESELLER = (
        "no_offer_for_reseller",
        "No finalized offer with a price for this reseller",
    )
    OFFER_PDF_MISSING = (
        "offer_pdf_missing",
        "The offer PDF is missing: reload the page and send again",
    )
    NOT_SENT_CHECK_LOG = (
        "not_sent_check_log",
        "The email could not be sent — check the email log and the mail server "
        "settings.",
    )
    NOT_SENT_CHECK_SERVER = (
        "not_sent_check_server",
        "The email could not be sent — check the mail server settings.",
    )

    @classmethod
    def not_sent(cls) -> SendFailure:
        """The email didn't go out. The email log says why, where the deployment
        keeps one and the send got as far as the mail server."""
        return (
            cls.NOT_SENT_CHECK_LOG if has_email_records() else cls.NOT_SENT_CHECK_SERVER
        )

    def row_fields(self) -> dict[str, Any]:
        """What the failure adds to its entry's row in the result."""
        return {"error": self.label, "error_code": self.value, "success": False}


def order_send_failure(order: Order, failure: SendFailure) -> dict[str, Any]:
    return {
        "order_id": str(order.id),
        "order_number": order.full_number,
        **failure.row_fields(),
    }
