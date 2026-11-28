import "../styles/AuthPages.css";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, CheckCircle2, XCircle } from "lucide-react";
import SiteNavbar from "../components/SiteNavbar";
import { register, login } from "../services/authService";

import LoadingButton from "../components/LoadingButton";
interface RegisterLocationState {
  serviceId?: number;
}

const RegisterPage = () => {
  const [form, setForm] = useState({
    email: "",
    first_name: "",
    phone: "",
    password: "",
    password2: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showPassword2, setShowPassword2] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as RegisterLocationState | null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (form.password.length < 10) {
      setError("La contraseña debe tener al menos 10 caracteres.");
      return;
    }

    if (form.password !== form.password2) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);

    try {
      await register(form);
      setSuccess(true);

      // Registro exitoso: entra directo con esas credenciales. Si venía
      // de "Agendar" en un servicio puntual, sigue ahí mismo en vez de
      // mandarlo de nuevo al catálogo a elegir otra vez.
      try {
        await login({ identifier: form.email, password: form.password });
      } catch {
        // Si por algo falla el auto-login, igual quedó registrado.
      }

      setTimeout(() => {
        if (state?.serviceId) {
          navigate("/agendar", { state: { serviceId: state.serviceId } });
        } else {
          navigate("/servicios");
        }
      }, 700);
    } catch (err: any) {
      setLoading(false);
      const data = err.response?.data;
      const firstError = data && Object.values(data)[0];
      const message = Array.isArray(firstError) ? firstError.join(" ") : firstError;
      setError(message || "Error al registrarte. Intenta con otro correo o teléfono.");
    }
  };

  return (
    <div className="auth-page">
      <SiteNavbar variant="solid" showReserve={false} />

      <main className="auth-content">
        <div className="auth-card">
          <h1 className="auth-title">Crea tu cuenta</h1>
          <div className="auth-divider" />
          <p className="auth-subtitle">Regístrate para agendar tu próxima cita</p>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label htmlFor="reg-email">Correo electrónico</label>
              <input
                id="reg-email"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="tucorreo@ejemplo.com"
                required
              />
            </div>

            <div className="input-group">
              <label htmlFor="reg-first_name">Nombre</label>
              <input
                id="reg-first_name"
                type="text"
                name="first_name"
                value={form.first_name}
                onChange={handleChange}
                placeholder="Tu nombre"
                required
              />
            </div>

            <div className="input-group">
              <label htmlFor="reg-phone">Teléfono</label>
              <input
                id="reg-phone"
                type="tel"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="Tu número de teléfono"
                required
              />
            </div>

            <div className="input-group">
              <label htmlFor="reg-password">Contraseña</label>
              <div className="password-field">
                <input
                  id="reg-password"
                type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Mínimo 10 caracteres"
                  minLength={10}
                  aria-describedby="reg-password-hint"
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <small id="reg-password-hint" className="auth-hint">
                Mínimo 10 caracteres. Evita claves comunes, solo números o parecidas a tu correo.
              </small>
            </div>

            <div className="input-group">
              <label htmlFor="reg-password2">Confirmar contraseña</label>
              <div className="password-field">
                <input
                  id="reg-password2"
                type={showPassword2 ? "text" : "password"}
                  name="password2"
                  value={form.password2}
                  onChange={handleChange}
                  placeholder="••••••••"
                  minLength={4}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword2((prev) => !prev)}
                  aria-label={showPassword2 ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword2 ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="auth-alert error" role="alert">
                <XCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="auth-alert success" role="status">
                <CheckCircle2 size={18} />
                <span>Cuenta creada con éxito. Te estamos redirigiendo…</span>
              </div>
            )}

            <LoadingButton
              type="submit"
              className="auth-btn"
              loading={loading}
              loadingText={success ? "Redirigiendo…" : "Creando cuenta…"}
              slowText="Sigue en proceso, el servidor está tardando en responder…"
            >
              Registrarme
            </LoadingButton>
          </form>

          <p className="auth-footer">
            ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
          </p>
        </div>
      </main>
    </div>
  );
};

export default RegisterPage;
