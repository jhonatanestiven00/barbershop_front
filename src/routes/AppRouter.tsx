import { Routes, Route, useLocation } from "react-router-dom";

import HomePage from "../pages/HomePage";
import BookingPage from "../pages/BookingPage";
import LoginPage from "../pages/LoginPage";
import ProfilePage from "../pages/ProfilePage";
import RegisterPage from "../pages/RegisterPage";
import ServicesPage from "../pages/ServicesPage";
import AuthMenu from "../components/authMenu";
import AdminDashboard from "../pages/AdminDashboard";
import BarberDashboardPage from "../pages/BarberDashboardPage";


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
    location.pathname === "/panel-barbero";

  return (
    <div style={{ position: "relative", minHeight: "100vh" }}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/agendar" element={<BookingPage />} />
        {/* <Route path="/dashboard" element={<DashboardPage />} /> */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/perfil" element={<ProfilePage />} />
        <Route path="/registro" element={<RegisterPage />} />
        <Route path="/servicios" element={<ServicesPage />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/panel-barbero" element={<BarberDashboardPage />} />

      </Routes>

      {!hideAuthMenu && <AuthMenu />}
    </div>
  );
};

export default AppRouter;



