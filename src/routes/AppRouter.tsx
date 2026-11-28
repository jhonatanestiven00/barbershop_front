import { Routes, Route, Navigate, useLocation } from "react-router-dom";

import HomePage from "../pages/HomePage";
import BookingPage from "../pages/BookingPage";
import LoginPage from "../pages/LoginPage";
import ProfilePage from "../pages/ProfilePage";
import RegisterPage from "../pages/RegisterPage";
import ServicesPage from "../pages/ServicesPage";
import AuthMenu from "../components/authMenu";
import AdminPanelPage from "../pages/AdminPanelPage";
import BarberDashboardPage from "../pages/BarberDashboardPage";
import RoleGuard from "../components/RoleGuard";


const AppRouter = () => {
  const location = useLocation();

  // Ocultamos el AuthMenu en las páginas que ya tienen su propio
  // navbar con acceso a la cuenta (Inicio, Servicios y Agendar) y en
  // los formularios de autenticación.
  const hideAuthMenu =
    location.pathname === "/" ||
    location.pathname === "/servicios" ||
    location.pathname === "/agendar" ||
    location.pathname === "/login" ||
    location.pathname === "/registro" ||
    location.pathname === "/perfil" ||
    location.pathname === "/panel-barbero" ||
    location.pathname === "/gestion";

  return (
    <div style={{ position: "relative", minHeight: "100vh" }}>
      <Routes>
        <Route path="/" element={<RoleGuard allow={["visitor", "client"]}><HomePage /></RoleGuard>} />
        <Route path="/agendar" element={<RoleGuard allow={["visitor", "client"]}><BookingPage /></RoleGuard>} />
        {/* <Route path="/dashboard" element={<DashboardPage />} /> */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/perfil" element={<ProfilePage />} />
        <Route path="/registro" element={<RegisterPage />} />
        <Route path="/servicios" element={<RoleGuard allow={["visitor", "client"]}><ServicesPage /></RoleGuard>} />
        <Route path="/gestion" element={<RoleGuard allow={["visitor", "admin"]}><AdminPanelPage /></RoleGuard>} />
        {/* El antiguo prototipo de /admin se retiró: ahora la administración exige el rol admin. */}
        <Route path="/admin" element={<Navigate to="/gestion" replace />} />
        <Route path="/panel-barbero" element={<RoleGuard allow={["visitor", "barber"]}><BarberDashboardPage /></RoleGuard>} />

      </Routes>

      {!hideAuthMenu && <AuthMenu />}
    </div>
  );
};

export default AppRouter;



