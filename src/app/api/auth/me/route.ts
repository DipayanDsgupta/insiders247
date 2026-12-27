import { NextResponse } from "next/server";
import { getCurrentAdmin, getCurrentUser } from "@/lib/auth";

export async function GET() {
  const [user, admin] = await Promise.all([
    getCurrentUser(),
    getCurrentAdmin(),
  ]);
  return NextResponse.json({ user, admin });
}
