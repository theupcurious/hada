import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { listPendingApprovals } from "@/lib/approvals-server";

export const dynamic = "force-dynamic";

/**
 * Actions waiting for approval across every conversation (General and each
 * Space). They are resolved through POST /api/chat/confirm-action.
 */
export async function GET() {
  const supabase = await createClient();
  const { user, error: authError } = await getAuthenticatedUser(supabase);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ approvals: await listPendingApprovals(supabase, user.id) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load approvals" }, { status: 500 });
  }
}
