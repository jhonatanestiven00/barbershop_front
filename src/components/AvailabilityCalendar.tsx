import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import {
  getMonthAvailability,
  type DayStatus,
} from "../services/appointmentService";
import "../styles/AvailabilityCalendar.css";

interface AvailabilityCalendarProps {
  barberId: string;
  serviceId: string;
  value: string; // "YYYY-MM-DD" o ""
  onSelect: (date: string) => void;
  minDate: string; // "YYYY-MM-DD"
  maxDate: string; // "YYYY-MM-DD"
}

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

const WEEKDAY_LABELS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const pad2 = (n: number) => String(n).padStart(2, "0");
const toIso = (y: number, m: number, d: number) => `${y}-${pad2(m)}-${pad2(d)}`;

export default function AvailabilityCalendar({
  barberId,
  serviceId,
  value,
  onSelect,
  minDate,
  maxDate,
}: AvailabilityCalendarProps) {
  const initial = value ? new Date(`${value}T00:00:00`) : new Date(`${minDate}T00:00:00`);
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth() + 1); // 1-12
  const [days, setDays] = useState<Record<string, DayStatus>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!barberId || !serviceId) return;

    let cancelled = false;
    setLoading(true);
    setError("");

    getMonthAvailability(Number(barberId), Number(serviceId), viewYear, viewMonth)
      .then((data) => {
        if (!cancelled) setDays(data);
      })
      .catch(() => {
        if (!cancelled) setError("No pudimos cargar el calendario. Intenta de nuevo.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [barberId, serviceId, viewYear, viewMonth]);

  const monthStart = toIso(viewYear, viewMonth, 1);
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
  // getDay(): 0=domingo..6=sábado → lo convertimos a 0=lunes..6=domingo
  const firstWeekday = (new Date(`${monthStart}T00:00:00`).getDay() + 6) % 7;

  const canGoPrev = monthStart > minDate.slice(0, 7) + "-01";
  const nextMonthStart =
    viewMonth === 12 ? `${viewYear + 1}-01-01` : toIso(viewYear, viewMonth + 1, 1);
  const canGoNext = nextMonthStart <= maxDate;

  const goPrev = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNext = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="cal">
      <div className="cal-header">
        <button
          type="button"
          className="cal-nav-btn"
          onClick={goPrev}
          disabled={!canGoPrev}
          aria-label="Mes anterior"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="cal-title">
          {MONTH_NAMES[viewMonth - 1]} {viewYear}
        </span>
        <button
          type="button"
          className="cal-nav-btn"
          onClick={goNext}
          disabled={!canGoNext}
          aria-label="Mes siguiente"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="cal-weekdays">
        {WEEKDAY_LABELS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      {loading ? (
        <div className="cal-loading">
          <Loader2 size={16} className="spin" /> Cargando calendario…
        </div>
      ) : error ? (
        <p className="ai-hint">{error}</p>
      ) : (
        <div className="cal-grid">
          {cells.map((day, i) => {
            if (day === null) return <span key={`empty-${i}`} className="cal-cell empty" />;

            const iso = toIso(viewYear, viewMonth, day);
            const inRange = iso >= minDate && iso <= maxDate;
            const status: DayStatus | undefined = days[iso];
            const isSelected = iso === value;
            const clickable = inRange && status === "available";

            const statusClass = !inRange
              ? "muted"
              : status === "available"
                ? "available"
                : status === "full"
                  ? "full"
                  : "closed";

            return (
              <button
                key={iso}
                type="button"
                className={`cal-cell ${statusClass} ${isSelected ? "selected" : ""}`}
                onClick={() => clickable && onSelect(iso)}
                disabled={!clickable}
              >
                {day}
              </button>
            );
          })}
        </div>
      )}

      <div className="cal-legend">
        <span>
          <i className="cal-dot available" /> Disponible
        </span>
        <span>
          <i className="cal-dot full" /> Ocupado
        </span>
        <span>
          <i className="cal-dot closed" /> Sin servicio
        </span>
      </div>
    </div>
  );
}
