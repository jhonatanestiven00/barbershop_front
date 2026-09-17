import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "../styles/AgendaView.css";

export interface AgendaItem {
  id: number;
  start: string;
  end?: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  statusClass: string;
}

interface AgendaViewProps {
  items: AgendaItem[];
  emptyMessage?: string;
}

const HOUR_START = 7;
const HOUR_END = 21;
const ROW_HEIGHT = 52;
const DAY_NAMES = ["Lun", "Mar", "Mié", "Jué", "Vie", "Sáb", "Dom"];

const getMonday = (date: Date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const formatWeekLabel = (monday: Date) => {
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  const sameMonth = monday.getMonth() === sunday.getMonth();
  const optsDay: Intl.DateTimeFormatOptions = { day: "numeric" };
  const optsFull: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  const start = monday.toLocaleDateString("es-CO", sameMonth ? optsDay : optsFull);
  const end = sunday.toLocaleDateString("es-CO", optsFull);
  return `${start} – ${end}`;
};

const AgendaView = ({ items, emptyMessage }: AgendaViewProps) => {
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);
        return d;
      }),
    [weekStart],
  );

  const hours = useMemo(
    () => Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i),
    [],
  );

  const today = new Date();
  const hasAnyItemThisWeek = days.some((day) =>
    items.some((item) => sameDay(new Date(item.start), day)),
  );

  return (
    <div className="agenda">
      <div className="agenda-toolbar">
        <button
          type="button"
          className="agenda-nav-btn"
          onClick={() =>
            setWeekStart((prev) => {
              const d = new Date(prev);
              d.setDate(d.getDate() - 7);
              return d;
            })
          }
          aria-label="Semana anterior"
        >
          <ChevronLeft size={16} />
        </button>

        <div className="agenda-week-label">
          <span>{formatWeekLabel(weekStart)}</span>
          <button
            type="button"
            className="agenda-today-btn"
            onClick={() => setWeekStart(getMonday(new Date()))}
          >
            Hoy
          </button>
        </div>

        <button
          type="button"
          className="agenda-nav-btn"
          onClick={() =>
            setWeekStart((prev) => {
              const d = new Date(prev);
              d.setDate(d.getDate() + 7);
              return d;
            })
          }
          aria-label="Semana siguiente"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {!hasAnyItemThisWeek && emptyMessage && (
        <p className="agenda-empty">{emptyMessage}</p>
      )}

      <div className="agenda-scroll">
        <div className="agenda-grid">
          <div className="agenda-hours-col">
            <div className="agenda-day-header agenda-hours-spacer" />
            {hours.map((h) => (
              <div key={h} className="agenda-hour-label" style={{ height: ROW_HEIGHT }}>
                {h}:00
              </div>
            ))}
          </div>

          {days.map((day) => {
            const isToday = sameDay(day, today);
            const dayItems = items.filter((item) =>
              sameDay(new Date(item.start), day),
            );

            return (
              <div
                key={day.toISOString()}
                className={`agenda-day-col ${isToday ? "today" : ""}`}
              >
                <div className="agenda-day-header">
                  <span className="agenda-day-name">{DAY_NAMES[(day.getDay() + 6) % 7]}</span>
                  <span className="agenda-day-num">{day.getDate()}</span>
                </div>

                <div
                  className="agenda-day-body"
                  style={{ height: hours.length * ROW_HEIGHT }}
                >
                  {hours.map((_, i) => (
                    <div
                      key={i}
                      className="agenda-gridline"
                      style={{ top: i * ROW_HEIGHT }}
                    />
                  ))}

                  {dayItems.map((item) => {
                    const start = new Date(item.start);
                    const end = item.end
                      ? new Date(item.end)
                      : new Date(start.getTime() + 30 * 60000);
                    const startHour = start.getHours() + start.getMinutes() / 60;
                    const endHour = Math.max(
                      startHour + 0.4,
                      end.getHours() + end.getMinutes() / 60,
                    );
                    const top = Math.max(0, (startHour - HOUR_START) * ROW_HEIGHT);
                    const height = Math.max(
                      26,
                      (endHour - startHour) * ROW_HEIGHT - 2,
                    );

                    return (
                      <div
                        key={item.id}
                        className={`agenda-block ${item.statusClass}`}
                        style={{ top, height }}
                        title={`${item.title} · ${item.subtitle} · ${item.statusLabel}`}
                      >
                        <span className="agenda-block-time">
                          {start.toLocaleTimeString("es-CO", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <span className="agenda-block-title">{item.title}</span>
                        <span className="agenda-block-subtitle">{item.subtitle}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AgendaView;
