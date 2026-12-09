import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export function Card({ title, icon, action, className = '', children, id }: {
  title: string; icon?: ReactNode; action?: { to: string; label: string }; className?: string; children: ReactNode; id?: string;
}) {
  const hid = id ? `${id}-title` : undefined;
  return (
    <section className={`card ${className}`} aria-labelledby={hid}>
      <div className="card-head">
        {icon && <span className="card-head-icon">{icon}</span>}
        <h2 id={hid}>{title}</h2>
        {action && (
          <Link to={action.to} className="card-link">{action.label} <ArrowRight size={16} /></Link>
        )}
      </div>
      {children}
    </section>
  );
}
