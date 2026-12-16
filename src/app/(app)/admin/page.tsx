"use client";

import { useRef, useState, type FormEvent } from "react";
import { collection, doc, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { Copy, Pencil, Plus, RefreshCw, Store as StoreIcon, Upload, Users } from "lucide-react";
import { CountrySelect } from "@/components/CountrySelect";
import { PhotoPicker } from "@/components/PhotoPicker";
import { RequireRole } from "@/components/RequireRole";
import { Badge, Button, Card, EmptyState, ErrorText, Field, Input, Loading, Modal, PageHeader, Select } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { teamName, useStores, useTeams } from "@/lib/data";
import { db } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";
import { ROLE_LABEL, type Role, type Store, type Team, type UserProfile } from "@/lib/types";
import { uploadImage } from "@/lib/upload";
import { cn, errorMessage, POSITIONS, randomCode } from "@/lib/utils";

type Tab = "teams" | "users" | "stores";

/** Roles que el director puede dar dentro de su equipo. */
const DIRECTOR_ASSIGNABLE: Role[] = ["player", "coach"];
/** Roles que llevan equipo asignado. */
const TEAM_ROLES: Role[] = ["player", "coach", "director"];

/** Usuarios visibles en el panel: todos para el admin, solo los de su equipo para el director. */
function usePanelUsers() {
  const { profile } = useAuth();
  const { isDirector } = useRole();
  const teamId = profile?.teamId ?? null;
  const q = isDirector
    ? teamId
      ? query(collection(db, "users"), where("teamId", "==", teamId))
      : null
    : query(collection(db, "users"));
  return useCollection<UserProfile>(q, isDirector ? `team-users:${teamId}` : "all-users");
}

/** Equipos visibles en el panel: todos para el admin, solo el suyo para el director. */
function usePanelTeams() {
  const { profile } = useAuth();
  const { isDirector } = useRole();
  const res = useTeams();
  return isDirector ? { ...res, data: res.data.filter((t) => t.id === profile?.teamId) } : res;
}

export default function AdminPage() {
  return (
    <RequireRole roles={["admin", "director"]}>
      <Admin />
    </RequireRole>
  );
}

function Admin() {
  const { profile } = useAuth();
  const { isDirector } = useRole();
  const [tab, setTab] = useState<Tab>("teams");
  const tabs: [Tab, string][] = isDirector
    ? [
        ["teams", "Equipo"],
        ["users", "Miembros"],
      ]
    : [
        ["teams", "Equipos"],
        ["users", "Usuarios"],
        ["stores", "Tiendas"],
      ];

  if (isDirector && !profile?.teamId) {
    return <EmptyState title="Sin equipo asignado" text="El administrador de la liga debe asignarte tu equipo." />;
  }

  return (
    <div>
      <PageHeader
        title={isDirector ? "Mi equipo" : "Administración"}
        subtitle={isDirector ? "Datos del equipo, código, miembros y roles" : "Equipos, jugadores, roles y tiendas aliadas"}
      />
      <div className={cn("mb-5 grid gap-1 rounded-xl bg-surface p-1", isDirector ? "grid-cols-2" : "grid-cols-3")}>
        {tabs.map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn("rounded-lg py-2 text-sm font-semibold", tab === t ? "bg-surface-2" : "text-muted")}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "teams" && <TeamsAdmin />}
      {tab === "users" && <UsersAdmin />}
      {tab === "stores" && !isDirector && <StoresAdmin />}
    </div>
  );
}

/* ---------------- Equipos ---------------- */

function TeamsAdmin() {
  const { isDirector } = useRole();
  const { data: teams, loading } = usePanelTeams();
  const { data: users } = usePanelUsers();
  const [editing, setEditing] = useState<Team | "new" | null>(null);

  async function regenerate(team: Team) {
    if (!confirm("El código antiguo dejará de funcionar. ¿Continuar?")) return;
    const code = randomCode();
    const batch = writeBatch(db);
    batch.delete(doc(db, "joinCodes", team.joinCode));
    batch.set(doc(db, "joinCodes", code), { teamId: team.id });
    batch.update(doc(db, "teams", team.id), { joinCode: code });
    await batch.commit();
  }

  return (
    <div className="flex flex-col gap-3">
      {!isDirector && (
        <Button onClick={() => setEditing("new")} className="self-start">
          <Plus className="size-4" /> Nuevo equipo
        </Button>
      )}
      {loading ? (
        <Loading />
      ) : teams.length === 0 ? (
        <EmptyState title="Sin equipos" text="Da de alta los equipos de la liga para empezar." />
      ) : (
        teams.map((t) => {
          const members = users.filter((u) => u.teamId === t.id);
          const coaches = members.filter((u) => u.role === "coach");
          const directors = members.filter((u) => u.role === "director");
          return (
            <Card key={t.id} className="flex items-center gap-3">
              <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2 font-display font-black">
                {t.crestUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.crestUrl} alt="" className="size-full object-cover" />
                ) : (
                  t.name.slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{t.name}</p>
                <p className="text-xs text-muted">
                  <Users className="mr-1 inline size-3" />
                  {members.filter((u) => u.role === "player").length} jugadores ·{" "}
                  {coaches.length ? coaches.map((c) => c.name).join(", ") : "sin profe"}
                  {directors.length > 0 && <> · Dir.: {directors.map((d) => d.name).join(", ")}</>}
                </p>
                <p className="mt-1 flex items-center gap-2 text-xs">
                  Código <span className="font-display text-base font-black tracking-widest text-accent">{t.joinCode}</span>
                  <button onClick={() => navigator.clipboard.writeText(t.joinCode)} className="text-muted hover:text-ink" aria-label="Copiar">
                    <Copy className="size-3.5" />
                  </button>
                  <button onClick={() => regenerate(t)} className="text-muted hover:text-ink" aria-label="Nuevo código">
                    <RefreshCw className="size-3.5" />
                  </button>
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setEditing(t)} aria-label="Editar">
                <Pencil className="size-4" />
              </Button>
            </Card>
          );
        })
      )}
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nuevo equipo" : "Editar equipo"}>
        {editing !== null && <TeamForm team={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

function TeamForm({ team, onDone }: { team?: Team; onDone: () => void }) {
  const [name, setName] = useState(team?.name ?? "");
  const [crestUrl, setCrestUrl] = useState(team?.crestUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [teamId] = useState(() => team?.id ?? doc(collection(db, "teams")).id);

  async function onCrest(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      setCrestUrl(await uploadImage(`teams/${teamId}/crest-${Date.now()}.jpg`, file));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (team) {
        await updateDoc(doc(db, "teams", team.id), { name: name.trim(), crestUrl: crestUrl || null });
      } else {
        const code = randomCode();
        const batch = writeBatch(db);
        batch.set(doc(db, "teams", teamId), {
          name: name.trim(),
          crestUrl: crestUrl || null,
          joinCode: code,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, "joinCodes", code), { teamId });
        await batch.commit();
      }
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="grid size-16 place-items-center overflow-hidden rounded-xl bg-surface-2 text-xs text-muted">
          {crestUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={crestUrl} alt="" className="size-full object-cover" />
          ) : (
            "Escudo"
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onCrest(e.target.files?.[0])} />
        <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} loading={uploading}>
          <Upload className="size-4" /> Subir escudo
        </Button>
      </div>
      <Field label="Nombre del equipo">
        <Input required value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" loading={busy}>
        Guardar
      </Button>
    </form>
  );
}

/* ---------------- Usuarios ---------------- */

function UsersAdmin() {
  const { isDirector } = useRole();
  const { data: users, loading } = usePanelUsers();
  const { data: teams } = usePanelTeams();
  const { data: stores } = useStores();
  const [filterTeam, setFilterTeam] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<UserProfile | null>(null);

  const list = users
    .filter((u) => !filterTeam || (filterTeam === "none" ? !u.teamId : u.teamId === filterTeam))
    .filter((u) => !filterRole || u.role === filterRole)
    .filter((u) => !search || `${u.name} ${u.email}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="flex flex-col gap-3">
      <div className={cn("grid grid-cols-2 gap-2", !isDirector && "sm:grid-cols-3")}>
        <Input
          placeholder="Buscar…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={cn(!isDirector && "col-span-2 sm:col-span-1")}
        />
        {!isDirector && (
          <Select value={filterTeam} onChange={(e) => setFilterTeam(e.target.value)}>
            <option value="">Todos los equipos</option>
            <option value="none">Sin equipo</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        )}
        <Select value={filterRole} onChange={(e) => setFilterRole(e.target.value)}>
          <option value="">Todos los roles</option>
          {(isDirector ? (["player", "coach", "director"] as Role[]) : (Object.keys(ROLE_LABEL) as Role[])).map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
      </div>
      <p className="text-xs text-muted">
        {isDirector
          ? "Los jugadores entran solos con el código del equipo. Aquí cambias su rol (jugador o profe), sus datos o los quitas del equipo."
          : "Los usuarios se registran solos (con el código de su equipo). Aquí les asignas rol, equipo o tienda."}
      </p>
      {loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <EmptyState title="Sin resultados" />
      ) : (
        <div className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {list.map((u) => (
            <button
              key={u.id}
              onClick={() => setEditing(u)}
              disabled={isDirector && !DIRECTOR_ASSIGNABLE.includes(u.role)}
              className="flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 disabled:cursor-default disabled:hover:bg-transparent"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {u.number != null && <span className="text-muted">{u.number} · </span>}
                  {u.name}
                </p>
                <p className="truncate text-xs text-muted">{u.email}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge tone={u.role === "admin" ? "warn" : u.role === "player" ? "muted" : "accent"}>{ROLE_LABEL[u.role]}</Badge>
                <span className="text-[11px] text-muted">
                  {u.role === "store" ? stores.find((s) => s.id === u.storeId)?.name ?? "sin tienda" : teamName(teams, u.teamId)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.name ?? ""}>
        {editing && <UserForm user={editing} teams={teams} stores={stores} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

function UserForm({ user, teams, stores, onDone }: { user: UserProfile; teams: Team[]; stores: Store[]; onDone: () => void }) {
  const { isDirector } = useRole();
  const roleOptions = isDirector ? DIRECTOR_ASSIGNABLE : (Object.keys(ROLE_LABEL) as Role[]);
  const [role, setRole] = useState<Role>(user.role);
  const [teamId, setTeamId] = useState(user.teamId ?? "");
  const [storeId, setStoreId] = useState(user.storeId ?? "");
  const [number, setNumber] = useState(user.number?.toString() ?? "");
  const [position, setPosition] = useState(user.position ?? "");
  const [photoUrl, setPhotoUrl] = useState(user.photoUrl ?? "");
  const [nationality, setNationality] = useState(user.nationality ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const newTeamId = TEAM_ROLES.includes(role) ? teamId || null : null;
      await updateDoc(doc(db, "users", user.id), {
        photoUrl: photoUrl || null,
        nationality: nationality || null,
        role,
        teamId: newTeamId,
        // Si sale del equipo, su código deja de valer para él.
        ...(newTeamId !== (user.teamId ?? null) && !newTeamId ? { joinCode: null } : {}),
        storeId: role === "store" ? storeId || null : null,
        number: number === "" ? null : Number(number),
        position: position || null,
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <p className="text-sm text-muted">{user.email}</p>
      <Field label="Rol">
        <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {roleOptions.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
      </Field>
      {TEAM_ROLES.includes(role) && (
        <Field label="Equipo">
          <Select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">{isDirector ? "Quitar del equipo" : "Sin equipo"}</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {role === "store" && (
        <Field label="Tienda">
          <Select value={storeId} onChange={(e) => setStoreId(e.target.value)}>
            <option value="">—</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {role === "player" && (
        <Field label="Foto del jugador">
          <PhotoPicker uid={user.id} value={photoUrl} onChange={setPhotoUrl} />
        </Field>
      )}
      {role === "player" && (
        <Field label="Nacionalidad">
          <CountrySelect value={nationality} onChange={setNationality} />
        </Field>
      )}
      {role === "player" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Dorsal">
            <Input type="number" min={1} max={99} value={number} onChange={(e) => setNumber(e.target.value)} />
          </Field>
          <Field label="Posición">
            <Select value={position} onChange={(e) => setPosition(e.target.value)}>
              <option value="">—</option>
              {POSITIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" loading={busy}>
        Guardar
      </Button>
    </form>
  );
}

/* ---------------- Tiendas ---------------- */

function StoresAdmin() {
  const { data: stores, loading } = useStores();
  const [open, setOpen] = useState<Store | "new" | null>(null);

  return (
    <div className="flex flex-col gap-3">
      <Button onClick={() => setOpen("new")} className="self-start">
        <Plus className="size-4" /> Nueva tienda
      </Button>
      <p className="text-xs text-muted">
        Después, en Usuarios, asigna el rol «Tienda aliada» a la cuenta de la tienda para que publique sus productos.
      </p>
      {loading ? (
        <Loading />
      ) : stores.length === 0 ? (
        <EmptyState title="Sin tiendas aliadas" />
      ) : (
        stores.map((s) => (
          <Card key={s.id} className="flex items-center gap-3">
            <div className="grid size-12 place-items-center overflow-hidden rounded-xl bg-surface-2">
              {s.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.logoUrl} alt="" className="size-full object-cover" />
              ) : (
                <StoreIcon className="size-5 text-muted" />
              )}
            </div>
            <div className="flex-1">
              <p className="font-semibold">{s.name}</p>
              {s.website && <p className="text-xs text-muted">{s.website}</p>}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setOpen(s)} aria-label="Editar">
              <Pencil className="size-4" />
            </Button>
          </Card>
        ))
      )}
      <Modal open={open !== null} onClose={() => setOpen(null)} title={open === "new" ? "Nueva tienda" : "Editar tienda"}>
        {open !== null && <StoreForm store={open === "new" ? undefined : open} onDone={() => setOpen(null)} />}
      </Modal>
    </div>
  );
}

function StoreForm({ store, onDone }: { store?: Store; onDone: () => void }) {
  const [name, setName] = useState(store?.name ?? "");
  const [website, setWebsite] = useState(store?.website ?? "");
  const [logoUrl, setLogoUrl] = useState(store?.logoUrl ?? "");
  const [storeId] = useState(() => store?.id ?? doc(collection(db, "stores")).id);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function onLogo(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      setLogoUrl(await uploadImage(`stores/${storeId}/logo-${Date.now()}.jpg`, file));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const data = { name: name.trim(), website: website.trim() || null, logoUrl: logoUrl || null };
    try {
      if (store) await updateDoc(doc(db, "stores", store.id), data);
      else await setDoc(doc(db, "stores", storeId), { ...data, createdAt: serverTimestamp() });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="grid size-16 place-items-center overflow-hidden rounded-xl bg-surface-2 text-xs text-muted">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="size-full object-cover" />
          ) : (
            "Logo"
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onLogo(e.target.files?.[0])} />
        <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} loading={uploading}>
          <Upload className="size-4" /> Subir logo
        </Button>
      </div>
      <Field label="Nombre">
        <Input required value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Web">
        <Input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://…" />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" loading={busy}>
        Guardar
      </Button>
    </form>
  );
}

