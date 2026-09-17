import { Link } from "react-router-dom";
import { Calendar } from "lucide-react";
import "../styles/HomePage.css";
import heroImage from "../assets/images/barber2.png";
import SiteNavbar from "../components/SiteNavbar";

const HomePage = () => {
  return (
    <div className="home-container">
      <SiteNavbar variant="overlay" />

      {/* Hero */}
      <header
        className="hero"
        style={{ backgroundImage: `url(${heroImage})` }}
      >
        <div className="hero-overlay" />
        <div className="hero-content">
          <h1 className="hero-title">
            ESTILO, CONFIANZA
            <br />
            Y PRESENCIA EN
            <br />
            CADA CORTE
          </h1>

          <div className="hero-divider" />

          <p className="hero-text">
            Más que un corte, una experiencia. Construimos una reputación
            basada en la maestría del estilo masculino, la confianza y la
            satisfacción garantizada en cada visita.
          </p>

          <ul className="hero-categories">
            <li>
              <span className="dot" />
              Cortes
            </li>
            <li>
              <span className="dot" />
              Barba y afeitado
            </li>
            <li>
              <span className="dot" />
              Tratamientos capilares
            </li>
          </ul>

          <div className="hero-actions">
            <Link to="/servicios" className="btn-primary">
              Reserva ahora
              <Calendar size={18} />
            </Link>
          </div>
        </div>
      </header>
    </div>
  );
};

export default HomePage;
