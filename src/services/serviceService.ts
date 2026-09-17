import apiClient from "./apiClient";

export interface Service {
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

// Orden en el que queremos mostrar las categorías al público, de la más
// solicitada a la más específica. Las que no estén en esta lista quedan
// al final, en el orden en que lleguen del backend.
const CATEGORY_ORDER = [
  "Cortes de cabello",
  "Cortes de barba",
  "Cejas",
  "Tintes",
  "Mascarillas",
];

const sortByCategoryOrder = (services: Service[]): Service[] => {
  return [...services].sort((a, b) => {
    const indexA = CATEGORY_ORDER.indexOf(a.category_name);
    const indexB = CATEGORY_ORDER.indexOf(b.category_name);
    const rankA = indexA === -1 ? CATEGORY_ORDER.length : indexA;
    const rankB = indexB === -1 ? CATEGORY_ORDER.length : indexB;
    if (rankA !== rankB) return rankA - rankB;
    return a.name.localeCompare(b.name, "es");
  });
};

export const getServices = async (): Promise<Service[]> => {
  try {
    const response = await apiClient.get("/services/");
    return sortByCategoryOrder(response.data);
  } catch (error) {
    console.error("Error obteniendo servicios:", error);
    throw error;
  }
};
