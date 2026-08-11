import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Proxies a single generated video through our own origin so the browser's `download`
// attribute reliably triggers a save instead of a same-tab navigation (which is what
// happens when the source CDN doesn't send Content-Disposition: attachment).
export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url");
  const filename = req.nextUrl.searchParams.get("filename") || "scene.mp4";
  if (!url) {
    return NextResponse.json({ error: "Missing url parameter." }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({ error: "Invalid url parameter." }, { status: 400 });
  }
  if (parsed.protocol !== "https:") {
    return NextResponse.json({ error: "Only https URLs are allowed." }, { status: 400 });
  }

  const upstream = await fetch(parsed.toString());
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json(
      { error: `Failed to fetch source video (${upstream.status}).` },
      { status: 502 }
    );
  }

  return new NextResponse(upstream.body, {
    headers: {
      "content-type": upstream.headers.get("content-type") || "video/mp4",
      "content-disposition": `attachment; filename="${filename.replace(/"/g, "")}"`
    }
  });
}
