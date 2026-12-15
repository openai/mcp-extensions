import type { App } from "@modelcontextprotocol/ext-apps";
import { z } from "zod";

import { OPENAI_RESOURCE_METADATA_KEY } from "../shared/resources.js";
import { createDeepLink, type OpenAIDeepLink } from "./deep-link.js";
import { createFiles, type OpenAIFiles } from "./files.js";
import {
  createMessage,
  OPENAI_MESSAGE_KEY,
  type OpenAIMessage,
} from "./message.js";
import {
  createModelContext,
  OPENAI_MODEL_CONTEXT_KEY,
  type OpenAIModelContext,
} from "./model-context.js";
import { appProtocol } from "./protocol.js";
import { createResources, type OpenAIResources } from "./resources.js";

const interactionCursorSchema = z.enum(["default", "pointer"]).catch("pointer");

export const OPENAI_NAVIGATE_METHOD = "openai/notifications/navigate";
const navigateNotificationSchema = z.object({
  method: z.literal(OPENAI_NAVIGATE_METHOD),
  params: z.object({ url: z.string().startsWith("/") }),
});

export const OPENAI_OCCLUDING_RECTS_KEY = "openai/occludingRects";
export const OpenAIOccludingRectsSchema = z.array(
  z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
  }),
);
export type OpenAIOccludingRects = z.infer<typeof OpenAIOccludingRectsSchema>;

/** OpenAI-specific extension surface for one MCP App instance. */
export class OpenAIExtensions {
  onNavigate?: (params: { url: string }) => void | Promise<void>;
  readonly deepLink: OpenAIDeepLink;
  private readonly app: App;
  private readonly fileApi: OpenAIFiles;
  private readonly messageApi: OpenAIMessage;
  private readonly modelContextApi: OpenAIModelContext;
  private readonly resourcesApi: OpenAIResources;

  /** Host overlay rectangles in app viewport CSS pixels. */
  get occludingRects(): OpenAIOccludingRects | undefined {
    return OpenAIOccludingRectsSchema.safeParse(
      this.app.getHostContext()?.[OPENAI_OCCLUDING_RECTS_KEY],
    ).data;
  }

  get files(): OpenAIFiles | undefined {
    return this.app.getHostCapabilities()?.experimental?.["openai/files"]
      ? this.fileApi
      : undefined;
  }

  get message(): OpenAIMessage | undefined {
    const experimental = this.app.getHostCapabilities()?.experimental;
    return experimental?.[OPENAI_MESSAGE_KEY] != null
      ? this.messageApi
      : undefined;
  }

  get modelContext(): OpenAIModelContext | undefined {
    const experimental = this.app.getHostCapabilities()?.experimental;
    return experimental?.[OPENAI_MODEL_CONTEXT_KEY] != null
      ? this.modelContextApi
      : undefined;
  }

  /** Host-managed resources, available once the host advertises support during `app.connect()`. */
  get resources(): OpenAIResources | undefined {
    const experimental: Record<string, unknown> | undefined =
      this.app.getHostCapabilities()?.experimental;
    return experimental?.[OPENAI_RESOURCE_METADATA_KEY] != null
      ? this.resourcesApi
      : undefined;
  }

  constructor(app: App) {
    this.app = app;
    appProtocol(app).setNotificationHandler(
      navigateNotificationSchema,
      ({ params }) => this.onNavigate?.(params),
    );
    this.deepLink = createDeepLink(app);
    this.fileApi = createFiles(app);
    this.messageApi = createMessage(app);
    this.modelContextApi = createModelContext(app);
    this.resourcesApi = createResources(app);

    if (typeof document !== "undefined") {
      const applyInteractionCursor = (): void => {
        document.documentElement.style.setProperty(
          "--cursor-interaction",
          interactionCursorSchema.parse(
            app.getHostContext()?.["openai/interactionCursor"],
          ),
        );
      };
      app.addEventListener("hostcontextchanged", applyInteractionCursor);
      // Initial host context does not emit a hostcontextchanged event.
      const connect = app.connect.bind(app);
      app.connect = async (...args) => {
        await connect(...args);
        applyInteractionCursor();
      };
      applyInteractionCursor();
    }
  }
}
