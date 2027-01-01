"""Kasamila virtual avatar plugin for LiveKit Agents.

Kasamila renders a speech-driven avatar in the visitor's browser. This
plugin advertises the agent participant and provides the server helper
that mints short-lived Runtime session tokens.

See https://kasamila.com and https://github.com/kasamila/kasamila-dev.
"""

from livekit.agents import Plugin

from .api import KasamilaAPI, KasamilaException
from .avatar import (
    ATTRIBUTE_AVATAR_ID,
    ATTRIBUTE_ENABLED,
    ATTRIBUTE_RENDER,
    ATTRIBUTE_TEMPLATE_CODE,
    AvatarSession,
)
from .log import logger
from .version import __version__

__all__ = [
    "ATTRIBUTE_AVATAR_ID",
    "ATTRIBUTE_ENABLED",
    "ATTRIBUTE_RENDER",
    "ATTRIBUTE_TEMPLATE_CODE",
    "AvatarSession",
    "KasamilaAPI",
    "KasamilaException",
    "__version__",
]


class KasamilaPlugin(Plugin):
    def __init__(self) -> None:
        super().__init__(__name__, __version__, __package__, logger)


Plugin.register_plugin(KasamilaPlugin())
