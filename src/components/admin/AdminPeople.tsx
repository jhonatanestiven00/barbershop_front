import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarClock, Pencil, Plus, Power, Search } from "lucide-react";
import {
  createSchedule,
  deleteSchedule,
  errorMessage,
  listSchedules,
  listUsers,
  saveUser,
  toggleUser,
  updateSchedule,
  type ManagedUser,
  type ScheduleRow,
  type UserForm,
} from "../../services/adminService";
import { Avatar, ConfirmModal, DAY_NAMES, Field, Modal, StatusBadge } from "./AdminUI";

import LoadingButton from "../LoadingButton";
import { passwordProblem } from "../../utils/passwordPolicy";
interface Props {
  role: "barber" | "client";
  notify: (text: string, type?: "success" | "error") => void;
}

const COPY = {
  barber: { title: "Barberos", singular: "barbero", add: "Nuevo barbero", hint: "Equipo que atiende en la barbería." },
  client: { title: "Clientes", singular: "cliente", add: "Nuevo cliente", hint: "Personas registradas en la aplicación." },
} as const;

const emptyForm = (role: "barber" | "client"): UserForm => ({
  email: "",
  first_name: "",
  last_name: "",
  phone: "",
  image_url: "",
  role,
  password: "",
});

const AdminPeople = ({ role, notify }: Props) => {
  const copy = COPY[role];
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | "true" | "false">("");
  const [editing, setEditing] = useState<ManagedUser | "new" | null>(null);
  const [form, setForm] = useState<UserForm>(emptyForm(role));
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toToggle, setToToggle] = useState<ManagedUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [scheduleFor, setScheduleFor] = useState<ManagedUser | null>(null);

  const load = useCallback(async () => {
    try {
      setUsers(await listUsers({ role, search: search.trim() || undefined, active: status || undefined }));
    } catch (e) {
      notify(errorMessage(e, "No pudimos cargar la lista."), "error");
    } finally {
      setLoading(false);
    }
  }, [role, search, status, notify]);

  useEffect(() => {
    const t = window.setTimeout(load, search ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [load, search]);

  const openNew = () => {
    setForm(emptyForm(role));
    setFormError("");
    setEditing("new");
  };

  const openEdit = (u: ManagedUser) => {
    setForm({
      email: u.email,
      first_name: u.first_name,
      last_name: u.last_name,
      phone: u.phone ?? "",
      image_url: u.image_url ?? "",
      password: "",
    });
    setFormError("");
    setEditing(u);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const isNew = editing === "new";
    if (!form.first_name.trim()) return setFormError("Escribe el nombre.");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setFormError("Escribe un correo válido.");
    if (isNew || form.password) {
      const problem = passwordProblem(form.password ?? "");
      if (problem) return setFormError(problem);
    }
    setSaving(true);
    setFormError("");
    try {
      const payload: UserForm = { ...form, email: form.email.trim(), first_name: form.first_name.trim(), last_name: form.last_name.trim() };
      if (!isNew) delete payload.role; // el rol no cambia
      await saveUser(isNew ? null : (editing as ManagedUser).id, payload);
      notify(isNew ? `${copy.title.slice(0, -1)} creado.` : "Cambios guardados.");
      setEditing(null);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const confirmToggle = async () => {
    if (!toToggle) return;
    setBusy(true);
    try {
      await toggleUser(toToggle.id, !toToggle.is_active);
      notify(toToggle.is_active ? "Cuenta desactivada: ya no puede iniciar sesión." : "Cuenta reactivada.");
      setToToggle(null);
      load();
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby={`adm-${role}-title`}>
      <div className="adm-section-head">
        <div>
          <h2 id={`adm-${role}-title`}>{copy.title}</h2>
          <p>{copy.hint}</p>
        </div>
        <div className="adm-actions">
          <button type="button" className="adm-btn primary" onClick={openNew}>
            <Plus size={16} aria-hidden="true" /> {copy.add}
          </button>
        </div>
      </div>

      <div className="adm-filters">
        <label className="adm-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar por nombre, correo o teléfono"
            aria-label="Buscar"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select aria-label="Estado de la cuenta" value={status} onChange={(e) => setStatus(e.target.value as "" | "true" | "false")}>
          <option value="">Todos los estados</option>
          <option value="true">Activos</option>
          <option value="false">Desactivados</option>
        </select>
      </div>

      {loading ? (
        <p className="adm-empty">Cargando…</p>
      ) : users.length === 0 ? (
        <p className="adm-empty">No hay resultados.</p>
      ) : (
        <ul className="adm-cards">
          {users.map((u) => (
            <li key={u.id} className={`adm-card${u.is_active ? "" : " is-off"}`}>
              <div className="adm-card-top">
                <div className="adm-person">
                  <Avatar url={u.image_url} first={u.first_name} last={u.last_name} email={u.email} />
                  <div>
                    <h3>{`${u.first_name} ${u.last_name}`.trim() || u.email}</h3>
                    <span className="adm-muted">{u.email}</span>
                  </div>
                </div>
                <StatusBadge active={u.is_active} />
              </div>
              <div className="adm-card-meta">
                <span>{u.phone || "Sin teléfono"}</span>
                <span>Desde {new Date(u.date_joined).toLocaleDateString("es-CO", { month: "short", year: "numeric" })}</span>
              </div>
              <div className="adm-card-actions">
                <button type="button" className="adm-btn small ghost" aria-label={`Editar a ${u.first_name} ${u.last_name}`.trim()} onClick={() => openEdit(u)}>
                  <Pencil size={14} aria-hidden="true" /> Editar
                </button>
                {role === "barber" && (
                  <button type="button" className="adm-btn small ghost" aria-label={`Horario de ${u.first_name} ${u.last_name}`.trim()} onClick={() => setScheduleFor(u)}>
                    <CalendarClock size={14} aria-hidden="true" /> Horario
                  </button>
                )}
                <button type="button" className="adm-btn small ghost" aria-label={`${u.is_active ? "Desactivar" : "Activar"} a ${u.first_name} ${u.last_name}`.trim()} onClick={() => setToToggle(u)}>
                  <Power size={14} aria-hidden="true" /> {u.is_active ? "Desactivar" : "Activar"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <Modal
          title={editing === "new" ? copy.add : `Editar ${copy.singular}`}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" className="adm-btn ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <LoadingButton type="submit" form="adm-user-form" className="adm-btn primary" loading={saving} loadingText="Guardando…">
                Guardar
              </LoadingButton>
            </>
          }
        >
          <form id="adm-user-form" className="adm-form" onSubmit={submit} noValidate>
            {formError && <p className="adm-form-error" role="alert">{formError}</p>}
            <div className="adm-row2">
              <Field label="Nombre">
                <input value={form.first_name} maxLength={150} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
              </Field>
              <Field label="Apellido">
                <input value={form.last_name} maxLength={150} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
              </Field>
            </div>
            <Field label="Correo electrónico">
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Teléfono (opcional)">
              <input type="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            {role === "barber" && (
              <Field label="Enlace de foto (opcional)">
                <input type="url" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
              </Field>
            )}
            <Field
              label={editing === "new" ? "Contraseña inicial" : "Nueva contraseña (opcional)"}
              hint={editing === "new" ? "Mínimo 8 caracteres, con un número, una mayúscula y un símbolo. Compártela con la persona." : "Déjala vacía para no cambiarla."}
            >
              <input type="password" autoComplete="new-password" value={form.password ?? ""} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </Field>
          </form>
        </Modal>
      )}

      {toToggle && (
        <ConfirmModal
          title={toToggle.is_active ? "Desactivar cuenta" : "Reactivar cuenta"}
          message={
            toToggle.is_active
              ? `${`${toToggle.first_name} ${toToggle.last_name}`.trim() || toToggle.email} no podrá iniciar sesión. Su historial se conserva y puedes reactivarla cuando quieras.`
              : `${`${toToggle.first_name} ${toToggle.last_name}`.trim() || toToggle.email} podrá volver a iniciar sesión.`
          }
          confirmLabel={toToggle.is_active ? "Desactivar" : "Reactivar"}
          danger={toToggle.is_active}
          busy={busy}
          onConfirm={confirmToggle}
          onCancel={() => setToToggle(null)}
        />
      )}

      {scheduleFor && <ScheduleModal barber={scheduleFor} onClose={() => setScheduleFor(null)} notify={notify} />}
    </section>
  );
};

// ---------------------------------------------------------------- horario semanal
interface DayRow {
  id: number | null;
  active: boolean;
  start: string;
  end: string;
}

const hhmm = (t: string) => t.slice(0, 5);

const ScheduleModal = ({ barber, onClose, notify }: { barber: ManagedUser; onClose: () => void; notify: Props["notify"] }) => {
  const [rows, setRows] = useState<DayRow[]>(
    DAY_NAMES.map(() => ({ id: null, active: false, start: "09:00", end: "18:00" })),
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    listSchedules(barber.id)
      .then((list: ScheduleRow[]) => {
        setRows(
          DAY_NAMES.map((_, day) => {
            const s = list.find((x) => x.day === day);
            return s
              ? { id: s.id, active: s.is_active, start: hhmm(s.start_time), end: hhmm(s.end_time) }
              : { id: null, active: false, start: "09:00", end: "18:00" };
          }),
        );
      })
      .catch((e) => setError(errorMessage(e, "No pudimos cargar el horario.")))
      .finally(() => setLoading(false));
  }, [barber.id]);

  const patch = (i: number, change: Partial<DayRow>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...change } : r)));

  const save = async () => {
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].active && rows[i].start >= rows[i].end) {
        return setError(`${DAY_NAMES[i]}: la hora de salida debe ser posterior a la de entrada.`);
      }
    }
    setSaving(true);
    setError("");
    try {
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (r.active && r.id) await updateSchedule(r.id, r.start, r.end);
        else if (r.active) await createSchedule(barber.id, i, r.start, r.end);
        else if (r.id) await deleteSchedule(r.id);
      }
      notify("Horario guardado.");
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`Horario de ${barber.first_name || barber.email}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="adm-btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <LoadingButton type="button" className="adm-btn primary" onClick={save} loading={saving} disabled={loading} loadingText="Guardando horario…">
            Guardar horario
          </LoadingButton>
        </>
      }
    >
      {error && <p className="adm-form-error" role="alert">{error}</p>}
      {loading ? (
        <p className="adm-empty">Cargando…</p>
      ) : (
        <ul className="adm-week">
          {rows.map((r, i) => (
            <li key={i}>
              <label className="adm-check">
                <input type="checkbox" checked={r.active} onChange={(e) => patch(i, { active: e.target.checked })} />
                {DAY_NAMES[i]}
              </label>
              {r.active ? (
                <span className="adm-times">
                  <input type="time" aria-label={`${DAY_NAMES[i]}: entrada`} value={r.start} onChange={(e) => patch(i, { start: e.target.value })} />
                  <span aria-hidden="true">a</span>
                  <input type="time" aria-label={`${DAY_NAMES[i]}: salida`} value={r.end} onChange={(e) => patch(i, { end: e.target.value })} />
                </span>
              ) : (
                <span className="adm-muted">No atiende</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
};

export default AdminPeople;
