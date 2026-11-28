import axios from "axios";

// Usa el mismo host con el que se accedió al frontend (localhost,
// 127.0.0.1 o la IP de la red local) para que la app funcione igual
// sin importar desde qué dispositivo se abra.
const apiHost = typeof window !== "undefined" ? window.location.hostname : "127.0.0.1";

// En producción se define VITE_API_URL (por ejemplo "/api", servido por el
// mismo Nginx que el frontend). Sin ella se usa el puerto 8000 del mismo host.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || `http://${apiHost}:8000/api`,
  // Sin esto, una petición que no llega a ningún lado (backend caído,
  // host equivocado, firewall) se queda esperando para siempre y la
  // pantalla parece "cargando" eternamente en vez de mostrar un error.
  timeout: 10000,
});

// 🔐 interceptor automático
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Un token vencido (dura 1h) hace que el backend rechace con 401
// CUALQUIER petición que lo incluya, incluso a endpoints públicos
// como el catálogo de servicios. Si eso pasa, lo limpiamos para que
// las siguientes peticiones se traten como visitante en vez de
// quedar rotas hasta que alguien cierre sesión manualmente.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("access");
      localStorage.removeItem("refresh");
    }
    return Promise.reject(error);
  },
);

export default api;
