import { UserRole } from "@prisma/client";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "node:crypto";

const SESSION_COOKIE = "gym_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

type SessionPayload = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  exp: number;
};

export type SessionUser = Omit<SessionPayload, "exp">;

function getSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET nao configurado.");
  }
  return secret;
}

function sign(value: string) {
  return createHmac("sha256", getSecret()).update(value).digest("base64url");
}

export function createSessionToken(user: SessionUser) {
  const payload: SessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function parseSessionToken(token?: string | null): SessionUser | null {
  if (!token) {
    return null;
  }

  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) {
    return null;
  }

  const expected = sign(encoded);
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (signatureBuffer.length !== expectedBuffer.length) {
    return null;
  }

  if (!timingSafeEqual(signatureBuffer, expectedBuffer)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SessionPayload;

    if (!payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    if (!payload.id || !payload.email || !payload.name || !payload.role) {
      return null;
    }

    return {
      id: payload.id,
      name: payload.name,
      email: payload.email,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export const sessionCookieConfig = {
  name: SESSION_COOKIE,
  options: {
    httpOnly: true,
    secure: false,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
};

function parseBoolean(value?: string) {
  if (!value) return null;
  if (value.toLowerCase() === "true") return true;
  if (value.toLowerCase() === "false") return false;
  return null;
}

export function getSessionCookieOptions(request?: Request) {
  const forcedSecure = parseBoolean(process.env.SESSION_COOKIE_SECURE);
  if (forcedSecure !== null) {
    return { ...sessionCookieConfig.options, secure: forcedSecure };
  }

  if (!request) {
    return {
      ...sessionCookieConfig.options,
      secure: process.env.NODE_ENV === "production",
    };
  }

  const forwardedProto = request.headers.get("x-forwarded-proto");
  const isHttpsByProxy =
    forwardedProto?.split(",")[0]?.trim().toLowerCase() === "https";
  const isHttpsByUrl = request.url.startsWith("https://");

  return {
    ...sessionCookieConfig.options,
    secure: Boolean(isHttpsByProxy || isHttpsByUrl),
  };
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return parseSessionToken(token);
}

export async function requirePageSession() {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireAdminPage() {
  const session = await requirePageSession();
  if (session.role !== UserRole.ADMIN) {
    redirect("/dashboard");
  }
  return session;
}
