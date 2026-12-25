"use client";

import { useState, type FormEvent } from "react";
import {
  Moon,
  Sun,
  Wallet,
  LogOut,
  Loader2,
  Plus,
  Minus,
  PencilLine,
  ShieldCheck,
  IndianRupee,
  RotateCcw,
  Check,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/components/toast-provider";
import { ConfirmModal } from "@/components/confirm-modal";
import {
  DEFAULT_CONTRIBUTION_AMOUNT,
  cn,
  formatDate,
  formatINR,
} from "@/lib/utils";

type AdjustMode = "add" | "subtract" | "set";

export function SettingsClient({
  initialBalance,
  initialDefaultAmount,
  updatedAt,
  adminEmail,
}: {
  initialBalance: number;
  initialDefaultAmount: number | null;
  updatedAt: string | null;
  adminEmail: string | null;
}) {
  const { theme, setTheme, syncingTheme } = useTheme();
  const toast = useToast();

  // Default Member Contribution Amount state
  const [savedDefaultAmount, setSavedDefaultAmount] = useState<number | null>(
    initialDefaultAmount
  );
  const [defaultAmountInput, setDefaultAmountInput] = useState(
    String(initialDefaultAmount ?? DEFAULT_CONTRIBUTION_AMOUNT)
  );
  const [defaultAmountError, setDefaultAmountError] = useState<string | null>(
    null
  );
  const [savingDefault, setSavingDefault] = useState(false);
  const [resetDefaultOpen, setResetDefaultOpen] = useState(false);
  const [resettingDefault, setResettingDefault] = useState(false);

  // Total Balance state
  const [balance, setBalance] = useState(initialBalance);
  const [lastUpdated, setLastUpdated] = useState(updatedAt);
  const [adjustMode, setAdjustMode] = useState<AdjustMode>("add");
  const [amountInput, setAmountInput] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [updatingBalance, setUpdatingBalance] = useState(false);

  const activeDefaultAmount =
    savedDefaultAmount ?? DEFAULT_CONTRIBUTION_AMOUNT;
  const parsedDefaultInput = Number(defaultAmountInput);
  const isDefaultUnchanged =
    savedDefaultAmount !== null &&
    defaultAmountInput.trim() !== "" &&
    parsedDefaultInput === savedDefaultAmount;

  async function handleSaveDefaultAmount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = defaultAmountInput.trim();
    const num = Number(trimmed);

    if (!trimmed || !Number.isFinite(num) || num <= 0) {
      setDefaultAmountError("Amount must be a positive number greater than 0.");
      return;
    }

    setDefaultAmountError(null);
    setSavingDefault(true);
    const isInsert = savedDefaultAmount === null;

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("app_settings")
        .upsert(
          {
            singleton_key: true,
            default_member_amount: num,
          },
          { onConflict: "singleton_key" }
        )
        .select("default_member_amount, updated_at")
        .single();

      if (error) throw error;

      const persisted = Number(data?.default_member_amount ?? num);
      setSavedDefaultAmount(persisted);
      setDefaultAmountInput(String(persisted));
      if (data?.updated_at) setLastUpdated(data.updated_at);

      toast.success(
        isInsert
          ? `Default member amount saved (${formatINR(persisted)}).`
          : `Default member amount updated to ${formatINR(persisted)}.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to save default member amount."
      );
    } finally {
      setSavingDefault(false);
    }
  }

  async function handleConfirmResetDefault() {
    setResettingDefault(true);
    setDefaultAmountError(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("app_settings")
        .update({ default_member_amount: null })
        .eq("singleton_key", true)
        .select("updated_at")
        .maybeSingle();

      if (error) throw error;

      setSavedDefaultAmount(null);
      setDefaultAmountInput(String(DEFAULT_CONTRIBUTION_AMOUNT));
      if (data?.updated_at) setLastUpdated(data.updated_at);
      setResetDefaultOpen(false);
      toast.success(
        `Default member amount reset to base ${formatINR(DEFAULT_CONTRIBUTION_AMOUNT)}.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to reset default member amount."
      );
    } finally {
      setResettingDefault(false);
    }
  }

  const parsedAmount = Number(amountInput);
  const validAmount =
    amountInput.trim() !== "" &&
    Number.isFinite(parsedAmount) &&
    (adjustMode === "set" ? true : parsedAmount >= 0);

  const previewBalance = !validAmount
    ? balance
    : adjustMode === "set"
      ? parsedAmount
      : adjustMode === "add"
        ? balance + parsedAmount
        : balance - parsedAmount;

  function handleBalanceFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!validAmount) {
      toast.error("Please enter a valid numeric amount.");
      return;
    }
    setConfirmOpen(true);
  }

  async function handleConfirmBalanceUpdate() {
    if (!validAmount) return;
    setUpdatingBalance(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("adjust_total_balance", {
        p_mode: adjustMode,
        p_amount: parsedAmount,
      });

      if (error) throw error;

      const result = data as { total_balance?: number } | null;
      const nextBalance =
        typeof result?.total_balance === "number"
          ? Number(result.total_balance)
          : previewBalance;

      setBalance(nextBalance);
      setLastUpdated(new Date().toISOString());
      setAmountInput("");
      setConfirmOpen(false);
      toast.success(`Total balance updated to ${formatINR(nextBalance)}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update total balance."
      );
    } finally {
      setUpdatingBalance(false);
    }
  }

  async function handleThemeSwitch(next: "light" | "dark") {
    await setTheme(next, true);
    toast.success(`Switched to ${next === "dark" ? "Dark" : "Light"} Mode.`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Customize appearance, default contribution amount, total balance, and
          admin session
        </p>
      </div>

      {/* Theme Mode */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
              {theme === "dark" ? (
                <Moon className="h-5 w-5" />
              ) : (
                <Sun className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Theme Mode
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose between Light and Dark appearance (synced to database)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {syncingTheme && (
              <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
            )}
            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleThemeSwitch("light")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all",
                  theme === "light"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                )}
              >
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                Light
              </button>
              <button
                type="button"
                onClick={() => handleThemeSwitch("dark")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all",
                  theme === "dark"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                )}
              >
                <Moon className="h-3.5 w-3.5 text-indigo-400" />
                Dark
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Default Member Contribution Amount */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
              <IndianRupee className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Default Member Contribution Amount
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Auto-fills new member collection entries without changing past
                payments
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-left sm:text-right dark:border-amber-900/60 dark:bg-amber-500/10">
            <p className="text-[11px] font-medium uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Active Default
            </p>
            <p className="tabular-nums text-lg font-extrabold text-amber-800 dark:text-amber-200">
              {formatINR(activeDefaultAmount)}
            </p>
            <p className="text-[10px] text-amber-700/80 dark:text-amber-300/80">
              {savedDefaultAmount !== null ? "Saved in Supabase" : "Base fallback"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveDefaultAmount} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="default-member-amount"
              className="block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Default Member Contribution Amount (₹)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                ₹
              </span>
              <input
                id="default-member-amount"
                type="number"
                step="any"
                min="1"
                value={defaultAmountInput}
                onChange={(e) => {
                  setDefaultAmountInput(e.target.value);
                  if (defaultAmountError) setDefaultAmountError(null);
                }}
                placeholder={String(DEFAULT_CONTRIBUTION_AMOUNT)}
                aria-invalid={Boolean(defaultAmountError)}
                className={cn(
                  "tabular-nums w-full rounded-xl border bg-slate-50 py-2.5 pl-8 pr-4 text-base font-bold text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-800",
                  defaultAmountError
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-600"
                    : "border-slate-200 focus:border-emerald-500 focus:ring-emerald-500/20 dark:border-slate-700"
                )}
              />
            </div>

            {defaultAmountError && (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {defaultAmountError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="submit"
              disabled={savingDefault || resettingDefault || isDefaultUnchanged}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:hover:bg-emerald-600"
            >
              {savingDefault ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {savedDefaultAmount === null ? "Saving…" : "Updating…"}
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  {savedDefaultAmount === null ? "Save Default" : "Update Default"}
                </>
              )}
            </button>

            <button
              type="button"
              disabled={
                savingDefault || resettingDefault || savedDefaultAmount === null
              }
              onClick={() => setResetDefaultOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
              Reset to ₹{DEFAULT_CONTRIBUTION_AMOUNT}
            </button>
          </div>
        </form>
      </section>

      {/* Total Balance Management */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Total Balance Management
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manually add, subtract, or set the overall Total Balance
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-left sm:text-right dark:border-emerald-900/60 dark:bg-emerald-500/10">
            <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Current Balance
            </p>
            <p className="tabular-nums text-xl font-extrabold text-emerald-800 dark:text-emerald-200">
              {formatINR(balance)}
            </p>
            {lastUpdated && (
              <p className="text-[10px] text-emerald-700/75 dark:text-emerald-300/75">
                Updated {formatDate(lastUpdated)}
              </p>
            )}
          </div>
        </div>

        <form onSubmit={handleBalanceFormSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setAdjustMode("add")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all sm:text-sm",
                adjustMode === "add"
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500/70 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300"
              )}
            >
              <Plus className="h-4 w-4" />
              Add
            </button>

            <button
              type="button"
              onClick={() => setAdjustMode("subtract")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all sm:text-sm",
                adjustMode === "subtract"
                  ? "border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-500/70 dark:bg-rose-500/15 dark:text-rose-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300"
              )}
            >
              <Minus className="h-4 w-4" />
              Subtract
            </button>

            <button
              type="button"
              onClick={() => setAdjustMode("set")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all sm:text-sm",
                adjustMode === "set"
                  ? "border-sky-500 bg-sky-50 text-sky-700 dark:border-sky-500/70 dark:bg-sky-500/15 dark:text-sky-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300"
              )}
            >
              <PencilLine className="h-4 w-4" />
              Set Exact
            </button>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="balance-amount"
              className="block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              {adjustMode === "add"
                ? "Amount to Add (₹)"
                : adjustMode === "subtract"
                  ? "Amount to Subtract (₹)"
                  : "New Total Balance (₹)"}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                ₹
              </span>
              <input
                id="balance-amount"
                type="number"
                step="any"
                min={adjustMode === "set" ? undefined : "0"}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder={adjustMode === "set" ? String(balance) : "0"}
                className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-8 pr-4 text-base font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
              />
            </div>
          </div>

          {validAmount && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/50">
              <span className="text-slate-500 dark:text-slate-400">
                Resulting Total Balance
              </span>
              <span className="tabular-nums font-bold text-slate-900 dark:text-white">
                {formatINR(previewBalance)}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={!validAmount}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:hover:bg-emerald-600"
          >
            Update Total Balance
          </button>
        </form>
      </section>

      {/* Admin Session & Logout */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Admin Session
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Signed in as{" "}
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {adminEmail || "Admin"}
                </span>
              </p>
            </div>
          </div>

          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-5 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 sm:w-auto dark:border-rose-900/60 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </button>
          </form>
        </div>
      </section>

      {/* Reset Default Contribution Amount Modal */}
      <ConfirmModal
        open={resetDefaultOpen}
        title="Reset default contribution amount?"
        description={
          <p>
            Clear the custom default ({formatINR(savedDefaultAmount ?? DEFAULT_CONTRIBUTION_AMOUNT)})
            and fall back to the base amount of{" "}
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatINR(DEFAULT_CONTRIBUTION_AMOUNT)}
            </span>
            ? Past payment records will not be affected.
          </p>
        }
        confirmLabel="Reset to ₹500"
        tone="amber"
        loading={resettingDefault}
        onConfirm={handleConfirmResetDefault}
        onCancel={() => setResetDefaultOpen(false)}
      />

      {/* Balance Update Modal */}
      <ConfirmModal
        open={confirmOpen}
        title="Confirm Balance Update"
        description={
          <div className="space-y-2.5">
            <p>Are you sure you want to update the overall Total Balance?</p>
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/70">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">
                  Current Balance
                </span>
                <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                  {formatINR(balance)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">
                  Action
                </span>
                <span className="font-semibold capitalize text-slate-900 dark:text-white">
                  {adjustMode === "set" ? "Set Exact" : adjustMode} (
                  {formatINR(validAmount ? parsedAmount : 0)})
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400">
                  New Balance
                </span>
                <span className="tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                  {formatINR(previewBalance)}
                </span>
              </div>
            </div>
          </div>
        }
        confirmLabel="Confirm Update"
        tone={adjustMode === "subtract" ? "rose" : "emerald"}
        loading={updatingBalance}
        onConfirm={handleConfirmBalanceUpdate}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
