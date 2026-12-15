import { NextResponse } from "next/server";

async function forwardFinanceRequest(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ message: "Admin sign-in is required." }, { status: 401, headers });
  }
  const base = (process.env.RAILWAY_API_BASE_URL || process.env.NEXT_PUBLIC_RAILWAY_API_BASE_URL || "").replace(/\/$/, "");
  if (!base) {
    return NextResponse.json({ message: "The shared finance service is not configured." }, { status: 503, headers });
  }
  try {
    const upstream = await fetch(`${base}/admin/finance`, {
      method: request.method,
      headers: { Authorization: authorization, "Content-Type": "application/json" },
      body: request.method === "GET" ? undefined : await request.text(),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const isJson = upstream.headers.get("content-type")?.includes("application/json");
    if (!isJson) {
      return NextResponse.json({ message: "The shared finance service is unavailable." }, { status: 502, headers });
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch {
    return NextResponse.json({ message: "The shared finance service could not be reached. Please retry." }, { status: 502, headers });
  }
}

export { forwardFinanceRequest as GET, forwardFinanceRequest as PUT, forwardFinanceRequest as POST };
