"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  UserPlus,
  Pencil,
  Trash2,
  Phone,
  Search,
  Loader2,
  Users,
  X,
  Check,
  Calendar,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Member } from "@/lib/database.types";
import { formatDate, formatMemberName } from "@/lib/utils";
import { ConfirmModal } from "@/components/confirm-modal";
import { useToast } from "@/components/toast-provider";

export function MembersClient({ initialMembers }: { initialMembers: Member[] }) {
  const toast = useToast();
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [search, setSearch] = useState("");

  // Add Member form state
  const [name, setName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [saving, setSaving] = useState(false);

  // Edit modal state
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [editName, setEditName] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [updating, setUpdating] = useState(false);

  // Delete modal state
  const [deletingMember, setDeletingMember] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredMembers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(query) ||
        (m.mobile_number ?? "").toLowerCase().includes(query)
    );
  }, [members, search]);

  function sortMembers(list: Member[]): Member[] {
    return [...list].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    );
  }

  async function handleAddMember(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = formatMemberName(name);
    const trimmedMobile = mobileNumber.trim();

    if (!trimmedName) {
      toast.error("Member name is required.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("members")
        .insert({
          name: trimmedName,
          mobile_number: trimmedMobile || null,
        })
        .select("id, name, mobile_number, created_at")
        .single();

      if (error) throw error;

      setMembers((prev) => sortMembers([...prev, data]));
      setName("");
      setMobileNumber("");
      toast.success(`Added member "${data.name}".`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save member."
      );
    } finally {
      setSaving(false);
    }
  }

  function openEditModal(member: Member) {
    setEditingMember(member);
    setEditName(formatMemberName(member.name));
    setEditMobile(member.mobile_number ?? "");
  }

  async function handleUpdateMember(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingMember) return;
    const trimmedName = formatMemberName(editName);
    const trimmedMobile = editMobile.trim();

    if (!trimmedName) {
      toast.error("Member name is required.");
      return;
    }

    setUpdating(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("members")
        .update({
          name: trimmedName,
          mobile_number: trimmedMobile || null,
        })
        .eq("id", editingMember.id)
        .select("id, name, mobile_number, created_at")
        .single();

      if (error) throw error;

      setMembers((prev) =>
        sortMembers(prev.map((m) => (m.id === data.id ? data : m)))
      );
      setEditingMember(null);
      toast.success(`Updated member "${data.name}".`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update member."
      );
    } finally {
      setUpdating(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingMember) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("members")
        .delete()
        .eq("id", deletingMember.id);

      if (error) throw error;

      setMembers((prev) => prev.filter((m) => m.id !== deletingMember.id));
      toast.success(`Deleted member "${formatMemberName(deletingMember.name)}".`);
      setDeletingMember(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete member."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Members
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Add, update, or remove members enrolled in the monthly scheme
        </p>
      </div>

      {/* Add Member Form */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <UserPlus className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Add New Member
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Name is required. Mobile number is optional.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddMember}
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-12 sm:items-end"
        >
          <div className="space-y-1.5 sm:col-span-5">
            <label
              htmlFor="member-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="member-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rajesh Patel"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-4">
            <label
              htmlFor="member-mobile"
              className="block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Mobile Number{" "}
              <span className="text-xs font-normal text-slate-400">
                (optional)
              </span>
            </label>
            <input
              id="member-mobile"
              type="tel"
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-500 dark:hover:bg-emerald-600"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Save Member
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Members List */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Members List
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {members.length}
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or mobile…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
            />
          </div>
        </div>

        {members.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <Users className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No members yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Use the form above to add your first member.
            </p>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No members match &ldquo;{search}&rdquo;.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredMembers.map((member) => (
              <li
                key={member.id}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:hover:bg-slate-800/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                    {formatMemberName(member.name).charAt(0) || "?"}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {formatMemberName(member.name)}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {member.mobile_number || "No mobile number"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Added {formatDate(member.created_at)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(member)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingMember(member)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Edit Member Modal */}
      {editingMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-member-title"
        >
          <div
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => {
              if (!updating) setEditingMember(null);
            }}
          />
          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <h3
                id="edit-member-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Edit Member
              </h3>
              <button
                type="button"
                disabled={updating}
                onClick={() => setEditingMember(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateMember}>
              <div className="space-y-4 p-5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-member-name"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="edit-member-name"
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-member-mobile"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    Mobile Number{" "}
                    <span className="text-xs font-normal text-slate-400">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="edit-member-mobile"
                    type="tel"
                    value={editMobile}
                    onChange={(e) => setEditMobile(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900/50">
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => setEditingMember(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:hover:bg-emerald-600"
                >
                  {updating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Update Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deletingMember)}
        title="Delete member?"
        description={
          deletingMember ? (
            <p>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-900 dark:text-white">
                {formatMemberName(deletingMember.name)}
              </span>
              ? Their monthly payment records will also be removed from the
              database. Total Balance will not be altered.
            </p>
          ) : null
        }
        confirmLabel="Delete Member"
        tone="rose"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingMember(null)}
      />
    </div>
  );
}
