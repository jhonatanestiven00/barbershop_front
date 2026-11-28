import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { BarChart3, CalendarDays, Scissors, UserRound, Users } from "lucide-react";
import SiteNavbar from "../components/SiteNavbar";
import { getProfile } from "../services/userService";
import { ToastView, useToast } from "../components/admin/AdminUI";
import AdminSummary from "../components/admin/AdminSummary";
import AdminServices from "../components/admin/AdminServices";
import AdminPeople from "../components/admin/AdminPeople";
import AdminAppointments from "../components/admin/AdminAppointments";
import "../styles/AdminPanel.css";

type Tab = "summary" | "services" | "barbers" | "appointments" | "clients";

const TABS: { id: Tab; label: string; icon: typeof Scissors }[] = [
  { id: "summary", label: "Resumen", icon: BarChart3 },
  { id: "services", label: "Servicios", icon: Scissors },
  { id: "barbers", label: "Barberos", icon: UserRound },
  { id: "appointments", label: "Citas", icon: CalendarDays },
  { id: "clients", label: "Clientes", icon: Users },
];

const AdminPanelPage = () => {
  const hasToken = Boolean(localStorage.getItem("access"));
  const [state, setState] = useState<"checking" | "allowed" | "denied">("checking");
  const [name, setName] = useState("");
  const [tab, setTab] = useState<Tab>("summary");
  const { toast, show } = useToast();
  const notify = useCallback(show, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!hasToken) return;
    getProfile()
      .then((p) => {
        const ok = p.role === "admin" || p.role === "superuser";
        setName(p.first_name || "");
        setState(ok ? "allowed" : "denied");
      })
      .catch(() => setState("denied"));
  }, [hasToken]);

  if (!hasToken) return <Navigate to="/login" replace />;

  return (
    <div className="adm-page">
      <SiteNavbar variant="solid" showReserve={false} />
      {state === "checking" && <p className="adm-empty">Verificando acceso…</p>}

      {state === "denied" && (
        <main className="adm-denied">
          <h1>Acceso restringido</h1>
          <p>Este espacio es solo para administradores del negocio.</p>
          <Link to="/" className="adm-btn primary">
            Volver al inicio
          </Link>
        </main>
      )}

      {state === "allowed" && (
        <main className="adm-main">
          <header className="adm-hero">
            <h1>Administración</h1>
            <p>{name ? `Hola, ${name}. ` : ""}Gestiona los servicios, el equipo y las citas de la barbería.</p>
          </header>

          <div className="adm-tabs-wrap">
            <div className="adm-tabs" role="tablist" aria-label="Secciones de administración">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  id={`adm-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  aria-controls="adm-tabpanel"
                  tabIndex={tab === id ? 0 : -1}
                  className={`adm-tab${tab === id ? " on" : ""}`}
                  onClick={() => setTab(id)}
                  onKeyDown={(e) => {
                    const i = TABS.findIndex((t) => t.id === id);
                    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
                    if (next === null) return;
                    const target = TABS[(next + TABS.length) % TABS.length].id;
                    setTab(target);
                    document.getElementById(`adm-tab-${target}`)?.focus();
                  }}
                >
                  <Icon size={16} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
          </div>

          <div id="adm-tabpanel" role="tabpanel" aria-labelledby={`adm-tab-${tab}`} className="adm-body">
            {tab === "summary" && <AdminSummary notify={notify} />}
            {tab === "services" && <AdminServices notify={notify} />}
            {tab === "barbers" && <AdminPeople role="barber" notify={notify} />}
            {tab === "appointments" && <AdminAppointments notify={notify} />}
            {tab === "clients" && <AdminPeople role="client" notify={notify} />}
          </div>
        </main>
      )}
      <ToastView toast={toast} />
    </div>
  );
};

export default AdminPanelPage;
