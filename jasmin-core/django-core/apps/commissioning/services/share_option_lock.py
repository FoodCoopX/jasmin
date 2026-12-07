"""Guard: a share type keeps its share option once contents are planned.

The planning pages, their row ids and the articles a share type is planned
with are all filed under the share option, so moving a planned share type to
another option would move its plan onto another option's page. Until then the
option may change, and a share type a host application synced in without one
gets its option this way.
"""

from __future__ import annotations

from ..errors import ShareTypeShareOptionLocked
from ..models import DefaultShareContent, ShareContent, ShareType


def refuse_share_option_change(share_type: ShareType) -> None:
    """Refuse changing ``share_option`` once share contents or default share
    contents are planned for the share type's sizes."""
    if share_type._state.adding:
        return
    stored_option = (
        ShareType.objects.filter(pk=share_type.pk)
        .values_list("share_option", flat=True)
        .first()
    )
    # The first pick is always allowed: the "every option" planning paths can
    # already have planned an unassigned share type's sizes.
    if stored_option is None or stored_option == share_type.share_option:
        return
    planned = (
        ShareContent.objects.filter(
            share__share_type_variation__share_type_id=share_type.pk
        ).exists()
        or DefaultShareContent.objects.filter(
            share_type_variation__share_type_id=share_type.pk
        ).exists()
    )
    if planned:
        raise ShareTypeShareOptionLocked(field="share_option")
