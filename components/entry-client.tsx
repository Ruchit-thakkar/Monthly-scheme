"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Wallet,
  Loader2,
  Users,
  ArrowRight,
  ReceiptIndianRupee,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Member, MemberPayment } from "@/lib/database.types";
import {
  MONTHS,
  cn,
  dateInputToISOString,
  formatDate,
  formatINR,
  formatMemberName,
  getMonthLabel,
  getYearOptions,
  toDateInputValue,
} from "@/lib/utils";
import { ConfirmModal } from "@/components/confirm-modal";
import { useToast } from "@/components/toast-provider";

interface EntryClientProps {
  members: Member[];
  initialBalance: number;
  defaultContributionAmount: number;
  initialMode: "income" | "expense";
  initialMemberId: string;
  initialMonth: number;
  initialYear: number;
}

export function EntryClient({
  members,
  initialBalance,
  defaultContributionAmount,
  initialMode,
  initialMemberId,
  initialMonth,
  initialYear,
}: EntryClientProps) {
  const toast = useToast();
  const [mode, setMode] = useState<"income" | "expense">(initialMode);
  const [balance, setBalance] = useState(initialBalance);
  const yearOptions = useMemo(() => getYearOptions([initialYear]), [initialYear]);

  // Incoming Money Entry state
  const [selectedMemberId, setSelectedMemberId] = useState(
    initialMemberId && members.some((m) => m.id === initialMemberId)
      ? initialMemberId
      : members[0]?.id ?? ""
  );
  const [payMonth, setPayMonth] = useState(initialMonth);
  const [payYear, setPayYear] = useState(initialYear);
  const [payAmount, setPayAmount] = useState(String(defaultContributionAmount));
  const [payDate, setPayDate] = useState(toDateInputValue());
  const [existingPayment, setExistingPayment] = useState<MemberPayment | null>(
    null
  );
  const [checkingPayment, setCheckingPayment] = useState(false);

  // Payment confirmation modal
  const [confirmAction, setConfirmAction] = useState<"Paid" | "Pending" | null>(
    null
  );
  const [savingPayment, setSavingPayment] = useState(false);

  // Expense Entry state
  const [expTitle, setExpTitle] = useState("");
  const [expDescription, setExpDescription] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(toDateInputValue());
  const [expMonth, setExpMonth] = useState(initialMonth);
  const [expYear, setExpYear] = useState(initialYear);
  const [savingExpense, setSavingExpense] = useState(false);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) ?? null,
    [members, selectedMemberId]
  );

  useEffect(() => {
    if (!selectedMemberId) {
      return;
    }

    let cancelled = false;
    const supabase = createClient();

    supabase
      .from("member_payments")
      .select("id, member_id, member_name, amount, month, year, status, payment_date")
      .eq("member_id", selectedMemberId)
      .eq("month", payMonth)
      .eq("year", payYear)
      .maybeSingle()
      .then(
        ({ data }) => {
          if (cancelled) return;
          setExistingPayment(data ?? null);
          setPayAmount(
            data?.amount ? String(data.amount) : String(defaultContributionAmount)
          );
          setCheckingPayment(false);
        },
        () => {
          if (cancelled) return;
          setExistingPayment(null);
          setCheckingPayment(false);
        }
      );

    return () => {
      cancelled = true;
    };
  }, [selectedMemberId, payMonth, payYear, defaultContributionAmount]);

  function handleExpenseDateChange(value: string) {
    setExpDate(value);
    const parts = value.split("-").map(Number);
    if (parts.length === 3 && parts[0] && parts[1]) {
      setExpYear(parts[0]);
      setExpMonth(parts[1]);
    }
  }

  function validatePaymentInput(): number | null {
    if (!selectedMember) {
      toast.error("Please select a member.");
      return null;
    }
    const parsedAmount = Number(payAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error("Please enter a valid positive amount.");
      return null;
    }
    return parsedAmount;
  }

  function openPaidConfirmation() {
    if (validatePaymentInput() === null) return;
    setConfirmAction("Paid");
  }

  function openPendingConfirmation() {
    if (validatePaymentInput() === null) return;
    if (existingPayment?.status === "Paid") {
      setConfirmAction("Pending");
    } else {
      void executeSavePayment("Pending");
    }
  }

  async function executeSavePayment(status: "Paid" | "Pending") {
    const amountNum = validatePaymentInput();
    if (amountNum === null || !selectedMember) return;

    setSavingPayment(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("record_member_payment", {
        p_member_id: selectedMember.id,
        p_month: payMonth,
        p_year: payYear,
        p_amount: amountNum,
        p_status: status,
        p_payment_date: dateInputToISOString(payDate),
      });

      if (error) throw error;

      const result = data as {
        payment?: MemberPayment;
        delta?: number;
        total_balance?: number;
      } | null;

      if (result?.payment) {
        setExistingPayment(result.payment);
      }
      if (typeof result?.total_balance === "number") {
        setBalance(Number(result.total_balance));
      }

      if (status === "Paid") {
        toast.success(
          `Confirmed ${formatINR(amountNum)} from ${formatMemberName(selectedMember.name)} for ${getMonthLabel(payMonth)} ${payYear}.`
        );
      } else {
        toast.info(
          `Saved ${formatMemberName(selectedMember.name)} as Pending for ${getMonthLabel(payMonth)} ${payYear}.`
        );
      }
      setConfirmAction(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save payment entry."
      );
    } finally {
      setSavingPayment(false);
    }
  }

  async function handleExpenseSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = expTitle.trim();
    const description = expDescription.trim();
    const amountNum = Number(expAmount);

    if (!title) {
      toast.error("Expense title is required.");
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      toast.error("Please enter a valid expense amount greater than 0.");
      return;
    }

    setSavingExpense(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("record_expense", {
        p_title: title,
        p_description: description,
        p_amount: amountNum,
        p_month: expMonth,
        p_year: expYear,
        p_expense_date: dateInputToISOString(expDate),
      });

      if (error) throw error;

      const result = data as { total_balance?: number } | null;
      if (typeof result?.total_balance === "number") {
        setBalance(Number(result.total_balance));
      } else {
        setBalance((prev) => prev - amountNum);
      }

      setExpTitle("");
      setExpDescription("");
      setExpAmount("");
      toast.success(
        `Expense "${title}" (${formatINR(amountNum)}) deducted from balance.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to record expense."
      );
    } finally {
      setSavingExpense(false);
    }
  }

  const parsedPayAmount = Number(payAmount) || 0;
  const parsedExpAmount = Number(expAmount) || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Entry
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Record incoming member collections or log expenses
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Balance
          </span>
          <span className="tabular-nums text-sm font-bold text-slate-900 dark:text-white">
            {formatINR(balance)}
          </span>
        </div>
      </div>

      {/* Prominent Toggle Switch */}
      <div
        role="tablist"
        aria-label="Entry type"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-100 p-1.5 dark:border-slate-800 dark:bg-slate-900"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "income"}
          onClick={() => setMode("income")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all",
            mode === "income"
              ? "bg-emerald-600 text-white shadow-sm dark:bg-emerald-500"
              : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          )}
        >
          <ArrowDownLeft className="h-4 w-4 shrink-0" />
          <span className="truncate">Incoming Money</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === "expense"}
          onClick={() => setMode("expense")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all",
            mode === "expense"
              ? "bg-rose-600 text-white shadow-sm dark:bg-rose-500"
              : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          )}
        >
          <ArrowUpRight className="h-4 w-4 shrink-0" />
          <span className="truncate">Expense Entry</span>
        </button>
      </div>

      {/* (A) Incoming Money Entry */}
      {mode === "income" && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-5 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              <ArrowDownLeft className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Incoming Money Entry (Member Collection)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adds the confirmed contribution directly to Total Balance.
              </p>
            </div>
          </div>

          {members.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 px-6 py-10 text-center dark:border-slate-700">
              <Users className="mb-2.5 h-8 w-8 text-slate-400" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Add members first
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                You need at least one member before recording incoming monthly
                contributions.
              </p>
              <Link
                href="/members"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600"
              >
                Go to Members
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Member Selection */}
              <div className="space-y-1.5">
                <label
                  htmlFor="entry-member"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Select Member
                </label>
                <select
                  id="entry-member"
                  value={selectedMemberId}
                  onChange={(e) => {
                    setCheckingPayment(true);
                    setSelectedMemberId(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {formatMemberName(m.name)}
                      {m.mobile_number ? ` (${m.mobile_number})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Dynamic Month & Year */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="pay-month"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Month
                  </label>
                  <select
                    id="pay-month"
                    value={payMonth}
                    onChange={(e) => {
                      setCheckingPayment(true);
                      setPayMonth(Number(e.target.value));
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                  >
                    {MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pay-year"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Year
                  </label>
                  <select
                    id="pay-year"
                    value={payYear}
                    onChange={(e) => {
                      setCheckingPayment(true);
                      setPayYear(Number(e.target.value));
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pay-date"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Payment Date
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Current Status Indicator */}
              <div
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs",
                  existingPayment?.status === "Paid"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-500/10 dark:text-emerald-300"
                    : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-500/10 dark:text-amber-300"
                )}
              >
                <div className="flex items-center gap-2">
                  {checkingPayment ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : existingPayment?.status === "Paid" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <Clock className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {checkingPayment
                      ? "Checking payment status…"
                      : existingPayment?.status === "Paid"
                        ? `Already marked Paid (${formatINR(existingPayment.amount)}) on ${formatDate(existingPayment.payment_date)}.`
                        : `Currently Pending for ${getMonthLabel(payMonth)} ${payYear}.`}
                  </span>
                </div>
              </div>

              {/* Amount (auto-filled from app_settings.default_member_amount) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="pay-amount"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Amount (₹)
                  </label>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    Default: {formatINR(defaultContributionAmount)}
                  </span>
                </div>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                    ₹
                  </span>
                  <input
                    id="pay-amount"
                    type="number"
                    min="1"
                    step="any"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-8 pr-4 text-base font-bold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                <button
                  type="button"
                  disabled={savingPayment || checkingPayment}
                  onClick={openPaidConfirmation}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:hover:bg-emerald-600"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Paid ({formatINR(parsedPayAmount)})
                </button>

                <button
                  type="button"
                  disabled={savingPayment || checkingPayment}
                  onClick={openPendingConfirmation}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3 text-sm font-semibold text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-60 dark:border-amber-800/70 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                >
                  <Clock className="h-4 w-4" />
                  Save as Pending
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* (B) Expense Entry */}
      {mode === "expense" && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-5 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
              <ReceiptIndianRupee className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Expense Entry
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Subtracted directly from Total Balance and logged in the monthly
                report.
              </p>
            </div>
          </div>

          <form onSubmit={handleExpenseSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="exp-title"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="exp-title"
                type="text"
                required
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="e.g. Tea & Snacks for Meeting"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="exp-description"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Description
              </label>
              <textarea
                id="exp-description"
                rows={3}
                value={expDescription}
                onChange={(e) => setExpDescription(e.target.value)}
                placeholder="Details about what the expense was for…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="exp-amount"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Amount (₹) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                    ₹
                  </span>
                  <input
                    id="exp-amount"
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="0"
                    className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-8 pr-4 text-base font-bold text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="exp-date"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Expense Date
                </label>
                <input
                  id="exp-date"
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => handleExpenseDateChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="exp-month"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Report Month
                </label>
                <select
                  id="exp-month"
                  value={expMonth}
                  onChange={(e) => setExpMonth(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                >
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="exp-year"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Report Year
                </label>
                <select
                  id="exp-year"
                  value={expYear}
                  onChange={(e) => setExpYear(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {parsedExpAmount > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                <span className="text-slate-500 dark:text-slate-400">
                  Balance after expense
                </span>
                <span
                  className={cn(
                    "tabular-nums font-bold",
                    balance - parsedExpAmount < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-slate-900 dark:text-white"
                  )}
                >
                  {formatINR(balance - parsedExpAmount)}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingExpense}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-rose-600/20 transition-colors hover:bg-rose-700 disabled:opacity-60 dark:bg-rose-500 dark:hover:bg-rose-600"
            >
              {savingExpense ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving Expense…
                </>
              ) : (
                <>
                  <ArrowUpRight className="h-4 w-4" />
                  Add Expense &amp; Subtract from Balance
                </>
              )}
            </button>
          </form>
        </section>
      )}

      {/* Payment Confirmation Modal */}
      <ConfirmModal
        open={confirmAction !== null}
        title={
          confirmAction === "Paid"
            ? "Confirm Payment Received"
            : "Mark Payment as Pending?"
        }
        description={
          confirmAction === "Paid" ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                Do you want to confirm? Has the payment been received?
              </p>
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/70">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    Member
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatMemberName(selectedMember?.name)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    Period
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {getMonthLabel(payMonth)} {payYear}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    Amount
                  </span>
                  <span className="tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                    {formatINR(parsedPayAmount)}
                  </span>
                </div>
              </div>
              {existingPayment?.status === "Paid" && (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  Note: This member is already marked Paid (
                  {formatINR(existingPayment.amount)}). Only the difference will
                  be adjusted on Total Balance.
                </p>
              )}
            </div>
          ) : (
            <p>
              Changing{" "}
              <span className="font-semibold text-slate-900 dark:text-white">
                {formatMemberName(selectedMember?.name)}
              </span>{" "}
              back to <span className="font-semibold">Pending</span> will deduct{" "}
              <span className="tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                {formatINR(existingPayment?.amount ?? 0)}
              </span>{" "}
              from Total Balance. Continue?
            </p>
          )
        }
        confirmLabel={confirmAction === "Paid" ? "Confirm" : "Mark Pending"}
        tone={confirmAction === "Paid" ? "emerald" : "amber"}
        loading={savingPayment}
        onConfirm={() => {
          if (confirmAction) {
            void executeSavePayment(confirmAction);
          }
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
