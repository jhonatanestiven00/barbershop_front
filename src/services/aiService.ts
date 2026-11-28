import apiClient from "./apiClient";

export type SlotPreference = "hoy" | "manana" | "fin_de_semana" | "custom";

export interface SuggestSlotsResponse {
  barber: { id: number; name: string };
  service: { id: number; name: string; price: string; duration: number };
  suggested_slots: string[];
  available: boolean;
  message: string;
  tips: string;
  personalized?: boolean;
}

/**
 * Sugiere horarios para un barbero y servicio que el cliente ya
 * eligió en el formulario. La disponibilidad la calcula siempre el
 * backend contra la base de datos; la IA solo redacta el mensaje.
 */
export const suggestSlots = async (params: {
  barberId: number;
  serviceId: number;
  when: SlotPreference;
  description?: string;
}): Promise<SuggestSlotsResponse> => {
  const response = await apiClient.post("/appointments/suggest-slots/", {
    barber_id: params.barberId,
    service_id: params.serviceId,
    when: params.when,
    description: params.description,
  });
  return response.data;
};
