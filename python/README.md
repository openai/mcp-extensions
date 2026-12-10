# OpenAI MCP Extensions for Python

## Installation

Requires Python 3.10+ and MCP SDK 2.x.

```sh
uv add openai-mcp-extensions
```

## Quickstart

This server lets users search for a welcome note when they @mention the app.

```python
from mcp.server.mcpserver import MCPServer
from mcp_types import ResourceLink

from openai_mcp_extensions import OpenAIExtensions, OpenAIMentions, OpenAIMentionSearchResult

mentions = OpenAIMentions(search_hint="notes")
note = ResourceLink(uri="notes://welcome", name="Welcome")


@mentions.search
def search_notes(params, ctx):
    matches = params.query.casefold() in note.name.casefold()
    return OpenAIMentionSearchResult(items=[note] if matches else [])


server = MCPServer("Notes", **OpenAIExtensions.server_options(mentions))


@server.resource("notes://welcome")
def welcome() -> str:
    return "Welcome to Notes!"


server.run()
```

Save as `example.py` and run `uv run python example.py` from an MCP client over stdio.

`server_options()` enables forms. Pass mentions, settings, or other MCP extensions to register them at the same time.

See the [MCP Extensions specification](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md) for the full API and platform support.
