import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";

export const runtime = "nodejs";
export const maxDuration = 300;

interface ZipRequestBody {
  items: { url: string; filename: string }[];
}

// Fetches every finished video server-side (no CORS constraints on outbound fetches) and
// bundles them into a single zip the browser can download in one click.
export async function POST(req: NextRequest) {
  let body: ZipRequestBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.items?.length) {
    return NextResponse.json({ error: "No videos supplied." }, { status: 400 });
  }

  const zip = new JSZip();
  const usedNames = new Set<string>();

  const results = await Promise.allSettled(
    body.items.map(async (item) => {
      const parsed = new URL(item.url);
      if (parsed.protocol !== "https:") throw new Error(`Skipped non-https URL: ${item.url}`);
      const res = await fetch(parsed.toString());
      if (!res.ok) throw new Error(`Failed to fetch ${item.filename} (${res.status})`);
      const buf = Buffer.from(await res.arrayBuffer());

      let name = item.filename || "scene.mp4";
      let counter = 2;
      while (usedNames.has(name)) {
        const dot = item.filename.lastIndexOf(".");
        name = dot === -1 ? `${item.filename}-${counter}` : `${item.filename.slice(0, dot)}-${counter}${item.filename.slice(dot)}`;
        counter++;
      }
      usedNames.add(name);
      zip.file(name, buf);
    })
  );

  const failures = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
  if (usedNames.size === 0) {
    return NextResponse.json(
      { error: "All videos failed to download.", details: failures.map((f) => String(f.reason)) },
      { status: 502 }
    );
  }

  const zipBuffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });

  return new NextResponse(new Uint8Array(zipBuffer), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="scenes.zip"`,
      "x-partial-failures": String(failures.length)
    }
  });
}
