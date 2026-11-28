import { HelpCircle } from "lucide-react";
import "../styles/HelpPanel.css";

export interface HelpItem {
  question: string;
  answer: string;
}

interface HelpPanelProps {
  title?: string;
  items: HelpItem[];
}

// <details> nativo: se abre con teclado (Enter/Espacio) y los lectores de
// pantalla anuncian su estado sin JavaScript adicional.
const HelpPanel = ({ title = "¿Necesitas ayuda?", items }: HelpPanelProps) => (
  <details className="help-panel">
    <summary>
      <HelpCircle size={16} aria-hidden="true" />
      {title}
    </summary>
    <dl className="help-list">
      {items.map((item) => (
        <div key={item.question}>
          <dt>{item.question}</dt>
          <dd>{item.answer}</dd>
        </div>
      ))}
    </dl>
  </details>
);

export default HelpPanel;
