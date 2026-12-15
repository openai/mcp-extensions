import type { McpServer, ServerContext } from "@modelcontextprotocol/server";
import { z } from "zod";
import * as z4 from "zod/v4/core";

import {
  OPENAI_SETTINGS_CAPABILITY_KEY,
  OpenAISettingsFieldPresentationSchema,
  OpenAISettingsReadResultSchema,
  OpenAISettingsUpdateResultSchema,
  type OpenAISettingsCapability,
  type OpenAISettingsGroup,
} from "../shared/settings.js";

import { NonBlankStringSchema } from "../shared/strings.js";

const nativeSettingsFieldSchema = z
  .object({
    type: z.enum(["boolean", "string", "number", "integer"]),
    enum: z.array(z.string()).nonempty().optional(),
    $ref: z.never().optional(),
    anyOf: z.never().optional(),
    oneOf: z.never().optional(),
    allOf: z.never().optional(),
  })
  .refine((field) => field.enum === undefined || field.type === "string");

/** Native fields use Zod for validation and typed properties for presentation. */
export interface OpenAISettingsField<Schema extends z4.$ZodType = z4.$ZodType> {
  schema: Schema;
  title: string;
  description?: string;
}

type SettingsFields = Record<string, OpenAISettingsField>;
type SettingsValues<Fields extends SettingsFields> = {
  -readonly [Key in keyof Fields]-?: Exclude<
    z4.output<Fields[Key]["schema"]>,
    undefined
  >;
};

type RegistrationGroup<Key extends string> = Omit<
  OpenAISettingsGroup<Key>,
  "items"
> & {
  items: Readonly<OpenAISettingsGroup<Key>["items"]>;
};

export interface OpenAISettingsRegistration<Fields extends SettingsFields> {
  /** Defaults to `settings.read`. Override with an unused tool name on this server. */
  readTool?: string;
  /** Defaults to `settings.update`. Must be unused and distinct from `readTool`. */
  updateTool?: string;
  /**
   * Native value fields, convertible to JSON Schema. Every field needs a title.
   * Schema defaults are rejected. Complete handler results must include
   * every field, even when its schema is optional.
   */
  fields: Fields;
  /** Keys refer to fields. Omitted fields appear in "Other settings" below the layout. */
  layout?: readonly RegistrationGroup<NoInfer<keyof Fields & string>>[];
  /**
   * Authorize using the request context and read without mutations. Return all
   * effective values, applying server-owned defaults for settings not yet saved.
   * The helper validates the result and rejects missing or unknown fields.
   */
  read: (
    context: ServerContext,
  ) => SettingsValues<Fields> | Promise<SettingsValues<Fields>>;
  /**
   * Receives the supplied fields after schema validation. Authorize the request,
   * preserve omitted fields, validate cross-field constraints, and persist the
   * update atomically before returning all effective values. The helper validates
   * the result but does not serialize concurrent updates or provide storage.
   * Throw on failure to return an MCP tool error.
   */
  update: (
    set: Partial<SettingsValues<Fields>>,
    context: ServerContext,
  ) => SettingsValues<Fields> | Promise<SettingsValues<Fields>>;
}

export interface OpenAISettings {
  /**
   * Register before connecting the server. Derives both tools' input and output
   * schemas and server capabilities without calling the handlers. Schema and layout
   * definitions are captured at registration. Invalid definitions throw.
   *
   * For dynamic definitions, register ordinary MCP tools using
   * the exported settings capability and result schemas instead of this helper.
   */
  register<const Fields extends SettingsFields>(
    options: OpenAISettingsRegistration<Fields>,
  ): void;
}

/** Creates the facade exposed by `OpenAIExtensions.settings`; no tools are registered yet. */
export function createSettings(
  server: Pick<McpServer, "registerTool" | "server">,
): OpenAISettings {
  const registered = Symbol.for("@openai/mcp-extensions/settings/registered");
  return {
    register<const Fields extends SettingsFields>(
      options: OpenAISettingsRegistration<Fields>,
    ) {
      if (registered in server)
        throw new Error("Settings are already registered on this server.");
      if (server.server.transport)
        throw new Error("Register settings before connecting the server.");
      const readTool = NonBlankStringSchema.parse(
        options.readTool ?? "settings.read",
      );
      const updateTool = NonBlankStringSchema.parse(
        options.updateTool ?? "settings.update",
      );
      if (readTool === updateTool) {
        throw new Error(
          "Settings read and update tools must have different names.",
        );
      }
      // Each entry preserves its original Zod type; metadata changes only presentation.
      const shape = Object.fromEntries(
        Object.entries(options.fields).map(([name, field]) => {
          if (!(field.schema instanceof z4.$ZodType)) {
            throw new Error(`Setting ${name} requires a Zod schema.`);
          }
          const schema = z4.util.clone(field.schema);
          z4.globalRegistry.add(schema, {
            ...z4.globalRegistry.get(field.schema),
            title: field.title,
            description: field.description,
          });
          return [name, schema] as const;
        }),
      );
      const valuesSchema = z.strictObject(shape).required();
      const { schema, layout } = OpenAISettingsReadResultSchema.parse({
        schema: z4.toJSONSchema(valuesSchema),
        layout: options.layout,
        values: {},
      });
      for (const [name, property] of Object.entries(schema.properties)) {
        OpenAISettingsFieldPresentationSchema.parse(property);
        if (!nativeSettingsFieldSchema.safeParse(property).success) {
          throw new Error(
            `Unsupported native setting ${JSON.stringify(name)}: use a boolean, string, string enum, number, or integer field.`,
          );
        }
        if (
          typeof property === "object" &&
          property !== null &&
          "default" in property
        ) {
          throw new Error(
            "Settings defaults must be returned by the read handler, not declared in the schema.",
          );
        }
      }
      // Cross-field rules require complete settings and are checked by the update handler.
      const setSchema = z
        .strictObject(shape)
        .partial()
        .refine(
          (set) => Object.keys(set).length > 0,
          "Set at least one setting.",
        )
        .meta({ minProperties: 1 });
      const registeredReadTool = server.registerTool(
        readTool,
        {
          inputSchema: z.strictObject({}),
          // Use Core's JSON Schema processors for both Zod and Zod Mini fields.
          outputSchema: z4.toJSONSchema(
            OpenAISettingsReadResultSchema.safeExtend({ values: valuesSchema }),
          ),
          annotations: { readOnlyHint: true },
        },
        async (_args, context) => ({
          content: [],
          structuredContent: {
            schema,
            ...(layout === undefined ? {} : { layout }),
            values: z4.parse(valuesSchema, await options.read(context)),
          },
        }),
      );
      try {
        server.registerTool(
          updateTool,
          {
            inputSchema: z4.toJSONSchema(z.strictObject({ set: setSchema }), {
              io: "input",
            }),
            outputSchema: z4.toJSONSchema(
              OpenAISettingsUpdateResultSchema.extend({ values: valuesSchema }),
            ),
          },
          async ({ set }, context) => ({
            content: [],
            // The MCP SDK validated set against the partial form of this same schema.
            structuredContent: {
              values: z4.parse(
                valuesSchema,
                await options.update(
                  set as Partial<SettingsValues<Fields>>,
                  context,
                ),
              ),
            },
          }),
        );
        const capability: OpenAISettingsCapability = { readTool, updateTool };
        server.server.registerCapabilities({
          extensions: { [OPENAI_SETTINGS_CAPABILITY_KEY]: capability },
          experimental: { [OPENAI_SETTINGS_CAPABILITY_KEY]: capability },
        });
        Object.defineProperty(server, registered, { value: true });
      } catch (error) {
        registeredReadTool.remove();
        throw error;
      }
    },
  };
}
