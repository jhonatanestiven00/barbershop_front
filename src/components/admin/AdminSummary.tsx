import { useEffect, useState } from "react";
import { errorMessage, getDashboard, type Dashboard } from "../../services/adminService";
import { ApptBadge, apptLabel, money } from "./AdminUI";

interface Props {
  notify: (text: string, type?: "success" | "error") => void;
}

const ROLE_LABELS: Record<string, string> = { client: "Clientes", barber: "Barberos" };

const AdminSummary = ({ notify }: Props) => {
  const [data, setData] = useState<Dashboard | null>(null);

  useEffect(() => {
    getDashboard()
      .then(setData)
      .catch((e) => notify(errorMessage(e, "No pudimos cargar el resumen."), "error"));
  }, [notify]);

  if (!data) return <p className="adm-empty">Cargando…</p>;

  const count = (role: string) => data.general.users_by_role.find((u) => u.role === role)?.total ?? 0;
  const maxTop = Math.max(1, ...data.month.top_services.map((s) => s.total));
  const busiest = data.today.busiest_barber;

  return (
    <section aria-labelledby="adm-summary-title">
      <div className="adm-section-head">
        <div>
          <h2 id="adm-summary-title">Resumen</h2>
          <p>Cómo va el negocio hoy y en lo que va del mes.</p>
        </div>
      </div>

      <ul className="adm-stats">
        <li>
          <span>Citas de hoy</span>
          <strong>{data.today.total_appointments}</strong>
        </li>
        <li>
          <span>Ingresos de hoy</span>
          <strong>{money(data.today.revenue)}</strong>
        </li>
        <li>
          <span>Completadas en el mes</span>
          <strong>{data.month.completed}</strong>
        </li>
        <li>
          <span>Ingresos del mes</span>
          <strong>{money(data.month.revenue)}</strong>
        </li>
        <li>
          <span>{ROLE_LABELS.client}</span>
          <strong>{count("client")}</strong>
        </li>
        <li>
          <span>{ROLE_LABELS.barber}</span>
          <strong>{count("barber")}</strong>
        </li>
      </ul>

      <div className="adm-two">
        <div className="adm-panel">
          <h3>Próximas citas de hoy</h3>
          {data.today.upcoming_appointments.length === 0 ? (
            <p className="adm-empty small">No quedan citas por atender hoy.</p>
          ) : (
            <ul className="adm-list">
              {data.today.upcoming_appointments.map((a) => (
                <li key={a.id}>
                  <span>
                    <strong>{new Date(a.start).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}</strong> · {a.service}
                    <br />
                    <span className="adm-muted">
                      {a.client} con {a.barber}
                    </span>
                  </span>
                  <ApptBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
          {busiest && (
            <p className="adm-note">
              Más ocupado hoy: {busiest.barber__first_name || busiest.barber__username} {busiest.barber__last_name} ({busiest.total}{" "}
              {busiest.total === 1 ? "cita" : "citas"})
            </p>
          )}
        </div>

        <div className="adm-panel">
          <h3>Servicios más pedidos del mes</h3>
          {data.month.top_services.length === 0 ? (
            <p className="adm-empty small">Aún no hay citas completadas este mes.</p>
          ) : (
            <ul className="adm-bars">
              {data.month.top_services.map((s) => (
                <li key={s.service}>
                  <span>{s.service}</span>
                  <span className="adm-bar" aria-hidden="true">
                    <span style={{ width: `${(s.total / maxTop) * 100}%` }} />
                  </span>
                  <strong>{s.total}</strong>
                </li>
              ))}
            </ul>
          )}
          <h3 className="adm-sub">Citas por estado (total)</h3>
          <ul className="adm-chips">
            {data.general.appointments_by_status.map((s) => (
              <li key={s.status}>
                {apptLabel(s.status)}: <strong>{s.total}</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default AdminSummary;
