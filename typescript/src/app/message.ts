import type { App } from "@modelcontextprotocol/ext-apps";
import type { RequestOptions } from "@modelcontextprotocol/sdk/shared/protocol.js";
import {
  ContentBlockSchema,
  RequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import { NonBlankStringSchema } from "../shared/strings.js";

export const OPENAI_MESSAGE_KEY = "openai/message";

const mentionsKey = "openai/mentions";
const pluginSupport = z.object({
  mentions: z.object({ plugin: z.object({}) }),
});

export const OpenAIPluginMentionSchema = z.strictObject({
  type: z.literal("plugin"),
  /** Zero-based UTF-16 offset of the @ in this text block. */
  offset: z.int().nonnegative(),
  /** Omit to mention the calling app’s plugin. */
  pluginId: NonBlankStringSchema.optional(),
});
export type OpenAIPluginMention = z.infer<typeof OpenAIPluginMentionSchema>;

const mentionsSchema = z.array(OpenAIPluginMentionSchema).min(1);

/** Build one inline draft block, leaving ordinary @ characters untouched. */
export function messageText(
  ...parts: Array<string | Omit<OpenAIPluginMention, "offset">>
) {
  let text = "";
  const mentions: OpenAIPluginMention[] = [];
  for (const part of parts) {
    if (typeof part === "string") {
      text += part;
    } else {
      mentions.push({ ...part, offset: text.length });
      text += "@";
    }
  }
  return {
    type: "text" as const,
    text,
    ...(mentions.length > 0 && { _meta: { [mentionsKey]: mentions } }),
  };
}

/** Defaults to { target: "active", send: true }. */
export const OpenAIMessageOptionsSchema = z
  .object({
    /** Which conversation receives the content. */
    target: z.enum(["active", "new"]).optional(),
    /** Whether to send immediately or leave an editable draft. */
    send: z.boolean().optional(),
  })
  .strict();

export type OpenAIMessageOptions = z.infer<typeof OpenAIMessageOptionsSchema>;

export const OpenAIMessageParamsSchema = RequestSchema.shape.params
  .unwrap()
  .extend({
    role: z.literal("user"),
    content: z.array(ContentBlockSchema),
    _meta: RequestSchema.shape.params
      .unwrap()
      .shape._meta.unwrap()
      .extend({
        [OPENAI_MESSAGE_KEY]: OpenAIMessageOptionsSchema.optional(),
      })
      .optional(),
  })
  .refine(
    ({ content, _meta }) =>
      content.every((block) => {
        const raw = block._meta?.[mentionsKey];
        if (raw === undefined) return true;
        if (
          _meta?.[OPENAI_MESSAGE_KEY]?.send !== false ||
          block.type !== "text" ||
          block._meta?.["openai/title"] !== undefined
        )
          return false;

        const mentions = mentionsSchema.safeParse(raw);
        if (!mentions.success) return false;
        const offsets = new Set(mentions.data.map(({ offset }) => offset));
        return (
          offsets.size === mentions.data.length &&
          mentions.data.every(({ offset }) => block.text[offset] === "@")
        );
      }),
    "Plugin mentions require distinct @ positions in inline draft text",
  );

export type OpenAIMessageParams = z.infer<typeof OpenAIMessageParamsSchema>;

export type OpenAIMessage = {
  readonly supportsPluginMentions: boolean;
  /** Sends or drafts content in the active or a new conversation. */
  send(
    params: OpenAIMessageParams,
    options?: RequestOptions,
  ): ReturnType<App["sendMessage"]>;
};

export function createMessage(app: App): OpenAIMessage {
  const supportsPluginMentions = () =>
    pluginSupport.safeParse(
      app.getHostCapabilities()?.experimental?.[OPENAI_MESSAGE_KEY],
    ).success;

  return {
    get supportsPluginMentions() {
      return supportsPluginMentions();
    },
    send(params, options) {
      const message = OpenAIMessageParamsSchema.parse(params);
      if (
        message.content.some(
          (block) => block._meta?.[mentionsKey] !== undefined,
        ) &&
        !supportsPluginMentions()
      ) {
        throw new Error("Host does not support plugin mentions");
      }
      return app.sendMessage(message, options);
    },
  };
}
