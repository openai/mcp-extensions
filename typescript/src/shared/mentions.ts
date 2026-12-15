import { ResourceLinkSchema } from "@modelcontextprotocol/core";
import { z } from "zod";
import { NonBlankStringSchema } from "./strings.js";

export const OPENAI_MENTIONS_CAPABILITY_KEY = "openai/mentions";
export const OpenAIMentionsCapabilitySchema = z.object({
  searchTool: NonBlankStringSchema,
  searchHint: NonBlankStringSchema.optional(),
});
export type OpenAIMentionsCapability = z.infer<
  typeof OpenAIMentionsCapabilitySchema
>;

export const OpenAIMentionItemSchema = ResourceLinkSchema;
export const OpenAIMentionSearchParamsSchema = z.object({
  query: z.string(),
});
export const OpenAIMentionSearchResultSchema = z.strictObject({
  items: z.array(OpenAIMentionItemSchema),
});

/** One result returned from mention search. */
export type OpenAIMentionItem = z.infer<typeof OpenAIMentionItemSchema>;
/** Request payload for Codex mention search. */
export type OpenAIMentionSearchParams = z.infer<
  typeof OpenAIMentionSearchParamsSchema
>;
/** Response payload for Codex mention search. */
export type OpenAIMentionSearchResult = z.infer<
  typeof OpenAIMentionSearchResultSchema
>;
