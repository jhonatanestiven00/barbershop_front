import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Clock, Scissors } from "lucide-react";
import "../styles/ServicesPage.css";
import fallbackImage from "../assets/images/clasico.jpg";
import SiteNavbar from "../components/SiteNavbar";
import { getServices, type Service } from "../services/serviceService";

const ALL_CATEGORIES = "Todos";

const formatPrice = (price: string) =>
  `$${Number(price).toLocaleString("es-CO")}`;

const ServicesPage = () => {
  const navigate = useNavigate();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [activeCategory, setActiveCategory] = useState(ALL_CATEGORIES);
  const [query, setQuery] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const pillsRef = useRef<HTMLDivElement>(null);

  // En pantallas angostas la fila de categorías se desplaza en horizontal: la categoría
  // elegida se centra para que no quede oculta fuera de la vista.
  useEffect(() => {
    const active = pillsRef.current?.querySelector<HTMLElement>(".category-pill.active");
    const container = pillsRef.current;
    if (!active || !container || container.scrollWidth <= container.clientWidth) return;
    container.scrollTo({
      left: active.offsetLeft - (container.clientWidth - active.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [activeCategory]);

  const toggleExpanded = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const isAuthenticated = Boolean(localStorage.getItem("access"));

  useEffect(() => {
    getServices()
      .then(setServices)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  // Mantenemos el orden en que llegan del backend (por categoría) en vez
  // de un Set, para que las secciones agrupadas salgan siempre en el
  // mismo orden y no salten de lugar entre renders.
  const categories = useMemo(() => {
    const seen = new Set<string>();
    const unique: string[] = [];
    services.forEach((s) => {
      if (!seen.has(s.category_name)) {
        seen.add(s.category_name);
        unique.push(s.category_name);
      }
    });
    return [ALL_CATEGORIES, ...unique];
  }, [services]);

  const filteredServices = useMemo(() => {
    return services.filter((service) => {
      const matchesCategory =
        activeCategory === ALL_CATEGORIES || service.category_name === activeCategory;
      const matchesQuery = service.name
        .toLowerCase()
        .includes(query.trim().toLowerCase());
      return matchesCategory && matchesQuery;
    });
  }, [services, activeCategory, query]);

  // Con "Todos" seleccionado y sin búsqueda activa, agrupamos por
  // categoría para que el catálogo se lea ordenado en vez de una sola
  // lista larga mezclada.
  const groupedByCategory = useMemo(() => {
    if (activeCategory !== ALL_CATEGORIES || query.trim()) return null;
    const groups = new Map<string, Service[]>();
    filteredServices.forEach((service) => {
      const list = groups.get(service.category_name) || [];
      list.push(service);
      groups.set(service.category_name, list);
    });
    return groups;
  }, [filteredServices, activeCategory, query]);

  const handleAgendar = (service: Service) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { serviceId: service.id } });
      return;
    }
    navigate("/agendar", { state: { serviceId: service.id } });
  };

  const renderCard = (service: Service) => (
    <article key={service.id} className="service-card">
      <div className="service-card-image">
        <img
          src={service.image_url || fallbackImage}
          alt={service.name}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = fallbackImage;
          }}
        />
        <span className="service-card-price">{formatPrice(service.price)}</span>
      </div>

      <div className="service-card-body">
        <h3>{service.name}</h3>

        {service.description && (
          <>
            <p
              className={`service-summary ${
                expandedIds.has(service.id) ? "expanded" : ""
              }`}
            >
              {service.description}
            </p>
            {service.description.length > 70 && (
              <button
                type="button"
                className="read-more-btn"
                onClick={() => toggleExpanded(service.id)}
              >
                {expandedIds.has(service.id) ? "Leer menos" : "Leer más"}
              </button>
            )}
          </>
        )}

        <div className="service-card-footer">
          <span className="service-duration">
            <Clock size={15} />
            {service.duration} min
          </span>
          <button
            type="button"
            className="book-btn"
            onClick={() => handleAgendar(service)}
          >
            Agendar
          </button>
        </div>
      </div>
    </article>
  );

  return (
    <div className="services-page">
      <SiteNavbar variant="solid" showReserve={false} />

      <header className="services-header">
        <h1>Nuestros Servicios</h1>
        <p>Estilo, precisión y experiencia en cada detalle.</p>
      </header>

      <div className="services-filterbar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            aria-label="Buscar servicio"
            placeholder="¿Qué servicio buscas?"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="category-pills" ref={pillsRef} role="group" aria-label="Categorías de servicios">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={activeCategory === category}
              className={`category-pill ${
                activeCategory === category ? "active" : ""
              }`}
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      <main className="services-content">
        {loading && <p className="empty-state">Cargando servicios…</p>}

        {!loading && loadError && (
          <p className="empty-state">
            No pudimos cargar los servicios en este momento. Intenta de nuevo más tarde.
          </p>
        )}

        {!loading && !loadError && filteredServices.length === 0 && (
          <p className="empty-state">No encontramos servicios con ese nombre.</p>
        )}

        {!loading && !loadError && groupedByCategory && (
          <>
            {Array.from(groupedByCategory.entries()).map(([category, items]) => (
              <section key={category} className="services-group">
                <h2 className="services-group-title">
                  <Scissors size={18} />
                  {category}
                </h2>
                <div className="services-grid">{items.map(renderCard)}</div>
              </section>
            ))}
          </>
        )}

        {!loading && !loadError && !groupedByCategory && filteredServices.length > 0 && (
          <div className="services-grid">{filteredServices.map(renderCard)}</div>
        )}
      </main>
    </div>
  );
};

export default ServicesPage;
