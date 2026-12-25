import { NextRequest, NextResponse } from "next/server";

import jwt from "jsonwebtoken";

const TOKEN_TTL = "7d";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

function secret(): string {
  const key = process.env.SECRET_KEY;
  if (!key) throw new Error("SECRET_KEY is not set");
  return key;
}

export function signToken(user: AuthUser): string {
  return jwt.sign({ id: user.id, email: user.email, name: user.name }, secret(), { expiresIn: TOKEN_TTL });
}

export function verifyAuth(request: NextRequest): AuthUser | NextResponse {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ message: "Not signed in" }, { status: 401 });
  }

  try {
    const payload = jwt.verify(token, secret());
    if (typeof payload === "object" && typeof payload.id === "string") {
      return { id: payload.id, email: payload.email, name: payload.name };
    }
  } catch {
    // Fall through: expired and malformed tokens both mean "sign in again".
  }
  return NextResponse.json({ message: "Session expired, please sign in again" }, { status: 401 });
}

export function isAuthError(result: AuthUser | NextResponse): result is NextResponse {
  return result instanceof NextResponse;
}
