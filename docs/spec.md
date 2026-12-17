# OpenAI MCP Extensions Specification

This spec reflects each client’s latest release. Deprecated APIs remain supported. New APIs may require an update.

- [TypeScript SDK](../typescript/README.md) (MCP Servers and MCP Apps)
- [Python SDK](../python/README.md) (MCP Servers only)

`MCP.<Type>` refers to the corresponding type in the [MCP schema reference](https://modelcontextprotocol.io/specification/2026-07-28/schema).

## Platform Support

| Feature                                                       | Desktop                             | Web                                    | iOS                                            | Android                                        |
| ------------------------------------------------------------- | ----------------------------------- | -------------------------------------- | ---------------------------------------------- | ---------------------------------------------- |
| [Tab label](#tab-label)                                       | Supported                           | Supported                              | Not supported                                  | Not supported                                  |
| [Global entrypoint](#global-entrypoint)                       | Supported                           | Supported                              | Supported                                      | Supported                                      |
| [Thread entrypoint](#thread-entrypoint)                       | Supported                           | Supported                              | Supported                                      | Supported                                      |
| [Deep link entrypoint](#deep-link-entrypoint)                 | [Supported*](#deep-link-entrypoint) | Not supported                          | Not supported                                  | Not supported                                  |
| [File entrypoint](#file-extension-entrypoint)                 | Supported                           | Not supported                          | Not supported                                  | Not supported                                  |
| [File resources](#resource-apis)                              | Supported                           | Not supported                          | Not supported                                  | Not supported                                  |
| [Structured settings](#structured-settings)                   | Supported                           | Supported                              | Supported                                      | Supported                                      |
| [Extended sandbox permissions](#extended-sandbox-permissions) | Supported                           | Not supported                          | Not supported                                  | Not supported                                  |
| [Resource display modes](#display-modes)                      | Supported                           | Supported                              | Supported                                      | Supported                                      |
| [Occluding rects](#occluding-rects)                           | Supported                           | Supported                              | Not supported                                  | Not supported                                  |
| [Extended model context](#uiupdate-model-context-extensions)  | Supported                           | Supported                              | [Supported*](#content-presentation)            | [Supported*](#content-presentation)            |
| [WebMCP](#webmcp)                                             | Supported                           | Not supported                          | Not supported                                  | Not supported                                  |
| [Extended message sending](#uimessage-extensions)             | Supported                           | Supported                              | [Supported*](#prompt-target-and-send-behavior) | [Supported*](#prompt-target-and-send-behavior) |
| [Annotations](#annotations)                                   | Supported                           | Not supported                          | Not supported                                  | Not supported                                  |
| [File opening](#opening-local-files)                          | Supported                           | Not supported                          | Not supported                                  | Not supported                                  |
| [Composer at-mentions](#composer-at-mentions)                 | Supported                           | Supported                              | [Supported*](#search-tool)                     | [Supported*](#search-tool)                     |
| [Extended forms](#openai-form-elicitation)                    | Supported                           | [Supported*](#openai-form-elicitation) | Not supported                                  | Not supported                                  |

## Server Capabilities

Servers advertise named capabilities at these locations:

| MCP Protocol version    | Result            | Capability location                                                   |
| ----------------------- | ----------------- | --------------------------------------------------------------------- |
| `2026-07-28` or newer   | `server/discover` | `capabilities["extensions"]`                                          |
| `2025-11-25` or earlier | `initialize`      | `capabilities["extensions"]` or legacy `capabilities["experimental"]` |

## MCP App Label

A label pairs a title with an icon to visually identify an MCP App throughout ChatGPT.

### Title

ChatGPT uses the [MCP tool display name](https://modelcontextprotocol.io/specification/latest/schema#tool) for the title.

### Icon

ChatGPT uses the first available icon in this order.

1. Tool icon
   - The tool’s `tools/list` entry supplies its `icons`.
2. Server icon
   - For local servers, the icon comes from MCP server metadata ([current protocol](https://modelcontextprotocol.io/specification/2026-07-28/schema#resultmetaobject), [legacy protocol](https://modelcontextprotocol.io/specification/2025-11-25/schema#initializeresult)).
   - For hosted apps, the icon is the registered app logo.
3. Generic fallback

### Tab Label

On Desktop and Web, each MCP App instance can customize its tab label.

- A nonempty `document.title` overrides the [tool title](#title) or, for Desktop file tabs, the filename.
- A favicon (`<link rel="icon">`) overrides the [default icon](#icon).

## MCP App Entrypoints

Normally, [MCP Apps](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/draft/apps.mdx) can only be invoked via the model. However, it may be convenient to allow users to open your MCP App via static entrypoints.

MCP Apps can define these entrypoint types:

- [Global](#global-entrypoint): Available in the primary sidebar navigation.
- [Thread](#thread-entrypoint): Available as a content tab within a thread.
- [Deep link](#deep-link-entrypoint): Opens matching HTTP or HTTPS links in the app.
- [File](#file-extension-entrypoint): File extension handler to render matching files referenced from any part of any thread.

Entrypoints are registered by adding one or more entries to `_meta["openai/ui"]["entrypoints"]`, as defined below.

### Behavior Details

- `_meta["ui"]["visibility"]` normally controls model versus user visibility. This field is ignored when an MCP App is invoked as an entrypoint.

### Global Entrypoint

Global entrypoints expose apps that users can open fullscreen from global navigation.

![Global CAD Parts Library](resources/01-global-library.png)

The server MUST accept `{}` as the tool arguments when the entrypoint opens.

#### Behavior Details

- On Desktop, requests that target the current thread, such as `ui/update-model-context` and `ui/message`, use the global entrypoint’s thread.

#### Schema

```ts
interface GlobalEntrypoint {
  type: "global";
}
```

#### Examples

`tools/list` response item:

```json
{
  "name": "cad.browse",
  "inputSchema": {
    "type": "object"
  },
  "_meta": {
    "ui": {
      "resourceUri": "ui://bits-and-bolts/global-v35",
      "visibility": ["app"]
    },
    "openai/ui": {
      "entrypoints": [
        {
          "type": "global"
        }
      ]
    }
  }
}
```

#### Deep Links

App-relative deep links open a page within a global entrypoint. For ordinary website links, see [Deep Link Entrypoint](#deep-link-entrypoint).

##### Behavior Details

- Desktop uses the `codex` URI scheme. iOS and Android use `chatgpt`.
- URI format:
  - `{scheme}://plugins/{pluginId}@{marketplace}/app/{toolName}?path={encodedAppRelativePath}`
    - `pluginId`
      - MUST be percent-encoded.
      - Can be found via the public ChatGPT plugin URL (`https://chatgpt.com/plugins/{pluginId}`).
    - `marketplace`
      - A custom `marketplace.json` `name`.
      - `@{marketplace}` MUST be omitted for plugins published directly to ChatGPT.
    - `toolName`
      - MUST be percent-encoded as a single path segment.
    - `encodedAppRelativePath`
      - The complete app-relative URL, including any query string, MUST be percent-encoded as the `path` query value.
      - The decoded app-relative URL MUST begin with `/` and MUST NOT contain a fragment.
      - If `path` is omitted, the app-relative URL defaults to `/`.
- The opening URL is available in `hostContext["openai/deepLink"].url` during initialization.
- On Desktop and web, links that change the open app’s URL send `openai/notifications/navigate` with the app-relative URL in `params.url`.
- On iOS and Android, subsequent links update `openai/deepLink` through `ui/notifications/host-context-changed`.

> **Deprecated:** Desktop and web also send host-context updates for compatibility. Apps that handle both events can navigate twice for the same link.

Web link format:

```text
https://chatgpt.com/plugins/<plugin-id>/app/<tool-name>?path=<encoded-app-relative-url>
```

##### Schema

```ts
interface DeepLinkHostState {
  /** App-relative URL, including any query. */
  url: string;
}
```

##### Examples

This link opens the sculpted dial in Bits & Bolts.

```text
codex://plugins/bits-and-bolts/app/cad.browse?path=%2Fparts%2Fpart_agent_dial
```

MCP App `initialize` result:

```json
{
  "jsonrpc": "2.0",
  "id": 0,
  "result": {
    "protocolVersion": "2026-01-26",
    "hostInfo": { "name": "example-host", "version": "1.0.0" },
    "hostCapabilities": {},
    "hostContext": {
      "openai/deepLink": {
        "url": "/parts/part_agent_dial"
      }
    }
  }
}
```

A second link opens the joystick cap in the same app on Desktop or web.

```text
codex://plugins/bits-and-bolts/app/cad.browse?path=%2Fparts%2Fpart_joystick
```

```json
{
  "jsonrpc": "2.0",
  "method": "openai/notifications/navigate",
  "params": { "url": "/parts/part_joystick" }
}
```

### Thread Entrypoint

Thread entrypoints let users manually open an MCP App as a new content tab within a thread.

![CAD Parts Tray in a thread side panel](resources/02-thread-tray.png)

#### Behavior Details

- The server receives `{}` as the tool arguments when the entrypoint opens.
- Every thread will have a different instance of the entrypoint.

#### Schema

```ts
interface ThreadEntrypoint {
  type: "thread";
}
```

#### Examples

`tools/list` response item:

```json
{
  "name": "cad.tray",
  "inputSchema": {
    "type": "object",
    "properties": {}
  },
  "_meta": {
    "ui": {
      "resourceUri": "ui://bits-and-bolts/tray"
    },
    "openai/ui": {
      "entrypoints": [
        {
          "type": "thread"
        }
      ]
    }
  }
}
```

### Deep Link Entrypoint

On Desktop, a `deepLink` entrypoint opens matching HTTP or HTTPS links clicked in local threads. The host passes the full URL to the tool, including the query and fragment.

![A joystick cap link in chat opens the part in a Bits & Bolts tab](resources/deep-link-entrypoint.png)

Each [URL pattern](https://urlpattern.spec.whatwg.org/) MUST use HTTP or HTTPS with a fully qualified hostname, optionally prefixed by `*.`. Desktop ignores IP addresses, `localhost` and other hostname wildcards. Tools on the same server SHOULD avoid overlapping patterns. The tool MUST accept `DeepLinkInput`.

#### Server Verification

A site can authorize an app to open matching links without a prompt. Desktop reads `/.well-known/openai-deep-link-association.json` over HTTPS from the pattern’s hostname, omitting the leading `*.` for wildcard patterns.

For example, `https://*.example.com/doc/*` uses `https://example.com/.well-known/openai-deep-link-association.json`.

```json
{
  "targets": [
    { "mcpUrl": "https://mcp.example.com/acme/mcp" },
    { "appId": "asdk_app_0123456789abcdef0123456789abcdef" }
  ]
}
```

Each target identifies a hosted connector by `appId` or a direct HTTP server by `mcpUrl`.

`mcpUrl` MUST contain only the server’s origin and an optional case-sensitive path. An origin alone matches every endpoint on that origin. A path ending in `/` matches a prefix. Other paths match exactly. Hosts without access to the endpoint path can verify only origin-wide targets.

#### Behavior Details

Desktop checks matching entrypoints in this order. **Allow once** applies to the current link. **Always allow** saves the viewer for future links from that origin.

```mermaid
flowchart TD
    M{Any matching entrypoints?}
    M -->|No| D[Open the link normally]
    M -->|Yes| A{Saved viewer matches?}
    A -->|Yes| T{Matching open tab?}
    A -->|No| B{Site-verified match?}
    B -->|Yes, use the first| T
    B -->|No| C[Ask to open the first matching app]
    C -->|Decline| D
    C -->|Allow| F[Open a new tab]
    T -->|No| F
    T -->|Yes| E[Reuse the most recently focused match]
```

#### Schema

```ts
interface DeepLinkEntrypoint {
  type: "deepLink";
  patterns: string[];
}

interface DeepLinkInput {
  url: string;
}
```

#### Examples

`tools/list` response item

```json
{
  "name": "docs.open",
  "inputSchema": {
    "type": "object",
    "properties": { "url": { "type": "string" } },
    "required": ["url"]
  },
  "_meta": {
    "ui": { "resourceUri": "ui://docs/viewer" },
    "openai/ui": {
      "entrypoints": [
        { "type": "deepLink", "patterns": ["https://docs.example.com/doc/*"] }
      ]
    }
  }
}
```

Clicking a matching link produces this request.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "docs.open",
    "arguments": { "url": "https://docs.example.com/doc/42?view=full#notes" }
  }
}
```

#### Tab Reuse

Desktop checks the selected tool’s open tabs in the current conversation. Each tab can replace its preferred URL patterns with `openai/deepLink/setReusePatterns`. An empty array clears them.

For example, the tab that opened document 42 asks to handle links to that document.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "openai/deepLink/setReusePatterns",
  "params": { "preferred": ["https://docs.example.com/doc/42"] }
}
```

The user clicks a link to the comments on document 42. If the user chose **Always allow** or the site verified the app, Desktop focuses the tab and sends it the full URL.

```json
{
  "jsonrpc": "2.0",
  "method": "openai/notifications/deepLink",
  "params": { "url": "https://docs.example.com/doc/42?view=full#comments" }
}
```

A link to document 43 matches the app’s `/doc/*` entrypoint but misses this tab’s pattern. If no other tab matches, Desktop calls `docs.open` to open a new tab.

### File Extension Entrypoint

File extension entrypoints let MCP Apps advertise support for file types (for example, `.ipynb` or `.stl`) and provide a custom viewer in place of the default file viewer.

When users open a file manually on Desktop, **Allow once** applies to the current tab. **Always allow** saves the viewer for that file type on the current host. App-initiated requests still require approval before sharing a file with a plugin.

File extension entrypoints use extended MCP Resource APIs for reading, subscribing to, and updating the files that invoked them.

![STL file opened in a CAD file extension handler](resources/03-file-viewer.png)

Servers MUST use the file-extension form (a string that starts with ".") of HTML's [`accept` attribute](https://html.spec.whatwg.org/multipage/input.html#attr-input-accept) for each value in `extensions`.

#### Capability Advertisement

MCP App `initialize` result:

```json
{
  "jsonrpc": "2.0",
  "id": 0,
  "result": {
    "protocolVersion": "2026-01-26",
    "hostInfo": { "name": "example-host", "version": "1.0.0" },
    "hostCapabilities": { "experimental": { "openai/resource": {} } },
    "hostContext": {}
  }
}
```

#### Behavior Details

- The MCP Server tool receives `FileInput` as its arguments when the entrypoint opens.
  - `resourceUri`
    - Opaque URI that WILL NOT directly map to a filesystem path.
    - Standard [MCP resource methods](https://modelcontextprotocol.io/specification/2026-07-28/server/resources) such as `resources/read` and `resources/subscribe` work. However, they will be intercepted and handled by ChatGPT instead of the MCP Server.
- The MCP App receives `ui/notifications/tool-input` with the same `FileInput` arguments.

#### Schema

```ts
interface FileEntrypoint {
  type: "file";
  extensions: string[];
}

interface FileInput {
  file: {
    /** Non-empty name of the opened file. Includes the extension but not the path. */
    name: string;
    /** Non-blank opaque URI for access through the host. */
    resourceUri: string;
  };
}
```

#### Examples

`tools/list` response item:

```json
{
  "name": "cad.open",
  "inputSchema": {
    "type": "object",
    "properties": {
      "file": {
        "type": "object",
        "properties": {
          "name": {
            "type": "string"
          },
          "resourceUri": {
            "type": "string"
          }
        },
        "required": ["name", "resourceUri"]
      }
    },
    "required": ["file"]
  },
  "_meta": {
    "ui": {
      "resourceUri": "ui://bits-and-bolts/viewer"
    },
    "openai/ui": {
      "entrypoints": [
        {
          "type": "file",
          "extensions": [".stl", ".step"]
        }
      ]
    }
  }
}
```

Notification:

```json
{
  "jsonrpc": "2.0",
  "method": "ui/notifications/tool-input",
  "params": {
    "arguments": {
      "file": {
        "name": "hex-bolt.stl",
        "resourceUri": "host-resource://hex-bolt"
      }
    }
  }
}
```

<a id="filesystem-access"></a>

#### Resource APIs

By default, use the standard [MCP resource APIs](https://modelcontextprotocol.io/specification/2026-07-28/server/resources) to read the opened file in your MCP App, and [`openai/resources/write`](#resource-writes) to write it. Desktop intercepts and handles all resource requests for the file's opaque `resourceUri`.

```mermaid
sequenceDiagram
  autonumber
  participant App as MCP App
  participant Host as Desktop

  App->>Host: Resource request (file.resourceUri)
  Host->>Host: Intercept and handle
  Host-->>App: Result or resource update
```

#### Tool Calls

For more advanced filesystem usage, such as reading relative files or parsing very large files that can't be transferred via a single MCP resource request, use dedicated tools handled by a local MCP Server.

ChatGPT intercepts every tool call from a file extension MCP App to its local MCP Server and sets `_meta["openai/resource"]["path"]` to the absolute filesystem path of the file open in that viewer. This metadata is provided by ChatGPT from the file viewer's context.

```mermaid
sequenceDiagram
  autonumber
  participant App as MCP App
  participant Host as Desktop
  participant Server as Local MCP Server

  App->>Host: tools/call
  Host->>Host: Intercept and add file path
  Host->>Server: tools/call + _meta["openai/resource"]["path"]
  Server-->>Host: Tool result
  Host-->>App: Tool result
```

#### `resources/read` Representation

By default, MCP Servers determine whether the right [representation](https://modelcontextprotocol.io/specification/2026-07-28/server/resources#resource-contents) for a resource is text or a base64-encoded blob. However, a `resources/read` call for a file extension entrypoint is handled by ChatGPT, which cannot infer what the correct representation should be. To specify the ideal representation, set `_meta["openai/resource"]["representation"]` to either `"text"` or `"blob"`.

If the representation is unspecified, an MCP App SHOULD be able to handle either text or blob results.

If a representation is requested from a URI other than the one that represents the file extension entrypoint, it is up to the MCP Server to respect the representation request.

##### Examples

Request:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "resources/read",
  "params": {
    "uri": "host-resource://hex-bolt",
    "_meta": { "openai/resource": { "representation": "text" } }
  }
}
```

#### Resource Subscriptions

MCP Apps receive change notifications through `notifications/resources/updated`.

MCP Apps MAY subscribe to changes to their `resourceUri` with `resources/subscribe` and stop receiving updates with `resources/unsubscribe`.

#### Resource Writes

The MCP protocol normally only allows you to read resources and subscribe to changes to them. File extension entrypoints support updating the resource to enable rich editor experiences within ChatGPT via an `openai/resources/write` method.

MCP Apps MAY call `openai/resources/write` only with the `file["resourceUri"]` supplied to them by a file extension entrypoint.

MCP Apps MAY NOT call `openai/resources/write` if `writable` was not set to true when reading the file.

##### Behavior Details

- MCP Apps MAY receive `_meta["openai/resource"]` on a content item in a `resources/read` result for a file opened via a file extension entrypoint.
- If `ifMatch` is provided, the resource will only be updated if the ETag provided matches the latest value.

##### Schema

```ts
/** `resources/read` `_meta["openai/resource"]` for a file extension entrypoint URI. */
interface ResourceMetadata {
  /** A hint as to whether the host supports writes. Defaults to false. */
  writable?: boolean;
  /** Opaque version token for the returned contents. */
  etag?: string;
}

/** `openai/resources/write` params. */
type ResourceWriteParams = {
  /** Non-blank host-provided URI of the opened resource. */
  uri: string;
  /** Non-empty ETag to match. Omit to write without a version check. */
  ifMatch?: string;
} & (
  | { text: string }
  | {
      /** Base64-encoded replacement contents. */
      blob: string;
    }
);

/** `openai/resources/write` result. */
type ResourceWriteResult =
  | {
      outcome: "saved";
      /** ETag of the saved version. */
      etag: string;
    }
  | {
      outcome: "conflict";
      /** Not saved. ETag of the current version. */
      etag: string;
    }
  | {
      outcome: "too-large";
      /** Not saved. Size limit exceeded by UTF-8 text or base64-decoded blob bytes. */
      maxBytes: number;
    };
```

##### Examples

`resources/read` response:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "contents": [
      {
        "uri": "host-resource://hex-bolt",
        "text": "solid hex-bolt\nendsolid hex-bolt\n",
        "_meta": {
          "openai/resource": { "etag": "version-1", "writable": true }
        }
      }
    ]
  }
}
```

Request:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "openai/resources/write",
  "params": {
    "uri": "host-resource://hex-bolt",
    "text": "solid edited-hex-bolt\nendsolid edited-hex-bolt\n",
    "ifMatch": "version-1"
  }
}
```

Response:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": { "outcome": "saved", "etag": "version-2" }
}
```

## Structured Settings

Structured settings let MCP Apps contribute settings to the plugin details page within ChatGPT. ChatGPT will render the settings with native controls that match the look and feel of ChatGPT on the current platform.

![Structured settings on the Bits & Bolts plugin page](resources/07-settings-entrypoint.png)

MCP Servers are responsible for persisting settings.

### Capability Advertisement

Servers advertise `openai/settings` through [server capabilities](#server-capabilities).

`initialize` result (MCP `2025-11-25`):

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "protocolVersion": "2025-11-25",
    "serverInfo": {
      "name": "bits-and-bolts",
      "version": "1.0.0"
    },
    "capabilities": {
      "tools": {},
      "experimental": {
        "openai/settings": {
          "readTool": "settings.read",
          "updateTool": "settings.update"
        }
      }
    }
  }
}
```

`server/discover` result:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "complete",
    "supportedVersions": ["2026-07-28"],
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "bits-and-bolts",
        "version": "1.0.0"
      }
    },
    "capabilities": {
      "tools": {},
      "extensions": {
        "openai/settings": {
          "readTool": "settings.read",
          "updateTool": "settings.update"
        }
      }
    }
  }
}
```

### Schema

```ts
/** capabilities["extensions"]["openai/settings"] */
interface SettingsCapability {
  /** Non-blank name of the read settings tool. */
  readTool: string;
  /** Non-blank name of the update settings tool. */
  updateTool: string;
}
```

### Read Settings Tool

ChatGPT calls `readTool` to get the settings schema, values, and layout.

Servers MUST accept `{}` for the read tool, and calls to it must be read-only. Servers MUST declare an `outputSchema` describing `SettingsReadResult`.

#### Behavior Details

- Fields omitted from `layout` appear in an "Other settings" group after the listed groups.
- Each tool action button displays the [tool title](#title). On Desktop and web, the selected account must be able to run the tool without additional input.
- Selecting a regular tool shows its response text. Selecting an MCP App tool opens the app.

#### Schema

```ts
interface SettingsReadResult {
  schema: {
    type: "object";
    properties: Record<string, SettingSchema>;
    /** Required property names. All properties still need an effective value in `values`. */
    required?: string[];
  };
  /** Current or default values for every schema property. */
  values: Record<string, unknown>;
  /** Groups appear in array order. */
  layout?: SettingsGroup[];
}

type SettingSchema = {
  title: string;
  description?: string;
} & (
  | { type: "boolean" }
  | {
      type: "string";
      enum?: string[];
      /** Minimum string length. Nonnegative integer. */
      minLength?: number;
      /** Maximum string length. Nonnegative integer. */
      maxLength?: number;
      /** Regular expression that the value must match. */
      pattern?: string;
    }
  | {
      type: "number" | "integer";
      /** Inclusive lower bound. */
      minimum?: number;
      /** Inclusive upper bound. */
      maximum?: number;
      /** Positive number whose multiples are valid values. */
      multipleOf?: number;
    }
);

interface SettingsGroup {
  kind: "group";
  title: string;
  items: (
    | { kind: "property"; property: string }
    | {
        kind: "tool";
        /** Same-server tool accepting {}. */
        tool: string;
        description?: string;
      }
  )[];
}
```

#### Examples

Tool definition:

```json
{
  "name": "settings.read",
  "inputSchema": { "type": "object", "additionalProperties": false },
  "annotations": { "readOnlyHint": true },
  "outputSchema": {
    "type": "object",
    "properties": {
      "schema": { "type": "object" },
      "values": { "type": "object" },
      "layout": { "type": "array", "items": { "type": "object" } }
    },
    "required": ["schema", "values"]
  }
}
```

Response:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [],
    "structuredContent": {
      "schema": {
        "type": "object",
        "properties": {
          "units": {
            "type": "string",
            "title": "Measurement units",
            "enum": ["mm", "in"]
          },
          "showGrid": {
            "type": "boolean",
            "title": "Show grid"
          }
        }
      },
      "values": {
        "units": "in",
        "showGrid": false
      },
      "layout": [
        {
          "kind": "group",
          "title": "Display",
          "items": [
            {
              "kind": "property",
              "property": "units"
            },
            {
              "kind": "tool",
              "tool": "cad.library"
            }
          ]
        }
      ]
    }
  }
}
```

### Update Settings

The server receives updated settings values through the tool named by `updateTool` in the settings capability.

#### Behavior Details

- ChatGPT will only call `updateTool` with the settings properties that have changed.

#### Schema

```ts
interface SettingsUpdateArguments {
  set: Record<string, string | number | boolean>;
}
```

#### Examples

Tool definition:

```json
{
  "name": "settings.update",
  "inputSchema": {
    "type": "object",
    "properties": {
      "set": {
        "type": "object",
        "properties": {
          "units": { "type": "string", "enum": ["mm", "in"] },
          "showGrid": { "type": "boolean" }
        },
        "minProperties": 1,
        "additionalProperties": false
      }
    },
    "required": ["set"],
    "additionalProperties": false
  },
  "outputSchema": {
    "type": "object",
    "properties": { "values": { "type": "object" } },
    "required": ["values"]
  }
}
```

Request:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "settings.update",
    "arguments": {
      "set": {
        "showGrid": true
      }
    }
  }
}
```

`tools/call` response retaining `units`:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [],
    "structuredContent": {
      "values": {
        "units": "in",
        "showGrid": true
      }
    }
  }
}
```

## Extended Sandbox Permissions

Standard [MCP Apps permissions](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/draft/apps.mdx) such as `camera`, `microphone`, `geolocation` and `clipboardWrite` belong under `_meta.ui.permissions`.

![Desktop asks whether Bits & Bolts can use the microphone](resources/microphone-permission.png)

Desktop defines two additional permissions under `_meta["openai/ui"].permissions`.

- [`localNetwork`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/local-network)
- [`loopbackNetwork`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/loopback-network)

### Behavior Details

- On Desktop, users can change permissions under **Device access** on the plugin’s detail page.

### Examples

`resources/read` content item with `loopbackNetwork` and a matching `connectDomains` entry:

```json
{
  "uri": "ui://example/app",
  "mimeType": "text/html;profile=mcp-app",
  "text": "<!doctype html><html>...</html>",
  "_meta": {
    "ui": {
      "csp": {
        "connectDomains": ["http://localhost:3000"]
      }
    },
    "openai/ui": {
      "permissions": {
        "loopbackNetwork": {}
      }
    }
  }
}
```

## Display Modes

The MCP Apps specification defines [display modes](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/draft/apps.mdx#display-modes) to specify where MCP Apps can be rendered. However, [`appCapabilities.availableDisplayModes`](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/draft/apps.mdx#declaring-support) is available only after app initialization, which can take time. ChatGPT also recognizes `_meta["openai/ui"].availableDisplayModes` on the UI resource content item so it can choose a supported mode immediately.

![Bits & Bolts in inline and fullscreen display modes](resources/11-display-modes.png)

### Schema

```ts
type ChatGPTUIDisplayMode = "inline" | "fullscreen";

/** UI resource content item's `_meta["openai/ui"]`. */
interface DisplayModes {
  /** Display modes the app supports. */
  availableDisplayModes?: ChatGPTUIDisplayMode[];
  /** Preferred initial display mode. */
  preferredDisplayMode?: ChatGPTUIDisplayMode;
}
```

### Behavior Details

- ChatGPT supports `inline` and `fullscreen`, but not `pip`.
- When the model invokes an MCP App, ChatGPT considers `preferredDisplayMode` when choosing the initial display mode.
- If `availableDisplayModes` is omitted from `_meta["openai/ui"]`, ChatGPT assumes the app supports all ChatGPT display modes.
- If `availableDisplayModes` includes both `inline` and `fullscreen`, ChatGPT defaults to `fullscreen` unless `preferredDisplayMode` specifies otherwise.
- If `_meta["openai/ui"]` is omitted entirely, ChatGPT preserves legacy behavior and defaults to `inline`.
- ChatGPT uses `fullscreen` for all entrypoints.

### Examples

`resources/read` content item that opens fullscreen by default:

```json
{
  "uri": "ui://bits-and-bolts/library",
  "mimeType": "text/html;profile=mcp-app",
  "text": "<!doctype html><html>...</html>",
  "_meta": {
    "openai/ui": {
      "availableDisplayModes": ["inline", "fullscreen"]
    }
  }
}
```

## Occluding Rects

MCP Apps can use `hostContext["openai/occludingRects"]` to keep controls clear of the floating composer. Each rectangle uses CSS pixels relative to the top-left of the app viewport.

```json
{
  "openai/occludingRects": [{ "x": 120, "y": 520, "width": 640, "height": 96 }]
}
```

The host sends updated bounds through `ui/notifications/host-context-changed` after the composer finishes moving or resizing. The array is empty outside fullscreen or when nothing overlaps. Older hosts may omit the field.

## `ui/update-model-context` Extensions

This extension clarifies and extends the behavior of `ui/update-model-context`.

![Selected parts grouped in the composer with part details, a snapshot, a resource link and a comment](resources/08-model-context-attachments.png)

### Capability Advertisement

MCP App `initialize` result:

```json
{
  "jsonrpc": "2.0",
  "id": 0,
  "result": {
    "protocolVersion": "2026-01-26",
    "hostInfo": { "name": "example-host", "version": "1.0.0" },
    "hostCapabilities": {
      "experimental": { "openai/modelContext": {} },
      "updateModelContext": {
        "text": {},
        "image": {},
        "resourceLink": {},
        "resource": {},
        "structuredContent": {}
      }
    },
    "hostContext": {}
  }
}
```

### Behavior Details

- Each group appears in one popover. Users can remove the group or an individual block.
- Content block `_meta` is excluded from model input.
- `ui/update-model-context` is idempotent. Each call replaces the model context previously supplied by the same MCP App instance.

### Groups

Group metadata labels related content blocks.

```ts
type ModelContextGroup = {
  /** Title shared by related content blocks. */
  title: string;
};
```

MCP Apps MAY set `_meta["openai/group"]` to a `ModelContextGroup` object on any content block in `ui/update-model-context`. The group title MUST be a non-empty string.

#### Behavior Details

- Content blocks without a usable group title use the "Context" group.

#### Examples

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "ui/update-model-context",
  "params": {
    "content": [
      {
        "type": "text",
        "text": "Selected: Bug keycap (1U)",
        "_meta": { "openai/group": { "title": "Keycaps" } }
      },
      {
        "type": "text",
        "text": "Selected: OpenAI keycap (1U)",
        "_meta": { "openai/group": { "title": "Keycaps" } }
      },
      {
        "type": "text",
        "text": "Selected: Codex Micro joystick cap",
        "_meta": { "openai/group": { "title": "Controls" } }
      }
    ]
  }
}
```

### Context Changed Notifications

Context change notifications provide updates from the host when model context changes, such as when a user removes an attachment.

#### Behavior Details

- MCP Apps receive their attached context in `hostContext["openai/modelContext"]` on initialization or remount.

#### Schema

```ts
type ModelContextHostState = {
  /** Non-empty ID, renewed any time content or structuredContent changes. */
  updateId: string;
  content?: MCP.ContentBlock[];
  structuredContent?: Record<string, unknown>;
} | null;
```

#### Examples

Request:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "ui/update-model-context",
  "params": {
    "content": [{ "type": "text", "text": "Selected: M6 hex bolt" }]
  }
}
```

Response:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "_meta": {
      "openai/modelContext": {
        "updateId": "update-1"
      }
    }
  }
}
```

Notification (context cleared):

```json
{
  "jsonrpc": "2.0",
  "method": "ui/notifications/host-context-changed",
  "params": {
    "openai/modelContext": null
  }
}
```

<a id="titles-1"></a>

### Content presentation

Apps can optionally provide a human-readable title or description alongside the raw content.

On `text`, `image`, and embedded `resource` blocks, the title and description are optional, non-empty strings in the block’s `_meta`.

- `openai/title` labels the attachment and provides alt text for images.
- iOS and Android don’t currently show `openai/description`.

Bits & Bolts part attachment

```json
{
  "type": "resource",
  "_meta": {
    "openai/title": "M6 hex bolt",
    "openai/description": "20 mm long"
  },
  "resource": {
    "uri": "cad://parts/hex-bolt",
    "mimeType": "application/json",
    "text": "{\"thread\":\"M6\",\"lengthMm\":20}"
  }
}
```

### Thumbnails

Thumbnails give text attachments a visual representation of their context.

MCP Apps MAY set `_meta["openai/thumbnail"]` to an `MCP.Icon` on `text` content blocks in `ui/update-model-context`.

#### Examples

Text block in `ui/update-model-context` with a thumbnail:

```json
{
  "type": "text",
  "text": "Selected: agent dial",
  "_meta": {
    "openai/thumbnail": {
      "src": "https://example.com/agent-dial.png"
    }
  }
}
```

### Background Context

Sometimes, it is useful to provide context to the model without showing a removable composer attachment to the user.

MCP Apps returning serialized `structuredContent` in a text content block for [MCP backward compatibility](https://modelcontextprotocol.io/specification/2025-11-25/server/tools#structured-content) SHOULD set that block's `annotations.audience` to `["assistant"]`.

#### Behavior Details

- Content blocks marked with `annotations.audience: ["assistant"]` are hidden from the user.
  - All model context is sent to the model regardless of audience.

#### Examples

Request:

```json
{
  "type": "text",
  "text": "Current part: hex-bolt",
  "annotations": {
    "audience": ["assistant"]
  }
}
```

### Supported Content

`ui/update-model-context` and `ui/message` support the following content blocks:

| Content block     | Support       |
| ----------------- | ------------- |
| Text              | Supported     |
| Image             | Supported     |
| Resource link     | Supported     |
| Embedded resource | Supported     |
| Audio             | Not supported |

### WebMCP

Agents can discover and call tools that expanded MCP Apps register through [`document.modelContext`](https://webmachinelearning.github.io/webmcp/).

## `ui/message` Extensions

<a id="titles-2"></a>

[`ui/message`](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/draft/apps.mdx#mcp-apps-specific-messages) supports the same [content blocks](#supported-content) and [content presentation metadata](#content-presentation) as `ui/update-model-context`.

### Capability Advertisement

The host advertises extended messaging through `hostCapabilities.experimental["openai/message"]`. An empty object supports basic messaging. Check for `mentions.plugin` before requesting [plugin mentions](#plugin-mentions-in-drafts).

MCP App `initialize` result:

```json
{
  "jsonrpc": "2.0",
  "id": 0,
  "result": {
    "protocolVersion": "2026-01-26",
    "hostInfo": { "name": "example-host", "version": "1.0.0" },
    "hostCapabilities": {
      "experimental": {
        "openai/message": { "mentions": { "plugin": {} } }
      },
      "message": {
        "text": {}
      }
    },
    "hostContext": {}
  }
}
```

### Behavior Details

- Text blocks without `openai/title` are inserted inline into the message.

### Prompt Target and Send Behavior

[`ui/message`](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/draft/apps.mdx#mcp-apps-specific-messages) supports the `active` and `new` targets.

#### Behavior Details

- Defaults when undefined: `{ target: "active", send: true }`.
- With `send: false`, the host appends to the active draft or opens a fresh draft for `target: "new"`. Desktop and Web reject the entire draft if any block is visible only to the assistant.

#### Schema

```ts
interface MessageParams {
  role: "user";
  content: MCP.ContentBlock[];
  _meta?: {
    "openai/message"?: MessageOptions;
  };
}

interface MessageOptions {
  target?: "active" | "new";
  send?: boolean;
}
```

#### Examples

Request sending a message to a new conversation:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "ui/message",
  "params": {
    "role": "user",
    "content": [
      {
        "type": "text",
        "text": "Help me design a bracket."
      }
    ],
    "_meta": {
      "openai/message": {
        "target": "new"
      }
    }
  }
}
```

### Plugin mentions in drafts

With `send: false`, an app can insert plugin chips anywhere in an untitled text block. Set `_meta["openai/mentions"]` on that block to a nonempty array of references.

```ts
interface PluginMention {
  type: "plugin";
  offset: number;
  pluginId?: string;
}
```

- Each offset points to a single `@` in the original block, counted from zero in UTF-16 code units. Offsets must be unique within the block. All other text stays literal.
- Omit `pluginId` to mention the calling app’s owning plugin. To mention another plugin, supply its remote plugin ID.
- The host resolves each reference to one installed, enabled plugin available in the destination account. It uses that plugin’s name, icon and identity for the chip. The host rechecks that same identity on restore and submission.
- Reject the entire request before changing the draft if any reference is invalid or unavailable. This includes unknown fields, blank or null IDs, and offsets that do not point to `@`.

A sidebar app can open a new draft with its own chip after “Build with”.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "ui/message",
  "params": {
    "role": "user",
    "content": [
      {
        "type": "text",
        "text": "Build with @ for my bakery.",
        "_meta": {
          "openai/mentions": [{ "type": "plugin", "offset": 11 }]
        }
      }
    ],
    "_meta": {
      "openai/message": {
        "target": "new",
        "send": false
      }
    }
  }
}
```

In TypeScript, `messageText` calculates offsets. Pass strings for literal text and objects for mentions.

```ts
import { OpenAIExtensions, messageText } from "@openai/mcp-extensions/app";

async function openDraft({ message }: OpenAIExtensions) {
  if (!message?.supportsPluginMentions) return;
  await message.send({
    role: "user",
    content: [messageText("Build with ", { type: "plugin" }, " for my bakery.")],
    _meta: { "openai/message": { target: "new", send: false } },
  });
}
```

## Annotations

MCP Apps support the [Browser Annotation API](https://learn.chatgpt.com/docs/annotations-extensibility), which provides a built-in way for users to annotate HTML elements in your app and share them as context.

![A comment on the joystick cap in Bits & Bolts](resources/annotations.png)

### Behavior Details

- Custom controls, custom surfaces and advanced mode are unavailable.

## Opening Local Files

Typically, an MCP App will not have access to raw filesystem paths. However, if its MCP Server provides an absolute filesystem path, it can request that ChatGPT open that file.

### Capability Advertisement

MCP Apps receive `hostCapabilities["experimental"]["openai/files"]: {}` in the `ui/initialize` result when opening local files is available.

MCP App `initialize` result:

```json
{
  "jsonrpc": "2.0",
  "id": 0,
  "result": {
    "protocolVersion": "2026-01-26",
    "hostInfo": { "name": "example-host", "version": "1.0.0" },
    "hostCapabilities": {
      "experimental": {
        "openai/files": {}
      }
    },
    "hostContext": {}
  }
}
```

### Schema

```ts
interface FileOpenParams {
  /** Absolute filesystem path on the execution host. */
  path: string;
}
```

### Examples

Request:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "openai/files/open",
  "params": {
    "path": "/workspace/parts/hex-bolt.stl"
  }
}
```

Response:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {}
}
```

## Composer At-Mentions

Apps can expose searchable items, such as people, files and channels, that users can @mention in a prompt.

![CAD Parts Library results in the composer at-mention picker](resources/05-composer-mention.png)

### Capability Advertisement

Servers advertise `openai/mentions` through [server capabilities](#server-capabilities).

> **Deprecated:** `_meta["openai/extensions"]["mentions/search"]: {}` remains supported when the `openai/mentions` capability is absent. Advertise the capability instead.

#### Schema

```ts
interface MentionsCapability {
  /** Non-blank name of a tool on this server. */
  searchTool: string;
  /** Kind of results users can expect when searching in the composer. */
  searchHint?: string;
}
```

#### Examples

Mention-search capability:

```json
{
  "extensions": {
    "openai/mentions": {
      "searchTool": "cad.mentions",
      "searchHint": "parts"
    }
  }
}
```

### Search Tool

The at-mention tool accepts a query and returns matching items.

#### Schema

```ts
interface MentionSearchParams {
  /** Search text, which may be empty. */
  query: string;
}
interface MentionSearchResult {
  items: ResourceLink[];
}
```

#### Behavior Details

- On iOS and Android, app resource search is unavailable in device-connected Codex Remote sessions.

#### Examples

Request:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": { "name": "cad.mentions", "arguments": { "query": "hex-bolt" } }
}
```

Response:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [],
    "structuredContent": {
      "items": [
        {
          "type": "resource_link",
          "uri": "cad://parts/hex-bolt",
          "name": "hex-bolt"
        }
      ]
    }
  }
}
```

## OpenAI Form Elicitation

Extended forms expand on [MCP form elicitation](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation#form-mode-elicitation-requests) with additional elicitation types and display modes.

**NOTE:** OpenAI-registered MCP servers require MCP `2026-07-28` or later with [multi-round-trip requests (MRTR)](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr) for form elicitation. Direct MCP connections still support legacy forms.

On connections that negotiate `2026-07-28` or later, MCP Servers SHOULD use [multi-round-trip elicitation](#multi-round-trip-elicitation).

On connections that negotiate an earlier protocol version, MCP Servers MUST use `openai/elicitation/create`.

`openai/elicitation/create` is a superset of `elicitation/create`.

### Capability Advertisement

MCP Host `initialize` request (MCP `2025-11-25`):

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2025-11-25",
    "capabilities": {
      "extensions": {
        "openai/elicitation": {
          "form": {}
        }
      }
    },
    "clientInfo": { "name": "example-host", "version": "1.0.0" }
  }
}
```

### Behavior Details

- On Web, hosted MCP App forms support only explicit resource choices. Conversation forms don’t support folder selection.
- On iOS and Android, device-connected Codex Remote supports only basic and legacy forms.
- Forms containing unsupported input types are reported as unsupported. They are not partially displayed.

### Field Groups

Use groups to break down longer forms into distinct steps.

![The first of two form steps with the Codex Micro assembly and dial selected as references](resources/form-steps.png)

MCP Servers MAY add a non-empty `x-openai-groups` array to the requested schema. Each group’s `properties` MUST be a non-empty array of property names from that schema, in display order. Property names MUST be unique across all groups.

If `x-openai-accept-options-property` is provided, groups MUST NOT include the property it names.

#### Behavior Details

- Each group appears as a separate step, in array order. Properties not assigned to a group appear together in a final step.
- Without groups, all inputs appear together.
- Invalid groups cause the form to be rejected.

#### Examples

Split a form into steps:

```json
{
  "type": "object",
  "properties": {
    "firstName": { "type": "string", "title": "First name" },
    "lastName": { "type": "string", "title": "Last name" },
    "delivery": { "type": "string", "title": "Delivery instructions" }
  },
  "required": ["firstName", "lastName"],
  "x-openai-groups": [
    { "properties": ["firstName", "lastName"] },
    { "properties": ["delivery"] }
  ]
}
```

### Accept Options

Use `x-openai-accept-options-property` to offer variants of the form’s submission action, such as **Allow once** or **Always allow**. Use a single option in a required property to customize the submission button.

MCP Servers MAY add `x-openai-accept-options-property` to the requested schema. The referenced property MUST use MCP’s [SingleSelectEnumSchema](https://modelcontextprotocol.io/specification/2026-07-28/schema#singleselectenumschema) with at least one option.

#### Behavior Details

- The property named by `x-openai-accept-options-property` does not appear as a regular form input. Its options appear as accept actions.
- If the property is required, its options replace the primary Accept button. Otherwise, the options appear as additional accept actions, separate from the primary Accept button.
- If `x-openai-accept-options-property` does not reference a single-select property with at least one option, the form is rejected.

#### Examples

Example: add a submit action to a part picker.

```json
{
  "type": "object",
  "properties": {
    "part": {
      "type": "string",
      "title": "CAD part",
      "oneOf": [
        { "const": "part_joystick", "title": "Codex Micro joystick cap" }
      ]
    },
    "mode": {
      "type": "string",
      "oneOf": [{ "const": "solid", "title": "Open part" }]
    }
  },
  "required": ["part", "mode"],
  "x-openai-accept-options-property": "mode"
}
```

Open part:

```json
{
  "action": "accept",
  "content": {
    "part": "part_joystick",
    "mode": "solid"
  }
}
```

Offer multiple ways to open the part:

```json
{
  "type": "object",
  "properties": {
    "part": {
      "type": "string",
      "title": "CAD part",
      "oneOf": [
        { "const": "part_joystick", "title": "Codex Micro joystick cap" }
      ]
    },
    "mode": {
      "type": "string",
      "title": "View mode",
      "oneOf": [
        { "const": "solid", "title": "Open part" },
        { "const": "wireframe", "title": "Open in wireframe" },
        { "const": "edges", "title": "Open with edges" }
      ]
    }
  },
  "required": ["part", "mode"],
  "x-openai-accept-options-property": "mode"
}
```

Open in wireframe:

```json
{
  "action": "accept",
  "content": {
    "part": "part_joystick",
    "mode": "wireframe"
  }
}
```

### Multi-Round-Trip Elicitation

This section extends [multi-round-trip requests](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr) for form elicitation.

MCP Servers MUST require both `elicitation.form: {}` and `extensions["openai/elicitation"].form: {}` in the request's client capabilities.

MCP Servers MUST specify `{ "type": "object", "properties": {} }` as the `requestedSchema` in `elicitation/create` `inputRequests`.

MCP Servers MUST put the `requestedSchema` in `_meta["openai/elicitation"]["requestedSchema"]`.

#### Behavior Details

- Missing or unsupported schemas will be reported as unsupported without displaying the empty core form.

#### Examples

Multi round-trip `input_required` response (`2026-07-28` or later):

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "input_required",
    "inputRequests": {
      "details": {
        "method": "elicitation/create",
        "params": {
          "mode": "form",
          "message": "Enter a project code",
          "requestedSchema": { "type": "object", "properties": {} },
          "_meta": {
            "openai/elicitation": {
              "requestedSchema": {
                "type": "object",
                "properties": {
                  "resource": {
                    "type": "string",
                    "format": "uri",
                    "x-openai-input": {
                      "type": "resource",
                      "options": [],
                      "userOptions": {}
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}
```

### Legacy Elicitation Request

On legacy connections (`2025-11-25` or older), `openai/elicitation/create` is a drop-in replacement for `elicitation/create`.

#### Examples

Request:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "openai/elicitation/create",
  "params": {
    "mode": "form",
    "message": "Choose a CAD part to inspect",
    "requestedSchema": {
      "type": "object",
      "properties": {
        "resource": {
          "type": "string",
          "format": "uri",
          "x-openai-input": {
            "type": "resource",
            "options": [],
            "userOptions": {}
          }
        }
      }
    }
  }
}
```

Response:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "action": "accept",
    "content": { "resource": "file:///parts/hex-bolt.stl" }
  }
}
```

### Numeric Answers

Hosts MUST submit answers for `integer` and `number` fields as JSON numbers.

Servers that require exact numeric text, such as large integers or high-precision decimals, MUST request a `string` field. Hosts MUST preserve those string answers without numeric conversion. Servers are responsible for parsing and validating the text, and MAY use `pattern` to constrain its format.

### Extended String Schema

Require text to match a pattern.

Servers MAY add a `pattern` string to MCP's [StringSchema](https://modelcontextprotocol.io/specification/2026-07-28/schema#stringschema).

#### Examples

`requestedSchema`:

```json
{
  "type": "object",
  "properties": {
    "part": {
      "type": "string",
      "title": "Reference file",
      "format": "uri",
      "pattern": "^(cad|file):"
    }
  }
}
```

### Schema Definitions

`MCP.*` refers to types in MCP's [elicitation schemas](https://modelcontextprotocol.io/specification/2026-07-28/schema).

```ts
type TitledSelectEnumSchema =
  MCP.TitledSingleSelectEnumSchema | MCP.TitledMultiSelectEnumSchema;
```

### Option Descriptions

Add supporting text to individual options.

MCP Servers MAY add `description` to options in [TitledSelectEnumSchema](#schema-definitions).

#### Examples

`part` field with supporting text for an option (`description`):

```json
{
  "type": "string",
  "oneOf": [
    {
      "const": "hex-bolt",
      "title": "M6 hex bolt",
      "description": "A fastener for the main joint."
    }
  ]
}
```

### Thumbnails

Thumbnails allow you to specify an image as the user-visible choice instead of just text.

![Select with thumbnails](resources/14-form-select-thumbnails.png)

MCP Servers MAY add `x-openai-thumbnail`, using MCP's [Icon](https://modelcontextprotocol.io/specification/2026-07-28/schema#icon) type, to options in [TitledSelectEnumSchema](#schema-definitions).

Servers MUST use an HTTPS URL or base64-encoded image data URI for `src`.

#### Behavior Details

- If ANY items for a given property have a thumbnail, ALL items for that property will be rendered with an image UI.
  - Items without a thumbnail will render a fallback image.

#### Examples

`requestedSchema`:

```json
{
  "type": "object",
  "properties": {
    "part": {
      "type": "string",
      "title": "Part",
      "oneOf": [
        {
          "const": "hex-bolt",
          "title": "M6 hex bolt",
          "x-openai-thumbnail": {
            "src": "https://example.com/hex-bolt.png"
          }
        },
        {
          "const": "washer",
          "title": "M6 washer",
          "x-openai-thumbnail": { "src": "https://example.com/washer.png" }
        }
      ]
    }
  }
}
```

### Suggested Values

Suggested values let users choose from predefined options or enter free-form text. Array fields support selecting multiple options and adding custom text. The same field constraints apply to suggested and entered values.

![Suggested values and a custom entry in the Bits & Bolts review form](resources/15-form-suggested-values.png)

MCP Servers MAY add `x-openai-suggestions` to a string field or an array's string `items` schema. Each suggestion uses the option format from [titled select enums](#schema-definitions), with optional [descriptions](#option-descriptions) and [thumbnails](#thumbnails-1).

#### Examples

`part` field with a suggested value:

```json
{
  "type": "string",
  "minLength": 1,
  "x-openai-suggestions": [
    {
      "const": "hex-bolt",
      "title": "M6 hex bolt"
    }
  ]
}
```

`accessories` field with suggested values:

```json
{
  "type": "array",
  "items": {
    "type": "string",
    "x-openai-suggestions": [
      {
        "const": "washer",
        "title": "M6 washer"
      }
    ]
  }
}
```

Elicitation result with suggested and entered values:

```json
{
  "action": "accept",
  "content": {
    "accessories": ["washer", "custom-spacer", "custom-gasket"]
  }
}
```

### Resource Selection

Resource selection supports supplied resources, user-added files or directories, or both, subject to [platform limits](#openai-form-elicitation).

![Resource picker](resources/13-form-resource-picker.png)

Set `x-openai-input` to a `ResourceInput` on a URI string field or a `MultiSelectResourceInput` on an array of URI strings.

Resource options may include a thumbnail (`_meta["openai/thumbnail"]: MCP.Icon`), a preview (`_meta["openai/preview"]: { target: PreviewTarget }`), or both.

#### Behavior Details

- Implicit selection defaults to `userOptions: { kind: "file" }` with no file-type restrictions. Explicit selection offers only the supplied choices unless `userOptions` is present.

#### Explicit vs Implicit Selection

| Mode         | Behavior                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `"explicit"` | Items are chosen by selecting or deselecting them.                                                                        |
| `"implicit"` | Items are chosen by adding or removing them. All items that remain when the form is submitted are included in the result. |

Servers MUST use only URIs from `options` for resource selection defaults. Servers MUST NOT specify `default` with `"implicit"` selection.

#### Schema

Resource options use MCP's [Resource](https://modelcontextprotocol.io/specification/2026-07-28/schema#resource).

```ts
interface ResourceInput {
  type: "resource";
  // Server-provided entries. May be empty.
  options: MCP.Resource[];
  // Configures user-added resources.
  userOptions?: UserResourceOptions;
}

interface MultiSelectResourceInput extends ResourceInput {
  // Defaults to "explicit".
  selection?: "explicit" | "implicit";
}

interface UserResourceOptions {
  // Defaults to "file".
  kind?: "file" | "directory";
  // Filename extensions or MIME types, including MIME wildcards.
  // https://html.spec.whatwg.org/multipage/input.html#attr-input-accept
  accept?: string[];
}
```

#### Examples

`requestedSchema` (single selection):

```json
{
  "type": "object",
  "properties": {
    "part": {
      "type": "string",
      "title": "Reference file",
      "format": "uri",
      "x-openai-input": {
        "type": "resource",
        "options": [
          {
            "uri": "cad://parts/hex-bolt",
            "name": "hex-bolt",
            "title": "M6 hex bolt",
            "_meta": {
              "openai/thumbnail": {
                "src": "https://example.com/hex-bolt.png"
              },
              "openai/preview": {
                "target": {
                  "type": "mcp_app_tool",
                  "name": "cad.open",
                  "arguments": {
                    "file": {
                      "name": "hex-bolt.stl",
                      "resourceUri": "cad://parts/hex-bolt"
                    }
                  }
                }
              }
            }
          },
          {
            "uri": "cad://parts/washer",
            "name": "washer",
            "title": "M6 washer"
          }
        ],
        "userOptions": { "kind": "file", "accept": [".stl", ".step"] }
      },
      "default": "cad://parts/hex-bolt"
    }
  }
}
```

`requestedSchema` (explicit selection):

```json
{
  "type": "object",
  "properties": {
    "parts": {
      "type": "array",
      "items": { "type": "string", "format": "uri" },
      "x-openai-input": {
        "type": "resource",
        "selection": "explicit",
        "options": [
          {
            "uri": "cad://parts/hex-bolt",
            "name": "hex-bolt",
            "title": "M6 hex bolt"
          },
          {
            "uri": "cad://parts/washer",
            "name": "washer",
            "title": "M6 washer"
          }
        ]
      },
      "default": ["cad://parts/hex-bolt"]
    }
  }
}
```

`requestedSchema` (implicit selection):

```json
{
  "type": "object",
  "properties": {
    "parts": {
      "type": "array",
      "items": { "type": "string", "format": "uri" },
      "x-openai-input": {
        "type": "resource",
        "selection": "implicit",
        "options": [
          {
            "uri": "cad://parts/hex-bolt",
            "name": "hex-bolt",
            "title": "M6 hex bolt"
          },
          {
            "uri": "cad://parts/washer",
            "name": "washer",
            "title": "M6 washer"
          }
        ]
      }
    }
  }
}
```

#### Previews

Previews open expanded details for resource options.

MCP Servers MAY add `_meta["openai/preview"]: { target: PreviewTarget }` to resource options.

##### Schema

```ts
// Opens on the originating server.
type PreviewTarget =
  | {
      type: "mcp_app_tool";
      // Non-blank name of the MCP App tool to call.
      name: string;
      // Defaults to {}.
      arguments?: Record<string, unknown>;
    }
  // Reads the linked MCP resource.
  | MCP.ResourceLink;
```

##### Examples

Resource option with a preview:

```json
{
  "uri": "cad://parts/hex-bolt",
  "name": "M6 hex bolt",
  "_meta": {
    "openai/preview": {
      "target": {
        "type": "resource_link",
        "uri": "cad://parts/hex-bolt",
        "name": "M6 hex bolt"
      }
    }
  }
}
```
