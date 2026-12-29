"use client";

import { useEffect, useState } from "react";
import { Briefcase, Building2, Check, Copy, KeyRound, Lock, Megaphone, Pencil, Plus, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import {
  IT_ONLY,
  PAGE_ACCESS,
  changeUserRole,
  countUnpublished,
  deactivateUser,
  deleteRole,
  addUser,
  isItRole,
  listActivity,
  listRoles,
  listUsers,
  pagesOf,
  permissionsOf,
  personalPermissions,
  reactivateUser,
  roleLabel,
  saveRole,
  saveUserDetails,
  sendPasswordReset,
  setTemporaryPassword,
  signOutEverywhere,
  suggestedUsername,
  type Role,
  type TeamUser,
} from "@/lib/admin/team";
import { useAdminAuth } from "@/components/admin/auth";
import { changePassword, type Permission } from "@/lib/admin/api";
import { PASSWORD_RULE, makeOneTimePassword, passwordProblem, signInCardFor } from "@/lib/admin/passwords";
import { cn } from "@/lib/utils";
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
  ToggleRow,
  errorText,
  fmtAgo,
  fmtReceived,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const ICONS: Record<string, typeof ShieldCheck> = { super_admin: ShieldCheck, business_dev: Megaphone, coo: Building2, hr: Briefcase };
const iconOf = (r: Pick<Role, "key">) => ICONS[r.key] ?? UserRound;

/** The role's name, or "…" while the roles load. */
function nameOf(roles: Role[], key: string) {
  const role = roles.find((r) => r.key === key);
  return role ? roleLabel(role) : "…";
}

/** The pages a role or a person opens, as short names. */
function opensOf(role: Pick<Role, "key" | "permissions">) {
  if (isItRole(role)) return "Everything";
  const pages = pagesOf(role.permissions);
  if (pages.length === PAGE_ACCESS.length) return `Everything except ${IT_ONLY}`;
  return pages.map((a) => a.label).join(", ") || "Nothing";
}

const pageKeysOf = (permissions: Permission[]) =>
  pagesOf(permissions).map((page) => page.key);

type RoleEdit = { role: Role } | "new";

/** Admin › Users & roles: the IT manager adds people and picks which pages they can open. */
export function UsersView() {
  const { data, setData, error, loading, reload } = useAsync(listUsers, [], "users");
  const roles = useAsync(listRoles, []);
  const [tab, setTab] = useState<"users" | "roles" | "me">("users");
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<TeamUser | null>(null);
  const [editingRole, setEditingRole] = useState<RoleEdit | null>(null);
  const [toast, showToast] = useToast();
  const users = data ?? [];
  const roleList = roles.data ?? [];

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
        meta="Who can sign in and which pages they can open"
        actions={
          tab === "roles" ? (
            <Button variant="primary" onClick={() => setEditingRole("new")}>
              <Plus className="size-4" aria-hidden /> New role
            </Button>
          ) : (
            <Button variant="primary" onClick={() => setInviting(true)}>
              <Plus className="size-4" aria-hidden /> Add a person
            </Button>
          )
        }
      />
      <div className="mt-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "users", label: `People${data ? ` (${users.length})` : ""}` },
            { value: "roles", label: "What each role can open" },
            { value: "me", label: "My account" },
          ]}
        />
      </div>
      {tab === "users" && <LoadState loading={loading} error={error} onRetry={reload} label="users" />}
      {tab === "roles" && <LoadState loading={roles.loading && !roles.data} error={roles.error} onRetry={roles.reload} label="roles" />}

      {data && tab === "users" && (
        <div className="mt-4">
          <Table head={["Name", "Role", "Can open", "Last active", "Status", ""]}>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-[#f0f2f5] last:border-0 hover:bg-[#f5f7fa]">
                <td className="py-4 pl-4 pr-4">
                  <button type="button" onClick={() => setEditing(u)} className="text-left font-medium hover:underline">
                    {u.name}
                  </button>
                  <span className="block max-w-[240px] truncate text-xs text-stone">{u.email ?? u.username}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-4">{nameOf(roleList, u.role)}</td>
                <td className="max-w-[280px] px-4 py-4 text-sm text-stone">
                  {opensOf({ key: u.role, permissions: u.permissions })}
                  {u.permissionsCustomised && <span className="block text-xs text-cobalt">Picked for them</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-stone">{u.status === "invited" ? "Not signed in yet" : fmtAgo(u.lastActiveAt)}</td>
                <td className="px-4 py-4">
                  <StatusPill tone={u.status === "active" ? "dot" : u.status === "invited" ? "new" : "outline"}>{STATUS[u.status]}</StatusPill>
                </td>
                <td className="pr-4">
                  <button type="button" onClick={() => setEditing(u)} aria-label={`Edit ${u.name}`} className="rounded-md p-1 text-stone hover:bg-[#eaecf0] hover:text-ink">
                    <Pencil className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        </div>
      )}

      {tab === "roles" && roles.data && <RoleCards roles={roleList} users={users} onEdit={setEditingRole} />}
      {tab === "me" && <MyAccount roles={roleList} />}

      {inviting && <AddPersonDialog roles={roleList} onClose={() => setInviting(false)} onAdded={(u) => showUser(u, `${u.name} is added. They sign in as ${u.username} with the one-time password.`)} />}
      {editing && <UserDialog user={editing} users={users} roles={roleList} onClose={() => setEditing(null)} onSaved={showUser} showToast={showToast} />}
      {editingRole && (
        <RoleDialog
          edit={editingRole}
          roles={roleList}
          users={users}
          onClose={() => setEditingRole(null)}
          onSaved={(done) => {
            setEditingRole(null);
            void reload();
            showToast(done);
            void roles.reload();
          }}
        />
      )}
      {toast}
    </div>
  );
}

const STATUS = { active: "Active", invited: "New", deactivated: "Deactivated" } as const;

/** Every role side by side, each with the pages it opens. The four built-in ones can't change. */
function RoleCards({ roles, users, onEdit }: { roles: Role[]; users: TeamUser[]; onEdit: (e: RoleEdit) => void }) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
      {roles.map((r) => {
        const Icon = iconOf(r);
        const it = isItRole(r);
        const people = users.filter((u) => u.role === r.key && u.status !== "deactivated").length;
        const opens = it ? PAGE_ACCESS.map((a) => a.key) : pagesOf(r.permissions).map((a) => a.key);
        return (
          <section key={r.key} className="flex flex-col rounded-2xl border border-[#eceef2] bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt">
                <Icon className="size-5" strokeWidth={1.7} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[16px] font-semibold">{roleLabel(r)}</h2>
                <p className="text-sm text-stone">
                  {people} {people === 1 ? "person" : "people"}
                </p>
              </div>
            </div>
            <ul className="mt-3 flex-1 space-y-2 border-t border-[#f0f2f5] pt-3 text-[14px]">
              {PAGE_ACCESS.map((a) => {
                const on = opens.includes(a.key);
                return (
                  <li key={a.key} className={cn("flex items-center gap-2", !on && "text-[#98a2b3]")}>
                    {on ? <Check className="size-4 shrink-0 text-success" aria-hidden /> : <span className="w-4 shrink-0 text-center" aria-hidden>–</span>}
                    {a.label}
                    <span className="sr-only">{on ? "can open" : "can't open"}</span>
                  </li>
                );
              })}
              <li className={cn("flex items-center gap-2", !it && "text-[#98a2b3]")}>
                {it ? <Check className="size-4 shrink-0 text-success" aria-hidden /> : <Lock className="size-3.5 w-4 shrink-0" aria-hidden />}
                {IT_ONLY}
              </li>
            </ul>
            <div className="mt-4">
              {it ? (
                <p className="text-xs text-stone">Always everything, so someone can add people and fix any mistake.</p>
              ) : r.builtIn ? (
                <p className="text-xs text-stone">Built in, so it can&apos;t be changed. For different pages, make a new role.</p>
              ) : (
                <Button className="h-9 w-full text-sm" onClick={() => onEdit({ role: r })}>
                  Change pages
                </Button>
              )}
            </div>
          </section>
        );
      })}
      <button
        type="button"
        onClick={() => onEdit("new")}
        className="flex min-h-[160px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#d0d5dd] bg-white p-4 text-stone hover:border-cobalt/50 hover:text-cobalt"
      >
        <Plus className="size-5" aria-hidden />
        <span className="font-medium">New role</span>
        <span className="text-xs">For anyone else, or someone covering for a while</span>
      </button>
    </div>
  );
}

/** Names a role and ticks the pages it opens: a new one, or a change to an existing one. */
function RoleDialog({
  edit,
  roles,
  users,
  onClose,
  onSaved,
}: {
  edit: RoleEdit;
  roles: Role[];
  users: TeamUser[];
  onClose: () => void;
  onSaved: (done: string) => void;
}) {
  const role = edit === "new" ? null : edit.role;
  const [name, setName] = useState(role?.name ?? "");
  const [pages, setPages] = useState(role ? pagesOf(role.permissions).map((a) => a.key) : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const people = role ? users.filter((u) => u.role === role.key && u.status !== "deactivated").length : 0;
  const clash = roles.some((r) => r.key !== role?.key && roleLabel(r).trim().toLowerCase() === name.trim().toLowerCase());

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

  const input = { name: name.trim(), permissions: permissionsOf(pages) };
  const save = () =>
    role
      ? run(() => saveRole(role.key, input), `${input.name} changed. It applies at once.`)
      : run(() => saveRole(null, input), `${input.name} added. Give it to someone from People.`);

  return (
    <Dialog
      title={role ? `What ${role.name} can open` : "New role"}
      onClose={onClose}
      footer={
        <>
          {role && !role.builtIn && (
            <Button
              variant="ghost"
              className="mr-auto text-danger hover:text-danger"
              disabled={busy || people > 0}
              title={people ? "Give its people another role first" : undefined}
              onClick={() => run(() => deleteRole(role.key), `Deleted the ${role.name} role.`)}
            >
              Delete role
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !input.name || clash || !pages.length} onClick={save}>
            {role ? "Save" : "Add role"}
          </Button>
        </>
      }
    >
      <Field label="Name" hint={clash ? "There's already a role with that name." : role ? `${people} ${people === 1 ? "person has" : "people have"} it. They get the change at once.` : "For example, Events coordinator."}>
        <input autoFocus={!role} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
      </Field>
      <p className="mt-4 text-sm font-medium">Pages they can open</p>
      <Card className="mt-1.5">
        {PAGE_ACCESS.map((a) => (
          <CheckRow
            key={a.key}
            label={a.label}
            checked={pages.includes(a.key)}
            onChange={(on) => setPages(on ? [...pages, a.key] : pages.filter((x) => x !== a.key))}
          />
        ))}
      </Card>
      <p className="mt-2 text-xs text-stone">{IT_ONLY} stay with the IT manager.</p>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

function MyAccount({ roles }: { roles: Role[] }) {
  const { user, passwordChanged } = useAdminAuth();
  const [toast, showToast] = useToast();
  const [changing, setChanging] = useState(false);
  if (!user) return null;
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <InfoCard
        title="Profile"
        rows={[
          ["Name", user.name],
          ["Email", user.email ?? "Not set"],
          ["Role", roles.length ? nameOf(roles, user.role) : "…"],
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
          <Button className="h-8 px-3 text-sm" onClick={() => setChanging(true)}>
            Change
          </Button>
        </div>
      </InfoCard>
      {changing && <ChangePasswordDialog onClose={() => setChanging(false)} onDone={passwordChanged} />}
      {toast}
    </div>
  );
}

/** The roles as cards to pick from, each with what it opens. */
function RolePicker({ roles, value, onChange }: { roles: Role[]; value: string; onChange: (key: string) => void }) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-medium">Role</legend>
      <div className="mt-1.5 grid gap-2">
        {roles.map((r) => {
          const Icon = iconOf(r);
          const chosen = r.key === value;
          return (
            <label
              key={r.key}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                chosen ? "border-cobalt bg-cobalt-25" : "border-[#d0d5dd] hover:border-black/30",
              )}
            >
              <input type="radio" name="role" className="sr-only" checked={chosen} onChange={() => onChange(r.key)} />
              <Icon className={cn("mt-0.5 size-4 shrink-0", chosen ? "text-cobalt" : "text-stone")} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{roleLabel(r)}</span>
                <span className="block text-xs text-stone">{opensOf(r)}</span>
              </span>
              {chosen && <Check className="size-4 shrink-0 text-cobalt" aria-hidden />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The pages one person opens: their role's, or ones ticked for them alone. `value` is null for the role's. */
function PersonalPages({ role, value, onChange }: { role: Role | undefined; value: string[] | null; onChange: (pages: string[] | null) => void }) {
  if (!role) return null;
  if (isItRole(role)) return <p className="mt-3 text-xs text-stone">The IT manager always opens everything.</p>;
  return (
    <Card className="mt-4">
      <ToggleRow
        label="Pick pages for this person only"
        hint={value ? "Ticked pages are all they can open. Changing their role won't change this." : `They open what ${roleLabel(role)} opens.`}
        checked={value !== null}
        onChange={(on) => onChange(on ? pageKeysOf(role.permissions) : null)}
      />
      {value &&
        PAGE_ACCESS.map((a) => (
          <CheckRow
            key={a.key}
            label={a.label}
            checked={value.includes(a.key)}
            onChange={(on) => onChange(on ? [...value, a.key] : value.filter((key) => key !== a.key))}
          />
        ))}
    </Card>
  );
}

/** A one-time password with Copy and "make another", as the IT manager hands it over. */
function OneTimePassword({ value, onRemake }: { value: string; onRemake?: () => void }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [value]);
  return (
    <div className="mt-2 flex items-center gap-2 rounded-lg border border-[#d0d5dd] bg-[#f9fafb] py-1 pl-3 pr-1">
      <KeyRound className="size-4 shrink-0 text-stone" aria-hidden />
      <span className="flex-1 font-mono text-[15px] tracking-wide">{value}</span>
      {onRemake && (
        <button type="button" onClick={onRemake} aria-label="Make another one-time password" className="grid size-9 place-items-center rounded-md text-stone hover:bg-white hover:text-ink">
          <RefreshCw className="size-4" aria-hidden />
        </button>
      )}
      <button
        type="button"
        onClick={() => void navigator.clipboard?.writeText(value).then(() => setCopied(true))}
        className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-cobalt hover:bg-white"
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

/** What the IT manager gives the new person: their role, username and one-time password. */
function SignInDetails({ name, username, password }: { name: string; username: string; password: string }) {
  const card = signInCardFor(username);
  const text = `SPA Ajibade admin\nOn the sign-in screen pick: ${card}${card === "Someone else" ? `\nUsername: ${username}` : ""}\nOne-time password: ${password}\nYou'll choose your own password when you first sign in.`;
  const [copied, setCopied] = useState(false);
  return (
    <>
      <p className="text-[15px] leading-6">
        Give {name} these details in person or by message. When they sign in, they&apos;ll choose their own password.
      </p>
      <dl className="mt-4 divide-y divide-[#f0f2f5] rounded-2xl border border-[#eceef2] text-[15px]">
        {[
          ["Pick on the sign-in screen", card],
          ...(card === "Someone else" ? [["Username", username]] : []),
          ["One-time password", password],
        ].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-stone">{k}</dt>
            <dd className={cn("font-medium", k !== "Pick on the sign-in screen" && "font-mono")}>{v}</dd>
          </div>
        ))}
      </dl>
      <Button className="mt-3" onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true))}>
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? "Copied" : "Copy all"}
      </Button>
      <p className="mt-3 text-xs text-stone">The one-time password won&apos;t be shown again. If it&apos;s lost, make a new one from their name in People.</p>
    </>
  );
}

function AddPersonDialog({ roles, onClose, onAdded }: { roles: Role[]; onClose: () => void; onAdded: (u: TeamUser) => void }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [pages, setPages] = useState<string[] | null>(null);
  const [username, setUsername] = useState("");
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(makeOneTimePassword);
  const [added, setAdded] = useState<TeamUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailOk = !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const chosenRole = roles.find((r) => r.key === role);
  const ownPages = chosenRole && !isItRole(chosenRole) ? pages : null;
  const valid = name.trim().length > 1 && !!role && ownPages?.length !== 0 && /^[a-z][a-z0-9_.-]{1,39}$/.test(username) && emailOk;

  function pickRole(key: string) {
    setRole(key);
    if (!usernameTouched) setUsername(suggestedUsername(roles.find((r) => r.key === key)));
  }

  async function add() {
    setBusy(true);
    setError(null);
    try {
      const person = { name: name.trim(), username, email: email.trim().toLowerCase() || null, role, temporaryPassword: password };
      setAdded(await addUser(ownPages ? { ...person, permissions: personalPermissions(chosenRole, ownPages) } : person));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (added)
    return (
      <Dialog
        title={`${added.name} is added`}
        onClose={() => onAdded(added)}
        footer={
          <Button variant="primary" onClick={() => onAdded(added)}>
            Done
          </Button>
        }
      >
        <SignInDetails name={added.name} username={added.username} password={password} />
      </Dialog>
    );

  return (
    <Dialog
      title="Add a person"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !valid} onClick={add}>
            {busy ? "Adding…" : "Add person"}
          </Button>
        </>
      }
    >
      <Field label="Name">
        <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={inputClass} autoFocus />
      </Field>
      <RolePicker roles={roles} value={role} onChange={pickRole} />
      <PersonalPages role={chosenRole} value={pages} onChange={setPages} />
      <Field
        label="Username"
        hint={
          signInCardFor(username) === "Someone else"
            ? "They'll pick “Someone else” on the sign-in screen and type this."
            : `They'll just pick “${signInCardFor(username)}” on the sign-in screen.`
        }
      >
        <input
          value={username}
          maxLength={40}
          onChange={(e) => (setUsernameTouched(true), setUsername(e.target.value.toLowerCase().replace(/\s+/g, "_")))}
          className={inputClass}
        />
      </Field>
      <div className="mt-4">
        <p className="text-sm font-medium">One-time password</p>
        <OneTimePassword value={password} onRemake={() => setPassword(makeOneTimePassword())} />
        <p className="mt-1.5 text-xs text-stone">Works once. They choose their own password straight after.</p>
      </div>
      <Field label="Work email (optional)" hint="Only used to email them a reset link later.">
        <input type="email" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </Field>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

/** My account › Change password: current, new and confirm. It signs them out everywhere. */
function ChangePasswordDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const problem = passwordProblem(next, confirm) ?? (next !== confirm ? "The two passwords don't match." : null);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    try {
      await changePassword(current, next);
      onDone();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Change your password"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !current || !next || !confirm} onClick={save}>
            {busy ? "Saving…" : "Change password"}
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone">You&apos;ll be signed out everywhere, and sign in again with the new password.</p>
      <Field label="Current password">
        <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} autoFocus />
      </Field>
      <Field label="New password" hint={PASSWORD_RULE}>
        <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Confirm new password">
        <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
      </Field>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

/** One user: their role, sign-in help, what they did lately, and leaving. */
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
  const activity = useAsync(() => listActivity({ actor: user.id, page: 1 }), [user.id]);
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.role);
  const startPages = user.permissionsCustomised ? pageKeysOf(user.permissions) : null;
  const [pages, setPages] = useState(startPages);
  const [note, setNote] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detailsChanged = name.trim() !== user.name;
  const roleChanged = role !== user.role;
  const chosenRole = roles.find((r) => r.key === role);
  const ownPages = chosenRole && !isItRole(chosenRole) ? pages : null;
  const pagesText = (keys: string[] | null) => keys && [...keys].sort().join();
  const pagesChanged = pagesText(ownPages) !== pagesText(startPages);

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
      if (roleChanged) saved = await changeUserRole(user.id, role, note);
      // Their own pages are sent again with a new role, so the server's answer to one can't undo the other.
      const sendPages = pagesChanged || (roleChanged && ownPages !== null);
      const permissions = ownPages && personalPermissions(chosenRole, ownPages);
      if (detailsChanged || sendPages) {
        saved = await saveUserDetails(user.id, {
          ...(detailsChanged ? { name: name.trim() } : {}),
          ...(sendPages ? { permissions } : {}),
        });
      }
      onSaved(saved, roleChanged ? `${saved.name} is now ${nameOf(roles, role)}.` : "Saved.");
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
          <Button variant="primary" disabled={busy || !name.trim() || ownPages?.length === 0 || (!detailsChanged && !roleChanged && !pagesChanged)} onClick={save}>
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
      <RolePicker roles={roles} value={role} onChange={setRole} />
      <PersonalPages role={chosenRole} value={pages} onChange={setPages} />
      {roleChanged && (
        <Field label="Why (optional)" hint="Kept in their activity.">
          <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </Field>
      )}

      {user.status !== "deactivated" && (
        <Card title="Signing in" className="mt-5">
          <div className="px-4 py-3 text-[15px]">
            <div className="flex items-center justify-between gap-4">
              <span>
                Forgot their password
                <span className="block text-xs text-stone">Gives them a new one-time password. They choose their own when they sign in.</span>
              </span>
              <Button
                className="h-9 shrink-0 text-sm"
                disabled={busy || me}
                onClick={() =>
                  run(async () => {
                    const fresh = makeOneTimePassword();
                    await setTemporaryPassword(user.id, fresh);
                    setNewPassword(fresh);
                  })
                }
              >
                {newPassword ? "Make another" : "New one-time password"}
              </Button>
            </div>
            {newPassword && (
              <>
                <OneTimePassword value={newPassword} />
                <p className="mt-1.5 text-xs text-stone">
                  Give it to {user.name}. On the sign-in screen they pick &ldquo;{signInCardFor(user.username)}&rdquo;
                  {signInCardFor(user.username) === "Someone else" && (
                    <>
                      {" "}and type <span className="font-mono">{user.username}</span>
                    </>
                  )}
                  . Their old password no longer works.
                </p>
              </>
            )}
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
            <span>
              Email a reset link
              <span className="block text-xs text-stone">{user.email ? "A link that works for 30 minutes" : "They have no email address"}</span>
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

      {!!activity.data?.entries.length && (
        <Card title="Lately" className="mt-5">
          <div className="max-h-44 divide-y divide-black/[0.06] overflow-y-auto">
            {activity.data.entries.slice(0, 20).map((a) => (
              <p key={a.id} className="flex justify-between gap-4 px-4 py-2 text-sm">
                <span className="min-w-0 truncate">{a.summary}</span>
                <span className="shrink-0 text-stone">{fmtReceived(a.at)}</span>
              </p>
            ))}
          </div>
        </Card>
      )}

      <div className="mt-5 border-t border-[#e4e7ec] pt-4">
        {user.status === "deactivated" ? (
          <Button className="h-9 text-sm" disabled={busy} onClick={() => run(async () => onSaved(await reactivateUser(user.id), `${user.name} can sign in again.`))}>
            Reactivate
          </Button>
        ) : me ? (
          <p className="text-sm text-stone">This is you. Another IT manager has to deactivate your account.</p>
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
