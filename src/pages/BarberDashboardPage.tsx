import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Clock, CalendarClock, List, CalendarDays } from "lucide-react";
import SiteNavbar from "../components/SiteNavbar";
import AgendaView from "../components/AgendaView";
import { getProfile } from "../services/userService";
import {
  getAppointments,
  updateAppointmentStatus,
  type AppointmentStatus,
} from "../services/appointmentService";
import {
  getSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule,
} from "../services/scheduleService";
import "../styles/BarberDashboard.css";

import LoadingButton from "../components/LoadingButton";
const agendaStatusClass = (status: string) => {
  if (status === "completed") return "completed";
  if (status === "cancelled_client" || status === "cancelled_barber") return "cancelled";
  return "scheduled";
};

const DAY_NAMES = [
  "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo",
];

const STATUS_LABELS: Record<string, string> = {
  scheduled: "Agendada",
  cancelled_client: "Cancelada por cliente",
  cancelled_barber: "Cancelada por barbero",
  completed: "Completada",
};

interface DayForm {
  id: number | null;
  active: boolean;
  start: string;
  end: string;
}

const emptyDay = (): DayForm => ({ id: null, active: false, start: "08:00", end: "18:00" });

export default function BarberDashboardPage() {
  const [checkingRole, setCheckingRole] = useState(true);
  const [isBarber, setIsBarber] = useState(false);
  const [firstName, setFirstName] = useState("");

  const [appointments, setAppointments] = useState<any[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<AppointmentStatus | null>(null);
  const [appointmentsView, setAppointmentsView] = useState<"list" | "agenda">("list");

  const [scheduleForm, setScheduleForm] = useState<DayForm[]>(
    Array.from({ length: 7 }, emptyDay),
  );
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [savingDay, setSavingDay] = useState<number | null>(null);
  const [dayErrors, setDayErrors] = useState<Record<number, string>>({});

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  const showMessage = (text: string, type: "success" | "error") => {
    setMessage(text);
    setMessageType(type);
    setTimeout(() => setMessage(""), 4000);
  };

  useEffect(() => {
    getProfile()
      .then((profile) => {
        setFirstName(profile.first_name || profile.email || "");
        setIsBarber(profile.role === "barber");
      })
      .catch(() => setIsBarber(false))
      .finally(() => setCheckingRole(false));
  }, []);

  useEffect(() => {
    if (checkingRole || !isBarber) return;
    loadAppointments();
    loadSchedules();
  }, [checkingRole, isBarber]);

  const loadAppointments = async () => {
    setAppointmentsLoading(true);
    try {
      const data = await getAppointments();
      // Primero las próximas citas agendadas (la más cercana arriba); después el resto, de la más reciente a la más antigua.
      const startOf = (a: any) => new Date(a.start_datetime).getTime();
      const now = Date.now();
      const isUpcoming = (a: any) => a.status === "scheduled" && startOf(a) >= now;
      const upcoming = data.filter(isUpcoming).sort((x: any, y: any) => startOf(x) - startOf(y));
      const rest = data.filter((a: any) => !isUpcoming(a)).sort((x: any, y: any) => startOf(y) - startOf(x));
      setAppointments([...upcoming, ...rest]);
    } catch (error) {
      console.error("Error cargando citas:", error);
    } finally {
      setAppointmentsLoading(false);
    }
  };

  const loadSchedules = async () => {
    setScheduleLoading(true);
    try {
      const data = await getSchedules();
      setScheduleForm((prev) => {
        const next = prev.map((d) => ({ ...d }));
        data.forEach((s) => {
          next[s.day] = {
            id: s.id,
            active: s.is_active,
            start: s.start_time.slice(0, 5),
            end: s.end_time.slice(0, 5),
          };
        });
        return next;
      });
    } catch (error) {
      console.error("Error cargando horarios:", error);
    } finally {
      setScheduleLoading(false);
    }
  };

  const handleStatusChange = async (id: number, status: AppointmentStatus) => {
    setUpdatingId(id);
    setUpdatingStatus(status);
    try {
      await updateAppointmentStatus(id, status);
      await loadAppointments();
      showMessage("Estado de la cita actualizado.", "success");
    } catch {
      showMessage("No pudimos actualizar la cita. Intenta de nuevo.", "error");
    } finally {
      setUpdatingId(null);
      setUpdatingStatus(null);
    }
  };

  const updateDayField = (index: number, changes: Partial<DayForm>) => {
    setScheduleForm((prev) =>
      prev.map((d, i) => (i === index ? { ...d, ...changes } : d)),
    );
    setDayErrors((prev) => ({ ...prev, [index]: "" }));
  };

  const saveDay = async (index: number) => {
    const entry = scheduleForm[index];

    if (entry.active && entry.start >= entry.end) {
      setDayErrors((prev) => ({
        ...prev,
        [index]: "La hora de inicio debe ser antes que la de fin.",
      }));
      return;
    }

    setSavingDay(index);
    try {
      if (entry.active) {
        if (entry.id) {
          await updateSchedule(entry.id, {
            start_time: `${entry.start}:00`,
            end_time: `${entry.end}:00`,
            is_active: true,
          });
        } else {
          const created = await createSchedule({
            day: index,
            start_time: `${entry.start}:00`,
            end_time: `${entry.end}:00`,
            is_active: true,
          });
          updateDayField(index, { id: created.id });
        }
      } else if (entry.id) {
        await deleteSchedule(entry.id);
        updateDayField(index, { id: null });
      }
      showMessage(`Horario del ${DAY_NAMES[index].toLowerCase()} guardado.`, "success");
    } catch {
      showMessage(
        `No pudimos guardar el ${DAY_NAMES[index].toLowerCase()}. Intenta de nuevo.`,
        "error",
      );
    } finally {
      setSavingDay(null);
    }
  };

  if (checkingRole) {
    return (
      <div className="barber-page">
        <SiteNavbar variant="solid" showReserve={false} />
        <p className="empty-state barber-loading">Cargando…</p>
      </div>
    );
  }

  if (!isBarber) {
    return (
      <div className="barber-page">
        <SiteNavbar variant="solid" showReserve={false} />
        <p className="empty-state barber-loading">
          Esta sección es solo para cuentas de barbero.
        </p>
      </div>
    );
  }

  return (
    <div className="barber-page">
      <SiteNavbar variant="solid" showReserve={false} />

      <div className="barber-intro">
        <h1>{firstName ? `¡Hola, ${firstName}! 👋` : "¡Bienvenido!"}</h1>
        <p>Aquí puedes ver tus citas y ajustar tu disponibilidad.</p>
      </div>

      {message && (
        <div className={`alert ${messageType} barber-toast`}>
          {messageType === "success" ? (
            <CheckCircle2 size={18} />
          ) : (
            <XCircle size={18} />
          )}
          <span>{message}</span>
        </div>
      )}

      <div className="barber-grid">
        {/* CITAS */}
        <section className="barber-panel-card">
          <h2 className="barber-card-title">
            <CalendarClock size={19} /> Tus citas
          </h2>

          <div className="view-toggle">
            <button
              type="button"
              className={appointmentsView === "list" ? "active" : ""}
              onClick={() => setAppointmentsView("list")}
            >
              <List size={14} /> Lista
            </button>
            <button
              type="button"
              className={appointmentsView === "agenda" ? "active" : ""}
              onClick={() => setAppointmentsView("agenda")}
            >
              <CalendarDays size={14} /> Agenda
            </button>
          </div>

          {appointmentsLoading && <p className="empty-state">Cargando tus citas…</p>}

          {!appointmentsLoading && appointmentsView === "list" && (
            <>
              {appointments.length === 0 && (
                <p className="empty-state">Aún no tienes citas agendadas.</p>
              )}

              <ul className="barber-appt-list">
                {appointments.map((a: any) => (
                  <li key={a.id} className="barber-appt-item">
                    <div className="barber-appt-main">
                      <span className="barber-appt-service">{a.service_name}</span>
                      <span className="barber-appt-client">con {a.client_name}</span>
                      <span className="barber-appt-time">
                        <Clock size={13} />
                        {new Date(a.start_datetime).toLocaleString("es-CO", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <div className="barber-appt-side">
                      <span className={`barber-status-badge status-${a.status}`}>
                        {STATUS_LABELS[a.status] || a.status}
                      </span>

                      {a.status === "scheduled" && (
                        <div className="barber-appt-actions">
                          <LoadingButton
                            type="button"
                            className="btn primary small"
                            loading={updatingId === a.id && updatingStatus === "completed"}
                            loadingText="Completando…"
                            disabled={updatingId === a.id}
                            aria-label={`Completar la cita de ${a.client_name}`}
                            onClick={() => handleStatusChange(a.id, "completed")}
                          >
                            Completar
                          </LoadingButton>
                          <LoadingButton
                            type="button"
                            className="btn ghost small"
                            loading={updatingId === a.id && updatingStatus === "cancelled_client"}
                            loadingText="Registrando…"
                            disabled={updatingId === a.id}
                            aria-label={`Canceló el cliente: cita de ${a.client_name}`}
                            onClick={() => handleStatusChange(a.id, "cancelled_client")}
                          >
                            Canceló el cliente
                          </LoadingButton>
                          <LoadingButton
                            type="button"
                            className="btn ghost small"
                            loading={updatingId === a.id && updatingStatus === "cancelled_barber"}
                            loadingText="Cancelando…"
                            disabled={updatingId === a.id}
                            aria-label={`Cancelar la cita de ${a.client_name}`}
                            onClick={() => handleStatusChange(a.id, "cancelled_barber")}
                          >
                            Cancelar
                          </LoadingButton>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {!appointmentsLoading && appointmentsView === "agenda" && (
            <AgendaView
              emptyMessage="No tienes citas agendadas esta semana."
              items={appointments.map((a: any) => ({
                id: a.id,
                start: a.start_datetime,
                end: a.end_datetime,
                title: a.service_name,
                subtitle: `con ${a.client_name}`,
                statusLabel: STATUS_LABELS[a.status] || a.status,
                statusClass: agendaStatusClass(a.status),
              }))}
            />
          )}
        </section>

        {/* DISPONIBILIDAD */}
        <section className="barber-panel-card">
          <h2 className="barber-card-title">Tu disponibilidad</h2>
          <p className="muted">
            Activa los días que trabajas y define tu horario. Los cambios se
            guardan por día.
          </p>

          {scheduleLoading ? (
            <p className="empty-state">Cargando tu horario…</p>
          ) : (
            <div className="barber-schedule-list">
              {DAY_NAMES.map((name, index) => {
                const entry = scheduleForm[index];
                return (
                  <div key={name} className="barber-schedule-row">
                    <label className="barber-schedule-toggle">
                      <input
                        type="checkbox"
                        checked={entry.active}
                        onChange={(e) =>
                          updateDayField(index, { active: e.target.checked })
                        }
                      />
                      {name}
                    </label>

                    {entry.active && (
                      <div className="barber-schedule-times">
                        <input
                          type="time"
                          aria-label={`Hora de inicio del ${name.toLowerCase()}`}
                          value={entry.start}
                          onChange={(e) =>
                            updateDayField(index, { start: e.target.value })
                          }
                        />
                        <span>a</span>
                        <input
                          type="time"
                          aria-label={`Hora de cierre del ${name.toLowerCase()}`}
                          value={entry.end}
                          onChange={(e) =>
                            updateDayField(index, { end: e.target.value })
                          }
                        />
                      </div>
                    )}

                    <LoadingButton
                      type="button"
                      className="btn ghost small"
                      loading={savingDay === index}
                      loadingText="Guardando…"
                      onClick={() => saveDay(index)}
                    >
                      Guardar
                    </LoadingButton>

                    {dayErrors[index] && (
                      <span className="barber-schedule-error">{dayErrors[index]}</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
