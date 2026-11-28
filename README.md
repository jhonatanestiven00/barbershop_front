# 💈 Barbería Cali — Frontend

Aplicación web (cliente + barbero) para agendar citas en una barbería en Santiago de Cali. El cliente elige servicio y barbero, y recibe horarios sugeridos por IA (personalizados según su historial); el barbero gestiona sus citas y su disponibilidad.

---

## 🚀 Tecnologías

- React 19 + TypeScript
- Vite
- React Router v7
- Axios
- lucide-react (íconos)
- CSS propio por página (sin framework de UI), con una paleta compartida: charcoal `#241505`, ámbar `#c99a5b`, crema `#f3f1ec`/`#f9f7f2`, tipografías "Playfair Display" (títulos) + "Poppins" (texto)

---

## ⚙️ Instalación y ejecución

```bash
npm install
npm run dev
```

Aplicación en `http://localhost:5173`. Necesita el backend corriendo en `http://localhost:8000` (ver README de `BACK/barbershop`).

### Para probar desde el celular u otro dispositivo en la misma red

El cliente de la API ya arma la URL del backend dinámicamente a partir del host desde el que se abrió la página (`src/services/apiClient.ts`), así que no hay nada que cambiar en el código. Solo asegúrate de que:

1. El backend corra con `python manage.py runserver 0.0.0.0:8000`.
2. Tu IP local esté en `ALLOWED_HOSTS` y `CORS_ALLOWED_ORIGINS` del `.env` del backend.
3. Abras `http://<tu-ip-local>:5173` desde el otro dispositivo.

### Verificar tipos

```bash
npx tsc --noEmit -p tsconfig.app.json
```

(El `tsconfig.json` de la raíz es un archivo de referencias vacío — usar `npx tsc --noEmit` sin `-p` no revisa nada de verdad.)

---

## 📁 Estructura

```
src/
├── pages/            Una página por ruta (Home, Servicios, Agendar, Login,
│                      Registro, Perfil, Panel del barbero, Admin)
├── components/        SiteNavbar, AvailabilityCalendar, AgendaView, etc.
├── services/          Un archivo por dominio: llamadas a la API con Axios
├── styles/            Un .css por página/componente
├── hooks/              useBarberos, useUsuarios
└── routes/             AppRouter (definición de rutas)
```

---

## ✨ Funcionalidades

### Público (sin sesión)

- Landing con catálogo de servicios navegable, agrupado por categoría (Cortes de cabello, Cortes de barba, Cejas, Tintes, Mascarillas), con buscador y descripciones expandibles ("Leer más").
- Registro (nombre + teléfono, sin apellido ni usuario) y login con **correo o teléfono**, con mostrar/ocultar contraseña.

### Cliente (con sesión)

- **Agendamiento en 3 pasos**: elegir servicio → elegir barbero → ver horarios. El paso de horarios ofrece accesos rápidos (Hoy / Mañana / Fin de semana / descripción libre) sugeridos por IA, o un calendario manual con colores (verde = disponible, azul = ocupado, gris = sin servicio ese día).
- **Recomendaciones personalizadas**: si el cliente tiene historial suficiente, los horarios sugeridos priorizan su franja preferida y el mensaje de la IA se lo explica.
- **Pantalla de confirmación** dedicada al agendar (no un simple mensaje emergente): detalle completo de la cita con botón "Listo" que regresa al catálogo.
- Lista de "Tus citas" (estado simplificado: Agendada / Cancelada) con opción de **cancelar la cita** (confirmación en dos pasos, hasta 1 hora antes).
- Perfil editable + panel de "Tu perfil, según tu historial" (servicio/barbero favorito, franja horaria preferida).

### Barbero (con sesión)

- Panel propio (`/panel-barbero`): lista de citas con acciones (Completar, Canceló el cliente, Cancelar) y una vista de **Agenda semanal** estilo calendario (alterna con la vista de lista).
- Gestión de su propio horario semanal (día por día, activar/desactivar y definir hora de inicio/fin).

### General

- Navbar con indicador de sesión activa (avatar con iniciales + punto verde), distinto según sea cliente o barbero.
- Diseño responsive verificado en pantallas de escritorio comunes (1366×768 en adelante) y en móvil.

---

## 🔐 Autenticación

JWT vía `rest_framework_simplejwt`. Al iniciar sesión se guardan `access` y `refresh` en `localStorage`; el interceptor de Axios (`apiClient.ts`) agrega el header `Authorization: Bearer <token>` a cada request y limpia el storage si el backend responde `401`.

---

## 🧠 Notas importantes

- El backend calcula toda la disponibilidad de forma determinista; la IA (Groq) solo redacta mensajes en lenguaje natural — nunca decide horarios ni inventa datos del cliente.
- Los barberos deben tener su horario semanal configurado (desde su propio panel) para que aparezcan horarios disponibles.
- `tsc --noEmit -p tsconfig.app.json` deja 2 errores conocidos y fuera de alcance en `AdminDashboard.tsx` (`addBarber`/`deleteBarber` no existen en `useBarberos`) — el panel de administración usa datos de ejemplo en `localStorage`, no está conectado al backend todavía.

---

## 👨‍💻 Autores

**Santiago López**

**Jhonatan Barrera**
