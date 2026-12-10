import type { App } from "@modelcontextprotocol/ext-apps";

type ToolRequest = Parameters<App["callServerTool"]>[0];

const labelStyles = {
  neutral:
    "background:light-dark(rgb(26 28 31 / 5%),rgb(255 255 255 / 5%));color:light-dark(#1a1c1f,#dfdfdf)",
  success:
    "background:light-dark(rgb(0 162 64 / 7%),rgb(4 184 76 / 16%));color:light-dark(#00a240,#40c977)",
  danger:
    "background:light-dark(#ffd9d9,#4d100e);color:light-dark(#e02e2a,#ff6764)",
};

export interface ToolCallLoggerOptions {
  enabled?: (request: ToolRequest) => boolean;
}

export function installToolCallLogger(
  app: Pick<App, "callServerTool">,
  { enabled = () => true }: ToolCallLoggerOptions = {},
): void {
  const callServerTool = app.callServerTool.bind(app);
  let nextId = 0;

  app.callServerTool = async (...args) => {
    const [request] = args;
    if (!enabled(request)) return callServerTool(...args);

    const id = ++nextId;
    const startedAt = performance.now();
    const log = (
      title: string,
      style: string,
      details: Record<string, unknown>,
    ): void => {
      // eslint-disable-next-line no-console
      console.log(
        "%c%s #%d %c%s%c %O",
        `${style};padding:2px`,
        title,
        id,
        `${style};padding:2px;font-weight:bold`,
        request.name,
        "",
        { request, ...details },
      );
    };

    log(">> tool", labelStyles.neutral, {});
    try {
      const result = await callServerTool(...args);
      log(
        result.isError ? "<< tool (error)" : "<< tool",
        result.isError ? labelStyles.danger : labelStyles.success,
        { result, elapsedMs: performance.now() - startedAt },
      );
      return result;
    } catch (error) {
      log("<< tool (error)", labelStyles.danger, {
        error,
        elapsedMs: performance.now() - startedAt,
      });
      throw error;
    }
  };
}
