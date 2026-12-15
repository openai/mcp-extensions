import { ResourceSchema } from "@modelcontextprotocol/core";
import { z } from "zod";

import { arrayFieldShape, stringFieldSchema } from "./fields.js";

const userOptionsSchema = z.object({
  kind: z.enum(["file", "directory"]).optional(),
  accept: z.array(z.string()).optional(),
});
const resourceInputSchema = z.object({
  type: z.literal("resource"),
  options: z.array(ResourceSchema),
  userOptions: userOptionsSchema.optional(),
  selection: z.enum(["explicit", "implicit"]).optional(),
});
const uriSchema = stringFieldSchema.extend({ format: z.literal("uri") });
export const OpenAIResourceFormFieldSchema = z
  .discriminatedUnion("type", [
    uriSchema.extend({
      "x-openai-input": resourceInputSchema.extend({
        selection: z.never().optional(),
      }),
    }),
    z.object({
      ...arrayFieldShape,
      items: uriSchema,
      "x-openai-input": resourceInputSchema,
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

export type OpenAIResourceFormField = z.infer<
  typeof OpenAIResourceFormFieldSchema
>;

export function usesOnlyOptions(
  options: readonly { uri: string }[],
  value: unknown,
): boolean {
  const selected = Array.isArray(value) ? value : [value];
  return selected.every((uri) => options.some((option) => option.uri === uri));
}
