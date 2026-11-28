import { useState, useEffect, useRef, type ChangeEvent, type FormEvent } from "react";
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
  cancelAppointment,
  createAppointment,
  rescheduleAppointment,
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
import HelpPanel from "../components/HelpPanel";

import LoadingButton from "../components/LoadingButton";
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

// Las tarjetas son <div role="button">: Enter y Espacio deben activarlas
// igual que un clic (WCAG 2.1.1 Teclado).
const activateOnKey = (e: React.KeyboardEvent, action: () => void) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    action();
  }
};

const BOOKING_HELP = [
  {
    question: "¿Cómo agendo mi cita?",
    answer:
      "Elige un servicio y a tu barbero. Luego escribe en el cuadro de texto cuándo quieres tu cita (por ejemplo: \"el jueves después de las 5pm\") y la inteligencia artificial te mostrará horarios libres. Selecciona uno y toca Confirmar cita.",
  },
  {
    question: "¿Cómo veo horarios sugeridos con IA?",
    answer:
      "Debes escribir en el cuadro de texto lo que necesitas: el día, la franja o la hora que prefieres. La IA busca en la agenda real de tu barbero y te sugiere horarios que cumplan con lo que pediste. Mientras más específico seas, mejor serán las sugerencias.",
  },
  {
    question: "¿Y los botones Hoy, Mañana y Fin de semana?",
    answer:
      "Son accesos rápidos: muestran los horarios libres de ese momento sin que tengas que escribir nada.",
  },
  {
    question: "¿Qué significan los colores del calendario?",
    answer:
      "Verde: hay horarios libres. Azul: el barbero trabaja ese día pero ya está lleno. Gris: ese día no hay servicio.",
  },
  {
    question: "¿Puedo cambiar lo que elegí?",
    answer:
      "Sí. Toca Cambiar en el servicio elegido, escoge otro barbero u horario, o usa Limpiar para empezar de nuevo.",
  },
  {
    question: "¿Por qué no veo un horario que busco?",
    answer:
      "Solo se muestran horarios en los que sí se puede agendar. Si no aparece, no está disponible: prueba con otra hora u otro día.",
  },
];

interface ConfirmedBooking {
  categoryName: string;
  serviceName: string;
  barberName: string;
  price: string;
  date: string;
  time: string;
  rescheduled?: boolean;
}

const formatBookingDate = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  });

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

  // ================== CANCELAR MI CITA ==================
  const [confirmingCancelId, setConfirmingCancelId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [listFeedback, setListFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // ================== REPROGRAMAR MI CITA (HU-04) ==================
  const [reschedulingBooking, setReschedulingBooking] = useState<any | null>(null);

  // ================== HORARIOS SUGERIDOS ==================
  const [aiWhen, setAiWhen] = useState<SlotPreference | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiResult, setAiResult] = useState<SuggestSlotsResponse | null>(null);
  const [appliedSlot, setAppliedSlot] = useState<string | null>(null);
  const [customDescription, setCustomDescription] = useState("");

  // ================== SELECCIÓN MANUAL ==================
  const [manualSlots, setManualSlots] = useState<AvailabilitySlot[]>([]);
  const [manualSlotsLoading, setManualSlotsLoading] = useState(false);
  const [manualSlotsError, setManualSlotsError] = useState("");
  const [brokenPhotos, setBrokenPhotos] = useState<Set<number>>(new Set());

  const BASE_URL = import.meta.env.VITE_API_URL ? "" : `http://${window.location.hostname}:8000`;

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

  const handleCancelAppointment = async (id: number) => {
    setCancellingId(id);
    setListFeedback(null);
    try {
      await cancelAppointment(id);
      setListFeedback({
        type: "success",
        text: "Tu cita fue cancelada y el horario quedó libre.",
      });
      await loadAppointments();
    } catch (error: any) {
      setListFeedback({
        type: "error",
        text:
          error?.response?.data?.error ||
          "No pudimos cancelar tu cita. Intenta de nuevo.",
      });
    } finally {
      setCancellingId(null);
      setConfirmingCancelId(null);
      setTimeout(() => setListFeedback(null), 7000);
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

  const handleStartReschedule = (b: any) => {
    // Misma cita, mismo barbero y servicio: el cliente solo elige el nuevo horario.
    setReschedulingBooking(b);
    setConfirmingCancelId(null);
    setForm({ date: "", time: "", barberId: String(b.barber), serviceId: String(b.service) });
    resetSuggestions();
    setShowManualPicker(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStopReschedule = () => {
    setReschedulingBooking(null);
    setForm({ date: "", time: "", barberId: "", serviceId: "" });
    resetSuggestions();
  };

  const handleBarberSelect = (id: string) => {
    if (reschedulingBooking) return;
    setForm((prev) => ({ ...prev, barberId: id }));
    resetSuggestions();
  };

  // Al elegir un servicio, la cuadrícula de tarjetas se reemplaza por el
  // bloque "Servicio elegido" y la tarjeta enfocada desaparece: sin esto el
  // foco del teclado cae en <body> y quien navega con teclado o lector de
  // pantalla tiene que recorrer la página desde el inicio (WCAG 2.4.3).
  const chosenServiceRef = useRef<HTMLDivElement>(null);
  const refocusAfterPick = useRef(false);

  const handleServiceSelect = (id: string) => {
    if (reschedulingBooking) return;
    refocusAfterPick.current = true;
    setForm((prev) => ({ ...prev, serviceId: id }));
    resetSuggestions();
  };

  useEffect(() => {
    if (refocusAfterPick.current && form.serviceId) {
      chosenServiceRef.current?.focus();
      refocusAfterPick.current = false;
    }
  }, [form.serviceId]);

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

    if (submitting) return; // evita el doble envío si se pulsa dos veces
    setSubmitting(true);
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

      if (reschedulingBooking) {
        await rescheduleAppointment(reschedulingBooking.id, start);
      } else {
        await createAppointment(appointmentData);
      }

      setConfirmedBooking({
        categoryName: selectedService?.category_name || "",
        serviceName: selectedService?.name || "tu servicio",
        barberName:
          `${selectedBarber?.first_name || ""} ${selectedBarber?.last_name || ""}`.trim() ||
          "tu barbero",
        price: selectedService ? Number(selectedService.price).toLocaleString("es-CO") : "",
        date: form.date,
        time: form.time,
        rescheduled: Boolean(reschedulingBooking),
      });
      setReschedulingBooking(null);
      loadAppointments();

      setForm({ date: "", time: "", barberId: "", serviceId: "" });
      resetSuggestions();
      setShowManualPicker(false);
    } catch {
      // Un horario que ya no se puede agendar simplemente deja de estar
      // disponible: no se explican reglas, se invita a elegir otro.
      setForm((prev) => ({ ...prev, time: "" }));
      setAppliedSlot(null);
      setAiResult((prev) =>
        prev
          ? {
              ...prev,
              suggested_slots: prev.suggested_slots.filter(
                (slot) => slot !== appliedSlot,
              ),
            }
          : prev,
      );
      showMessage("Ese horario ya no está disponible. Elige otro.", "error");
    } finally {
      setSubmitting(false);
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

  const handleCustomSubmit = (e: { preventDefault: () => void }) => {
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

        <main className="confirmation-screen">
          <div className="confirmation-card">
            <div className="confirmation-icon">
              <CheckCircle2 size={40} />
            </div>

            <h1>{confirmedBooking.rescheduled ? "¡Cita reprogramada!" : "¡Cita confirmada!"}</h1>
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
        </main>
      </div>
    );
  }

  return (
    <div className="booking-page">
      <SiteNavbar variant="solid" showReserve={false} />

      <div className="booking-intro">
        <h1>{firstName ? `¡Hola, ${firstName}! 👋` : "¡Bienvenido!"}</h1>
        <p>Agendemos tu próxima cita en tres simples pasos.</p>
        <HelpPanel items={BOOKING_HELP} />
      </div>

      <main className="booking-grid">
        {/* FORM */}
        <div className="booking-card">
          <form onSubmit={handleSubmit} className="booking-form">
            {reschedulingBooking && (
              <div className="alert success reschedule-banner" role="status">
                <span>
                  Estás reprogramando tu cita de <strong>{reschedulingBooking.service_name}</strong> del{" "}
                  {formatBookingDate(reschedulingBooking.start_datetime)}; se mantienen el servicio y el
                  barbero. Elige el nuevo horario y confírmalo.
                </span>
                <button type="button" className="ai-link-btn" onClick={handleStopReschedule}>
                  No reprogramar
                </button>
              </div>
            )}
            {/* PASO 1: SERVICIO */}
            <div className="step">
              <h2 className="step-label">
                1. {selectedService ? "Servicio elegido" : "Elige tu servicio"}
              </h2>

              {selectedService ? (
                <div className="service-chosen" ref={chosenServiceRef} tabIndex={-1}>
                  <img
                    src={selectedService.image_url || fallbackServiceImage}
                    alt=""
                    className="service-chosen-photo"
                    onError={(e) => {
                      e.currentTarget.src = fallbackServiceImage;
                    }}
                  />
                  <div className="service-chosen-info">
                    <h3>{selectedService.name}</h3>
                    <div className="service-chosen-meta">
                      <span>
                        <Clock size={14} /> {selectedService.duration} min
                      </span>
                      <span className="service-chosen-price">
                        ${Number(selectedService.price).toLocaleString("es-CO")}
                      </span>
                    </div>
                  </div>
                  {!reschedulingBooking && (
                    <button
                      type="button"
                      className="ai-link-btn"
                      onClick={() => navigate("/servicios")}
                    >
                      Cambiar
                    </button>
                  )}
                </div>
              ) : (
                <div className="services-pick-grid">
                  {services.map((s) => (
                    <div
                      key={s.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={form.serviceId === String(s.id)}
                      className={`service-pick-card ${
                        form.serviceId === String(s.id) ? "selected" : ""
                      }`}
                      onClick={() => handleServiceSelect(String(s.id))}
                      onKeyDown={(e) => activateOnKey(e, () => handleServiceSelect(String(s.id)))}
                    >
                      <img
                        src={s.image_url || fallbackServiceImage}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.src = fallbackServiceImage;
                        }}
                      />
                      <h3>{s.name}</h3>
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
              <h2 className="step-label">2. Elige tu barbero</h2>
              <div className="barbers-grid">
                {barberos?.map((b: any) => (
                  <div
                    key={b.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={form.barberId === String(b.id)}
                    className={`barber-card ${
                      form.barberId === String(b.id) ? "selected" : ""
                    }`}
                    onClick={() => handleBarberSelect(String(b.id))}
                    onKeyDown={(e) => activateOnKey(e, () => handleBarberSelect(String(b.id)))}
                  >
                    {b.image_url && !brokenPhotos.has(b.id) ? (
                      <img
                        src={
                          b.image_url.startsWith("http")
                            ? b.image_url
                            : `${BASE_URL}${b.image_url}`
                        }
                        alt=""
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

                    <h3>
                      {b.first_name} {b.last_name}
                    </h3>
                    <p>{b.role_display}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* PASO 3: HORARIOS SUGERIDOS */}
            <div className="step">
              <h2 className="step-label">3. Elige tu horario</h2>

              {!form.barberId || !form.serviceId ? (
                <p className="ai-hint">
                  Elige tu servicio y tu barbero para ver horarios.
                </p>
              ) : (
                <>
                  <div className="ai-custom-form" role="group" aria-label="Sugerencia de horarios con IA">
                    <label htmlFor="ai-description" className="ai-ask-label">
                      <Sparkles size={15} aria-hidden="true" />
                      Cuéntale a la IA qué horario necesitas
                    </label>
                    <p className="ai-ask-hint">
                      Para ver horarios sugeridos con IA, escribe lo que
                      necesitas: el día, la franja o la hora que prefieres.
                    </p>
                    <div className="ai-ask-row">
                      <input
                        id="ai-description"
                        type="text"
                        value={customDescription}
                        onChange={(e) => setCustomDescription(e.target.value)}
                        placeholder="Ej: el jueves después de las 5pm"
                        disabled={aiLoading}
                        onKeyDown={(e) => {
                          // Está dentro del formulario de la cita: Enter no
                          // debe enviarlo, solo pedir las sugerencias.
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleCustomSubmit(e);
                          }
                        }}
                      />
                      <LoadingButton
                        className="btn primary"
                        type="button"
                        onClick={handleCustomSubmit}
                        loading={aiLoading}
                        loadingText="Buscando horarios…"
                        slowText="La IA está tardando; sigue buscando…"
                        slowAfter={6}
                      >
                        <Sparkles size={15} /> Sugerir con IA
                      </LoadingButton>
                    </div>
                  </div>

                  <div className="ai-quick-group">
                    <span className="ai-quick-label">O usa un acceso rápido:</span>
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
                  </div>

                  {aiLoading && (
                    <div className="ai-loading">
                      <Loader2 size={16} className="spin" />
                      Buscando horarios disponibles…
                    </div>
                  )}

                  {aiError && <div className="alert error">{aiError}</div>}

                  {aiResult && (
                    <div className="ai-result" aria-live="polite">
                      {aiWhen === "custom" && (
                        <span className="ai-badge">
                          <Sparkles size={13} aria-hidden="true" />
                          Sugerido con IA
                        </span>
                      )}
                      <p className="ai-message">{aiResult.message}</p>
                      {aiWhen === "custom" && aiResult.suggested_slots.length > 0 && !aiResult.personalized && (
                        <p className="ai-criterion">
                          Son horarios libres de tu barbero que coinciden con lo
                          que escribiste.
                        </p>
                      )}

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
              <LoadingButton
                className="btn primary"
                type="submit"
                loading={submitting}
                loadingText={reschedulingBooking ? "Reprogramando tu cita…" : "Confirmando tu cita…"}
                slowText="Sigue en proceso: estamos confirmando tu horario…"
                disabled={!isFormComplete}
                title={
                  !isFormComplete
                    ? "Completa barbero, servicio y horario primero"
                    : undefined
                }
              >
                {reschedulingBooking ? "Confirmar nuevo horario" : "Confirmar cita"}
              </LoadingButton>

              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setReschedulingBooking(null);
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
              <h2>Tus citas</h2>
              <p className="muted">Aquí verás lo que has agendado.</p>
            </div>
            <button type="button" className="btn ghost small" onClick={loadAppointments}>
              Actualizar
            </button>
          </div>

          {listFeedback && (
            <div
              className={`alert ${listFeedback.type} booking-list-feedback`}
              role={listFeedback.type === "error" ? "alert" : "status"}
            >
              {listFeedback.text}
            </div>
          )}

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
                    {formatBookingDate(b.start_datetime)}
                  </span>
                </div>
                <span
                  className={`booking-status-badge ${
                    isCancelledStatus(b.status) ? "status-cancelled" : "status-scheduled"
                  }`}
                >
                  {getClientStatusLabel(b.status)}
                </span>

                {b.can_cancel && confirmingCancelId !== b.id && (
                  <div className="booking-item-actions">
                    <button
                      type="button"
                      className="btn ghost small"
                      onClick={() => handleStartReschedule(b)}
                      disabled={reschedulingBooking?.id === b.id}
                    >
                      {reschedulingBooking?.id === b.id ? "Reprogramando…" : "Reprogramar"}
                    </button>
                    <button
                      type="button"
                      className="btn ghost small"
                      onClick={() => setConfirmingCancelId(b.id)}
                      aria-label={`Cancelar cita de ${b.service_name}, ${formatBookingDate(b.start_datetime)}`}
                    >
                      Cancelar cita
                    </button>
                  </div>
                )}

                {confirmingCancelId === b.id && (
                  <div className="booking-item-actions booking-cancel-confirm" role="group" aria-label="Confirmar cancelación">
                    <span>¿Seguro que quieres cancelarla?</span>
                    <LoadingButton
                      type="button"
                      className="btn danger small"
                      loading={cancellingId === b.id}
                      loadingText="Cancelando…"
                      onClick={() => handleCancelAppointment(b.id)}
                    >
                      Sí, cancelar
                    </LoadingButton>
                    <button
                      type="button"
                      className="btn ghost small"
                      disabled={cancellingId === b.id}
                      onClick={() => setConfirmingCancelId(null)}
                    >
                      No, mantenerla
                    </button>
                  </div>
                )}

                {b.status === "scheduled" &&
                  !b.can_cancel &&
                  new Date(b.start_datetime) > new Date() && (
                    <p className="booking-item-note">
                      Ya no se puede cancelar: falta menos de 1 hora para la cita.
                    </p>
                  )}
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
