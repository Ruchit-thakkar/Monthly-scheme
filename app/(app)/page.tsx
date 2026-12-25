import { createClient } from "@/lib/supabase/server";
import { getCurrentPeriod, resolveDefaultMemberAmount } from "@/lib/utils";
import { DashboardClient } from "@/components/dashboard-client";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { month, year } = getCurrentPeriod();

  const [settingsRes, membersRes, paymentsRes, expensesRes, payYearsRes, expYearsRes] =
    await Promise.all([
      supabase
        .from("app_settings")
        .select("total_balance, default_member_amount")
        .eq("singleton_key", true)
        .maybeSingle(),
      supabase
        .from("members")
        .select("id, name, mobile_number, created_at")
        .order("name", { ascending: true }),
      supabase
        .from("member_payments")
        .select("id, member_id, member_name, amount, month, year, status, payment_date")
        .eq("month", month)
        .eq("year", year),
      supabase
        .from("expenses")
        .select("id, title, description, amount, month, year, expense_date")
        .eq("month", month)
        .eq("year", year)
        .order("expense_date", { ascending: false }),
      supabase.from("member_payments").select("year"),
      supabase.from("expenses").select("year"),
    ]);

  const extraYears = [
    ...(payYearsRes.data?.map((r) => r.year) ?? []),
    ...(expYearsRes.data?.map((r) => r.year) ?? []),
  ];

  return (
    <DashboardClient
      initialMonth={month}
      initialYear={year}
      initialBalance={Number(settingsRes.data?.total_balance ?? 0)}
      initialDefaultAmount={resolveDefaultMemberAmount(
        settingsRes.data?.default_member_amount
      )}
      initialMembers={membersRes.data ?? []}
      initialPayments={paymentsRes.data ?? []}
      initialExpenses={expensesRes.data ?? []}
      extraYears={extraYears}
    />
  );
}
