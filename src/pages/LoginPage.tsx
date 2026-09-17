import "../styles/AuthPages.css";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Eye, EyeOff, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import SiteNavbar from "../components/SiteNavbar";
import { login } from "../services/authService";
import { getProfile } from "../services/userService";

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

      // Los barberos tienen su propio panel; los clientes van al flujo
      // normal (con el servicio que traían, o al catálogo si entraron
      // directo a iniciar sesión).
      let destination = "/servicios";
      let destinationState: LoginLocationState | undefined;

      try {
        const profile = await getProfile();
        if (profile.role === "barber") {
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
      setError("Correo/teléfono o contraseña incorrectos. Verifica tus datos e intenta de nuevo.");
    }
  };

  return (
    <div className="auth-page">
      <SiteNavbar variant="solid" showReserve={false} />

      <div className="auth-content">
        <div className="auth-card">
          <h1 className="auth-title">Bienvenido</h1>
          <div className="auth-divider" />
          <p className="auth-subtitle">Inicia sesión para continuar</p>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label>Correo o teléfono</label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="tucorreo@ejemplo.com o tu teléfono"
                required
              />
            </div>

            <div className="input-group">
              <label>Contraseña</label>
              <div className="password-field">
                <input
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
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="auth-alert error">
                <XCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="auth-alert success">
                <CheckCircle2 size={18} />
                <span>Inicio de sesión exitoso. Te estamos redirigiendo…</span>
              </div>
            )}

            <button type="submit" className="auth-btn" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 size={18} className="auth-spinner" />
                  {success ? "Redirigiendo…" : "Entrando…"}
                </>
              ) : (
                "Entrar"
              )}
            </button>
          </form>

          <p className="auth-footer">
            ¿No tienes cuenta?{" "}
            <Link to="/registro" state={state}>
              Regístrate
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
