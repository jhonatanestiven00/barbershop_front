import "../styles/AuthPages.css";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Eye, EyeOff, CheckCircle2, XCircle } from "lucide-react";
import SiteNavbar from "../components/SiteNavbar";
import { login } from "../services/authService";
import { getProfile } from "../services/userService";

import LoadingButton from "../components/LoadingButton";
interface LoginLocationState {
  serviceId?: number;
}

const LoginPage = () => {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LoginLocationState | null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login({ identifier, password });
      setSuccess(true);

      // Cada rol llega a lo suyo: el administrador a su módulo, el barbero a su panel; los clientes van al flujo
      // normal (con el servicio que traían, o al catálogo si entraron
      // directo a iniciar sesión).
      let destination = "/servicios";
      let destinationState: LoginLocationState | undefined;

      try {
        const profile = await getProfile();
        if (profile.role === "admin" || profile.role === "superuser") {
          destination = "/gestion";
        } else if (profile.role === "barber") {
          destination = "/panel-barbero";
        } else if (state?.serviceId) {
          destination = "/agendar";
          destinationState = { serviceId: state.serviceId };
        }
      } catch {
        // Si falla la consulta del perfil, seguimos con el flujo normal.
        if (state?.serviceId) {
          destination = "/agendar";
          destinationState = { serviceId: state.serviceId };
        }
      }

      // Breve pausa para que el usuario alcance a ver la confirmación
      // de que el inicio de sesión fue exitoso antes de redirigir.
      setTimeout(() => {
        navigate(destination, destinationState ? { state: destinationState } : undefined);
      }, 700);
    } catch (err: any) {
      setLoading(false);
      // Sin respuesta del servidor (caído, CORS, red): no es un problema
      // de credenciales, y decirlo así confunde al usuario.
      if (!err?.response) {
        setError("No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.");
      } else if (err.response.status === 400 || err.response.status === 401) {
        setError("Correo/teléfono o contraseña incorrectos. Verifica tus datos e intenta de nuevo.");
      } else {
        setError("Ocurrió un error inesperado. Intenta de nuevo en un momento.");
      }
    }
  };

  return (
    <div className="auth-page">
      <SiteNavbar variant="solid" showReserve={false} />

      <main className="auth-content">
        <div className="auth-card">
          <h1 className="auth-title">Bienvenido</h1>
          <div className="auth-divider" />
          <p className="auth-subtitle">Inicia sesión para continuar</p>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label htmlFor="login-identifier">Correo o teléfono</label>
              <input
                id="login-identifier"
                autoComplete="username"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="tucorreo@ejemplo.com o tu teléfono"
                required
              />
            </div>

            <div className="input-group">
              <label htmlFor="login-password">Contraseña</label>
              <div className="password-field">
                <input
                  id="login-password"
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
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
                <span>Inicio de sesión exitoso. Te estamos redirigiendo…</span>
              </div>
            )}

            <LoadingButton
              type="submit"
              className="auth-btn"
              loading={loading}
              loadingText={success ? "Redirigiendo…" : "Entrando…"}
              slowText="Sigue en proceso, el servidor está tardando en responder…"
            >
              Entrar
            </LoadingButton>
          </form>

          <p className="auth-footer">
            ¿No tienes cuenta?{" "}
            <Link to="/registro" state={state}>
              Regístrate
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
};

export default LoginPage;
