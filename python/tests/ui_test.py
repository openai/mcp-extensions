import pytest
from pydantic import ValidationError

from openai_mcp_extensions import OpenAIUiResourceMetadata, OpenAIUiToolMetadata


def test_global_entrypoint_rejects_quick_action() -> None:
    entry = {"type": "global"}
    metadata = OpenAIUiToolMetadata.model_validate({"entrypoints": [entry]})
    assert metadata.model_dump(by_alias=True, exclude_none=True) == {"entrypoints": [entry]}
    with pytest.raises(ValidationError):
        OpenAIUiToolMetadata.model_validate({"entrypoints": [{**entry, "quickAction": {}}]})


@pytest.mark.parametrize("pattern", ["ftp://example.com/*", "/doc/*"])
def test_deep_link_requires_http_or_https(pattern: str) -> None:
    with pytest.raises(ValidationError):
        OpenAIUiToolMetadata.model_validate(
            {"entrypoints": [{"type": "deepLink", "patterns": [pattern]}]}
        )


def test_display_mode_rejects_pip() -> None:
    with pytest.raises(ValidationError):
        OpenAIUiResourceMetadata.model_validate({"preferredDisplayMode": "pip"})
