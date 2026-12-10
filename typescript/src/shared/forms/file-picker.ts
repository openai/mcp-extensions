import { ResourceSchema } from "@modelcontextprotocol/core";
import { z } from "zod";

import { arrayFieldShape, stringFieldSchema } from "./fields.js";

const userOptionsSchema = z.object({
  kind: z.enum(["file", "directory"]).optional(),
  accept: z.array(z.string()).optional(),
});
const fileInputSchema = z.object({
  type: z
    .enum(["resource", "file"])
    .describe('"file" is deprecated. Use "resource" instead.'),
  options: z.array(ResourceSchema),
  userOptions: userOptionsSchema.optional(),
  selection: z.enum(["explicit", "implicit"]).optional(),
});
const uriSchema = stringFieldSchema.extend({ format: z.literal("uri") });
export const OpenAIFileFormFieldSchema = z
  .discriminatedUnion("type", [
    uriSchema.extend({
      "x-openai-input": fileInputSchema.extend({
        selection: z.never().optional(),
      }),
    }),
    z.object({
      ...arrayFieldShape,
      items: uriSchema,
      "x-openai-input": fileInputSchema,
    }),
  ])
  .superRefine((field, context) => {
    if (field.default == null) return;
    const input = field["x-openai-input"];
    if (input.selection === "implicit") {
      context.addIssue({
        code: "custom",
        path: ["default"],
        message: "Implicit selection cannot specify a default",
      });
    }
    if (!usesOnlyOptions(input.options, field.default)) {
      context.addIssue({
        code: "custom",
        path: ["default"],
        message: "Defaults must name supplied resources",
      });
    }
  });

export type OpenAIFileFormField = z.infer<typeof OpenAIFileFormFieldSchema>;

export function usesOnlyOptions(
  options: readonly { uri: string }[],
  value: unknown,
): boolean {
  const selected = Array.isArray(value) ? value : [value];
  return selected.every((uri) => options.some((option) => option.uri === uri));
}
