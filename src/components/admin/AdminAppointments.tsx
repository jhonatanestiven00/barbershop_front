import { useCallback, useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import {
  errorMessage,
  listAppointments,
  listUsers,
  setAppointmentStatus,
  type AdminAppointment,
  type ManagedUser,
} from "../../services/adminService";
import { ApptBadge, ConfirmModal } from "./AdminUI";

interface Props {
  notify: (text: string, type?: "success" | "error") => void;
}

const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });

const AdminAppointments = ({ notify }: Props) => {
  const [items, setItems] = useState<AdminAppointment[]>([]);
  const [barbers, setBarbers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [barber, setBarber] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pending, setPending] = useState<{ appt: AdminAppointment; action: "completed" | "cancelled_barber" } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listUsers({ role: "barber" }).then(setBarbers).catch(() => setBarbers([]));
  }, []);

  const load = useCallback(async () => {
    try {
      setItems(await listAppointments({ status, barber, date_from: from, date_to: to }));
    } catch (e) {
      notify(errorMessage(e, "No pudimos cargar las citas."), "error");
    } finally {
      setLoading(false);
    }
  }, [status, barber, from, to, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await setAppointmentStatus(pending.appt.id, pending.action);
      notify(pending.action === "completed" ? "Cita marcada como completada." : "Cita cancelada y el cliente fue avisado por correo.");
      setPending(null);
      load();
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="adm-appts-title">
      <div className="adm-section-head">
        <div>
          <h2 id="adm-appts-title">Citas</h2>
          <p>Todas las citas de la barbería, con los datos de contacto del cliente.</p>
        </div>
      </div>

      <div className="adm-filters">
        <select aria-label="Estado" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos los estados</option>
          <option value="scheduled">Agendadas</option>
          <option value="completed">Completadas</option>
          <option value="cancelled_client">Canceladas por cliente</option>
          <option value="cancelled_barber">Canceladas por barbero</option>
        </select>
        <select aria-label="Barbero" value={barber} onChange={(e) => setBarber(e.target.value)}>
          <option value="">Todos los barberos</option>
          {barbers.map((b) => (
            <option key={b.id} value={b.id}>
              {`${b.first_name} ${b.last_name}`.trim() || b.email}
            </option>
          ))}
        </select>
        <label className="adm-date">
          <span>Desde</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="adm-date">
          <span>Hasta</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>

      {loading ? (
        <p className="adm-empty">Cargando…</p>
      ) : items.length === 0 ? (
        <p className="adm-empty">No hay citas con esos filtros.</p>
      ) : (
        <ul className="adm-cards">
          {items.map((a) => (
            <li key={a.id} className="adm-card">
              <div className="adm-card-top">
                <div>
                  <h3>{a.service_name}</h3>
                  <span className="adm-muted">
                    {fmtDay(a.start_datetime)} · {fmtTime(a.start_datetime)}
                  </span>
                </div>
                <ApptBadge status={a.status} />
              </div>
              <dl className="adm-dl">
                <div>
                  <dt>Cliente</dt>
                  <dd>{a.client_name}</dd>
                </div>
                <div>
                  <dt>Barbero</dt>
                  <dd>{a.barber_name}</dd>
                </div>
                <div>
                  <dt>Contacto</dt>
                  <dd>
                    {a.client_phone && <a href={`tel:${a.client_phone}`}>{a.client_phone}</a>}
                    {a.client_phone && a.client_email && " · "}
                    {a.client_email && <a href={`mailto:${a.client_email}`}>{a.client_email}</a>}
                    {!a.client_phone && !a.client_email && "—"}
                  </dd>
                </div>
              </dl>
              {a.status === "scheduled" && (
                <div className="adm-card-actions">
                  <button type="button" className="adm-btn small ghost" aria-label={`Completar la cita de ${a.client_name}`} onClick={() => setPending({ appt: a, action: "completed" })}>
                    <Check size={14} aria-hidden="true" /> Completar
                  </button>
                  <button type="button" className="adm-btn small ghost danger-text" aria-label={`Cancelar la cita de ${a.client_name}`} onClick={() => setPending({ appt: a, action: "cancelled_barber" })}>
                    <X size={14} aria-hidden="true" /> Cancelar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {pending && (
        <ConfirmModal
          title={pending.action === "completed" ? "Completar cita" : "Cancelar cita"}
          message={
            pending.action === "completed"
              ? `¿Marcar como completada la cita de ${pending.appt.client_name}?`
              : `¿Cancelar la cita de ${pending.appt.client_name}? Se le enviará un aviso por correo.`
          }
          confirmLabel={pending.action === "completed" ? "Completar" : "Cancelar cita"}
          danger={pending.action !== "completed"}
          busy={busy}
          onConfirm={confirm}
          onCancel={() => setPending(null)}
        />
      )}
    </section>
  );
};

export default AdminAppointments;
