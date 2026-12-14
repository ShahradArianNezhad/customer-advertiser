import { type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { t } from '../i18n';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 p-5 border-b border-cream-200">
      <div>
        <h3 className="text-base font-semibold text-ink-800">{title}</h3>
        {subtitle && <p className="text-sm text-ink-400 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Loading({ label = t('common.loading') }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-ink-400 text-sm">
      <Loader2 className="w-4 h-4 animate-spin" /> {label}
    </div>
  );
}

export function EmptyState({ icon, title, hint }: { icon?: ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      {icon && <div className="text-ink-300 mb-2">{icon}</div>}
      <p className="text-sm font-medium text-ink-500">{title}</p>
      {hint && <p className="text-xs text-ink-300 mt-1">{hint}</p>}
    </div>
  );
}

export function Modal({
  open, onClose, title, children, footer, size = 'md'
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-900/30 backdrop-blur-[1px]" onClick={onClose} />
      <div className={`relative w-full ${widths[size]} bg-white rounded-2xl shadow-pop border border-cream-200 animate-scale-in max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-cream-200">
          <h3 className="text-base font-semibold text-ink-800">{title}</h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <div className="px-5 py-4 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-4 border-t border-cream-200 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const cls = `badge badge-${status}`;
  const label = t(`status.${status}`);
  return <span className={cls}>{label === `status.${status}` ? status : label}</span>;
}

export function TierBadge({ tier }: { tier: string }) {
  const label = t(`tier.${tier}`);
  return <span className={`badge badge-tier-${tier}`}>{label === `tier.${tier}` ? tier : label}</span>;
}
