import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "@/components/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = await createClient();
  const [{ data: claimsData }, { data: settings }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase
      .from("app_settings")
      .select("total_balance, default_member_amount, theme_mode, updated_at")
      .eq("singleton_key", true)
      .maybeSingle(),
  ]);

  const email =
    typeof claimsData?.claims?.email === "string"
      ? claimsData.claims.email
      : null;

  const rawDefault = settings?.default_member_amount;
  const initialDefaultAmount =
    rawDefault !== null && rawDefault !== undefined && Number(rawDefault) > 0
      ? Number(rawDefault)
      : null;

  return (
    <SettingsClient
      initialBalance={Number(settings?.total_balance ?? 0)}
      initialDefaultAmount={initialDefaultAmount}
      updatedAt={settings?.updated_at ?? null}
      adminEmail={email}
    />
  );
}
