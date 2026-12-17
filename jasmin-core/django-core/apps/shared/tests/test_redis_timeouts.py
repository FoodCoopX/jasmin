"""Every Redis connection the app opens carries the socket timeouts.

The settings are evaluated as a production process with ``REDIS_URL`` set
evaluates them, and the cache backend and the Huey storage are built from what
they hold. Neither connects until it is used, so the suite needs no Redis.
"""

from django.core.cache.backends.redis import RedisCache
from huey import RedisHuey

from apps.shared.tests.test_same_origin import _production_settings

# The shape docker-compose.yml gives REDIS_URL, password included.
PRODUCTION_REDIS_URL = "redis://:test-only-redis-password@redis:6379/0"


def test_the_cache_connections_time_out(monkeypatch):
    """A frozen Redis makes a cache call raise instead of hanging the thread."""
    production = _production_settings(monkeypatch, REDIS_URL=PRODUCTION_REDIS_URL)
    cache = RedisCache(production["CACHES"]["default"]["LOCATION"], {})

    kwargs = cache._cache._get_connection_pool(write=True).connection_kwargs

    assert kwargs["password"] == "test-only-redis-password"
    assert kwargs["socket_connect_timeout"] == 2
    assert kwargs["socket_timeout"] == 5


def test_the_huey_connections_time_out_after_its_blocking_read(monkeypatch):
    """Huey's idle blocking read ends before the socket timeout cuts it off."""
    production = _production_settings(monkeypatch, REDIS_URL=PRODUCTION_REDIS_URL)
    huey = RedisHuey("timeouts-test", url=production["HUEY"]["url"])

    kwargs = huey.storage.pool.connection_kwargs

    assert kwargs["password"] == "test-only-redis-password"
    assert kwargs["socket_connect_timeout"] == 2
    assert kwargs["socket_timeout"] == 5
    assert kwargs["socket_timeout"] > huey.storage.read_timeout


def test_parameters_already_in_the_url_stay(monkeypatch):
    """A REDIS_URL with its own query string keeps it."""
    production = _production_settings(
        monkeypatch, REDIS_URL="redis://redis:6379/0?health_check_interval=30"
    )
    huey = RedisHuey("timeouts-test", url=production["HUEY"]["url"])

    kwargs = huey.storage.pool.connection_kwargs

    assert kwargs["health_check_interval"] == 30
    assert kwargs["socket_timeout"] == 5
