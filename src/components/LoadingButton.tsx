import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import "../styles/LoadingButton.css";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** La acción está en curso: el botón se bloquea y muestra el progreso. */
  loading?: boolean;
  /** Texto mientras trabaja, en gerundio: «Guardando…», «Confirmando tu cita…». */
  loadingText?: string;
  /** Texto si pasan unos segundos y la acción sigue en curso. */
  slowText?: string;
  /** Segundos antes de mostrar el aviso de demora. */
  slowAfter?: number;
  children: ReactNode;
}

/**
 * Botón que informa qué está pasando: al pulsarlo muestra un indicador y el texto de la acción
 * en curso, evita el doble envío y, si la respuesta se demora, avisa que la acción sigue
 * en proceso en vez de dejar al usuario sin saber qué ocurre.
 */
const LoadingButton = ({
  loading = false,
  loadingText = "Procesando…",
  slowText = "Sigue en proceso, un momento…",
  slowAfter = 4,
  disabled,
  children,
  className,
  ...rest
}: Props) => {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!loading) {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), slowAfter * 1000);
    return () => window.clearTimeout(timer);
  }, [loading, slowAfter]);

  const text = loading ? (slow ? slowText : loadingText) : null;

  return (
    <button
      {...rest}
      className={`${className ?? ""}${loading ? " is-loading" : ""}`.trim()}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? (
        <>
          <Loader2 size={16} className="lb-spin" aria-hidden="true" />
          <span>{text}</span>
          {/* Los lectores de pantalla anuncian el cambio sin mover el foco. */}
          <span className="lb-sr" role="status">
            {text}
          </span>
        </>
      ) : (
        children
      )}
    </button>
  );
};

export default LoadingButton;
