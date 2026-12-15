import { z } from "zod";

const httpPrefix = /^[Hh][Tt][Tt][Pp][Ss]?:\/\//;
export const DeepLinkPatternSchema = z.string().regex(httpPrefix);

export const OpenAIDeepLinkEntrypointInputSchema = z.object({
  url: z.url().regex(httpPrefix),
});
export type OpenAIDeepLinkEntrypointInput = z.infer<
  typeof OpenAIDeepLinkEntrypointInputSchema
>;
