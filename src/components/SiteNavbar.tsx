import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "../styles/SiteNavbar.css";
import { logout } from "../services/authService";
import { getProfile, type Profile } from "../services/userService";

interface SiteNavbarProps {
  variant?: "overlay" | "solid";
  showReserve?: boolean;
}

const getInitials = (profile: Profile | null) => {
  if (!profile) return "?";
  const source =
    `${profile.first_name || ""} ${profile.last_name || ""}`.trim() ||
    profile.email ||
    profile.phone ||
    "?";
  const parts = source.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
};

const getFirstName = (profile: Profile | null) => {
  if (!profile) return "";
  return profile.first_name || profile.email || profile.phone || "";
};

const SiteNavbar = ({ variant = "solid", showReserve = true }: SiteNavbarProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = Boolean(localStorage.getItem("access"));
  const [isBarber, setIsBarber] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setIsBarber(false);
      setProfile(null);
      return;
    }
    getProfile()
      .then((data) => {
        setProfile(data);
        setIsBarber(data.role === "barber");
      })
      .catch(() => {
        setIsBarber(false);
        setProfile(null);
      });
  }, [isAuthenticated, location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate("/");
  };

  return (
    <nav className={`site-navbar site-navbar--${variant}`}>
      <Link to="/" className="brand">
        <span className="brand-name">BARBER SHOP</span>
        <span className="brand-est">EST. 2026</span>
      </Link>

      <ul className="nav-links">
        <li>
          <Link to="/" className={location.pathname === "/" ? "active" : ""}>
            Inicio
          </Link>
        </li>
        {isBarber ? (
          <li>
            <Link
              to="/panel-barbero"
              className={location.pathname === "/panel-barbero" ? "active" : ""}
            >
              Mi panel
            </Link>
          </li>
        ) : (
          <li>
            <Link
              to="/servicios"
              className={location.pathname === "/servicios" ? "active" : ""}
            >
              Servicios
            </Link>
          </li>
        )}
      </ul>

      <div className="navbar-auth">
        {isAuthenticated ? (
          <div className="navbar-account" ref={menuRef}>
            <button
              type="button"
              className="navbar-session-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              // WCAG 2.5.3: si se ven las iniciales, el nombre accesible las incluye.
              aria-label={profile?.image_url ? "Tu cuenta" : `${getInitials(profile)}, tu cuenta`}
              aria-expanded={menuOpen}
            >
              <span className="navbar-avatar-btn">
                {profile?.image_url ? (
                  <img src={profile.image_url} alt="" className="navbar-avatar-photo" />
                ) : (
                  <span className="navbar-avatar-initials">{getInitials(profile)}</span>
                )}
                <span className="navbar-session-dot" title="Sesión activa" />
              </span>
              <span className="navbar-session-text">
                <span className="navbar-session-label">Sesión iniciada</span>
                <span className="navbar-session-name">{getFirstName(profile)}</span>
              </span>
            </button>

            {menuOpen && (
              <div className="navbar-account-menu">
                <Link
                  to="/perfil"
                  className="navbar-account-item"
                  onClick={() => setMenuOpen(false)}
                >
                  Mi perfil
                </Link>
                <button
                  type="button"
                  className="navbar-account-item logout"
                  onClick={handleLogout}
                >
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        ) : (
          location.pathname !== "/login" && (
            <Link to="/login" className="auth-link">Iniciar sesión</Link>
          )
        )}

        {showReserve && !isBarber && (
          <Link
            to={isAuthenticated ? "/servicios" : "/registro"}
            className="reserve-button"
          >
            {isAuthenticated ? "Reserva ahora" : "Crear cuenta"}
          </Link>
        )}
      </div>
    </nav>
  );
};

export default SiteNavbar;
