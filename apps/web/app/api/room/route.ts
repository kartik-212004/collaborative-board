import { NextRequest, NextResponse } from "next/server";

import { Prisma, prisma } from "@repo/prisma/client";
import { randomInt } from "node:crypto";
import { z } from "zod";

import { isAuthError, verifyAuth } from "@/lib/auth-middleware";

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 5;

const RoomBody = z.discriminatedUnion("type", [
  z.object({ type: z.literal("create") }),
  z.object({
    type: z.literal("join"),
    slug: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{5}$/),
  }),
]);

function generateRoomCode() {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_CODE_CHARS[randomInt(ROOM_CODE_CHARS.length)];
  return code;
}

// POST /api/room - create a room ({ type: "create" }) or check one exists ({ type: "join", slug })
export async function POST(request: NextRequest) {
  const auth = verifyAuth(request);
  if (isAuthError(auth)) return auth;

  const parsed = RoomBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Room codes are 5 letters or digits" }, { status: 400 });
  }
  const body = parsed.data;

  try {
    if (body.type === "join") {
      const room = await prisma.room.findUnique({ where: { slug: body.slug }, select: { slug: true } });
      return room
        ? NextResponse.json({ room })
        : NextResponse.json({ message: "Room not found" }, { status: 404 });
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const room = await prisma.room.create({
          data: { slug: generateRoomCode(), adminId: auth.id },
          select: { slug: true },
        });
        return NextResponse.json({ room }, { status: 201 });
      } catch (error) {
        const collision = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
        if (!collision) throw error;
      }
    }
    return NextResponse.json({ message: "Could not allocate a room code, try again" }, { status: 503 });
  } catch (error) {
    console.error("Room error:", error);
    return NextResponse.json({ message: "Failed to process room request" }, { status: 500 });
  }
}
