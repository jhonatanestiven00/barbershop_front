import apiClient from "./apiClient";

// 🔹 Tipo de datos de una cita (según tu backend)
// "client" no se envía: el backend lo asigna automáticamente
// desde el usuario autenticado (ver AppointmentViewSet.perform_create).
export interface Appointment {
  id?: number;
  client?: number;
  barber: number;
  service: number;
  start_datetime: string;
  end_datetime: string;
  notes?: string;
}

// ======================================================
// 🔥 CREAR CITA
// ======================================================
export const createAppointment = async (data: Appointment) => {
  try {
    const response = await apiClient.post("/appointments/", data);
    return response.data;
  } catch (error: any) {
    console.error("Error creando cita:", error?.response?.data || error);
    throw error;
  }
};

// ======================================================
// 🔥 OBTENER TODAS LAS CITAS
// ======================================================
export const getAppointments = async () => {
  try {
    const response = await apiClient.get("/appointments/");
    return response.data;
  } catch (error: any) {
    console.error("Error obteniendo citas:", error?.response?.data || error);
    throw error;
  }
};

// ======================================================
// 🔥 ELIMINAR CITA
// ======================================================
export const deleteAppointment = async (id: number) => {
  try {
    const response = await apiClient.delete(`/appointments/${id}/`);
    return response.data;
  } catch (error: any) {
    console.error("Error eliminando cita:", error?.response?.data || error);
    throw error;
  }
};

// ======================================================
// 🔥 ACTUALIZAR CITA (opcional pero recomendado)
// ======================================================
export const updateAppointment = async (id: number, data: Appointment) => {
  try {
    const response = await apiClient.put(`/appointments/${id}/`, data);
    return response.data;
  } catch (error: any) {
    console.error("Error actualizando cita:", error?.response?.data || error);
    throw error;
  }
};

// ======================================================
// 🔥 CAMBIAR ESTADO DE UNA CITA (uso del barbero/admin)
// ======================================================
export type AppointmentStatus =
  | "scheduled"
  | "cancelled_client"
  | "cancelled_barber"
  | "completed";

export const updateAppointmentStatus = async (
  id: number,
  status: AppointmentStatus,
) => {
  try {
    const response = await apiClient.patch(`/appointments/${id}/status/`, { status });
    return response.data;
  } catch (error: any) {
    console.error("Error actualizando estado de la cita:", error?.response?.data || error);
    throw error;
  }
};

// ======================================================
// 🔥 DISPONIBILIDAD REAL (respeta horario del barbero,
// conflictos con otras citas, etc. — reglas del negocio)
// ======================================================
export interface AvailabilitySlot {
  start: string; // "HH:MM"
  end: string;
}

export const getAvailability = async (
  barberId: number,
  serviceId: number,
  date: string, // "YYYY-MM-DD"
): Promise<AvailabilitySlot[]> => {
  try {
    const response = await apiClient.get("/appointments/availability/", {
      params: { barber_id: barberId, service_id: serviceId, date },
    });
    return response.data.available_slots;
  } catch (error: any) {
    console.error("Error consultando disponibilidad:", error?.response?.data || error);
    throw error;
  }
};

// ======================================================
// 🔥 DISPONIBILIDAD DE UN MES (para pintar el calendario)
// ======================================================
export type DayStatus = "available" | "full" | "closed";

export const getMonthAvailability = async (
  barberId: number,
  serviceId: number,
  year: number,
  month: number, // 1-12
): Promise<Record<string, DayStatus>> => {
  try {
    const response = await apiClient.get("/appointments/availability/month/", {
      params: { barber_id: barberId, service_id: serviceId, year, month },
    });
    return response.data.days;
  } catch (error: any) {
    console.error(
      "Error consultando disponibilidad del mes:",
      error?.response?.data || error,
    );
    throw error;
  }
};

// ======================================================
// 🔥 PERFIL DE PREFERENCIAS (inferido del historial real de
// citas del cliente; ver apps/appointments/preferences.py)
// ======================================================
export interface ClientPreferences {
  has_enough_data: boolean;
  total_appointments: number;
  favorite_service: { id: number; name: string } | null;
  favorite_barber: { id: number; name: string } | null;
  preferred_time_band: "mañana" | "tarde" | "noche" | null;
}

export const getPreferences = async (): Promise<ClientPreferences> => {
  try {
    const response = await apiClient.get("/appointments/preferences/");
    return response.data;
  } catch (error: any) {
    console.error(
      "Error consultando el perfil de preferencias:",
      error?.response?.data || error,
    );
    throw error;
  }
};
// ======================================================
// 🔥 CANCELAR MI CITA (cliente)
// El backend solo deja cancelar citas propias, agendadas y con al
// menos 1 hora de anticipación (campo `can_cancel` de cada cita).
// ======================================================
export const rescheduleAppointment = async (id: number, startDatetime: string) => {
  // Reprogramar: misma cita, mismo barbero y servicio, nueva fecha y hora.
  // El backend aplica las mismas reglas que al agendar (HU-04).
  try {
    const response = await apiClient.post(`/appointments/${id}/reschedule/`, {
      start_datetime: startDatetime,
    });
    return response.data;
  } catch (error: any) {
    console.error("Error reprogramando la cita:", error?.response?.data || error);
    throw error;
  }
};

export const cancelAppointment = async (id: number) => {
  try {
    const response = await apiClient.post(`/appointments/${id}/cancel/`);
    return response.data;
  } catch (error: any) {
    console.error("Error cancelando la cita:", error?.response?.data || error);
    throw error;
  }
};
