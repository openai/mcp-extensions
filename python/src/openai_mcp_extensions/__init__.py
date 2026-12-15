"""OpenAI-specific extensions for MCP Python servers."""

from openai_mcp_extensions.extensions import OpenAIExtensions
from openai_mcp_extensions.form import OPENAI_ELICITATION_METHOD, accept_options_field
from openai_mcp_extensions.mentions import (
    OPENAI_MENTIONS_CAPABILITY_KEY,
    OpenAIMentionItem,
    OpenAIMentions,
    OpenAIMentionsCapability,
    OpenAIMentionSearchHandler,
    OpenAIMentionSearchParams,
    OpenAIMentionSearchResult,
)
from openai_mcp_extensions.resources import (
    OPENAI_RESOURCE_METADATA_KEY,
    OpenAIFileEntrypointFile,
    OpenAIFileEntrypointInput,
    OpenAIResourceMetadata,
    OpenAIResourceToolCallMetadata,
    get_resource_path,
)
from openai_mcp_extensions.settings import (
    OPENAI_SETTINGS_CAPABILITY_KEY,
    OpenAISettings,
    OpenAISettingsCapability,
    OpenAISettingsFieldPresentation,
    OpenAISettingsGroup,
    OpenAISettingsProperty,
    OpenAISettingsReadResult,
    OpenAISettingsTool,
    OpenAISettingsUpdateArguments,
    OpenAISettingsUpdateResult,
)
from openai_mcp_extensions.ui import (
    OpenAIDeepLinkEntrypoint,
    OpenAIDeepLinkEntrypointInput,
    OpenAIFileEntrypoint,
    OpenAIGlobalEntrypoint,
    OpenAIThreadEntrypoint,
    OpenAIUiEntrypoint,
    OpenAIUiResourceMetadata,
    OpenAIUiToolMetadata,
)
from openai_mcp_form_protocol import McpAppToolTarget, PreviewTarget

__all__ = [
    "McpAppToolTarget",
    "PreviewTarget",
    "OPENAI_SETTINGS_CAPABILITY_KEY",
    "OpenAISettings",
    "OpenAISettingsFieldPresentation",
    "OpenAISettingsGroup",
    "OpenAISettingsProperty",
    "OpenAISettingsTool",
    "OpenAISettingsCapability",
    "OpenAISettingsReadResult",
    "OpenAISettingsUpdateArguments",
    "OpenAISettingsUpdateResult",
    "OPENAI_ELICITATION_METHOD",
    "OPENAI_RESOURCE_METADATA_KEY",
    "OpenAIExtensions",
    "OpenAIDeepLinkEntrypoint",
    "OpenAIDeepLinkEntrypointInput",
    "OpenAIFileEntrypoint",
    "OpenAIFileEntrypointFile",
    "OpenAIFileEntrypointInput",
    "OpenAIGlobalEntrypoint",
    "OpenAIMentionItem",
    "OpenAIMentionSearchHandler",
    "OpenAIMentionSearchParams",
    "OpenAIMentionSearchResult",
    "OpenAIMentions",
    "OPENAI_MENTIONS_CAPABILITY_KEY",
    "OpenAIMentionsCapability",
    "OpenAIResourceMetadata",
    "OpenAIResourceToolCallMetadata",
    "OpenAIThreadEntrypoint",
    "OpenAIUiEntrypoint",
    "OpenAIUiResourceMetadata",
    "OpenAIUiToolMetadata",
    "accept_options_field",
    "get_resource_path",
]
