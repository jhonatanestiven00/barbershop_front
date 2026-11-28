import apiClient from "./apiClient";

// ---------------------------------------------------------------- tipos
export interface AdminCategory {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
}

export interface AdminService {
  id: number;
  name: string;
  description: string;
  duration: number;
  price: string;
  image_url: string;
  category: number;
  category_name: string;
  is_active: boolean;
}

export interface ManagedUser {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  image_url: string;
  role: "barber" | "client";
  role_display: string;
  is_active: boolean;
  date_joined: string;
}

export interface AdminAppointment {
  id: number;
  client: number;
  client_name: string;
  client_phone: string | null;
  client_email: string | null;
  barber: number;
  barber_name: string;
  service: number;
  service_name: string;
  start_datetime: string;
  end_datetime: string;
  status: "scheduled" | "completed" | "cancelled_client" | "cancelled_barber";
}

export interface ScheduleRow {
  id: number;
  barber: number;
  day: number; // 0 = lunes ... 6 = domingo
  start_time: string; // HH:MM:SS
  end_time: string;
  is_active: boolean;
}

export interface TodayRow {
  id: number;
  client: string;
  barber: string;
  service: string;
  start: string; // ISO con zona horaria del negocio
  status: string;
}

export interface TimelineDay {
  date: string; // AAAA-MM-DD
  completed: number;
  pending: number;
  cancelled: number;
}

export interface Dashboard {
  date: string;
  days: number;
  today: {
    total_appointments: number;
    revenue: number;
    completed: number;
    pending: number;
    cancelled: number;
    busiest_barber: { barber__first_name: string; barber__last_name: string; barber__username: string; total: number } | null;
    appointments: TodayRow[];
  };
  totals: { total: number; pending: number; overdue: number; completed: number; cancelled: number; cancel_rate: number };
  month: { completed: number; revenue: number; top_services: { service: string; total: number }[] };
  timeline: TimelineDay[];
  general: { users_by_role: { role: string; total: number }[] };
}

// ---------------------------------------------------------------- errores legibles
export const errorMessage = (
  error: unknown,
  fallback = "No pudimos completar la acción. Intenta de nuevo.",
): string => {
  const e = error as { response?: { data?: unknown } };
  if (!e?.response) return "No pudimos conectar con el servidor. Revisa tu conexión.";
  const data = e.response.data as Record<string, unknown> | string | undefined;
  if (!data) return fallback;
  if (typeof data === "string") return data.length < 200 ? data : fallback;
  if (data.detail) return String(data.detail);
  if (data.error) return String(data.error);
  const first = Object.values(data)[0];
  if (Array.isArray(first) && first.length) return String(first[0]);
  if (typeof first === "string") return first;
  return fallback;
};

// ---------------------------------------------------------------- resumen
export const getDashboard = async (days = 30): Promise<Dashboard> =>
  (await apiClient.get("/appointments/dashboard/", { params: { days } })).data;

// ---------------------------------------------------------------- servicios y categorías
export const listServices = async (): Promise<AdminService[]> =>
  (await apiClient.get("/services/", { params: { include_inactive: 1 } })).data;

export const saveService = async (
  id: number | null,
  data: Omit<AdminService, "id" | "category_name">,
): Promise<AdminService> =>
  (id ? await apiClient.patch(`/services/${id}/`, data) : await apiClient.post("/services/", data)).data;

export const toggleService = async (id: number, is_active: boolean) =>
  (await apiClient.patch(`/services/${id}/`, { is_active })).data;

export const removeService = async (id: number): Promise<{ deactivated: boolean }> => {
  const response = await apiClient.delete(`/services/${id}/`);
  return { deactivated: Boolean(response.data?.deactivated) };
};

export const listCategories = async (): Promise<AdminCategory[]> =>
  (await apiClient.get("/services/categories/", { params: { include_inactive: 1 } })).data;

export const saveCategory = async (
  id: number | null,
  data: Pick<AdminCategory, "name" | "description" | "is_active">,
): Promise<AdminCategory> =>
  (id
    ? await apiClient.patch(`/services/categories/${id}/`, data)
    : await apiClient.post("/services/categories/", data)
  ).data;

export const removeCategory = async (id: number): Promise<{ deactivated: boolean }> => {
  const response = await apiClient.delete(`/services/categories/${id}/`);
  return { deactivated: Boolean(response.data?.deactivated) };
};

// ---------------------------------------------------------------- barberos y clientes
export const listUsers = async (params: { role?: string; search?: string; active?: string } = {}): Promise<ManagedUser[]> =>
  (await apiClient.get("/accounts/manage/users/", { params })).data;

export interface UserForm {
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  image_url: string;
  role?: "barber" | "client";
  is_active?: boolean;
  password?: string;
}

export const saveUser = async (id: number | null, data: UserForm): Promise<ManagedUser> => {
  const body: Record<string, unknown> = { ...data, phone: data.phone.trim() || null };
  if (!body.password) delete body.password;
  return (id
    ? await apiClient.patch(`/accounts/manage/users/${id}/`, body)
    : await apiClient.post("/accounts/manage/users/", body)
  ).data;
};

export const toggleUser = async (id: number, is_active: boolean) =>
  (await apiClient.patch(`/accounts/manage/users/${id}/`, { is_active })).data;

// ---------------------------------------------------------------- horarios
export const listSchedules = async (barber?: number): Promise<ScheduleRow[]> =>
  (await apiClient.get("/schedules/", { params: barber ? { barber } : {} })).data;

export const createSchedule = async (barber: number, day: number, start: string, end: string) =>
  (await apiClient.post("/schedules/", { barber, day, start_time: `${start}:00`, end_time: `${end}:00`, is_active: true })).data;

export const updateSchedule = async (id: number, start: string, end: string) =>
  (await apiClient.patch(`/schedules/${id}/`, { start_time: `${start}:00`, end_time: `${end}:00`, is_active: true })).data;

export const deleteSchedule = async (id: number) => apiClient.delete(`/schedules/${id}/`);

// ---------------------------------------------------------------- citas
export const listAppointments = async (
  params: { status?: string; barber?: string; date_from?: string; date_to?: string } = {},
): Promise<AdminAppointment[]> => {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v));
  return (await apiClient.get("/appointments/", { params: clean })).data;
};

export const setAppointmentStatus = async (id: number, status: "completed" | "cancelled_barber") =>
  (await apiClient.patch(`/appointments/${id}/status/`, { status })).data;
