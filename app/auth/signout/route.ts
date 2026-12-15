import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** POST only, so a link or image on another site can't sign users out. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const res = NextResponse.redirect(new URL("/login", request.nextUrl.origin), { status: 303 });
  // Also drop any pages the app saved on this device (Chrome/Edge/Firefox; the app clears them itself too).
  res.headers.set("Clear-Site-Data", '"cache"');
  return res;
}
