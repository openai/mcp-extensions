# OpenAI MCP Extensions for TypeScript and JavaScript

## Installation

### Server (Node.js 22+)

```sh
pnpm add @openai/mcp-extensions @modelcontextprotocol/server@^2
```

### Browser app

```sh
pnpm add @openai/mcp-extensions @modelcontextprotocol/ext-apps@^1.7.5 @modelcontextprotocol/sdk@^1.29.0
```

## Quickstart

Build the `_meta` for a tool that opens a notes app from the sidebar.

```ts
import { OpenAIUiToolMetadataSchema } from "@openai/mcp-extensions";

const meta = {
  ui: { resourceUri: "ui://notes/app.html", visibility: ["app"] },
  "openai/ui": OpenAIUiToolMetadataSchema.parse({
    entrypoints: [{ type: "global" }],
  }),
};

console.log(meta);
```

Save as `example.ts` and run `pnpm dlx tsx example.ts`.

## Forms

Compose fields with `OpenAIFormSchema`. The request helpers validate the completed form automatically.

See the [MCP Extensions specification](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md) for the full API and platform support.
