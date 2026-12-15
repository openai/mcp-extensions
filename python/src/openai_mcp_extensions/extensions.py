"""Native MCP Python SDK integration for OpenAI server extensions."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any, TypedDict

from mcp.server.context import ServerMiddleware
from mcp.server.extension import Extension, ToolBinding

from openai_mcp_extensions._middleware import LegacyCapabilityExtension, middleware
from openai_mcp_extensions.form import elicit_form_legacy, request_form_input
from openai_mcp_extensions.mentions import OpenAIMentions


class _ServerOptions(TypedDict):
    extensions: Sequence[Extension]
    middleware: Sequence[ServerMiddleware[Any]]


class OpenAIExtensions(Extension):
    """Compose OpenAI-specific server behavior into an MCP Python server."""

    identifier = "openai/extensions"
    middleware = staticmethod(middleware)
    request_input = staticmethod(request_form_input)
    elicit_input_legacy = staticmethod(elicit_form_legacy)

    def __init__(self) -> None:
        self.mentions = OpenAIMentions()

    @staticmethod
    def server_options(
        *extensions: Extension,
        middleware: Sequence[ServerMiddleware[Any]] = (),
    ) -> _ServerOptions:
        """Return MCPServer options for forms and the supplied extensions.

        Pass these with **OpenAIExtensions.server_options(mentions, settings).
        """
        handlers: list[ServerMiddleware[Any]] = [*middleware, OpenAIExtensions.middleware]
        handlers.extend(
            extension.advertise_legacy_capability
            for extension in extensions
            if isinstance(extension, LegacyCapabilityExtension)
        )
        return {"extensions": extensions, "middleware": handlers}

    def tools(self) -> Sequence[ToolBinding]:
        """Contribute only the OpenAI tools explicitly configured by the server."""

        return self.mentions.tools()
