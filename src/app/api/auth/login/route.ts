import { NextResponse } from "next/server";
import {
  authenticateUser,
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import type { AuthResponse } from "@/types/auth";
import type { ApiErrorResponse } from "@/types/task";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiErrorResponse>(
      { error: "El cuerpo de la petición debe ser JSON válido." },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json<ApiErrorResponse>(
      { error: "Ingresa tu usuario y contraseña." },
      { status: 400 }
    );
  }

  const { username, password } = body as Record<string, unknown>;
  if (typeof username !== "string" || typeof password !== "string") {
    return NextResponse.json<ApiErrorResponse>(
      { error: "El usuario y la contraseña deben ser cadenas de texto." },
      { status: 400 }
    );
  }

  if (!username.trim() || !password) {
    return NextResponse.json<ApiErrorResponse>(
      { error: "Completa tu usuario y contraseña para continuar." },
      { status: 400 }
    );
  }

  const user = authenticateUser(username, password);
  if (!user) {
    return NextResponse.json<ApiErrorResponse>(
      { error: "Usuario o contraseña incorrectos." },
      { status: 401 }
    );
  }

  const token = createSessionToken(user);
  const response = NextResponse.json<AuthResponse>({ user }, { status: 200 });
  response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
