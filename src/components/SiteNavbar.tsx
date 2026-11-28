import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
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
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  // Menú plegable de la barra en pantallas angostas (celular y tableta vertical).
  const [navOpen, setNavOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setIsBarber(false);
      setIsAdmin(false);
      setProfile(null);
      return;
    }
    getProfile()
      .then((data) => {
        setProfile(data);
        setIsBarber(data.role === "barber");
        setIsAdmin(data.role === "admin" || data.role === "superuser");
      })
      .catch(() => {
        setIsBarber(false);
        setIsAdmin(false);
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
    setNavOpen(false);
  }, [location.pathname]);

  // El menú plegable se cierra con Escape (devolviendo el foco al botón) y al tocar fuera de la barra.
  useEffect(() => {
    if (!navOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNavOpen(false);
        toggleRef.current?.focus();
      }
    };
    const handleOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setNavOpen(false);
      }
    };
    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleOutside);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [navOpen]);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate("/");
  };

  return (
    <nav className={`site-navbar site-navbar--${variant}`} ref={navRef} aria-label="Principal">
      <Link to={isAdmin ? "/gestion" : isBarber ? "/panel-barbero" : "/"} className="brand">
        <span className="brand-name">BARBER SHOP</span>
        <span className="brand-est">EST. 2026</span>
      </Link>

      <button
        type="button"
        ref={toggleRef}
        className="nav-toggle"
        aria-label={navOpen ? "Cerrar menú" : "Abrir menú"}
        aria-expanded={navOpen}
        aria-controls="site-navbar-menu"
        onClick={() => setNavOpen((prev) => !prev)}
      >
        {navOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
      </button>

      <div
        id="site-navbar-menu"
        className={`navbar-collapse${navOpen ? " open" : ""}`}
        onClick={(e) => {
          // Al elegir un enlace el menú plegable se cierra, aunque ya se esté en esa página.
          if ((e.target as HTMLElement).closest("a")) setNavOpen(false);
        }}
      >
      <ul className="nav-links">
        {!isAdmin && !isBarber && (
          <li>
            <Link to="/" className={location.pathname === "/" ? "active" : ""}>
              Inicio
            </Link>
          </li>
        )}
        {isAdmin ? (
          <li>
            <Link to="/gestion" className={location.pathname === "/gestion" ? "active" : ""}>
              Administración
            </Link>
          </li>
        ) : isBarber ? (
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

        {showReserve && !isBarber && !isAdmin && (
          <Link
            to={isAuthenticated ? "/servicios" : "/registro"}
            className="reserve-button"
          >
            {isAuthenticated ? "Reserva ahora" : "Crear cuenta"}
          </Link>
        )}
      </div>
      </div>
    </nav>
  );
};

export default SiteNavbar;
