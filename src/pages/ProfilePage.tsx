import { useEffect, useState } from "react";
import { User, Sparkles, Scissors, Clock } from "lucide-react";
import "../styles/ProfilePage.css";
import SiteNavbar from "../components/SiteNavbar";
import { getProfile, updateProfile, type Profile } from "../services/userService";
import { getPreferences, type ClientPreferences } from "../services/appointmentService";

import LoadingButton from "../components/LoadingButton";
const ProfilePage = () => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({ first_name: "", last_name: "", phone: "" });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  const [isEditingPhoto, setIsEditingPhoto] = useState(false);
  const [photoUrl, setPhotoUrl] = useState("");
  const [savingPhoto, setSavingPhoto] = useState(false);

  const [preferences, setPreferences] = useState<ClientPreferences | null>(null);

  useEffect(() => {
    getProfile()
      .then((data) => {
        setProfile(data);
        setForm({
          first_name: data.first_name,
          last_name: data.last_name,
          phone: data.phone,
        });
        // El perfil de preferencias solo aplica a clientes: se infiere
        // de su historial de citas (ver appointmentService.getPreferences).
        if (data.role !== "barber") {
          getPreferences()
            .then(setPreferences)
            .catch(() => setPreferences(null));
        }
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  const showMessage = (text: string, type: "success" | "error") => {
    setMessage(text);
    setMessageType(type);
    setTimeout(() => setMessage(""), 4000);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleCancel = () => {
    if (profile) {
      setForm({
        first_name: profile.first_name,
        last_name: profile.last_name,
        phone: profile.phone,
      });
    }
    setIsEditing(false);
  };

  const handleStartEditPhoto = () => {
    setPhotoUrl(profile?.image_url || "");
    setIsEditingPhoto(true);
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPhoto(true);
    try {
      const updated = await updateProfile({ image_url: photoUrl.trim() });
      setProfile(updated);
      setIsEditingPhoto(false);
      showMessage("✅ Foto actualizada.", "success");
    } catch {
      showMessage("❌ No pudimos actualizar la foto. Revisa el enlace e intenta de nuevo.", "error");
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateProfile(form);
      setProfile(updated);
      setIsEditing(false);
      showMessage("✅ Perfil actualizado.", "success");
    } catch {
      showMessage("❌ No pudimos guardar los cambios. Intenta de nuevo.", "error");
    } finally {
      setSaving(false);
    }
  };

  const fullName =
    profile && (profile.first_name || profile.last_name)
      ? `${profile.first_name} ${profile.last_name}`.trim()
      : profile?.email || profile?.phone || "Tu cuenta";

  return (
    <div className="profile-page">
      <SiteNavbar variant="solid" showReserve={false} />

      <div className="profile-intro">
        <h1>Mi perfil</h1>
        <p>Cuida tu estilo, mejora tu experiencia.</p>
      </div>

      <main className="profile-content">
        {loading && <p className="empty-state">Cargando tu perfil…</p>}

        {!loading && loadError && (
          <p className="empty-state">
            No pudimos cargar tu perfil en este momento. Intenta de nuevo más tarde.
          </p>
        )}

        {!loading && !loadError && profile && (
          <div className="profile-layout">
            <div className="profile-card">
              <div className="profile-left">
                <div className="profile-avatar">
                  {profile.image_url ? (
                    <img src={profile.image_url} alt={fullName} />
                  ) : (
                    <User size={56} />
                  )}
                </div>
                <span className="profile-name">{fullName}</span>
                <span className="profile-role">{profile.role_display}</span>

                {isEditingPhoto ? (
                  <form className="photo-form" onSubmit={handleSavePhoto}>
                    <input
                      type="url"
                      value={photoUrl}
                      onChange={(e) => setPhotoUrl(e.target.value)}
                      placeholder="https://..."
                      disabled={savingPhoto}
                    />
                    <div className="photo-form-actions">
                      <LoadingButton type="submit" className="photo-link-btn" loading={savingPhoto} loadingText="Guardando…">
                        Guardar
                      </LoadingButton>
                      <button
                        type="button"
                        className="photo-link-btn cancel"
                        onClick={() => setIsEditingPhoto(false)}
                        disabled={savingPhoto}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    className="photo-link-btn"
                    onClick={handleStartEditPhoto}
                  >
                    Cambiar foto
                  </button>
                )}
              </div>

              <form className="profile-right" onSubmit={handleSave}>
                {message && <div className={`alert ${messageType}`} role={messageType === "error" ? "alert" : "status"}>{message}</div>}

                <div className="profile-field">
                  <label htmlFor="profile-first_name">Nombre</label>
                  <input
                    id="profile-first_name"
                    type="text"
                    name="first_name"
                    value={isEditing ? form.first_name : profile.first_name || "—"}
                    onChange={handleChange}
                    readOnly={!isEditing}
                    placeholder="Tu nombre"
                  />
                </div>

                <div className="profile-field">
                  <label htmlFor="profile-last_name">Apellido</label>
                  <input
                    id="profile-last_name"
                    type="text"
                    name="last_name"
                    value={isEditing ? form.last_name : profile.last_name || "—"}
                    onChange={handleChange}
                    readOnly={!isEditing}
                    placeholder="Tu apellido"
                  />
                </div>

                <div className="profile-field">
                  <label htmlFor="profile-email">Correo electrónico</label>
                  <input id="profile-email" type="email" value={profile.email} readOnly />
                </div>

                <div className="profile-field">
                  <label htmlFor="profile-phone">Teléfono</label>
                  <input
                    id="profile-phone"
                    type="text"
                    name="phone"
                    value={isEditing ? form.phone : profile.phone || "—"}
                    onChange={handleChange}
                    readOnly={!isEditing}
                    placeholder="Tu teléfono"
                  />
                </div>

                {isEditing ? (
                  <div className="profile-actions">
                    <LoadingButton type="submit" className="edit-profile-btn" loading={saving} loadingText="Guardando…">
                      Guardar cambios
                    </LoadingButton>
                    <button
                      type="button"
                      className="cancel-btn"
                      onClick={handleCancel}
                      disabled={saving}
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="edit-profile-btn"
                    onClick={() => setIsEditing(true)}
                  >
                    Editar perfil
                  </button>
                )}
              </form>
            </div>

            {preferences?.has_enough_data && (
              <div className="preferences-card">
                <span className="preferences-title">
                  <Sparkles size={14} />
                  Tu perfil, según tu historial
                </span>
                <p className="preferences-subtitle">
                  Lo calculamos a partir de tus últimas citas.
                </p>

                <div className="preferences-chips">
                  {preferences.favorite_service && (
                    <span className="preferences-chip">
                      <Scissors size={14} />
                      Prefiere <strong>{preferences.favorite_service.name}</strong>
                    </span>
                  )}
                  {preferences.favorite_barber && (
                    <span className="preferences-chip">
                      <User size={14} />
                      Agenda con <strong>{preferences.favorite_barber.name}</strong>
                    </span>
                  )}
                  {preferences.preferred_time_band && (
                    <span className="preferences-chip">
                      <Clock size={14} />
                      Horario <strong>{preferences.preferred_time_band}</strong>
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default ProfilePage;
