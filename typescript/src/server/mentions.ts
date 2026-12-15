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
  /** Register or replace the handler before connecting. Omitting searchHint clears it. */
  setHandler(
    handler: OpenAIMentionSearchHandler,
    options?: { searchHint?: string },
  ): void;
};

export function createMentions(
  server: Pick<McpServer, "registerTool" | "server">,
): OpenAIMentions {
  let mentionSearchHandler: OpenAIMentionSearchHandler | null = null;

  return {
    setHandler: (handler, { searchHint } = {}) => {
      if (server.server.transport) {
        throw new Error(
          "Register mention search before connecting the server.",
        );
      }
      const capability = OpenAIMentionsCapabilitySchema.parse({
        searchTool: "search_mentions",
        ...(searchHint !== undefined && { searchHint }),
      });
      if (mentionSearchHandler == null) {
        server.registerTool(
          "search_mentions",
          {
            inputSchema: OpenAIMentionSearchParamsSchema,
            outputSchema: OpenAIMentionSearchResultSchema,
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
      server.server.registerCapabilities({
        extensions: { [OPENAI_MENTIONS_CAPABILITY_KEY]: capability },
        experimental: { [OPENAI_MENTIONS_CAPABILITY_KEY]: capability },
      });
      mentionSearchHandler = handler;
    },
  };
}
