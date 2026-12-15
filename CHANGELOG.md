# Changelog

<a name="030"></a>

## 0.3.0 — 2026-12-15

### Spec changes

- **[Annotations](docs/spec.md#annotations)** let users comment on elements and selected text.
- **[App-relative deep links](docs/spec.md#deep-links)** now open specific pages within a global entrypoint on Android through `openai/deepLink`.
- **[Navigation](docs/spec.md#deep-links)** on Desktop and web now uses `openai/notifications/navigate` when an app-relative link changes the URL. Host-context updates for these links are deprecated.
- **[Deep link entrypoints](docs/spec.md#deep-link-entrypoint)** now let MCP Apps open matching HTTP and HTTPS links in local Desktop threads. Sites can authorize apps through [domain verification](docs/spec.md#server-verification) to skip the approval prompt.

### SDK changes

- Added annotation types and `OpenAIExtensions.onNavigate` to the TypeScript SDK.
- TypeScript now requires Zod `^4.6.6` as a peer dependency.
- Mention search now accepts only MCP resource links. Register TypeScript search handlers before connecting.
- Removed quick actions, `preferredModelDisplayMode` and picture-in-picture (`pip`).
- Resource pickers replace file pickers. Use `OpenAIResourceFormField` in TypeScript and `resource_input` in Python.
- Form options now use `x-openai-thumbnail` instead of `x-openai-preview`. Use an HTTPS URL or a base64 image data URI.
- Renamed `createElicitInput` and `elicit_form` to `createElicitInputLegacy` and `elicit_form_legacy`. For MCP 2026-07-28 and later, use `requestFormInput` or `request_form_input`.
- Settings layouts now use `OpenAISettingsGroup` instead of `OpenAISettingsLayoutItem`. Set action titles on the referenced tool.

## 0.2.2 — 2026-12-10

### Spec changes

- **[Viewer approvals](docs/spec.md#file-extension-entrypoint)** on Desktop now let users allow a file viewer once or remember their choice.
- **[File selection](docs/spec.md#resource-selection)** in hosted app forms on Desktop now returns local file and folder URIs without uploading the files.
- **[Mobile support](docs/spec.md#platform-support)** now includes [settings tool actions](docs/spec.md#read-settings-tool), [named context groups](docs/spec.md#groups) and [resource links in app messages](docs/spec.md#uimessage-extensions) on iOS and Android.
- **[Fullscreen apps](docs/spec.md#occluding-rects)** can use `openai/occludingRects` on Desktop and web to keep controls clear of the floating composer.
- **[File viewer tabs](docs/spec.md#tab-label)** on Desktop now default to the filename.
- **[Tab labels](docs/spec.md#tab-label)** on Desktop and web now use the MCP App’s `document.title` and `<link rel="icon">` to override the default tab title and icon.
- **[Context attachments](docs/spec.md#uiupdate-model-context-extensions)** on Desktop and web now support `openai/description` below the title. Embedded resources also support `openai/title`.
- **[Sandbox permissions](docs/spec.md#extended-sandbox-permissions)** now let Desktop apps request access to the local network (`localNetwork`) and localhost (`loopbackNetwork`).
- **[Composer mentions](docs/spec.md#composer-at-mentions)** now support `searchHint` on the `openai/mentions` capability to describe what users can search for.
- **[Form groups](docs/spec.md#field-groups)** let apps split a form into steps with `x-openai-groups`.
- **[Form submit actions](docs/spec.md#accept-options)** let apps offer custom submit buttons with `x-openai-accept-options-property`.

### SDK changes

- Added `OpenAIExtensions.server_options()` to set up forms, mentions and settings in Python.
- Added `accept_options_field` for form submit buttons and `to_meta()` for tool and resource UI metadata in Python.
- Added [tool call logging](typescript/src/app/tool-call-logger.ts) to the TypeScript SDK.

## 0.2.1 — 2026-10-21

This update covers named context groups, mobile message drafts, and app mentions in the Work browser. It also clarifies numeric form answers and marks legacy aliases deprecated.

### Spec changes

- **Context groups:** Document `_meta["openai/group"]: { title: "Keycaps" }` on model-context content blocks, group and individual-item removal, and the default `Context` group.
- **Mobile messages:** Document iOS and Android support for active and new conversations with either `send` value.
- **Work browser mentions:** Document resource search from connected hosted apps through the existing `openai/mentions` capability.
- **Numeric forms:** Clarify that numeric fields return JSON numbers. Use string fields for exact large integers or decimal text. Desktop rejects integer input that would change during numeric conversion.
- **Form aliases:** Deprecate `x-openai-input.type: "file"` and `x-openai-preview` in favor of `"resource"` and `x-openai-thumbnail`.

### SDK changes

- **Python aliases:** Mark `file_input` and `FileUserOptions` deprecated. Use `resource_input` and `UserResourceOptions`.

## 0.2.0 — 2026-10-10

This release added editable chat drafts and forms that can continue across multiple exchanges. It also updated mention search and settings, migrated TypeScript server helpers to MCP SDK 2, and clarified SDK imports and replacements for older APIs.

### Spec changes

- **Editable chat drafts:** Added `_meta["openai/message"].send: false` support to `ui/message` for appending content to the active draft or opening an editable draft with `target: "new"` on desktop and the Work browser.
- **Mention search:** Added the server capability `openai/mentions: { searchTool: string }`. The search tool must set `annotations.readOnlyHint: true`. Deprecated `_meta["openai/extensions"]["mentions/search"]: {}`, which remains supported when the capability is absent.
- **Multi-round-trip forms:** Added forms requiring both client capabilities, `elicitation.form` and `extensions["openai/elicitation"].form`. The form schema goes in `_meta["openai/elicitation"].requestedSchema`, with `{ "type": "object", "properties": {} }` in the core `requestedSchema`. Added TypeScript's `requestFormInput` and Python's `request_form_input`, also available as `OpenAIExtensions.request_input`.
- **Settings buttons:** Made `title` optional, deprecated and ignored on `openai/settings` layout items with `kind: "tool"`. Set `title` on the referenced tool.

### SDK changes

- **Server SDK:** Migrated TypeScript server helpers to MCP SDK 2. Import `McpServer` from `@modelcontextprotocol/server`. Changed settings and mention handlers to receive `ServerContext` instead of `RequestHandlerExtra`.
- **Shared imports:** Exported shared TypeScript schemas and types from `@openai/mcp-extensions`. Existing `@openai/mcp-extensions/server` imports remain supported.
- **Legacy forms:** Added TypeScript's `OpenAIExtensions.elicitInputLegacy` and Python's `OpenAIExtensions.elicit_input_legacy`. Deprecated `elicitInput` and `elicit_input`, which remain supported as aliases. Changed both TypeScript methods to take `(context, params, options?)`.
- **App transport:** Removed `createAppTransport` and the `@openai/mcp-extensions/app/transport` import. Use `App` from `@modelcontextprotocol/ext-apps` with `OpenAIExtensions`.
- **Structured settings:** Removed settings entrypoints (`type: "settings"`) from both SDKs and removed Python's `OpenAISettingsEntrypoint`. Declare structured settings with `openai/settings`.
