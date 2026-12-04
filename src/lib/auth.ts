import { createHmac, timingSafeEqual } from "node:crypto";
import type { AuthUser } from "@/types/auth";

export const SESSION_COOKIE_NAME = "flujo_diario_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 días

interface StoredUser extends AuthUser {
  password: string;
}

const USERS: readonly StoredUser[] = [
  {
    id: "user-jeimson",
    username: "Jeimson",
    displayName: "Jeimson",
    avatarInitials: "JE",
    password: "1234",
  },
  {
    id: "user-luz",
    username: "Luz",
    displayName: "Luz",
    avatarInitials: "LU",
    password: "1234",
  },
] as const;

interface SessionPayload {
  userId: string;
  username: string;
  exp: number;
}

function getSessionSecret(): string {
  return (
    process.env.AUTH_SESSION_SECRET?.trim() ||
    "flujo-diario-m3-local-session-secret-v1"
  );
}

function toPublicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarInitials: user.avatarInitials,
  };
}

function signPayload(encodedPayload: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf-8");
  const bufB = Buffer.from(b, "utf-8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function authenticateUser(
  username: string,
  password: string
): AuthUser | null {
  const normalizedUsername = username.trim().toLowerCase();
  if (!normalizedUsername || !password) {
    return null;
  }

  const found = USERS.find(
    (u) => u.username.toLowerCase() === normalizedUsername
  );
  if (!found) {
    return null;
  }

  if (!safeEqual(password, found.password)) {
    return null;
  }

  return toPublicUser(found);
}

export function createSessionToken(user: AuthUser): string {
  const payload: SessionPayload = {
    userId: user.id,
    username: user.username,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf-8").toString(
    "base64url"
  );
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined): AuthUser | null {
  if (!token) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [encoded, providedSignature] = parts;
  if (!encoded || !providedSignature) {
    return null;
  }

  const expectedSignature = signPayload(encoded);
  if (!safeEqual(providedSignature, expectedSignature)) {
    return null;
  }

  try {
    const raw = Buffer.from(encoded, "base64url").toString("utf-8");
    const parsed = JSON.parse(raw) as Partial<SessionPayload>;

    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    const found = USERS.find((u) => u.id === parsed.userId);
    return found ? toPublicUser(found) : null;
  } catch {
    return null;
  }
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
