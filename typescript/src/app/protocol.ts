import type { App } from "@modelcontextprotocol/ext-apps";
import type { Protocol } from "@modelcontextprotocol/sdk/shared/protocol.js";
import type {
  Notification,
  Request,
  Result,
} from "@modelcontextprotocol/sdk/types.js";

// App narrows methods to the standard MCP Apps protocol.
export function appProtocol<T extends Request = Request>(app: App) {
  return app as unknown as Pick<
    Protocol<T, Notification, Result>,
    "request" | "setNotificationHandler"
  >;
}
