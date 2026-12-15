import { z } from "zod";

import { DeepLinkPatternSchema } from "./deep-link-entrypoint.js";

export const OpenAIUiEntrypointSchema = z.discriminatedUnion("type", [
  z.strictObject({
    extensions: z.array(z.string().trim().startsWith(".")),
    type: z.literal("file"),
  }),
  z.strictObject({ type: z.literal("global") }),
  z.strictObject({ type: z.literal("thread") }),
  z.strictObject({
    type: z.literal("deepLink"),
    patterns: z.array(DeepLinkPatternSchema),
  }),
]);
export const OpenAIUiToolMetadataSchema = z.strictObject({
  entrypoints: z.array(OpenAIUiEntrypointSchema).optional(),
});

const displayModeSchema = z.enum(["inline", "fullscreen"]);

export const OpenAIUiResourceMetadataSchema = z.strictObject({
  availableDisplayModes: z.array(displayModeSchema).optional(),
  preferredDisplayMode: displayModeSchema.optional(),
  permissions: z
    .strictObject({
      localNetwork: z.strictObject({}).optional(),
      loopbackNetwork: z.strictObject({}).optional(),
    })
    .optional(),
});

/** One Codex launch affordance layered onto an MCP App tool. */
export type OpenAIUiEntrypoint = z.infer<typeof OpenAIUiEntrypointSchema>;

/** OpenAI tool metadata carried in `_meta["openai/ui"]`. */
export type OpenAIUiToolMetadata = z.infer<typeof OpenAIUiToolMetadataSchema>;

/** UI resource content metadata carried in `_meta["openai/ui"]`. */
export type OpenAIUiResourceMetadata = z.infer<
  typeof OpenAIUiResourceMetadataSchema
>;
