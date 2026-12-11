"use client";

import { useState } from "react";
import { Check, Eye, Pencil, Plus, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { PERMISSIONS, ROLES, inviteUser, listUsers, updateUser, type Role, type TeamUser } from "@/lib/admin/data";
import { useAdminAuth } from "@/components/admin/auth";
import {
  Button,
  CountChip,
  Dialog,
  Field,
  InfoCard,
  LoadState,
  PageHeader,
  Segmented,
  StatusPill,
  Table,
  errorText,
  fmtAgo,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

/** Admin › Users & roles: who can sign in, what each role can do, and your own account. */
export function UsersView() {
  const { data, setData, error, loading, reload } = useAsync(listUsers, [], "users");
  const [tab, setTab] = useState<"users" | "roles" | "me">("users");
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<TeamUser | null>(null);
  const [toast, showToast] = useToast();
  const users = data ?? [];

  const replace = (u: TeamUser) => setData(users.some((x) => x.id === u.id) ? users.map((x) => (x.id === u.id ? u : x)) : [...users, u]);

  return (
    <div>
      <PageHeader
        title="Users & roles"
        chip={data && <CountChip>{users.length} users</CountChip>}
        meta="Who can sign in and what they can do"
        actions={
          <Button variant="primary" onClick={() => setInviting(true)}>
            <Plus className="size-4" aria-hidden /> Invite user
          </Button>
        }
      />
      <div className="mt-6">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "users", label: `Users${data ? ` (${users.length})` : ""}` },
            { value: "roles", label: "Roles and permissions" },
            { value: "me", label: "My account" },
          ]}
        />
      </div>
      <LoadState loading={loading} error={error} onRetry={reload} label="users" />

      {data && tab === "users" && (
        <div className="mt-5">
          <Table head={["Name", "Email", "Role", "Last active", "Status"]}>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-black/[0.06] last:border-0 hover:bg-black/[0.02]">
                <td className="py-4 pl-5 pr-4 font-medium">
                  <button type="button" onClick={() => setEditing(u)} className="text-left hover:underline">
                    {u.name}
                  </button>
                </td>
                <td className="max-w-[200px] truncate px-4 py-4 text-stone">{u.email}</td>
                <td className="px-4 py-4 text-stone">{u.role}</td>
                <td className="whitespace-nowrap px-4 py-4 text-stone">{u.status === "invited" ? "Invite sent" : fmtAgo(u.lastActiveAt)}</td>
                <td className="px-4 py-4">
                  <StatusPill tone={u.status === "active" ? "dot" : u.status === "invited" ? "new" : "outline"}>
                    {u.status === "active" ? "Active" : u.status === "invited" ? "Invited" : "Deactivated"}
                  </StatusPill>
                </td>
                <td className="pr-4">
                  <button type="button" onClick={() => setEditing(u)} aria-label={`Edit ${u.name}`} className="p-1 text-stone rounded-md hover:bg-black/[0.05] hover:text-ink">
                    <Pencil className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        </div>
      )}

      {tab === "roles" && <RolesGrid />}
      {tab === "me" && <MyAccount />}

      {inviting && (
        <InviteDialog
          onClose={() => setInviting(false)}
          onInvited={(u) => {
            replace(u);
            setInviting(false);
            showToast(`Invite sent to ${u.email}.`);
          }}
        />
      )}
      {editing && (
        <EditUserDialog
          user={editing}
          onClose={() => setEditing(null)}
          onSaved={(u, msg) => {
            replace(u);
            setEditing(null);
            showToast(msg);
          }}
        />
      )}
      {toast}
    </div>
  );
}

function RolesGrid() {
  const icon = { edit: Pencil, review: Check, view: Eye } as const;
  const label = { edit: "Edit", review: "Review and publish", view: "View" } as const;
  return (
    <div className="mt-5 overflow-x-auto rounded-xl border border-black/10 bg-white">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-black/10 text-[13px] text-stone">
          <tr>
            <th className="px-5 py-3 font-medium">Area</th>
            {ROLES.map((r) => (
              <th key={r} className="px-3 py-3 text-center font-medium">
                {r}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERMISSIONS.map((p) => (
            <tr key={p.area} className="border-b border-black/[0.06] last:border-0">
              <td className="px-5 py-3.5 font-medium">{p.area}</td>
              {ROLES.map((r) => {
                const level = p.roles[r];
                const Icon = level ? icon[level] : null;
                return (
                  <td key={r} className="px-3 py-3.5 text-center">
                    {Icon ? (
                      <span title={label[level!]} className="inline-flex items-center gap-1 text-ink-700">
                        <Icon className="size-4" aria-hidden />
                        <span className="sr-only">{label[level!]}</span>
                      </span>
                    ) : (
                      <span className="text-stone-400" aria-label="No access">
                        –
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flex flex-wrap gap-4 border-t border-black/10 px-5 py-3 text-xs text-stone">
        <span className="inline-flex items-center gap-1"><Pencil className="size-3.5" /> Edit</span>
        <span className="inline-flex items-center gap-1"><Check className="size-3.5" /> Review and publish</span>
        <span className="inline-flex items-center gap-1"><Eye className="size-3.5" /> View only</span>
      </p>
    </div>
  );
}

function MyAccount() {
  const { user } = useAdminAuth();
  const [toast, showToast] = useToast();
  if (!user) return null;
  return (
    <div className="mt-5 max-w-xl space-y-6">
      <InfoCard
        title="Profile"
        rows={[
          ["Name", user.name],
          ["Email", user.email ?? "Not set"],
          ["Role", user.roles.join(", ")],
          ["Last sign-in", user.lastLoginAt ? fmtAgo(user.lastLoginAt) : "Now"],
        ]}
      />
      <InfoCard title="Security">
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-stone" aria-hidden /> Two-step verification
          </span>
          <Button className="h-8 px-3 text-sm" onClick={() => showToast("Two-step setup needs the admin API.")}>
            Turn on
          </Button>
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          <span>Password</span>
          <Button className="h-8 px-3 text-sm" onClick={() => showToast("Changing your password needs the admin API.")}>
            Change
          </Button>
        </div>
      </InfoCard>
      {toast}
    </div>
  );
}

function InviteDialog({ onClose, onInvited }: { onClose: () => void; onInvited: (u: TeamUser) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("Author");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = name.trim().length > 1 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function send() {
    setBusy(true);
    setError(null);
    try {
      onInvited(await inviteUser({ name: name.trim(), email: email.trim(), role }));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Invite a user"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !valid} onClick={send}>
            Send invite
          </Button>
        </>
      }
    >
      <Field label="Name">
        <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} autoFocus />
      </Field>
      <Field label="Work email" hint="They get a link to set their own password.">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Role">
        <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={inputClass}>
          {ROLES.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </Field>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

function EditUserDialog({ user, onClose, onSaved }: { user: TeamUser; onClose: () => void; onSaved: (u: TeamUser, msg: string) => void }) {
  const [role, setRole] = useState<Role>(user.role);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(patch: Partial<Pick<TeamUser, "role" | "status">>, msg: string) {
    setBusy(true);
    setError(null);
    try {
      onSaved(await updateUser(user.id, patch), msg);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={user.name}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || role === user.role} onClick={() => save({ role }, `${user.name} is now ${role}.`)}>
            Save role
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone">
        {user.email} · {user.twoStep ? "Two-step verification on" : "Two-step verification off"}
      </p>
      <Field label="Role" hint="Takes effect the next time they load a page.">
        <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={inputClass}>
          {ROLES.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </Field>
      <div className={cn("mt-5 border-t border-black/10 pt-4")}>
        {user.status === "deactivated" ? (
          <Button className="h-9 text-sm" disabled={busy} onClick={() => save({ status: "active" }, `${user.name} can sign in again.`)}>
            Reactivate
          </Button>
        ) : confirmDeactivate ? (
          <div className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm">
            <p className="font-medium">Deactivate {user.name}?</p>
            <p className="mt-1 text-stone">They&apos;re signed out everywhere and can&apos;t sign in. Their published work stays.</p>
            <div className="mt-3 flex justify-end gap-2">
              <Button className="h-9 text-sm" onClick={() => setConfirmDeactivate(false)}>
                Back
              </Button>
              <Button variant="danger" className="h-9 text-sm" disabled={busy} onClick={() => save({ status: "deactivated" }, `${user.name} was deactivated.`)}>
                Deactivate
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDeactivate(true)} className="text-sm font-medium text-danger hover:underline">
            Deactivate this user (for leavers)
          </button>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}
