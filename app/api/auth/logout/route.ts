import { NextResponse } from "next/server";

import { getSessionCookieOptions, sessionCookieConfig } from "@/lib/auth/session";

export async function POST(request: Request) {
  const response = NextResponse.json({ success: true });
  response.cookies.set(sessionCookieConfig.name, "", {
    ...getSessionCookieOptions(request),
    maxAge: 0,
  });
  return response;
}
