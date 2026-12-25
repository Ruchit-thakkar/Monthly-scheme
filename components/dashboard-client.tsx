"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  Wallet,
  CheckCircle2,
  Clock,
  ReceiptIndianRupee,
  Search,
  Phone,
  Calendar,
  ArrowRight,
  Trash2,
  Loader2,
  Users,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Expense, Member, MemberPayment } from "@/lib/database.types";
import {
  MONTHS,
  cn,
  formatDate,
  formatINR,
  formatMemberName,
  getMonthLabel,
  getYearOptions,
  resolveDefaultMemberAmount,
} from "@/lib/utils";
import { ConfirmModal } from "@/components/confirm-modal";
import { useToast } from "@/components/toast-provider";

interface DashboardClientProps {
  initialMonth: number;
  initialYear: number;
  initialBalance: number;
  initialDefaultAmount: number;
  initialMembers: Member[];
  initialPayments: MemberPayment[];
  initialExpenses: Expense[];
  extraYears: number[];
}

export function DashboardClient({
  initialMonth,
  initialYear,
  initialBalance,
  initialDefaultAmount,
  initialMembers,
  initialPayments,
  initialExpenses,
  extraYears,
}: DashboardClientProps) {
  const toast = useToast();
  const [month, setMonth] = useState(initialMonth);
  const [year, setYear] = useState(initialYear);
  const [balance, setBalance] = useState(initialBalance);
  const [defaultAmount, setDefaultAmount] = useState(initialDefaultAmount);
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [payments, setPayments] = useState<MemberPayment[]>(initialPayments);
  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses);
  const [loading, setLoading] = useState(false);

  const [memberSearch, setMemberSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Paid" | "Pending">("all");
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState(false);

  const yearOptions = useMemo(() => getYearOptions(extraYears), [extraYears]);

  const fetchPeriodData = useCallback(
    async (targetMonth: number, targetYear: number) => {
      setLoading(true);
      try {
        const supabase = createClient();
        const [settingsRes, membersRes, paymentsRes, expensesRes] =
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
              .eq("month", targetMonth)
              .eq("year", targetYear),
            supabase
              .from("expenses")
              .select("id, title, description, amount, month, year, expense_date")
              .eq("month", targetMonth)
              .eq("year", targetYear)
              .order("expense_date", { ascending: false }),
          ]);

        if (settingsRes.error) throw settingsRes.error;
        if (membersRes.error) throw membersRes.error;
        if (paymentsRes.error) throw paymentsRes.error;
        if (expensesRes.error) throw expensesRes.error;

        setBalance(Number(settingsRes.data?.total_balance ?? 0));
        setDefaultAmount(
          resolveDefaultMemberAmount(settingsRes.data?.default_member_amount)
        );
        setMembers(membersRes.data ?? []);
        setPayments(paymentsRes.data ?? []);
        setExpenses(expensesRes.data ?? []);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to load dashboard data."
        );
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  function handleMonthChange(nextMonth: number) {
    setMonth(nextMonth);
    void fetchPeriodData(nextMonth, year);
  }

  function handleYearChange(nextYear: number) {
    setYear(nextYear);
    void fetchPeriodData(month, nextYear);
  }

  async function handleConfirmDeleteExpense() {
    if (!expenseToDelete) return;
    setDeletingExpense(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("delete_expense", {
        p_expense_id: expenseToDelete.id,
      });
      if (error) throw error;

      const result = data as { total_balance?: number } | null;
      if (typeof result?.total_balance === "number") {
        setBalance(Number(result.total_balance));
      } else {
        setBalance((prev) => prev + Number(expenseToDelete.amount));
      }
      setExpenses((prev) => prev.filter((item) => item.id !== expenseToDelete.id));
      toast.success(
        `Deleted "${expenseToDelete.title}" and refunded ${formatINR(expenseToDelete.amount)}.`
      );
      setExpenseToDelete(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to delete expense."
      );
    } finally {
      setDeletingExpense(false);
    }
  }

  const memberStatuses = useMemo(() => {
    const paymentByMember = new Map<string, MemberPayment>();
    for (const p of payments) {
      paymentByMember.set(p.member_id, p);
    }

    return members.map((member) => {
      const payment = paymentByMember.get(member.id);
      const status: "Paid" | "Pending" =
        payment?.status === "Paid" ? "Paid" : "Pending";
      const amount = payment
        ? Number(payment.amount)
        : defaultAmount;
      return {
        member,
        payment,
        status,
        amount,
      };
    });
  }, [members, payments, defaultAmount]);

  const stats = useMemo(() => {
    let paidCount = 0;
    let paidTotal = 0;
    let pendingCount = 0;

    for (const row of memberStatuses) {
      if (row.status === "Paid") {
        paidCount += 1;
        paidTotal += row.amount;
      } else {
        pendingCount += 1;
      }
    }

    const expensesTotal = expenses.reduce(
      (sum, item) => sum + Number(item.amount),
      0
    );

    return {
      paidCount,
      paidTotal,
      pendingCount,
      pendingExpected: pendingCount * defaultAmount,
      expensesTotal,
    };
  }, [memberStatuses, expenses, defaultAmount]);

  const filteredMemberStatuses = useMemo(() => {
    const query = memberSearch.trim().toLowerCase();
    return memberStatuses.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      return (
        row.member.name.toLowerCase().includes(query) ||
        (row.member.mobile_number ?? "").toLowerCase().includes(query)
      );
    });
  }, [memberStatuses, memberSearch, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header & Top Dynamic Month/Year Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Financial overview for{" "}
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {getMonthLabel(month)} {year}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex-1 sm:flex-initial">
            <label htmlFor="filter-month" className="sr-only">
              Filter by month
            </label>
            <select
              id="filter-month"
              value={month}
              onChange={(e) => handleMonthChange(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-xs transition-colors focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="w-28 sm:w-28">
            <label htmlFor="filter-year" className="sr-only">
              Filter by year
            </label>
            <select
              id="filter-year"
              value={year}
              onChange={(e) => handleYearChange(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-xs transition-colors focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {loading && (
            <Loader2
              aria-label="Refreshing data"
              className="h-5 w-5 shrink-0 animate-spin text-emerald-600 dark:text-emerald-400"
            />
          )}
        </div>
      </div>

      {/* Prominent Total Balance Card */}
      <section className="relative overflow-hidden rounded-2xl border border-emerald-600/20 bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 p-6 text-white shadow-lg shadow-emerald-900/10 dark:border-emerald-500/25 dark:from-emerald-700 dark:via-emerald-800 dark:to-slate-900">
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-emerald-50 backdrop-blur-xs">
              <Wallet className="h-3.5 w-3.5" />
              Total Available Balance
            </div>
            <p className="tabular-nums mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">
              {formatINR(balance)}
            </p>
            <p className="mt-1.5 text-xs text-emerald-100/90">
              Live balance updated with every confirmed payment and expense
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/entry?mode=income&month=${month}&year=${year}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-emerald-700 shadow-xs transition-colors hover:bg-emerald-50"
            >
              <Plus className="h-4 w-4" />
              Record Entry
            </Link>
          </div>
        </div>

        {/* Decorative subtle glow */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
      </section>

      {/* Monthly Summary Pills */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Collected
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatINR(stats.paidTotal)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {stats.paidCount} of {members.length} member
            {members.length === 1 ? "" : "s"} paid
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pending
            </span>
            <Clock className="h-4 w-4 text-amber-500 dark:text-amber-400" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {stats.pendingCount} member{stats.pendingCount === 1 ? "" : "s"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {formatINR(stats.pendingExpected)} expected ({formatINR(defaultAmount)} each)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Month Expenses
            </span>
            <ReceiptIndianRupee className="h-4 w-4 text-rose-500 dark:text-rose-400" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatINR(stats.expensesTotal)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {expenses.length} recorded expense{expenses.length === 1 ? "" : "s"}
          </p>
        </div>
      </section>

      {/* Members Payment Status List */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Members Payment Status
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {getMonthLabel(month)} {year} contributions
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search member…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 sm:w-48 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
              />
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
              {(["all", "Paid", "Pending"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                    statusFilter === tab
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  )}
                >
                  {tab === "all" ? "All" : tab}
                </button>
              ))}
            </div>
          </div>
        </div>

        {members.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <Users className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No members added yet
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
              Add members first to start tracking monthly {formatINR(defaultAmount)} contributions.
            </p>
            <Link
              href="/members"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600"
            >
              Go to Members
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : filteredMemberStatuses.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No members match your current filter.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredMemberStatuses.map(({ member, payment, status, amount }) => (
              <li
                key={member.id}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {formatMemberName(member.name)}
                    </p>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                        status === "Paid"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                      )}
                    >
                      {status === "Paid" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {status}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    {member.mobile_number && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {member.mobile_number}
                      </span>
                    )}
                    {status === "Paid" && payment?.payment_date && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Paid {formatDate(payment.payment_date)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span
                    className={cn(
                      "tabular-nums text-sm font-bold",
                      status === "Paid"
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-slate-500 dark:text-slate-400"
                    )}
                  >
                    {formatINR(amount)}
                  </span>

                  <Link
                    href={`/entry?mode=income&memberId=${member.id}&month=${month}&year=${year}`}
                    className={cn(
                      "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                      status === "Paid"
                        ? "border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        : "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600"
                    )}
                  >
                    {status === "Paid" ? "Edit" : "Mark Paid"}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Expenses Report List */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Expenses Report
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All expenses logged in {getMonthLabel(month)} {year}
            </p>
          </div>
          <Link
            href={`/entry?mode=expense&month=${month}&year=${year}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Expense
          </Link>
        </div>

        {expenses.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <ReceiptIndianRupee className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No expenses recorded
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Expenses logged for {getMonthLabel(month)} {year} will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {expenses.map((expense) => (
              <li
                key={expense.id}
                className="flex items-start justify-between gap-4 px-4 py-4 transition-colors hover:bg-slate-50/70 sm:px-5 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {expense.title}
                    </p>
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Calendar className="h-3 w-3" />
                      {formatDate(expense.expense_date)}
                    </span>
                  </div>
                  {expense.description ? (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {expense.description}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs italic text-slate-400 dark:text-slate-500">
                      No description provided
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="tabular-nums text-sm font-bold text-rose-600 dark:text-rose-400">
                    -{formatINR(expense.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExpenseToDelete(expense)}
                    aria-label={`Delete expense ${expense.title}`}
                    title="Delete & refund"
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmModal
        open={Boolean(expenseToDelete)}
        title="Delete expense?"
        description={
          expenseToDelete ? (
            <p>
              Remove{" "}
              <span className="font-semibold text-slate-900 dark:text-white">
                {expenseToDelete.title}
              </span>{" "}
              and refund{" "}
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {formatINR(expenseToDelete.amount)}
              </span>{" "}
              back to the Total Balance?
            </p>
          ) : null
        }
        confirmLabel="Delete & Refund"
        tone="rose"
        loading={deletingExpense}
        onConfirm={handleConfirmDeleteExpense}
        onCancel={() => setExpenseToDelete(null)}
      />
    </div>
  );
}
