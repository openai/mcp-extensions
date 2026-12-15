"""OpenAI MCP App entrypoint and display metadata."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import AnyHttpUrl, Field, StringConstraints, field_validator
from typing_extensions import TypedDict

from openai_mcp_extensions._models import OpenAIStrictModel

FileExtension = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\.")]
_HTTP_PREFIX = StringConstraints(pattern=r"^[Hh][Tt][Tt][Pp][Ss]?://")
DeepLinkPattern = Annotated[str, _HTTP_PREFIX]


class OpenAIDeepLinkEntrypoint(OpenAIStrictModel):
    """Open an MCP App for matching HTTP or HTTPS URLs."""

    type: Literal["deepLink"] = "deepLink"
    patterns: list[DeepLinkPattern]


class OpenAIDeepLinkEntrypointInput(OpenAIStrictModel):
    """Full URL supplied when opening a deep link."""

    url: Annotated[str, _HTTP_PREFIX]

    @field_validator("url")
    @classmethod
    def validate_url(cls, value: str) -> str:
        AnyHttpUrl(value)
        return value


class OpenAIFileEntrypoint(OpenAIStrictModel):
    """Open an MCP App when a supported file is selected."""

    type: Literal["file"] = "file"
    extensions: list[FileExtension]


class OpenAIGlobalEntrypoint(OpenAIStrictModel):
    """Open an MCP App from the global sidebar."""

    type: Literal["global"] = "global"


class OpenAIThreadEntrypoint(OpenAIStrictModel):
    """Open an MCP App from a conversation side panel."""

    type: Literal["thread"] = "thread"


OpenAIUiEntrypoint = Annotated[
    OpenAIDeepLinkEntrypoint
    | OpenAIFileEntrypoint
    | OpenAIGlobalEntrypoint
    | OpenAIThreadEntrypoint,
    Field(discriminator="type"),
]


class _UiMetadata(OpenAIStrictModel):
    def to_meta(self) -> dict[str, Any]:
        """Return the openai/ui entry for MCP _meta."""
        return {"openai/ui": self.model_dump(mode="json", by_alias=True, exclude_none=True)}


class OpenAIUiToolMetadata(_UiMetadata):
    """Tool metadata carried in ``_meta["openai/ui"]``."""

    entrypoints: list[OpenAIUiEntrypoint] | None = None


class _PermissionOptions(TypedDict):
    pass


class OpenAIUiResourceMetadata(_UiMetadata):
    """UI resource content metadata carried in ``_meta["openai/ui"]``."""

    available_display_modes: list[Literal["inline", "fullscreen"]] | None = None
    preferred_display_mode: Literal["inline", "fullscreen"] | None = None
    permissions: dict[Literal["localNetwork", "loopbackNetwork"], _PermissionOptions] | None = None
