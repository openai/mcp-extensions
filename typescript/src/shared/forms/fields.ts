import {
  BooleanSchemaSchema,
  IconSchema,
  NumberSchemaSchema,
  LegacyTitledEnumSchemaSchema,
  TitledSingleSelectEnumSchemaSchema,
  TitledMultiSelectEnumSchemaSchema,
  UntitledMultiSelectEnumSchemaSchema,
  StringSchemaSchema,
} from "@modelcontextprotocol/core";
import { z } from "zod";

const thumbnailUrlSchema = z.url({ protocol: /^https$/i });
const optionSchema =
  TitledSingleSelectEnumSchemaSchema.shape.oneOf.element.extend({
    "x-openai-thumbnail": IconSchema.refine(
      ({ src }) =>
        (/^https:\/\//i.test(src) &&
          thumbnailUrlSchema.safeParse(src).success) ||
        /^data:image\/[^,]+;base64,./i.test(src),
      "Form thumbnail requires HTTPS or a base64 image data URI",
    ).optional(),
    "x-openai-preview": z.never().optional(),
    description: z.string().optional(),
  });
const optionsSchema = z.array(optionSchema);
export const arrayFieldShape = TitledMultiSelectEnumSchemaSchema.omit({
  items: true,
}).shape;
export const stringFieldSchema = StringSchemaSchema.extend({
  enum: z.never().optional(),
  oneOf: z.never().optional(),
  anyOf: z.never().optional(),
  pattern: z.string().optional(),
  "x-openai-suggestions": optionsSchema.optional(),
});

// Prevent a standard field from stripping an unsupported semantic input.
const noCustomInput = { "x-openai-input": z.never().optional() };
const singleSelectSchema = TitledSingleSelectEnumSchemaSchema.extend({
  ...noCustomInput,
  oneOf: optionsSchema,
  anyOf: z.never().optional(),
});
const stringArraySchema = z.object({
  ...arrayFieldShape,
  ...noCustomInput,
  uniqueItems: z.boolean().optional(),
  items: stringFieldSchema,
});
const multiSelectSchema = TitledMultiSelectEnumSchemaSchema.extend({
  ...noCustomInput,
  items: z.object({
    enum: z.never().optional(),
    anyOf: optionsSchema,
  }),
});
const untitledMultiSelectSchema = UntitledMultiSelectEnumSchemaSchema.extend({
  ...noCustomInput,
  items: UntitledMultiSelectEnumSchemaSchema.shape.items.extend({
    anyOf: z.never().optional(),
  }),
});
export const standardFieldSchemas = [
  singleSelectSchema,
  multiSelectSchema,
  untitledMultiSelectSchema,
  LegacyTitledEnumSchemaSchema.extend({
    ...noCustomInput,
    oneOf: z.never().optional(),
    anyOf: z.never().optional(),
  }),
  stringFieldSchema.extend(noCustomInput),
  NumberSchemaSchema.extend(noCustomInput),
  BooleanSchemaSchema.extend(noCustomInput),
  stringArraySchema,
] as const;
export type OpenAIFormOption = z.infer<typeof optionSchema>;
