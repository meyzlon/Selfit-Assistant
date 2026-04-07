import { NextResponse } from "next/server";

import { unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return unauthorized();
  }

  return NextResponse.json({ user: session });
}
