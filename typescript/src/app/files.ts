import type { App } from "@modelcontextprotocol/ext-apps";
import {
  EmptyResultSchema,
  type EmptyResult,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import { NonBlankStringSchema } from "../shared/strings.js";
import { appProtocol } from "./protocol.js";

export const OPENAI_FILE_OPEN_METHOD = "openai/files/open";

export const OpenAIFileOpenParamsSchema = z.strictObject({
  path: NonBlankStringSchema,
});

export type OpenAIFileOpenParams = z.infer<typeof OpenAIFileOpenParamsSchema>;

/** Opens a file in the host's native file viewer or editor. */
export type OpenAIFiles = {
  open(path: string): Promise<EmptyResult>;
};

export function createFiles(app: App): OpenAIFiles {
  const protocol = appProtocol<{
    method: typeof OPENAI_FILE_OPEN_METHOD;
    params: OpenAIFileOpenParams;
  }>(app);
  return {
    open: (path) =>
      protocol.request(
        {
          method: OPENAI_FILE_OPEN_METHOD,
          params: OpenAIFileOpenParamsSchema.parse({ path }),
        },
        EmptyResultSchema,
      ),
  };
}
