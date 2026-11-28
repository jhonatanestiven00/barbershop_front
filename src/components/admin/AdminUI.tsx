/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

import LoadingButton from "../LoadingButton";
// ---------------------------------------------------------------- diálogo accesible
interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

export const Modal = ({ title, onClose, children, footer, wide }: ModalProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useRef(`adm-modal-${Math.random().toString(36).slice(2, 8)}`).current;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const focusables = () =>
      Array.from(
        ref.current?.querySelectorAll<HTMLElement>(
          'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [href]',
        ) ?? [],
      );
    // foco inicial en el primer campo (no en el botón de cerrar)
    (ref.current?.querySelector<HTMLElement>("input, select, textarea") ?? focusables()[0])?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "Tab") {
        const items = focusables();
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previous?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="adm-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className={`adm-modal${wide ? " wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={ref}
      >
        <div className="adm-modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="adm-icon-btn adm-modal-close" onClick={onClose} aria-label="Cerrar">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="adm-modal-body">{children}</div>
        {footer && <div className="adm-modal-foot">{footer}</div>}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- confirmación
interface ConfirmProps {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal = ({ title, message, confirmLabel, danger, busy, onConfirm, onCancel }: ConfirmProps) => (
  <Modal
    title={title}
    onClose={onCancel}
    footer={
      <>
        <button type="button" className="adm-btn ghost" onClick={onCancel} disabled={busy}>
          Volver
        </button>
        <LoadingButton
          type="button"
          className={`adm-btn ${danger ? "danger" : "primary"}`}
          onClick={onConfirm}
          loading={busy}
          loadingText="Procesando…"
        >
          {confirmLabel}
        </LoadingButton>
      </>
    }
  >
    <p className="adm-confirm-text">{message}</p>
  </Modal>
);

// ---------------------------------------------------------------- avisos
export interface Toast {
  text: string;
  type: "success" | "error";
}

export const useToast = () => {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = (text: string, type: Toast["type"] = "success") => {
    setToast({ text, type });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), type === "error" ? 8000 : 4500);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { toast, show, clear: () => setToast(null) };
};

export const ToastView = ({ toast }: { toast: Toast | null }) =>
  toast ? (
    <div className={`adm-toast ${toast.type}`} role={toast.type === "error" ? "alert" : "status"}>
      {toast.text}
    </div>
  ) : null;

// ---------------------------------------------------------------- insignias y utilidades
export const StatusBadge = ({ active }: { active: boolean }) => (
  <span className={`adm-badge ${active ? "ok" : "off"}`}>{active ? "Activo" : "Desactivado"}</span>
);

const APPT_LABELS: Record<string, string> = {
  scheduled: "Agendada",
  completed: "Completada",
  cancelled_client: "Cancelada por cliente",
  cancelled_barber: "Cancelada por barbero",
};

export const apptLabel = (status: string) => APPT_LABELS[status] ?? status;

export const ApptBadge = ({ status }: { status: string }) => (
  <span className={`adm-badge appt-${status}`}>{apptLabel(status)}</span>
);

export const money = (value: number | string) => `$${Number(value).toLocaleString("es-CO")}`;

export const DAY_NAMES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export const initials = (first: string, last: string, email: string) =>
  ((first[0] ?? "") + (last[0] ?? "") || (email[0] ?? "?")).toUpperCase();

export const Avatar = ({ url, first, last, email }: { url?: string; first: string; last: string; email: string }) => (
  <span className="adm-avatar" aria-hidden="true">
    {url ? <img src={url} alt="" /> : initials(first, last, email)}
  </span>
);

export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="adm-field">
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);
