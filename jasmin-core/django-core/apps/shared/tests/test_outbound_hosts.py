"""The address a tenant-named host is connected to: resolved once, checked,
and then the one the connection goes to, so a DNS answer that changes after
the check can't lead it into an internal network."""

from __future__ import annotations

import socket
from unittest.mock import patch

import pytest
import requests
from requests.adapters import HTTPAdapter

from apps.shared.outbound_hosts import (
    InternalAddress,
    connectable_address,
    pinned_https_session,
)

_GETADDRINFO = "apps.shared.outbound_hosts.socket.getaddrinfo"


def _records(*ips):
    return [(socket.AF_INET, 1, 6, "", (ip, 0)) for ip in ips]


class TestConnectableAddress:
    def test_the_first_address_of_a_public_host(self):
        with patch(_GETADDRINFO, return_value=_records("93.184.215.14", "1.1.1.1")):
            assert connectable_address("hr.example.com") == "93.184.215.14"

    def test_refuses_a_host_with_any_internal_address(self):
        with patch(_GETADDRINFO, return_value=_records("93.184.215.14", "10.0.0.5")):
            with pytest.raises(InternalAddress):
                connectable_address("hr.example.com")

    @pytest.mark.parametrize("host", ["127.0.0.1", "[::1]", "169.254.169.254"])
    def test_refuses_an_internal_literal(self, host):
        with pytest.raises(InternalAddress):
            connectable_address(host)

    def test_a_public_literal_is_its_own_address(self):
        assert connectable_address("[2606:4700:4700::1111]") == "2606:4700:4700::1111"

    def test_a_host_that_does_not_resolve_raises_the_dns_error(self):
        with patch(_GETADDRINFO, side_effect=socket.gaierror("no such host")):
            with pytest.raises(OSError):
                connectable_address("nowhere.example.com")

    @pytest.mark.parametrize("host", [None, "", "  "])
    def test_no_host_is_no_address(self, host):
        with pytest.raises(OSError):
            connectable_address(host)


class TestPinnedHttpsSession:
    def _sent(self, url, address="93.184.215.14", host="hr.example.com"):
        session = pinned_https_session(host, address)
        prepared = requests.Request("GET", url).prepare()
        with patch.object(HTTPAdapter, "send") as send:
            session.get_adapter(url).send(prepared)
        return send.call_args.args[0]

    def test_connects_to_the_pinned_address_and_names_the_host(self):
        sent = self._sent("https://hr.example.com:8443/api/employees?team=1")

        assert sent.url == "https://93.184.215.14:8443/api/employees?team=1"
        assert sent.headers["Host"] == "hr.example.com:8443"

    def test_an_ipv6_address_is_bracketed(self):
        sent = self._sent("https://hr.example.com/api", address="2606:4700::1")

        assert sent.url == "https://[2606:4700::1]/api"
        assert sent.headers["Host"] == "hr.example.com"

    def test_tls_verifies_the_host_not_the_address(self):
        adapter = pinned_https_session("hr.example.com", "93.184.215.14").get_adapter(
            "https://hr.example.com/"
        )

        assert adapter.poolmanager.connection_pool_kw["server_hostname"] == (
            "hr.example.com"
        )

    def test_refuses_a_request_to_another_host(self):
        session = pinned_https_session("hr.example.com", "93.184.215.14")

        with patch.object(HTTPAdapter, "send") as send:
            with pytest.raises(requests.ConnectionError):
                session.get("https://other.example.com/api")
        send.assert_not_called()
