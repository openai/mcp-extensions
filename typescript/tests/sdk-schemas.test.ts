import assert from "node:assert/strict";
import test from "node:test";
import {
  OpenAIDeepLinkEntrypointInputSchema,
  OpenAIUiToolMetadataSchema,
  OpenAIFormSchema,
  createOpenAIFormContentSchema,
  getResourcePath,
} from "../src/index.js";
import { requestedFormSchema } from "../src/shared/forms/schema.js";

test("completed forms check required fields and submit actions", () => {
  const form = {
    type: "object",
    properties: { mode: { type: "string", enum: ["", "always"] } },
    "x-openai-accept-options-property": "mode",
  };
  const parsed = requestedFormSchema.parse(form);
  assert.deepEqual(parsed, form);
  const answers = createOpenAIFormContentSchema(parsed);
  assert.deepEqual(answers.parse({ mode: "" }), { mode: "" });
  assert.deepEqual(answers.parse({}), {});
  assert.equal(
    requestedFormSchema.safeParse({ ...form, required: ["typo"] }).success,
    false,
  );
  for (const options of [
    { enum: ["once", "once"] },
    {
      oneOf: [
        { const: "once", title: "A" },
        { const: "once", title: "B" },
      ],
    },
  ]) {
    const properties = { mode: { type: "string", ...options } };
    assert.equal(
      requestedFormSchema.safeParse({ ...form, properties }).success,
      false,
    );
  }
});

test("URL entrypoints preserve patterns and the full clicked URL", () => {
  const metadata = {
    entrypoints: [
      { type: "deepLink", patterns: ["https://docs.example.com/doc/*"] },
    ],
  };
  assert.deepEqual(OpenAIUiToolMetadataSchema.parse(metadata), metadata);
  const input = { url: "https://docs.example.com/doc/42?view=full#notes" };
  assert.deepEqual(OpenAIDeepLinkEntrypointInputSchema.parse(input), input);
  assert.throws(() =>
    OpenAIDeepLinkEntrypointInputSchema.parse({ url: "/doc/42" }),
  );
});

test("global entrypoints reject quick actions", () => {
  const entry = { type: "global" };
  const metadata = { entrypoints: [entry] };
  assert.deepEqual(OpenAIUiToolMetadataSchema.parse(metadata), metadata);
  assert.throws(() =>
    OpenAIUiToolMetadataSchema.parse({
      entrypoints: [{ ...entry, quickAction: {} }],
    }),
  );
});

test("deep links require HTTP or HTTPS", () => {
  for (const pattern of ["ftp://example.com/*", "/doc/*"]) {
    assert.throws(() =>
      OpenAIUiToolMetadataSchema.parse({
        entrypoints: [{ type: "deepLink", patterns: [pattern] }],
      }),
    );
  }
});

test("resource pickers accept repeated URIs", () => {
  const option = { uri: "reports://annual", name: "Report" };
  const form = {
    type: "object",
    properties: {
      report: {
        type: "string",
        format: "uri",
        "x-openai-input": { type: "resource", options: [option, option] },
      },
    },
  };
  assert.deepEqual(OpenAIFormSchema.parse(form), form);
});

test("resource context tolerates unrelated metadata and rejects malformed paths", () => {
  assert.equal(getResourcePath(undefined), undefined);
  assert.equal(
    getResourcePath({
      future: true,
      "openai/resource": { path: "/workspace/drawing.stl", future: true },
    }),
    "/workspace/drawing.stl",
  );
  assert.throws(() => getResourcePath({ "openai/resource": { path: 1 } }));
});

test("form answers enforce required fields, constraints, and supplied resource choices", () => {
  const form = OpenAIFormSchema.parse({
    type: "object",
    required: ["name", "quantity", "source"],
    properties: {
      name: { type: "string", minLength: 1 },
      quantity: { type: "integer", minimum: 1 },
      grid: { type: "boolean", default: true },
      source: {
        type: "string",
        format: "uri",
        "x-openai-input": {
          type: "resource",
          options: [{ uri: "file:///drawing.stl", name: "Drawing" }],
        },
      },
    },
  });
  const schema = createOpenAIFormContentSchema(form);
  const answer = { name: "bolt", quantity: 2, source: "file:///drawing.stl" };
  assert.deepEqual(schema.parse(answer), answer);
  for (const invalid of [
    { ...answer, quantity: 0 },
    { ...answer, quantity: "2" },
    { ...answer, name: "" },
    { ...answer, source: "file:///other.stl" },
    { name: "bolt" },
  ]) {
    assert.equal(schema.safeParse(invalid).success, false);
  }
  const missing = schema.safeParse({});
  assert.equal(missing.success, false);
  if (!missing.success)
    assert.ok(missing.error.issues.some((issue) => issue.path[0] === "name"));
});

test("form schemas remain composable", () => {
  const form = OpenAIFormSchema.pick({ type: true, properties: true });
  const input = { type: "object", properties: {} };
  assert.deepEqual(form.parse(input), input);
});

test("forms reject removed aliases and insecure thumbnails", () => {
  for (const field of [
    {
      type: "string",
      format: "uri",
      "x-openai-input": { type: "file", options: [] },
    },
    {
      type: "string",
      oneOf: [
        {
          const: "a",
          title: "A",
          "x-openai-preview": { src: "https://example.com/a" },
        },
      ],
    },
    {
      type: "string",
      oneOf: [
        {
          const: "a",
          title: "A",
          "x-openai-thumbnail": { src: "http://example.com/a" },
        },
      ],
    },
  ]) {
    assert.throws(() =>
      OpenAIFormSchema.parse({ type: "object", properties: { field } }),
    );
  }
});

test("form suggestions allow free input and resource selection modes remain distinct", () => {
  const suggested = OpenAIFormSchema.parse({
    type: "object",
    properties: {
      name: {
        type: "string",
        "x-openai-suggestions": [{ const: "bolt", title: "Bolt" }],
      },
      tags: { type: "array", items: { type: "string" } },
    },
  });
  assert.deepEqual(
    createOpenAIFormContentSchema(suggested).parse({
      name: "nut",
      tags: ["hardware", "metal"],
    }),
    { name: "nut", tags: ["hardware", "metal"] },
  );
  for (const extra of [{ userOptions: {} }, { selection: "implicit" }]) {
    const form = OpenAIFormSchema.parse({
      type: "object",
      properties: {
        source: {
          type: "array",
          items: { type: "string", format: "uri" },
          "x-openai-input": { type: "resource", options: [], ...extra },
        },
      },
    });
    assert.deepEqual(
      createOpenAIFormContentSchema(form).parse({
        source: ["file:///uploaded.stl"],
      }),
      { source: ["file:///uploaded.stl"] },
    );
  }
  assert.equal(
    OpenAIFormSchema.safeParse({
      type: "object",
      properties: {
        source: {
          type: "array",
          items: { type: "string", format: "uri" },
          default: ["file:///drawing.stl"],
          "x-openai-input": {
            type: "resource",
            options: [],
            selection: "implicit",
          },
        },
      },
    }).success,
    false,
  );
});
