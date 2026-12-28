import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/content/site";

export const alt = `${site.name}. ${site.tagline}.`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Rendered by blender/scenes/still.py on the same background colour
const photo = await readFile(join(process.cwd(), "assets/share-kinnow.jpg"), "base64");

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "#d3ddd8",
        color: "#10281b",
      }}
    >
      <img
        src={`data:image/jpeg;base64,${photo}`}
        alt=""
        width={748}
        height={630}
        style={{ position: "absolute", right: -40, top: 0 }}
      />
      <div style={{ fontSize: 40, fontWeight: 700 }}>{site.name}</div>
      <div style={{ fontSize: 78, fontWeight: 800, lineHeight: 1.04, maxWidth: 540 }}>
        {site.tagline}
      </div>
    </div>,
    size,
  );
}
