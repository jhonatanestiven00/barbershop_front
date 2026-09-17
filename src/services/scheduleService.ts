import apiClient from "./apiClient";

export interface Schedule {
  id: number;
  barber: number;
  barber_name: string;
  day: number; // 0=lunes ... 6=domingo
  day_display: string;
  start_time: string; // "HH:MM:SS"
  end_time: string;
  is_active: boolean;
}

export const getSchedules = async (): Promise<Schedule[]> => {
  try {
    const response = await apiClient.get("/schedules/");
    return response.data;
  } catch (error) {
    console.error("Error obteniendo horarios:", error);
    throw error;
  }
};

export const createSchedule = async (data: {
  day: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
}): Promise<Schedule> => {
  try {
    const response = await apiClient.post("/schedules/", data);
    return response.data;
  } catch (error) {
    console.error("Error creando horario:", error);
    throw error;
  }
};

export const updateSchedule = async (
  id: number,
  data: Partial<{ start_time: string; end_time: string; is_active: boolean }>,
): Promise<Schedule> => {
  try {
    const response = await apiClient.patch(`/schedules/${id}/`, data);
    return response.data;
  } catch (error) {
    console.error("Error actualizando horario:", error);
    throw error;
  }
};

export const deleteSchedule = async (id: number): Promise<void> => {
  try {
    await apiClient.delete(`/schedules/${id}/`);
  } catch (error) {
    console.error("Error eliminando horario:", error);
    throw error;
  }
};
