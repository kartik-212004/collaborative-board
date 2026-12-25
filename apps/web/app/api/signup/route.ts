import { NextRequest, NextResponse } from "next/server";

import { Prisma, prisma } from "@repo/prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { signToken } from "@/lib/auth-middleware";

const SignUpBody = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z.email("Enter a valid email").trim().toLowerCase(),
  password: z.string().min(6, "Use at least 6 characters for your password").max(128),
});

export async function POST(request: NextRequest) {
  const parsed = SignUpBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid input";
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
  const { name, email, password } = parsed.data;

  try {
    const user = await prisma.user.create({
      data: { name, email, password: await bcrypt.hash(password, 10) },
      select: { id: true, name: true, email: true, photo: true },
    });
    return NextResponse.json({ success: true, data: { ...user, token: signToken(user) } }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { success: false, message: "An account with this email already exists" },
        { status: 409 }
      );
    }
    console.error("Signup error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
