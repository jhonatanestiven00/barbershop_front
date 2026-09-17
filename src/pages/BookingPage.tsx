import { useState, useEffect, type ChangeEvent, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Sparkles,
  Loader2,
  Clock,
  Lightbulb,
  CheckCircle2,
  XCircle,
  Sun,
  Sunrise,
  CalendarRange,
  Scissors,
  User,
  CalendarClock,
  DollarSign,
} from "lucide-react";
import { useBarberos } from "../hooks/useBarberos";
import {
  createAppointment,
  getAppointments,
  getAvailability,
  type AvailabilitySlot,
} from "../services/appointmentService";
import { getServices, type Service } from "../services/serviceService";
import fallbackServiceImage from "../assets/images/clasico.jpg";
import { getProfile } from "../services/userService";
import {
  suggestSlots,
  type SlotPreference,
  type SuggestSlotsResponse,
} from "../services/aiService";
import "../styles/BookingPage.css";
import SiteNavbar from "../components/SiteNavbar";
import AvailabilityCalendar from "../components/AvailabilityCalendar";

interface BookingLocationState {
  serviceId?: number;
}

const QUICK_OPTIONS: { value: SlotPreference; label: string; icon: typeof Sun }[] = [
  { value: "hoy", label: "Hoy", icon: Sun },
  { value: "manana", label: "Mañana", icon: Sunrise },
  { value: "fin_de_semana", label: "Fin de semana", icon: CalendarRange },
];

// El cliente solo necesita saber si su cita sigue en pie o se canceló;
// los matices (quién canceló, si ya se completó) son cosa del barbero.
const isCancelledStatus = (status: string) =>
  status === "cancelled_client" || status === "cancelled_barber";

const getClientStatusLabel = (status: string) =>
  isCancelledStatus(status) ? "Cancelada" : "Agendada";

interface ConfirmedBooking {
  categoryName: string;
  serviceName: string;
  barberName: string;
  price: string;
  date: string;
  time: string;
}

export default function BookingPage() {
  const { barberos } = useBarberos();
  const location = useLocation();
  const navigate = useNavigate();
  const preselectedServiceId = (location.state as BookingLocationState | null)
    ?.serviceId;

  const [form, setForm] = useState({
    date: "",
    time: "",
    barberId: "",
    serviceId: preselectedServiceId ? String(preselectedServiceId) : "",
  });

  const [firstName, setFirstName] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [bookings, setBookings] = useState<any[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [showManualPicker, setShowManualPicker] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<ConfirmedBooking | null>(null);

  // ================== HORARIOS SUGERIDOS ==================
  const [aiWhen, setAiWhen] = useState<SlotPreference | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiResult, setAiResult] = useState<SuggestSlotsResponse | null>(null);
  const [appliedSlot, setAppliedSlot] = useState<string | null>(null);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customDescription, setCustomDescription] = useState("");

  // ================== SELECCIÓN MANUAL ==================
  const [manualSlots, setManualSlots] = useState<AvailabilitySlot[]>([]);
  const [manualSlotsLoading, setManualSlotsLoading] = useState(false);
  const [manualSlotsError, setManualSlotsError] = useState("");
  const [brokenPhotos, setBrokenPhotos] = useState<Set<number>>(new Set());

  const BASE_URL = `http://${window.location.hostname}:8000`;

  const formatDateInput = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  const todayStr = formatDateInput(new Date());
  const maxDateStr = formatDateInput(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  );

  // ================== LOAD ==================
  useEffect(() => {
    loadAppointments();
    loadServices();
    loadProfile();
  }, []);

  const loadAppointments = async () => {
    try {
      const data = await getAppointments();
      setBookings(data);
    } catch (error) {
      console.error("Error cargando citas:", error);
    }
  };

  const loadServices = async () => {
    try {
      const data = await getServices();
      setServices(data);
    } catch (error) {
      console.error("Error cargando servicios:", error);
    }
  };

  const loadProfile = async () => {
    try {
      const profile = await getProfile();
      setFirstName(profile.first_name || profile.email || "");
    } catch (error) {
      console.error("Error cargando perfil:", error);
    }
  };

  const showMessage = (text: string, type: "success" | "error" = "success") => {
    setMessage(text);
    setMessageType(type);
    setTimeout(() => setMessage(""), type === "error" ? 8000 : 5000);
  };

  const resetSuggestions = () => {
    setAiResult(null);
    setAiError("");
    setAiWhen(null);
    setAppliedSlot(null);
  };

  const handleBarberSelect = (id: string) => {
    setForm((prev) => ({ ...prev, barberId: id }));
    resetSuggestions();
  };

  const handleServiceSelect = (id: string) => {
    setForm((prev) => ({ ...prev, serviceId: id }));
    resetSuggestions();
  };

  const handleManualTimeChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setForm({ ...form, time: e.target.value });
  };

  // ================== HORAS (selección manual) ==================
  // Consulta la disponibilidad real (horario del barbero, conflictos,
  // etc.) en vez de dejar elegir cualquier hora del día. Así el
  // formulario nunca ofrece un horario que las reglas del negocio
  // vayan a rechazar al confirmar.
  useEffect(() => {
    if (!form.date || !form.barberId || !form.serviceId) {
      setManualSlots([]);
      return;
    }

    let cancelled = false;
    setManualSlotsLoading(true);
    setManualSlotsError("");

    getAvailability(Number(form.barberId), Number(form.serviceId), form.date)
      .then((slots) => {
        if (cancelled) return;
        const minAdvance = new Date(Date.now() + 1 * 60 * 60 * 1000);
        const filtered = slots.filter(
          (s) => new Date(`${form.date}T${s.start}:00`) >= minAdvance,
        );
        setManualSlots(filtered);
      })
      .catch(() => {
        if (!cancelled) {
          setManualSlotsError(
            "No pudimos consultar la disponibilidad. Intenta de nuevo.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setManualSlotsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [form.date, form.barberId, form.serviceId]);

  const selectedService = services.find((s) => String(s.id) === form.serviceId);
  const selectedBarber = barberos?.find(
    (b: any) => String(b.id) === form.barberId,
  );

  const isFormComplete = Boolean(
    form.barberId && form.serviceId && form.date && form.time,
  );

  // ================== SUBMIT ==================
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!isFormComplete) {
      showMessage(
        "Completa los 3 pasos (barbero, servicio y horario) antes de confirmar.",
        "error",
      );
      return;
    }

    try {
      const start = `${form.date}T${form.time}:00`;
      const [hour, minute] = form.time.split(":").map(Number);
      const endDate = new Date(`${form.date}T${form.time}:00`);
      endDate.setHours(hour + 1, minute);
      const end = `${form.date}T${endDate.toTimeString().slice(0, 5)}:00`;

      const appointmentData = {
        barber: Number(form.barberId),
        service: Number(form.serviceId),
        start_datetime: start,
        end_datetime: end,
      };

      await createAppointment(appointmentData);

      setConfirmedBooking({
        categoryName: selectedService?.category_name || "",
        serviceName: selectedService?.name || "tu servicio",
        barberName:
          `${selectedBarber?.first_name || ""} ${selectedBarber?.last_name || ""}`.trim() ||
          "tu barbero",
        price: selectedService ? Number(selectedService.price).toLocaleString("es-CO") : "",
        date: form.date,
        time: form.time,
      });
      loadAppointments();

      setForm({ date: "", time: "", barberId: "", serviceId: "" });
      resetSuggestions();
      setShowManualPicker(false);
    } catch (error: any) {
      const detail =
        error?.response?.data &&
        (Object.values(error.response.data)[0] as any);
      const text = Array.isArray(detail) ? detail[0] : detail;
      showMessage(
        text ||
          "No pudimos agendar tu cita. Verifica los datos e intenta de nuevo.",
        "error",
      );
    }
  };

  // ================== HORARIOS SUGERIDOS (IA) ==================
  const runSuggestSlots = async (when: SlotPreference, description?: string) => {
    if (!form.barberId || !form.serviceId) {
      setAiError("Elige tu barbero y tu servicio primero.");
      return;
    }

    setAiWhen(when);
    setAiLoading(true);
    setAiError("");
    setAiResult(null);
    setAppliedSlot(null);

    try {
      const result = await suggestSlots({
        barberId: Number(form.barberId),
        serviceId: Number(form.serviceId),
        when,
        description,
      });
      setAiResult(result);
    } catch (error: any) {
      setAiError(
        error?.response?.data?.error ||
          "No pudimos calcular horarios en este momento. Intenta de nuevo.",
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (customDescription.trim().length < 5) {
      setAiError("Cuéntanos un poco más sobre cuándo te gustaría tu cita.");
      return;
    }
    runSuggestSlots("custom", customDescription);
  };

  const applySuggestedSlot = (slot: string) => {
    const [datePart, timePart] = slot.split("T");
    setForm((prev) => ({ ...prev, date: datePart, time: timePart.slice(0, 5) }));
    setAppliedSlot(slot);
  };

  const getBarberInitials = (b: any) => {
    const source = `${b.first_name || ""} ${b.last_name || ""}`.trim() || b.username || "?";
    const parts = source.split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
  };

  const formatSlot = (slot: string) => {
    const date = new Date(slot);
    const day = date.toLocaleDateString("es-CO", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    const time = date.toLocaleTimeString("es-CO", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${day} · ${time}`;
  };

  const formatConfirmedDate = (date: string, time: string) => {
    const parsed = new Date(`${date}T${time}:00`);
    const dayLabel = parsed.toLocaleDateString("es-CO", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const timeLabel = parsed.toLocaleTimeString("es-CO", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const capitalized = dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1);
    return `${capitalized} · ${timeLabel}`;
  };

  const handleDoneClick = () => {
    setConfirmedBooking(null);
    navigate("/servicios");
  };

  if (confirmedBooking) {
    return (
      <div className="booking-page">
        <SiteNavbar variant="solid" showReserve={false} />

        <div className="confirmation-screen">
          <div className="confirmation-card">
            <div className="confirmation-icon">
              <CheckCircle2 size={40} />
            </div>

            <h1>¡Cita confirmada!</h1>
            <p className="confirmation-subtitle">
              Te esperamos{firstName ? `, ${firstName}` : ""}. Guardamos los
              detalles de tu cita aquí abajo.
            </p>

            <ul className="confirmation-details">
              <li>
                <Scissors size={17} />
                <span>
                  <strong>{confirmedBooking.serviceName}</strong>
                  {confirmedBooking.categoryName && (
                    <small>{confirmedBooking.categoryName}</small>
                  )}
                </span>
              </li>
              <li>
                <User size={17} />
                <span>
                  <strong>{confirmedBooking.barberName}</strong>
                  <small>Tu barbero</small>
                </span>
              </li>
              <li>
                <CalendarClock size={17} />
                <span>
                  <strong>
                    {formatConfirmedDate(confirmedBooking.date, confirmedBooking.time)}
                  </strong>
                  <small>Fecha y hora</small>
                </span>
              </li>
              <li>
                <DollarSign size={17} />
                <span>
                  <strong>${confirmedBooking.price}</strong>
                  <small>Precio del servicio</small>
                </span>
              </li>
            </ul>

            <button type="button" className="btn primary confirmation-done" onClick={handleDoneClick}>
              Listo
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="booking-page">
      <SiteNavbar variant="solid" showReserve={false} />

      <div className="booking-intro">
        <h1>{firstName ? `¡Hola, ${firstName}! 👋` : "¡Bienvenido!"}</h1>
        <p>Agendemos tu próxima cita en tres simples pasos.</p>
      </div>

      <div className="booking-grid">
        {/* FORM */}
        <div className="booking-card">
          <form onSubmit={handleSubmit} className="booking-form">
            {/* PASO 1: SERVICIO */}
            <div className="step">
              <span className="step-label">
                1. {selectedService ? "Servicio elegido" : "Elige tu servicio"}
              </span>

              {selectedService ? (
                <div className="service-chosen">
                  <img
                    src={selectedService.image_url || fallbackServiceImage}
                    alt={selectedService.name}
                    className="service-chosen-photo"
                    onError={(e) => {
                      e.currentTarget.src = fallbackServiceImage;
                    }}
                  />
                  <div className="service-chosen-info">
                    <h4>{selectedService.name}</h4>
                    <div className="service-chosen-meta">
                      <span>
                        <Clock size={14} /> {selectedService.duration} min
                      </span>
                      <span className="service-chosen-price">
                        ${Number(selectedService.price).toLocaleString("es-CO")}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ai-link-btn"
                    onClick={() => navigate("/servicios")}
                  >
                    Cambiar
                  </button>
                </div>
              ) : (
                <div className="services-pick-grid">
                  {services.map((s) => (
                    <div
                      key={s.id}
                      className={`service-pick-card ${
                        form.serviceId === String(s.id) ? "selected" : ""
                      }`}
                      onClick={() => handleServiceSelect(String(s.id))}
                    >
                      <img
                        src={s.image_url || fallbackServiceImage}
                        alt={s.name}
                        onError={(e) => {
                          e.currentTarget.src = fallbackServiceImage;
                        }}
                      />
                      <h4>{s.name}</h4>
                      <p>
                        {s.duration} min · ${Number(s.price).toLocaleString("es-CO")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* PASO 2: BARBERO */}
            <div className="step">
              <span className="step-label">2. Elige tu barbero</span>
              <div className="barbers-grid">
                {barberos?.map((b: any) => (
                  <div
                    key={b.id}
                    className={`barber-card ${
                      form.barberId === String(b.id) ? "selected" : ""
                    }`}
                    onClick={() => handleBarberSelect(String(b.id))}
                  >
                    {b.image_url && !brokenPhotos.has(b.id) ? (
                      <img
                        src={
                          b.image_url.startsWith("http")
                            ? b.image_url
                            : `${BASE_URL}${b.image_url}`
                        }
                        alt={`${b.first_name} ${b.last_name}`.trim() || b.username}
                        className="barber-photo"
                        onError={() =>
                          setBrokenPhotos((prev) => new Set(prev).add(b.id))
                        }
                      />
                    ) : (
                      <div className="barber-photo barber-photo-fallback">
                        {getBarberInitials(b)}
                      </div>
                    )}

                    <h4>
                      {b.first_name} {b.last_name}
                    </h4>
                    <p>{b.role_display}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* PASO 3: HORARIOS SUGERIDOS */}
            <div className="step">
              <span className="step-label">3. Ver horarios sugeridos</span>

              {!form.barberId || !form.serviceId ? (
                <p className="ai-hint">
                  Elige tu barbero y tu servicio para ver horarios sugeridos.
                </p>
              ) : (
                <>
                  <div className="ai-quick-buttons">
                    {QUICK_OPTIONS.map(({ value, label, icon: Icon }) => (
                      <button
                        key={value}
                        type="button"
                        className={`ai-quick-btn ${aiWhen === value ? "active" : ""}`}
                        onClick={() => runSuggestSlots(value)}
                        disabled={aiLoading}
                      >
                        <Icon size={15} />
                        {label}
                      </button>
                    ))}
                  </div>

                  {!showCustomInput ? (
                    <button
                      type="button"
                      className="ai-link-btn"
                      onClick={() => setShowCustomInput(true)}
                    >
                      ¿Buscas algo más específico?
                    </button>
                  ) : (
                    <form onSubmit={handleCustomSubmit} className="ai-custom-form">
                      <input
                        type="text"
                        value={customDescription}
                        onChange={(e) => setCustomDescription(e.target.value)}
                        placeholder="Ej: el jueves después de las 5pm"
                        disabled={aiLoading}
                      />
                      <button className="btn ghost" type="submit" disabled={aiLoading}>
                        <Sparkles size={15} /> Buscar
                      </button>
                    </form>
                  )}

                  {aiLoading && (
                    <div className="ai-loading">
                      <Loader2 size={16} className="spin" />
                      Buscando horarios disponibles…
                    </div>
                  )}

                  {aiError && <div className="alert error">{aiError}</div>}

                  {aiResult && (
                    <div className="ai-result">
                      <p className="ai-message">{aiResult.message}</p>

                      {aiResult.suggested_slots.length > 0 && aiResult.tips && (
                        <div className="ai-tip">
                          <Lightbulb size={16} />
                          <span>{aiResult.tips}</span>
                        </div>
                      )}

                      {aiResult.suggested_slots.length > 0 ? (
                        <div className="ai-slots-section">
                          <span className="ai-suggestions-label">
                            {appliedSlot ? "Horario elegido:" : "Elige un horario:"}
                          </span>
                          <div className="ai-slots">
                            {aiResult.suggested_slots.map((slot) => {
                              const isApplied = appliedSlot === slot;
                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  className={`ai-slot-btn ${isApplied ? "applied" : ""}`}
                                  onClick={() => applySuggestedSlot(slot)}
                                >
                                  {isApplied ? (
                                    <CheckCircle2 size={15} />
                                  ) : (
                                    <Clock size={15} />
                                  )}
                                  {formatSlot(slot)}
                                </button>
                              );
                            })}
                          </div>

                          {appliedSlot && (
                            <p className="ai-applied-note">
                              <CheckCircle2 size={15} />
                              Listo, ya quedó lista tu fecha y hora. Revisa el
                              resumen y confirma cuando quieras.
                            </p>
                          )}
                        </div>
                      ) : null}
                    </div>
                  )}

                  <button
                    type="button"
                    className="ai-link-btn manual-toggle"
                    onClick={() => setShowManualPicker((prev) => !prev)}
                  >
                    {showManualPicker
                      ? "Ocultar selección manual"
                      : "Prefiero elegir la fecha y hora yo mismo"}
                  </button>

                  {showManualPicker && (
                    <>
                      <label className="label">Fecha</label>
                      <AvailabilityCalendar
                        barberId={form.barberId}
                        serviceId={form.serviceId}
                        value={form.date}
                        onSelect={(date) =>
                          setForm((prev) => ({ ...prev, date, time: "" }))
                        }
                        minDate={todayStr}
                        maxDate={maxDateStr}
                      />

                      {form.date && (
                        <label className="label">
                          Hora
                          <select
                            name="time"
                            value={form.time}
                            onChange={handleManualTimeChange}
                            disabled={manualSlotsLoading || manualSlots.length === 0}
                          >
                            <option value="">
                              {manualSlotsLoading ? "Cargando…" : "Selecciona"}
                            </option>
                            {manualSlots.map((s) => (
                              <option key={s.start} value={s.start}>
                                {s.start}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}

                      {manualSlotsError && (
                        <div className="alert error">{manualSlotsError}</div>
                      )}

                      {form.date &&
                        !manualSlotsLoading &&
                        !manualSlotsError &&
                        manualSlots.length === 0 && (
                          <p className="ai-hint">
                            {selectedBarber?.first_name || "El barbero"} no tiene
                            horarios disponibles ese día. Elige otra fecha.
                          </p>
                        )}
                    </>
                  )}
                </>
              )}
            </div>

            {/* RESUMEN */}
            {(selectedBarber || selectedService || form.date) && (
              <div className="booking-summary">
                <span className="summary-title">Resumen de tu cita</span>
                <ul>
                  {selectedService && (
                    <li>
                      Tipo: <strong>{selectedService.category_name} — {selectedService.name}</strong>
                    </li>
                  )}
                  {selectedBarber && (
                    <li>
                      Barbero: <strong>{selectedBarber.first_name} {selectedBarber.last_name}</strong>
                    </li>
                  )}
                  {selectedService && (
                    <li>
                      Precio: <strong>${Number(selectedService.price).toLocaleString("es-CO")}</strong>
                    </li>
                  )}
                  {form.date && form.time && (
                    <li>
                      Fecha: <strong>{form.date} a las {form.time}</strong>
                    </li>
                  )}
                </ul>
              </div>
            )}

            {message && (
              <div className={`alert ${messageType} alert-result`}>
                {messageType === "success" ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <XCircle size={18} />
                )}
                <span>{message}</span>
              </div>
            )}

            <div className="actions">
              <button
                className="btn primary"
                type="submit"
                disabled={!isFormComplete}
                title={
                  !isFormComplete
                    ? "Completa barbero, servicio y horario primero"
                    : undefined
                }
              >
                Confirmar cita
              </button>

              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setForm({ date: "", time: "", barberId: "", serviceId: "" });
                  resetSuggestions();
                }}
              >
                Limpiar
              </button>
            </div>
          </form>
        </div>

        {/* LISTA */}
        <div className="booking-list">
          <div className="booking-list-header">
            <div>
              <h3>Tus citas</h3>
              <p className="muted">Aquí verás lo que has agendado.</p>
            </div>
            <button type="button" className="btn ghost small" onClick={loadAppointments}>
              Actualizar
            </button>
          </div>

          {bookings.length === 0 && (
            <p className="empty-state">Aún no tienes citas agendadas.</p>
          )}

          <ul>
            {bookings.map((b: any) => (
              <li key={b.id} className="booking-item">
                <div className="booking-main">
                  <span className="booking-name">{b.service_name}</span>
                  <span className="booking-meta">con {b.barber_name}</span>
                  <span className="booking-service">
                    {new Date(b.start_datetime).toLocaleString()}
                  </span>
                </div>
                <span
                  className={`booking-status-badge ${
                    isCancelledStatus(b.status) ? "status-cancelled" : "status-scheduled"
                  }`}
                >
                  {getClientStatusLabel(b.status)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
