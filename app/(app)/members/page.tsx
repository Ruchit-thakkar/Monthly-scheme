import { createClient } from "@/lib/supabase/server";
import { MembersClient } from "@/components/members-client";

export const dynamic = "force-dynamic";

export default async function MembersPage() {
  const supabase = await createClient();
  const { data: members } = await supabase
    .from("members")
    .select("id, name, mobile_number, created_at")
    .order("name", { ascending: true });

  return <MembersClient initialMembers={members ?? []} />;
}
