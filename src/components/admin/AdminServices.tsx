import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Pencil, Plus, Power, Tags, Trash2 } from "lucide-react";
import {
  errorMessage,
  listCategories,
  listServices,
  removeCategory,
  removeService,
  saveCategory,
  saveService,
  toggleService,
  type AdminCategory,
  type AdminService,
} from "../../services/adminService";
import { ConfirmModal, Field, Modal, StatusBadge, money } from "./AdminUI";

import LoadingButton from "../LoadingButton";
interface Props {
  notify: (text: string, type?: "success" | "error") => void;
}

interface ServiceForm {
  name: string;
  description: string;
  duration: string;
  price: string;
  image_url: string;
  category: string;
  is_active: boolean;
}

const emptyForm = (category?: number): ServiceForm => ({
  name: "",
  description: "",
  duration: "30",
  price: "",
  image_url: "",
  category: category ? String(category) : "",
  is_active: true,
});

const AdminServices = ({ notify }: Props) => {
  const [services, setServices] = useState<AdminService[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | number>("all");
  const [editing, setEditing] = useState<AdminService | "new" | null>(null);
  const [form, setForm] = useState<ServiceForm>(emptyForm());
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<AdminService | null>(null);
  const [busy, setBusy] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [catOpen, setCatOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([listServices(), listCategories()]);
      setServices(s);
      setCategories(c);
    } catch (e) {
      notify(errorMessage(e, "No pudimos cargar los servicios."), "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(
    () => (filter === "all" ? services : services.filter((s) => s.category === filter)),
    [services, filter],
  );

  const openNew = () => {
    const firstActive = categories.find((c) => c.is_active);
    setForm(emptyForm(firstActive?.id));
    setFormError("");
    setEditing("new");
  };

  const openEdit = (s: AdminService) => {
    setForm({
      name: s.name,
      description: s.description,
      duration: String(s.duration),
      price: String(Math.round(Number(s.price))),
      image_url: s.image_url ?? "",
      category: String(s.category),
      is_active: s.is_active,
    });
    setFormError("");
    setEditing(s);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const duration = Number(form.duration);
    const price = Number(form.price);
    if (!form.name.trim()) return setFormError("Escribe el nombre del servicio.");
    if (!form.category) return setFormError("Elige una categoría.");
    if (!Number.isInteger(duration) || duration < 5) return setFormError("La duración debe ser de al menos 5 minutos.");
    if (!(price >= 0) || form.price === "") return setFormError("Escribe un precio válido.");
    setSaving(true);
    setFormError("");
    try {
      await saveService(editing === "new" ? null : (editing as AdminService).id, {
        name: form.name.trim(),
        description: form.description.trim(),
        duration,
        price: String(price),
        image_url: form.image_url.trim(),
        category: Number(form.category),
        is_active: form.is_active,
      });
      notify(editing === "new" ? "Servicio creado." : "Cambios guardados.");
      setEditing(null);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const flip = async (s: AdminService) => {
    setTogglingId(s.id);
    try {
      await toggleService(s.id, !s.is_active);
      notify(s.is_active ? `«${s.name}» ya no se muestra a los clientes.` : `«${s.name}» vuelve a estar disponible.`);
      load();
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      const r = await removeService(toDelete.id);
      notify(
        r.deactivated
          ? `«${toDelete.name}» tiene citas asociadas: se desactivó para conservar el historial.`
          : `«${toDelete.name}» se eliminó.`,
      );
      setToDelete(null);
      load();
    } catch (e) {
      notify(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="adm-services-title">
      <div className="adm-section-head">
        <div>
          <h2 id="adm-services-title">Servicios</h2>
          <p>Lo que ofrece la barbería. Los servicios desactivados no se muestran a los clientes.</p>
        </div>
        <div className="adm-actions">
          <button type="button" className="adm-btn ghost" onClick={() => setCatOpen(true)}>
            <Tags size={16} aria-hidden="true" /> Categorías
          </button>
          <button type="button" className="adm-btn primary" onClick={openNew} disabled={!categories.some((c) => c.is_active)}>
            <Plus size={16} aria-hidden="true" /> Nuevo servicio
          </button>
        </div>
      </div>

      <div className="adm-pills" role="group" aria-label="Filtrar por categoría">
        <button type="button" className={`adm-pill${filter === "all" ? " on" : ""}`} aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
          Todos ({services.length})
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`adm-pill${filter === c.id ? " on" : ""}`}
            aria-pressed={filter === c.id}
            onClick={() => setFilter(c.id)}
          >
            {c.name}
            {!c.is_active && " (oculta)"}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="adm-empty">Cargando…</p>
      ) : visible.length === 0 ? (
        <p className="adm-empty">No hay servicios en esta categoría.</p>
      ) : (
        <ul className="adm-cards">
          {visible.map((s) => (
            <li key={s.id} className={`adm-card${s.is_active ? "" : " is-off"}`}>
              <div className="adm-card-top">
                <div>
                  <h3>{s.name}</h3>
                  <span className="adm-muted">{s.category_name}</span>
                </div>
                <StatusBadge active={s.is_active} />
              </div>
              {s.description && <p className="adm-card-desc">{s.description}</p>}
              <div className="adm-card-meta">
                <strong>{money(s.price)}</strong>
                <span>{s.duration} min</span>
              </div>
              <div className="adm-card-actions">
                <button type="button" className="adm-btn small ghost" aria-label={`Editar ${s.name}`} onClick={() => openEdit(s)}>
                  <Pencil size={14} aria-hidden="true" /> Editar
                </button>
                <LoadingButton
                  type="button"
                  className="adm-btn small ghost"
                  aria-label={`${s.is_active ? "Desactivar" : "Activar"} ${s.name}`}
                  onClick={() => flip(s)}
                  loading={togglingId === s.id}
                  loadingText={s.is_active ? "Desactivando…" : "Activando…"}
                >
                  <Power size={14} aria-hidden="true" /> {s.is_active ? "Desactivar" : "Activar"}
                </LoadingButton>
                <button
                  type="button"
                  className="adm-icon-btn danger"
                  aria-label={`Eliminar ${s.name}`}
                  onClick={() => setToDelete(s)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <Modal
          title={editing === "new" ? "Nuevo servicio" : "Editar servicio"}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" className="adm-btn ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <LoadingButton type="submit" form="adm-service-form" className="adm-btn primary" loading={saving} loadingText="Guardando…">
                Guardar
              </LoadingButton>
            </>
          }
        >
          <form id="adm-service-form" className="adm-form" onSubmit={submit} noValidate>
            {formError && <p className="adm-form-error" role="alert">{formError}</p>}
            <Field label="Nombre">
              <input value={form.name} maxLength={100} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Categoría">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="">Elige una…</option>
                {categories
                  .filter((c) => c.is_active || String(c.id) === form.category)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </Field>
            <div className="adm-row2">
              <Field label="Duración (minutos)">
                <input type="number" min={5} step={5} inputMode="numeric" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
              </Field>
              <Field label="Precio (COP)">
                <input type="number" min={0} step={500} inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              </Field>
            </div>
            <Field label="Descripción (opcional)">
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
            <Field label="Enlace de imagen (opcional)">
              <input type="url" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
            </Field>
            <label className="adm-check">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              Visible para los clientes
            </label>
          </form>
        </Modal>
      )}

      {toDelete && (
        <ConfirmModal
          title="Eliminar servicio"
          message={
            <>
              ¿Eliminar «{toDelete.name}»? Si ya tiene citas registradas no se borra: se desactiva para conservar el historial.
            </>
          }
          confirmLabel="Eliminar"
          danger
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}

      {catOpen && (
        <CategoriesModal
          categories={categories}
          onClose={() => setCatOpen(false)}
          onChanged={load}
          notify={notify}
        />
      )}
    </section>
  );
};

// ---------------------------------------------------------------- categorías
const CategoriesModal = ({
  categories,
  onClose,
  onChanged,
  notify,
}: {
  categories: AdminCategory[];
  onClose: () => void;
  onChanged: () => void;
  notify: Props["notify"];
}) => {
  const [name, setName] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Escribe el nombre de la categoría.");
    setBusy(true);
    setError("");
    try {
      const current = categories.find((c) => c.id === editId);
      await saveCategory(editId, { name: name.trim(), description: current?.description ?? "", is_active: current?.is_active ?? true });
      notify(editId ? "Categoría actualizada." : "Categoría creada.");
      setName("");
      setEditId(null);
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const flip = async (c: AdminCategory) => {
    try {
      await saveCategory(c.id, { name: c.name, description: c.description, is_active: !c.is_active });
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const remove = async (c: AdminCategory) => {
    try {
      const r = await removeCategory(c.id);
      notify(r.deactivated ? `«${c.name}» tiene servicios: se ocultó en lugar de borrarse.` : `«${c.name}» se eliminó.`);
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title="Categorías" onClose={onClose}>
      <form className="adm-inline-form" onSubmit={submit} noValidate>
        <Field label={editId ? "Renombrar categoría" : "Nueva categoría"}>
          <input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
        </Field>
        <LoadingButton type="submit" className="adm-btn primary" loading={busy} loadingText="Guardando…">
          {editId ? "Guardar" : "Agregar"}
        </LoadingButton>
        {editId && (
          <button type="button" className="adm-btn ghost" onClick={() => { setEditId(null); setName(""); }}>
            Cancelar
          </button>
        )}
      </form>
      {error && <p className="adm-form-error" role="alert">{error}</p>}
      <ul className="adm-list">
        {categories.map((c) => (
          <li key={c.id}>
            <span className={c.is_active ? "" : "adm-muted"}>{c.name}</span>
            <span className="adm-list-actions">
              <button type="button" className="adm-icon-btn" aria-label={`Renombrar ${c.name}`} onClick={() => { setEditId(c.id); setName(c.name); }}>
                <Pencil size={15} aria-hidden="true" />
              </button>
              <button type="button" className="adm-icon-btn" aria-label={c.is_active ? `Ocultar ${c.name}` : `Mostrar ${c.name}`} onClick={() => flip(c)}>
                <Power size={15} aria-hidden="true" />
              </button>
              <button type="button" className="adm-icon-btn danger" aria-label={`Eliminar ${c.name}`} onClick={() => remove(c)}>
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
};

export default AdminServices;
