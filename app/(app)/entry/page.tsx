import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, resolveDefaultMemberAmount } from "@/lib/utils";
import { EntryClient } from "@/components/entry-client";

export const dynamic = "force-dynamic";

export default async function EntryPage({
  searchParams,
}: {
  searchParams: Promise<{
    mode?: string;
    memberId?: string;
    month?: string;
    year?: string;
  }>;
}) {
  const params = await searchParams;
  const current = getCurrentPeriod();
  const parsedMonth = Number(params.month);
  const parsedYear = Number(params.year);

  const initialMonth =
    Number.isInteger(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
      ? parsedMonth
      : current.month;
  const initialYear =
    Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
      ? parsedYear
      : current.year;
  const initialMode: "income" | "expense" =
    params.mode === "expense" ? "expense" : "income";

  const supabase = await createClient();
  const [settingsRes, membersRes] = await Promise.all([
    supabase
      .from("app_settings")
      .select("total_balance, default_member_amount")
      .eq("singleton_key", true)
      .maybeSingle(),
    supabase
      .from("members")
      .select("id, name, mobile_number, created_at")
      .order("name", { ascending: true }),
  ]);

  return (
    <EntryClient
      members={membersRes.data ?? []}
      initialBalance={Number(settingsRes.data?.total_balance ?? 0)}
      defaultContributionAmount={resolveDefaultMemberAmount(
        settingsRes.data?.default_member_amount
      )}
      initialMode={initialMode}
      initialMemberId={params.memberId ?? ""}
      initialMonth={initialMonth}
      initialYear={initialYear}
    />
  );
}
