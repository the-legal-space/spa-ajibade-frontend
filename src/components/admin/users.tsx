"use client";

import { useState } from "react";
import { Check, Pencil, Plus, ShieldCheck } from "lucide-react";
import { listPeople } from "@/lib/admin/directory";
import {
  PERMISSIONS,
  changeUserRole,
  countUnpublished,
  deactivateUser,
  deleteRole,
  inviteUser,
  listActivity,
  listRoles,
  listUsers,
  reactivateUser,
  saveRole,
  saveUserDetails,
  sendPasswordReset,
  signOutEverywhere,
  type Role,
  type TeamUser,
} from "@/lib/admin/team";
import { useAdminAuth } from "@/components/admin/auth";
import {
  Button,
  Card,
  CheckRow,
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
  fmtReceived,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

/** Admin › Users & roles: who can sign in, what each role can do, and your own account. */
export function UsersView() {
  const { data, setData, error, loading, reload } = useAsync(listUsers, [], "users");
  const roles = useAsync(listRoles, []);
  const [tab, setTab] = useState<"users" | "roles" | "me">("users");
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<TeamUser | null>(null);
  const [editingRole, setEditingRole] = useState<Role | "new" | null>(null);
  const [toast, showToast] = useToast();
  const users = data ?? [];
  const roleList = roles.data ?? [];
  const roleName = (key: string) => roleList.find((r) => r.key === key)?.name ?? "…";

  function showUser(u: TeamUser, done: string) {
    setData(users.some((x) => x.id === u.id) ? users.map((x) => (x.id === u.id ? u : x)) : [...users, u]);
    setInviting(false);
    setEditing(null);
    showToast(done);
    void roles.reload();
  }

  return (
    <div>
      <PageHeader
        title="Users & roles"
        chip={data && <CountChip>{users.length} users</CountChip>}
        meta="Who can sign in and what they can do"
        actions={
          tab === "roles" ? (
            <Button variant="primary" onClick={() => setEditingRole("new")}>
              <Plus className="size-4" aria-hidden /> New role
            </Button>
          ) : (
            <Button variant="primary" onClick={() => setInviting(true)}>
              <Plus className="size-4" aria-hidden /> Invite user
            </Button>
          )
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
      {tab === "users" && <LoadState loading={loading} error={error} onRetry={reload} label="users" />}
      {tab === "roles" && <LoadState loading={roles.loading && !roles.data} error={roles.error} onRetry={roles.reload} label="roles" />}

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
                <td className="max-w-[200px] truncate px-4 py-4 text-stone">{u.email ?? u.username}</td>
                <td className="px-4 py-4 text-stone">{roleName(u.role)}</td>
                <td className="whitespace-nowrap px-4 py-4 text-stone">{u.status === "invited" ? "Invite sent" : fmtAgo(u.lastActiveAt)}</td>
                <td className="px-4 py-4">
                  <StatusPill tone={u.status === "active" ? "dot" : u.status === "invited" ? "new" : "outline"}>{STATUS[u.status]}</StatusPill>
                </td>
                <td className="pr-4">
                  <button type="button" onClick={() => setEditing(u)} aria-label={`Edit ${u.name}`} className="rounded-md p-1 text-stone hover:bg-black/[0.05] hover:text-ink">
                    <Pencil className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        </div>
      )}

      {tab === "roles" && roles.data && <RolesGrid roles={roleList} onEdit={setEditingRole} />}
      {tab === "me" && <MyAccount />}

      {inviting && <InviteDialog roles={roleList} onClose={() => setInviting(false)} onInvited={(u) => showUser(u, `Invite sent to ${u.email}. The link works for 7 days.`)} />}
      {editing && <UserDialog user={editing} users={users} roles={roleList} onClose={() => setEditing(null)} onSaved={showUser} showToast={showToast} />}
      {editingRole && (
        <RoleDialog
          role={editingRole === "new" ? null : editingRole}
          onClose={() => setEditingRole(null)}
          onSaved={(done) => {
            setEditingRole(null);
            showToast(done);
            void roles.reload();
          }}
        />
      )}
      {toast}
    </div>
  );
}

const STATUS = { active: "Active", invited: "Invited", deactivated: "Deactivated" } as const;

function RolesGrid({ roles, onEdit }: { roles: Role[]; onEdit: (role: Role) => void }) {
  return (
    <div className="mt-5 overflow-x-auto rounded-xl border border-black/10 bg-white">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-black/10 text-[13px] text-stone">
          <tr>
            <th className="px-5 py-3 font-medium">Can they…</th>
            {roles.map((r) => (
              <th key={r.key} className="px-3 py-3 text-center align-top font-medium">
                {r.builtIn ? (
                  r.name
                ) : (
                  <button type="button" onClick={() => onEdit(r)} className="text-ink underline hover:opacity-70">
                    {r.name}
                  </button>
                )}
                <span className="block text-xs font-normal">
                  {r.users} {r.users === 1 ? "person" : "people"}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERMISSIONS.map((p) => (
            <tr key={p.key} className="border-b border-black/[0.06] last:border-0">
              <td className="px-5 py-3">
                <span className="font-medium">{p.label}</span>
                <span className="block text-xs text-stone">{p.hint}</span>
              </td>
              {roles.map((r) => (
                <td key={r.key} className="px-3 py-3 text-center">
                  {r.permissions.includes(p.key) ? (
                    <>
                      <Check className="mx-auto size-4 text-success" aria-hidden />
                      <span className="sr-only">Yes</span>
                    </>
                  ) : (
                    <span className="text-stone-400" aria-label="No">
                      –
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-black/10 px-5 py-3 text-xs text-stone">The built-in roles are fixed. Make a new role for anything else.</p>
    </div>
  );
}

function RoleDialog({ role, onClose, onSaved }: { role: Role | null; onClose: () => void; onSaved: (done: string) => void }) {
  const [name, setName] = useState(role?.name ?? "");
  const [permissions, setPermissions] = useState(role?.permissions ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(step: () => Promise<void>, done: string) {
    setBusy(true);
    setError(null);
    try {
      await step();
      onSaved(done);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={role ? `Change ${role.name}` : "New role"}
      onClose={onClose}
      wide
      footer={
        <>
          {role && (
            <Button
              variant="ghost"
              className="mr-auto text-danger hover:text-danger"
              disabled={busy || role.users > 0}
              title={role.users ? "Give its people another role first" : undefined}
              onClick={() => run(() => deleteRole(role.key), `Deleted the ${role.name} role.`)}
            >
              Delete role
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy || !name.trim() || !permissions.length}
            onClick={() => run(() => saveRole(role?.key ?? null, { name: name.trim(), permissions }), role ? `${name.trim()} changed. It applies at once.` : `${name.trim()} added.`)}
          >
            {role ? "Save" : "Add role"}
          </Button>
        </>
      }
    >
      <Field label="Name">
        <input autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Events coordinator" />
      </Field>
      <Card title="They can" className="mt-4">
        {PERMISSIONS.map((p) => (
          <CheckRow
            key={p.key}
            label={p.label}
            checked={permissions.includes(p.key)}
            onChange={(on) => setPermissions(on ? [...permissions, p.key] : permissions.filter((x) => x !== p.key))}
          />
        ))}
      </Card>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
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
                        ["Role", user.role],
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

function RoleSelect({ roles, value, onChange }: { roles: Role[]; value: string; onChange: (key: string) => void }) {
  const chosen = roles.find((r) => r.key === value);
  const can = PERMISSIONS.filter((p) => chosen?.permissions.includes(p.key)).map((p) => p.label);
  return (
    <Field label="Role" hint={can.length ? `Can: ${can.join(", ").toLowerCase()}.` : undefined}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        {roles.map((r) => (
          <option key={r.key} value={r.key}>
            {r.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** Links an account to its Our People profile, so they can edit their own page. */
function ProfileSelect({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const { data } = useAsync(listPeople, []);
  return (
    <Field label="Their Our People profile" hint="So they can edit their own page. Leave it empty for staff who aren't on the site.">
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={inputClass}>
        <option value="">None</option>
        {value && !data?.some((p) => p.id === value) && <option value={value}>Linked</option>}
        {data?.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

function InviteDialog({ roles, onClose, onInvited }: { roles: Role[]; onClose: () => void; onInvited: (u: TeamUser) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("author");
  const [person, setPerson] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = name.trim().length > 1 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function send() {
    setBusy(true);
    setError(null);
    try {
      onInvited(await inviteUser({ name: name.trim(), email: email.trim().toLowerCase(), role, person }));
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
            {busy ? "Sending…" : "Send invite"}
          </Button>
        </>
      }
    >
      <Field label="Name">
        <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={inputClass} autoFocus />
      </Field>
      <Field label="Work email" hint="They get a link to set their own password.">
        <input type="email" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </Field>
      <RoleSelect roles={roles} value={role} onChange={setRole} />
      <ProfileSelect value={person} onChange={setPerson} />
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

/** One user: their role and profile, sign-in help, what they did lately, and leaving. */
function UserDialog({
  user,
  users,
  roles,
  onClose,
  onSaved,
  showToast,
}: {
  user: TeamUser;
  users: TeamUser[];
  roles: Role[];
  onClose: () => void;
  onSaved: (u: TeamUser, done: string) => void;
  showToast: (message: string) => void;
}) {
  const me = useAdminAuth().user?.id === user.id;
  const activity = useAsync(() => listActivity(user.id), [user.id]);
  const [name, setName] = useState(user.name);
  const [person, setPerson] = useState(user.person);
  const [role, setRole] = useState(user.role);
  const [note, setNote] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detailsChanged = name.trim() !== user.name || person !== user.person;
  const roleChanged = role !== user.role;

  async function run(step: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await step();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    run(async () => {
      let saved = user;
      if (detailsChanged) saved = await saveUserDetails(user.id, { name: name.trim(), person });
      if (roleChanged) saved = await changeUserRole(user.id, role, note);
      onSaved(saved, roleChanged ? `${saved.name} is now ${roles.find((r) => r.key === role)?.name}.` : "Saved.");
    });

  return (
    <Dialog
      title={user.name}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !name.trim() || (!detailsChanged && !roleChanged)} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <p className="-mt-2 text-sm text-stone">
        {user.email ?? "No email yet"} · signs in as {user.username} · two-step {user.twoStep ? "on" : "off"}
      </p>
      <Field label="Name">
        <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={inputClass} />
      </Field>
      <RoleSelect roles={roles} value={role} onChange={setRole} />
      {roleChanged && (
        <Field label="Why (optional)" hint="Kept in their activity.">
          <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </Field>
      )}
      <ProfileSelect value={person} onChange={setPerson} />

      {user.status === "active" && (
        <Card title="Signing in" className="mt-5">
          <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
            <span>
              Forgot their password
              <span className="block text-xs text-stone">{user.email ? "Emails them a link that works for 30 minutes" : "They need an email address first"}</span>
            </span>
            <Button
              className="h-9 shrink-0 text-sm"
              disabled={busy || !user.email}
              onClick={() =>
                run(async () => {
                  await sendPasswordReset(user.id);
                  showToast(`Reset link sent to ${user.email}.`);
                })
              }
            >
              Send link
            </Button>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
            <span>
              Lost phone or laptop
              <span className="block text-xs text-stone">Signs them out on every device</span>
            </span>
            <Button
              className="h-9 shrink-0 text-sm"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await signOutEverywhere(user.id);
                  showToast(`${user.name} is signed out everywhere.`);
                })
              }
            >
              Sign out
            </Button>
          </div>
        </Card>
      )}

      {!!activity.data?.length && (
        <Card title="Lately" className="mt-5">
          <div className="max-h-44 divide-y divide-black/[0.06] overflow-y-auto">
            {activity.data.map((a) => (
              <p key={a.id} className="flex justify-between gap-4 px-4 py-2 text-sm">
                <span className="min-w-0 truncate">{a.text}</span>
                <span className="shrink-0 text-stone">{fmtReceived(a.at)}</span>
              </p>
            ))}
          </div>
        </Card>
      )}

      <div className="mt-5 border-t border-black/10 pt-4">
        {user.status === "deactivated" ? (
          <Button className="h-9 text-sm" disabled={busy} onClick={() => run(async () => onSaved(await reactivateUser(user.id), `${user.name} can sign in again.`))}>
            Reactivate
          </Button>
        ) : me ? (
          <p className="text-sm text-stone">This is you. Another Super admin has to deactivate your account.</p>
        ) : leaving ? (
          <LeavePanel user={user} others={users.filter((u) => u.id !== user.id && u.status === "active")} onBack={() => setLeaving(false)} onDone={onSaved} />
        ) : (
          <button type="button" onClick={() => setLeaving(true)} className="text-sm font-medium text-danger hover:underline">
            Deactivate (for leavers)
          </button>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

function LeavePanel({ user, others, onBack, onDone }: { user: TeamUser; others: TeamUser[]; onBack: () => void; onDone: (u: TeamUser, done: string) => void }) {
  const { data: unpublished } = useAsync(() => countUnpublished(user.id), [user.id]);
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function deactivate() {
    setBusy(true);
    setError(null);
    try {
      const { user: saved, reassigned } = await deactivateUser(user.id, to || null);
      const moved = reassigned ? ` ${reassigned} ${reassigned === 1 ? "draft" : "drafts"} moved.` : "";
      onDone(saved, `${user.name} was deactivated.${moved}`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm">
      <p className="font-medium">Deactivate {user.name}?</p>
      <p className="mt-1 text-stone">They&apos;re signed out everywhere and can&apos;t sign in. Their published work stays. You can reactivate them later.</p>
      {!!unpublished && (
        <div className="mt-3">
          <Field label={`Give their ${unpublished} unpublished ${unpublished === 1 ? "item" : "items"} to`}>
            <select value={to} onChange={(e) => setTo(e.target.value)} className={inputClass}>
              <option value="">Nobody, leave them as they are</option>
              {others.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
      {error && <p className="mt-2 text-danger">{error}</p>}
      <div className="mt-3 flex justify-end gap-2">
        <Button className="h-9 text-sm" onClick={onBack}>
          Back
        </Button>
        <Button variant="danger" className="h-9 text-sm" disabled={busy} onClick={deactivate}>
          Deactivate
        </Button>
      </div>
    </div>
  );
}
