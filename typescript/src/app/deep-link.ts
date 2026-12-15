import type { App } from "@modelcontextprotocol/ext-apps";
import {
  EmptyResultSchema,
  type EmptyResult,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import {
  DeepLinkPatternSchema,
  OpenAIDeepLinkEntrypointInputSchema,
} from "../shared/deep-link-entrypoint.js";
import { appProtocol } from "./protocol.js";

export const OPENAI_DEEP_LINK_KEY = "openai/deepLink";

export const OPENAI_DEEP_LINK_SET_REUSE_PATTERNS_METHOD =
  "openai/deepLink/setReusePatterns";

export const OpenAIDeepLinkSetReusePatternsParamsSchema = z.object({
  preferred: z.array(DeepLinkPatternSchema),
});

export type OpenAIDeepLinkSetReusePatternsParams = z.infer<
  typeof OpenAIDeepLinkSetReusePatternsParamsSchema
>;

export const OpenAIDeepLinkHostStateSchema = z.object({
  url: z.string().regex(/^\/(?![\/\\])[^#]*$/),
});

export type OpenAIDeepLinkHostState = z.infer<
  typeof OpenAIDeepLinkHostStateSchema
>;

const deepLinkNotificationSchema = z.object({
  method: z.literal("openai/notifications/deepLink"),
  params: OpenAIDeepLinkEntrypointInputSchema,
});

type Handler = (url: string) => void | Promise<void>;

export type OpenAIDeepLink = {
  /** Read the current URL from host context. On Desktop and Web, use onNavigate for subsequent links. */
  getCurrent(): OpenAIDeepLinkHostState | undefined;
  /** Replace this tab’s preferred URL patterns. An empty list clears them. */
  readonly setReusePatterns?: (
    params: OpenAIDeepLinkSetReusePatternsParams,
  ) => Promise<EmptyResult>;
  /** Add a listener for full HTTP(S) URLs routed to this tab. Returns an unsubscribe function. */
  onDeepLink(handler: Handler): () => void;
};

export function createDeepLink(app: App): OpenAIDeepLink {
  const protocol = appProtocol(app);
  const handlers = new Set<Handler>();
  let listening = false;
  const setReusePatterns = (params: OpenAIDeepLinkSetReusePatternsParams) =>
    protocol.request(
      {
        method: OPENAI_DEEP_LINK_SET_REUSE_PATTERNS_METHOD,
        params: OpenAIDeepLinkSetReusePatternsParamsSchema.parse(params),
      },
      EmptyResultSchema,
    );

  return {
    getCurrent: () =>
      OpenAIDeepLinkHostStateSchema.safeParse(
        app.getHostContext()?.[OPENAI_DEEP_LINK_KEY],
      ).data,
    get setReusePatterns() {
      return app.getHostCapabilities()?.experimental?.[OPENAI_DEEP_LINK_KEY]
        ? setReusePatterns
        : undefined;
    },
    onDeepLink: (handler) => {
      if (!listening) {
        protocol.setNotificationHandler(
          deepLinkNotificationSchema,
          async ({ params }) => {
            await Promise.all([...handlers].map(async (fn) => fn(params.url)));
          },
        );
        listening = true;
      }
      handlers.add(handler);
      return () => {
        handlers.delete(handler);
      };
    },
  };
}
