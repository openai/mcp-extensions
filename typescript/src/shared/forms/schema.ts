import { Validator } from "@cfworker/json-schema";
import { z } from "zod";

import { standardFieldSchemas } from "./fields.js";
import { OpenAIFileFormFieldSchema, usesOnlyOptions } from "./file-picker.js";

/** Property whose choices are rendered as form accept actions. */
export const OPENAI_FORM_ACCEPT_OPTIONS_PROPERTY_KEY =
  "x-openai-accept-options-property";

export const OpenAIFormFieldSchema = z.union([
  OpenAIFileFormFieldSchema,
  ...standardFieldSchemas,
]);

/** Composable form shape. Request helpers also validate field references before sending. */
export const OpenAIFormSchema = z.object({
  $schema: z.string().optional(),
  type: z.literal("object"),
  required: z.array(z.string()).optional(),
  properties: createFormRecordSchema(OpenAIFormFieldSchema),
  "x-openai-groups": z
    .array(z.object({ properties: z.array(z.string()).min(1) }))
    .min(1)
    .optional(),
  [OPENAI_FORM_ACCEPT_OPTIONS_PROPERTY_KEY]: z.string().optional(),
});

/** Validates the completed form, including group and submit-action references. */
export const requestedFormSchema = OpenAIFormSchema.superRefine(
  (form, context) => {
    function issue(path: (string | number)[], message: string) {
      context.addIssue({ code: "custom", path, message });
    }

    form.required?.forEach((key, index) => {
      if (!Object.hasOwn(form.properties, key)) {
        issue(["required", index], `Unknown required field: ${key}`);
      }
    });
    const name = form[OPENAI_FORM_ACCEPT_OPTIONS_PROPERTY_KEY];
    const groups = form["x-openai-groups"];
    if (groups) {
      const grouped = groups.flatMap((group) => group.properties);
      if (
        new Set(grouped).size !== grouped.length ||
        grouped.some(
          (key) => key === name || !Object.hasOwn(form.properties, key),
        )
      ) {
        issue(["x-openai-groups"], "Groups must list unique input properties");
      }
    }
    if (name == null) return;
    const field = Object.hasOwn(form.properties, name)
      ? form.properties[name]
      : undefined;
    let values: string[] | undefined;
    if (field?.type === "string") {
      if ("oneOf" in field && field.oneOf)
        values = field.oneOf.map((option) => option.const);
      else if ("enum" in field) values = field.enum;
    }
    if (!values?.length) {
      issue(
        [OPENAI_FORM_ACCEPT_OPTIONS_PROPERTY_KEY],
        "Accept options must reference a single-select property with at least one option",
      );
    } else if (new Set(values).size !== values.length) {
      issue(["properties", name], "Submit actions must have unique values");
    } else if (!form.required?.includes(name) && values.includes("")) {
      issue(
        ["properties", name],
        "Optional submit actions cannot use an empty value",
      );
    }
  },
);

const FormContentSchema = createFormRecordSchema(
  z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
);
export const OpenAIFormResultSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("accept"), content: FormContentSchema }),
  z.object({ action: z.enum(["cancel", "decline"]) }),
]);

export type OpenAIFormField = z.infer<typeof OpenAIFormFieldSchema>;
export type OpenAIForm = z.infer<typeof OpenAIFormSchema>;
export type OpenAIFormResult = z.infer<typeof OpenAIFormResultSchema>;

export function validateFormResult(form: OpenAIForm, result: OpenAIFormResult) {
  if (result.action === "accept") {
    createOpenAIFormContentSchema(form).parse(result.content);
  }
  return result;
}

/** Validate answers without applying defaults or changing submitted values. */
export function createOpenAIFormContentSchema(form: OpenAIForm) {
  const validator = new Validator(structuredClone(form), "2020-12", false);
  return FormContentSchema.superRefine((content, context) => {
    // The validator uses `in`; inherited names must not count as submitted fields.
    const result = validator.validate(
      Object.setPrototypeOf({ ...content }, null),
    );
    for (const error of result.errors) {
      if (error.keywordLocation === "#/required") {
        continue;
      }
      context.addIssue({
        code: "custom",
        path: error.instanceLocation
          .split("/")
          .slice(1)
          .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~")),
        message: error.error,
      });
    }
    // Attach missing-field errors to the corresponding control.
    for (const name of form.required ?? []) {
      if (!Object.hasOwn(content, name)) {
        context.addIssue({
          code: "custom",
          path: [name],
          message: "Required field",
        });
      }
    }
    for (const [name, field] of Object.entries(form.properties)) {
      const input = field["x-openai-input"];
      if (
        input != null &&
        input.selection !== "implicit" &&
        input.userOptions == null &&
        Object.hasOwn(content, name) &&
        !usesOnlyOptions(input.options, content[name])
      ) {
        context.addIssue({
          code: "custom",
          path: [name],
          message: "Invalid file selection",
        });
      }
    }
  });
}

// Parse entries so protocol field names such as __proto__ survive intact.
function createFormRecordSchema<T extends z.ZodType>(valueSchema: T) {
  return z
    .custom<Record<string, unknown>>(
      (value) => z.record(z.string(), z.unknown()).safeParse(value).success,
    )
    .transform((value) => Object.entries(value))
    .pipe(z.array(z.tuple([z.string(), valueSchema.nonoptional()])))
    .transform((entries) => Object.fromEntries(entries));
}
