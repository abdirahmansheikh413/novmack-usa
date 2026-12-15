import { NextResponse, type NextRequest } from "next/server";
import { getMembership, getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { signedUrls } from "@/lib/services/documents";

/**
 * Opens a stored file. The documents row is read through RLS first, so a user only ever gets a
 * link for a file they're allowed to see; the link itself expires after five minutes.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user?.emailVerified || !(await getMembership())) return new NextResponse("Not found", { status: 404 });
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: doc } = await supabase.from("documents").select("path").eq("id", id).maybeSingle();
  if (!doc) return new NextResponse("Not found", { status: 404 });
  const urls = await signedUrls([doc.path]);
  const url = urls[doc.path];
  if (!url) return new NextResponse("Not found", { status: 404 });
  const res = NextResponse.redirect(url, 303);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
