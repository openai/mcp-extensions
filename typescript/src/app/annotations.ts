export type OpenAIAnnotationOptions = {
  mode?: "default";
  /** Suggest editable text without submitting it. */
  initialComment?: string;
  /** Attach context to an HTML element outside a shadow root. */
  metadata?: Record<string, string | number | boolean | null> | null;
  /** Skip the automatic screenshot. */
  omitScreenshot?: boolean;
  /** Keep the picker active after the comment is saved. */
  enterAnnotationMode?: boolean;
};

/** Acceptance does not guarantee that the editor opened. */
type AnnotationResult = { accepted: boolean };

export interface OpenAIAnnotation {
  /** Start or stop picking from a user gesture. Omit force to toggle. */
  toggle(force?: boolean): AnnotationResult;
  isActive(): boolean;
  /** Request a comment on an element or a nonempty text range from a user gesture. */
  request(
    target: HTMLElement,
    options?: OpenAIAnnotationOptions,
  ): AnnotationResult;
  request(
    target: HTMLElement | Range,
    options?: Omit<OpenAIAnnotationOptions, "metadata"> & { metadata?: never },
  ): AnnotationResult;
}

declare global {
  interface Document {
    readonly oai?: { readonly annotation?: OpenAIAnnotation };
  }

  interface DocumentEventMap {
    oaiannotationmodechange: CustomEvent<{ active: boolean }>;
  }
}
