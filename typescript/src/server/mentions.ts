import type { McpServer, ServerContext } from "@modelcontextprotocol/server";
import {
  OPENAI_MENTIONS_CAPABILITY_KEY,
  OpenAIMentionsCapabilitySchema,
  OpenAIMentionSearchParamsSchema,
  OpenAIMentionSearchResultSchema,
  type OpenAIMentionSearchParams,
  type OpenAIMentionSearchResult,
} from "../shared/mentions.js";

export type OpenAIMentionSearchHandler = (
  params: OpenAIMentionSearchParams,
  context: ServerContext,
) => OpenAIMentionSearchResult | Promise<OpenAIMentionSearchResult>;
/** Mention-search extensions exposed for one MCP server instance. */
export type OpenAIMentions = {
  /** Omitting searchHint clears it. Set or clear the hint before connecting. */
  setHandler(
    handler: OpenAIMentionSearchHandler,
    options?: { searchHint?: string },
  ): void;
};

export function createMentions(
  server: Pick<McpServer, "registerTool" | "server">,
): OpenAIMentions {
  let mentionSearchHandler: OpenAIMentionSearchHandler | null = null;
  let registeredHint: string | undefined;

  return {
    setHandler: (handler, { searchHint } = {}) => {
      const capability = OpenAIMentionsCapabilitySchema.parse({
        searchTool: "search_mentions",
        ...(searchHint !== undefined && { searchHint }),
      });
      if (mentionSearchHandler == null) {
        if (server.server.transport) {
          throw new Error(
            "Register mention search before connecting the server.",
          );
        }
        server.registerTool(
          "search_mentions",
          {
            annotations: { readOnlyHint: true },
            inputSchema: OpenAIMentionSearchParamsSchema,
            outputSchema: OpenAIMentionSearchResultSchema,
            _meta: {
              "openai/extensions": { "mentions/search": {} },
              ui: { visibility: ["app"] },
            },
          },
          async (params, context) => ({
            content: [],
            structuredContent:
              mentionSearchHandler == null
                ? { items: [] }
                : await mentionSearchHandler(params, context),
          }),
        );
      }
      if (mentionSearchHandler == null || searchHint !== registeredHint) {
        server.server.registerCapabilities({
          extensions: { [OPENAI_MENTIONS_CAPABILITY_KEY]: capability },
          experimental: { [OPENAI_MENTIONS_CAPABILITY_KEY]: capability },
        });
        registeredHint = capability.searchHint;
      }
      mentionSearchHandler = handler;
    },
  };
}
