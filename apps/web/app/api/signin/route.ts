import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@repo/prisma/client";
import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { signToken } from "@/lib/auth-middleware";

const SignInBody = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1).max(128),
});

const BCRYPT_PREFIX = /^\$2[aby]\$/;

function plaintextMatches(stored: string, given: string) {
  const a = Buffer.from(stored);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const parsed = SignInBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, message: "Email and password are required" }, { status: 400 });
  }
  const { email, password } = parsed.data;

  try {
    const user = await prisma.user.findUnique({ where: { email } });

    let valid = false;
    if (user && BCRYPT_PREFIX.test(user.password)) {
      valid = await bcrypt.compare(password, user.password);
    } else if (user && plaintextMatches(user.password, password)) {
      // Accounts created before hashing: upgrade the stored password on first successful sign-in.
      valid = true;
      await prisma.user.update({
        where: { id: user.id },
        data: { password: await bcrypt.hash(password, 10) },
      });
    }

    if (!user || !valid) {
      return NextResponse.json({ success: false, message: "Invalid email or password" }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      message: "Signin successful",
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        photo: user.photo,
        token: signToken({ id: user.id, email: user.email, name: user.name }),
      },
    });
  } catch (error) {
    console.error("Signin error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
