import { useEffect, useState } from "react";
import { errorMessage, getDashboard, type Dashboard, type TimelineDay } from "../../services/adminService";
import { ApptBadge, money } from "./AdminUI";

interface Props {
  notify: (text: string, type?: "success" | "error") => void;
}

// Colores de estado: se repiten en las tres gráficas y siempre van acompañados de texto.
const C = { completed: "#2f7d46", pending: "#c99a5b", cancelled: "#b5483f", overdue: "#7a6a55" };

const fmtDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short" });

// ---------------------------------------------------------------- 1. citas en el tiempo
const useNarrow = () => {
  const [narrow, setNarrow] = useState(window.innerWidth < 560);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 560);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return narrow;
};

const Timeline = ({ data, today }: { data: TimelineDay[]; today: string }) => {
  const narrow = useNarrow();
  // En pantallas angostas el lienzo es más estrecho para que los textos no se encojan.
  const W = narrow ? 340 : 640;
  const H = narrow ? 210 : 230;
  const L = 30;
  const B = 26;
  const T = 12;
  const innerW = W - L - 24;
  const innerH = H - B - T;
  const max = Math.max(1, ...data.map((d) => d.completed + d.pending + d.cancelled));
  const top = max <= 4 ? max : Math.ceil(max / 2) * 2;
  const slot = innerW / data.length;
  const bw = Math.max(2, slot * 0.68);
  const y = (v: number) => T + innerH - (v / top) * innerH;
  const todayIdx = data.findIndex((d) => d.date === today);
  const every = Math.ceil(data.length / (narrow ? 4 : 7));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="adm-chart" role="img" aria-label="Citas por día: completadas, pendientes y canceladas">
      {[0, 0.5, 1].map((g) => (
        <g key={g}>
          <line x1={L} x2={W - 24} y1={y(top * g)} y2={y(top * g)} stroke="#e6dfd2" strokeWidth="1" />
          <text x={L - 6} y={y(top * g) + 4} textAnchor="end" fontSize="11" fill="#6b5f4f">
            {Math.round(top * g)}
          </text>
        </g>
      ))}
      {todayIdx >= 0 && todayIdx < data.length - 1 && (
        <rect x={L + (todayIdx + 1) * slot} y={T} width={(data.length - todayIdx - 1) * slot} height={innerH} fill="#c99a5b" opacity="0.1" />
      )}
      {data.map((d, i) => {
        const x = L + i * slot + (slot - bw) / 2;
        let acc = 0;
        const parts: [number, string][] = [
          [d.completed, C.completed],
          [d.pending, C.pending],
          [d.cancelled, C.cancelled],
        ];
        return (
          <g key={d.date}>
            <title>{`${fmtDay(d.date)}: ${d.completed} completadas, ${d.pending} pendientes, ${d.cancelled} canceladas`}</title>
            <rect x={L + i * slot} y={T} width={slot} height={innerH} fill="transparent" />
            {parts.map(([v, color]) => {
              if (!v) return null;
              const h = (v / top) * innerH;
              const rect = <rect key={color} x={x} y={T + innerH - acc - h} width={bw} height={h} fill={color} rx="1.5" />;
              acc += h;
              return rect;
            })}
            {(i === todayIdx || (i % every === 0 && Math.abs(i - todayIdx) > 2)) && (
              <text
                x={i > data.length - 3 ? x + bw : x + bw / 2}
                y={H - 8}
                textAnchor={i > data.length - 3 ? "end" : "middle"}
                fontSize="11"
                fill={i === todayIdx ? "#241505" : "#6b5f4f"}
                fontWeight={i === todayIdx ? 700 : 400}
              >
                {i === todayIdx ? "Hoy" : fmtDay(d.date)}
              </text>
            )}
          </g>
        );
      })}
      {todayIdx >= 0 && <line x1={L + (todayIdx + 0.5) * slot} x2={L + (todayIdx + 0.5) * slot} y1={T} y2={T + innerH} stroke="#241505" strokeDasharray="3 3" strokeWidth="1" />}
    </svg>
  );
};

// ---------------------------------------------------------------- 2. estado de las citas (anillo)
const Donut = ({ parts, total }: { parts: { label: string; value: number; color: string }[]; total: number }) => {
  const R = 52;
  const CIRC = 2 * Math.PI * R;
  let offset = 0;
  return (
    <svg viewBox="0 0 140 140" className="adm-donut" role="img" aria-label={`Total de citas: ${total}`}>
      <circle cx="70" cy="70" r={R} fill="none" stroke="#eee7da" strokeWidth="18" />
      {total > 0 &&
        parts.map((p) => {
          if (!p.value) return null;
          const len = (p.value / total) * CIRC;
          const el = (
            <circle
              key={p.label}
              cx="70"
              cy="70"
              r={R}
              fill="none"
              stroke={p.color}
              strokeWidth="18"
              strokeDasharray={`${len} ${CIRC - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            />
          );
          offset += len;
          return el;
        })}
      <text x="70" y="68" textAnchor="middle" fontSize="26" fontWeight="700" fill="#241505" fontFamily="Playfair Display, serif">
        {total}
      </text>
      <text x="70" y="86" textAnchor="middle" fontSize="10" fill="#6b5f4f">
        citas
      </text>
    </svg>
  );
};

// ---------------------------------------------------------------- panel
const AdminSummary = ({ notify }: Props) => {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Dashboard | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setRefreshing(true);
    getDashboard(days)
      .then(setData)
      .catch((e) => notify(errorMessage(e, "No pudimos cargar el resumen."), "error"))
      .finally(() => setRefreshing(false));
  }, [days, notify]);

  if (!data) return <p className="adm-empty" role="status"><span className="adm-dots">Cargando el resumen</span></p>;

  const { today, totals, month } = data;
  const maxTop = Math.max(1, ...month.top_services.map((s) => s.total));
  const donut = [
    { label: "Completadas", value: totals.completed, color: C.completed },
    { label: "Pendientes (fecha por llegar)", value: totals.pending, color: C.pending },
    { label: "Canceladas", value: totals.cancelled, color: C.cancelled },
    { label: "Sin cerrar (ya pasó la hora)", value: totals.overdue, color: C.overdue },
  ];
  const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });

  return (
    <section aria-labelledby="adm-summary-title" aria-busy={refreshing} className={refreshing ? "adm-refreshing" : undefined}>
      <div className="adm-section-head">
        <div>
          <h2 id="adm-summary-title">Resumen</h2>
          <p>Cómo va el negocio: lo de hoy, lo agendado y lo que ya pasó.</p>
        </div>
      </div>

      <ul className="adm-stats">
        <li className="hl">
          <span>Mis cortes hoy</span>
          <strong>{today.total_appointments}</strong>
          <small>
            {today.completed} atendidos · {today.pending} por atender
          </small>
        </li>
        <li>
          <span>Pendientes</span>
          <strong style={{ color: "#8a5f1c" }}>{totals.pending}</strong>
          <small>la fecha aún no llega</small>
        </li>
        <li>
          <span>Completados</span>
          <strong style={{ color: C.completed }}>{totals.completed}</strong>
          <small>{month.completed} este mes</small>
        </li>
        <li>
          <span>Cancelados</span>
          <strong style={{ color: C.cancelled }}>{totals.cancelled}</strong>
          <small>{totals.cancel_rate.toLocaleString("es-CO")} % del total</small>
        </li>
        <li>
          <span>Ingresos del mes</span>
          <strong>{money(month.revenue)}</strong>
          <small>hoy {money(today.revenue)}</small>
        </li>
      </ul>

      {totals.overdue > 0 && (
        <p className="adm-alert" role="status">
          Hay {totals.overdue} {totals.overdue === 1 ? "cita agendada cuya hora ya pasó" : "citas agendadas cuya hora ya pasó"} y no se marcaron como completadas ni canceladas. Revísalas en la pestaña Citas.
        </p>
      )}

      <div className="adm-panel adm-wide">
        <div className="adm-panel-head">
          <h3>Citas en el tiempo</h3>
          <div className="adm-pills" role="group" aria-label="Periodo">
            {[7, 30, 90].map((d) => (
              <button key={d} type="button" className={`adm-pill${days === d ? " on" : ""}`} aria-pressed={days === d} onClick={() => setDays(d)}>
                {d} días
              </button>
            ))}
          </div>
        </div>
        <Timeline data={data.timeline} today={data.date} />
        <ul className="adm-legend">
          <li><i style={{ background: C.completed }} /> Completadas</li>
          <li><i style={{ background: C.pending }} /> Pendientes</li>
          <li><i style={{ background: C.cancelled }} /> Canceladas</li>
          <li className="adm-muted">La franja dorada a la derecha de «Hoy» son los próximos 7 días ya agendados.</li>
        </ul>
      </div>

      <div className="adm-two">
        <div className="adm-panel">
          <h3>Estado de las citas</h3>
          <div className="adm-donut-wrap">
            <Donut parts={donut} total={totals.total} />
            <ul className="adm-legend col">
              {donut
                .filter((p) => p.value > 0 || p.label.startsWith("Comp") || p.label.startsWith("Pend") || p.label.startsWith("Canc"))
                .map((p) => (
                  <li key={p.label}>
                    <i style={{ background: p.color }} /> {p.label}: <strong>{p.value}</strong>
                  </li>
                ))}
            </ul>
          </div>
        </div>

        <div className="adm-panel">
          <h3>Servicios más pedidos</h3>
          <p className="adm-muted adm-panel-note">Sin contar canceladas · {days} días atrás y próximos 7</p>
          {month.top_services.length === 0 ? (
            <p className="adm-empty small">Aún no hay citas en este periodo.</p>
          ) : (
            <ul className="adm-bars">
              {month.top_services.map((s) => (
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
        </div>
      </div>

      <div className="adm-panel adm-wide">
        <h3>Cortes de hoy</h3>
        {today.appointments.length === 0 ? (
          <p className="adm-empty small">No hay citas para hoy.</p>
        ) : (
          <ul className="adm-list">
            {today.appointments.map((a) => (
              <li key={a.id}>
                <span>
                  <strong>{hhmm(a.start)}</strong> · {a.service}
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
        {today.busiest_barber && (
          <p className="adm-note">
            Más ocupado hoy: {today.busiest_barber.barber__first_name || today.busiest_barber.barber__username} {today.busiest_barber.barber__last_name} ({today.busiest_barber.total}{" "}
            {today.busiest_barber.total === 1 ? "cita" : "citas"})
          </p>
        )}
      </div>
    </section>
  );
};

export default AdminSummary;
