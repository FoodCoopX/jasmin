"""SMTP host SSRF guard.

A tenant admin can point ``TenantEmailConfig.smtp_host`` at an
arbitrary host that the backend then opens an SMTP connection to (see
``apps.shared.tenants.email_service.EmailService``). Left unchecked, that
host could be an internal / loopback / link-local address — letting a
compromised admin account probe internal reachability or reach a cloud
metadata endpoint (``169.254.169.254``) from the backend host (SSRF).

``smtp_host_is_blocked(host)`` resolves a candidate host and returns True
when ANY resolved IP falls in a private / loopback / link-local / reserved
/ multicast / unspecified range (``apps.shared.outbound_hosts``). It runs
write-time, in ``TenantEmailConfigSerializer.validate_smtp_host``, so the save
is rejected with a clean field error before the host is persisted.

The authoritative guard runs send-time, in ``EmailService._get_connection``,
for every send path and any already-persisted config:
``smtp_connect_address(host)`` resolves and checks the host, and
``PinnedSmtpBackend`` connects to that very IP, so a DNS answer that changes
after the check (DNS rebinding) can't lead the connection inside. STARTTLS and
implicit SSL still verify the certificate against the host's name.

Empty / ``None`` hosts are never blocked: ``smtp_host`` is ``blank=True``,
and an unset host is no connection target — ``EmailService`` refuses to
send without one rather than fall back to the platform account.

The block is gated on ``settings.SMTP_ALLOW_PRIVATE_HOSTS`` (defaults to
``DEBUG``) so local development and tests — which legitimately send through
``localhost`` / MailHog on a private container IP — are unaffected, while
production (``DEBUG=False``) is strict. BYO-SMTP targets are therefore
restricted to public hosts in production; an operator running a legitimate
internal relay can opt back in with ``SMTP_ALLOW_PRIVATE_HOSTS=true``.

A host that fails to resolve is NOT reported as blocked — it can't be an
SSRF target if it doesn't resolve, and the real SMTP connection (with its
timeout) surfaces the DNS error. This avoids rejecting a legitimate public
host over a transient DNS hiccup.
"""

from __future__ import annotations

import functools
import smtplib
from typing import Any

from django.conf import settings
from django.core.mail.backends.smtp import EmailBackend

from apps.shared.outbound_hosts import connectable_address, resolves_to_internal_address


def smtp_host_is_blocked(host) -> bool:
    """Return True when *host* must NOT be used as an SMTP target.

    Empty / ``None`` -> False (no target; nothing is sent). When
    ``settings.SMTP_ALLOW_PRIVATE_HOSTS`` is set -> always False
    (dev/test escape hatch). A host that resolves to at least one
    private/loopback/link-local/reserved/multicast/unspecified address
    -> True. An unresolvable host -> False (the real connection will fail).
    """
    if getattr(settings, "SMTP_ALLOW_PRIVATE_HOSTS", False):
        return False
    return resolves_to_internal_address(host)


def smtp_connect_address(host: str) -> str | None:
    """The IP an SMTP connection to *host* must go to, for
    ``PinnedSmtpBackend``. None under ``SMTP_ALLOW_PRIVATE_HOSTS``, where any
    host may be reached by its name. Raises ``InternalAddress`` (a
    ``ValueError``) for an internal host and ``OSError`` for one that doesn't
    resolve, as the connection itself would."""
    if getattr(settings, "SMTP_ALLOW_PRIVATE_HOSTS", False):
        return None
    return connectable_address(host)


class PinnedSmtpBackend(EmailBackend):
    """Django's SMTP backend, connecting to ``connect_address`` instead of
    resolving ``host`` again."""

    def __init__(self, *args: Any, connect_address: str, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self.connect_address = connect_address

    @property
    def connection_class(self):
        connection_class = _PinnedSMTPSSL if self.use_ssl else _PinnedSMTP
        return functools.partial(connection_class, connect_address=self.connect_address)


class _PinnedSMTP(smtplib.SMTP):
    def __init__(self, *args: Any, connect_address: str, **kwargs: Any) -> None:
        self._connect_address = connect_address
        super().__init__(*args, **kwargs)

    def _get_socket(self, host: str, port: int, timeout: float) -> Any:
        # Only the socket goes to the pinned address: smtplib keeps the name
        # in ``_host``, which STARTTLS and implicit SSL verify the certificate
        # against. typeshed leaves smtplib's private ``_get_socket`` out.
        get_socket = getattr(super(), "_get_socket")  # noqa: B009
        return get_socket(self._connect_address, port, timeout)


# ``_PinnedSMTP._get_socket`` hands the pinned address on to ``SMTP_SSL``'s,
# which wraps the socket in TLS for the name.
class _PinnedSMTPSSL(_PinnedSMTP, smtplib.SMTP_SSL):
    pass
