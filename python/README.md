# OpenAI MCP Extensions for Python

## Installation

Requires Python 3.10+ and MCP SDK 2.x.

```sh
uv add openai-mcp-extensions
```

## Quickstart

Build the `_meta` for a tool that opens a notes app from the sidebar.

```python
from openai_mcp_extensions import OpenAIGlobalEntrypoint, OpenAIUiToolMetadata

ui = OpenAIUiToolMetadata(entrypoints=[OpenAIGlobalEntrypoint()])
meta = {
    "ui": {"resourceUri": "ui://notes/app.html", "visibility": ["app"]},
    **ui.to_meta(),
}

print(meta)
```

Save as `example.py` and run `uv run python example.py`.

See the [MCP Extensions specification](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md) for the full API and platform support.
