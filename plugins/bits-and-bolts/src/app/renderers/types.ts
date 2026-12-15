import type { Group } from "three";
import type { ModelFormat, PreviewImages } from "../../shared/contracts.js";

export type ModelSource = {
  format: string;
  bytes: ArrayBuffer;
};
export type RenderState = {
  camera: string;
  mode: string;
  yaw: number;
  pitch: number;
  zoom: number;
  units: "mm" | "in";
  grid: boolean;
  host: { theme?: string };
};
export type RendererOptions = {
  container: HTMLElement;
  onChange: () => void;
  readWasm: () => Promise<Uint8Array>;
};
export type Renderer = {
  readonly model: Group | null;
  previews(format: ModelFormat, bytes: ArrayBuffer): Promise<PreviewImages>;
  formats: string[];
  cameras: string[];
  modes: string[];
  load(
    source: ModelSource,
    isCurrent: () => boolean,
    settings: RenderState,
  ): Promise<void>;
  camera(): Pick<RenderState, "camera" | "yaw" | "pitch" | "zoom"> | null;
  configure(state: Partial<RenderState>): void;
  bounds(): { size: number[]; assumedMillimeters: boolean };
  triangleCount(): number;
  fit(): void;
  rotate(): void;
  exportStl(): string;
  context?(): unknown;
  capturePreviews(): PreviewImages;
  clear(): void;
  dispose(): void;
};
