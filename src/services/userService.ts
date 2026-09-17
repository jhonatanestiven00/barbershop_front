import apiClient from "./apiClient";

export interface Profile {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  image_url: string;
  role: string;
  role_display: string;
}

export const getProfile = async (): Promise<Profile> => {
  try {
    const response = await apiClient.get("/accounts/profile/");
    return response.data;
  } catch (error) {
    console.error("Error obteniendo perfil:", error);
    throw error;
  }
};

export const updateProfile = async (
  data: Partial<Pick<Profile, "first_name" | "last_name" | "phone" | "image_url">>,
): Promise<Profile> => {
  try {
    const response = await apiClient.patch("/accounts/profile/", data);
    return response.data;
  } catch (error) {
    console.error("Error actualizando perfil:", error);
    throw error;
  }
};
