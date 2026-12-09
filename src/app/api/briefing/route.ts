import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { buildBriefing } from "@/lib/briefing-server";

export const dynamic = "force-dynamic";

/**
 * The morning briefing on the chat home: today's calendar, unread mail,
 * approvals waiting, and workflow results from the last day.
 */
export async function GET() {
  const supabase = await createClient();
  const { user, error: authError } = await getAuthenticatedUser(supabase);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const briefing = await buildBriefing(supabase, user.id, new Date());
  return NextResponse.json(briefing, { headers: { "Cache-Control": "no-store" } });
}
