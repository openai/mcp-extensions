import parts from "../../assets/models/catalog.json" with { type: "json" };

const base = "https://mcp-extensions-examples.vercel.app/parts/";
export const partPattern = base + "*";

const links = new Map<string, string>();
for (const { id, fileName } of parts) {
  links.set(id, base + fileName.replace(/\.stl$/i, ""));
}

export function partUrl(id: string) {
  return links.get(id);
}

export function linkedPartId(url: string) {
  const { origin, pathname } = new URL(url);
  const canonical = origin + pathname.replace(/\/$/, "");
  for (const [id, link] of links) {
    if (link === canonical) return id;
  }
  throw new Error("Unknown Bits & Bolts part link.");
}
