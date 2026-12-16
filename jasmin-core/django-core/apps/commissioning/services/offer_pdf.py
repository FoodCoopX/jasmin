"""The PDF that goes out with each offer email (``OfferPdf``)."""

from __future__ import annotations

from typing import TYPE_CHECKING

from apps.shared.languages import LanguageChoices

from ..models import OfferGroup, OfferPdf, Reseller
from .email_dispatch import load_pdf_attachments

if TYPE_CHECKING:
    from django.core.files.uploadedfile import UploadedFile


def store_offer_pdf(
    *,
    offer_group: OfferGroup,
    reseller: Reseller,
    year: int,
    delivery_week: int,
    uploaded_file: UploadedFile[bytes],
) -> None:
    """Keep ``uploaded_file`` for the reseller's next offer email. One that
    never goes out is deleted after a week (``prune_offer_pdfs``)."""
    uploaded_file.name = f"{year}-{delivery_week:02d}.pdf"
    OfferPdf.objects.create(
        offer_group=offer_group,
        reseller=reseller,
        year=year,
        delivery_week=delivery_week,
        file=uploaded_file,
    )


def offer_pdfs_by_reseller(
    *, offer_group: OfferGroup, year: int, delivery_week: int
) -> dict[str, OfferPdf]:
    """The newest PDF of each reseller."""
    return {
        offer_pdf.reseller_id: offer_pdf
        for offer_pdf in OfferPdf.objects.filter(
            offer_group=offer_group, year=year, delivery_week=delivery_week
        ).order_by("created_at")
    }


def offer_pdf_attachments(
    offer_pdf: OfferPdf | None, language: str | None
) -> list[tuple]:
    """``offer_pdf`` as ``EmailService.send_email`` takes it, named after its
    week; empty when there is none or its file can't be read."""
    if offer_pdf is None:
        return []
    week = f"{offer_pdf.delivery_week}-{offer_pdf.year}"
    name = (
        f"Angebot-KW{week}.pdf"
        if language == LanguageChoices.DE
        else f"Offer-week-{week}.pdf"
    )
    return [
        (name, content, mimetype)
        for _stored_name, content, mimetype in load_pdf_attachments(
            offer_pdf, default_pdf_name=name, log_label="offer"
        )
    ]
