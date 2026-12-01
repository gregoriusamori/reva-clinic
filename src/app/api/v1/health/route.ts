import { NextResponse } from "next/server";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: APP_NAME,
    tagline: APP_TAGLINE,
    version: "v1",
    timestamp: new Date().toISOString(),
  });
}
