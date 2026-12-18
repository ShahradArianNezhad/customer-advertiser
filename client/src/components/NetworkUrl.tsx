import { useEffect, useState } from 'react';
import { Check, Copy, QrCode, Wifi } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api';
import { t } from '../i18n';
import { Modal } from './ui';

interface NetworkInfo {
  addresses: string[];
}

// Full LAN URLs (e.g. http://192.168.1.5:5173) for opening the app from
// other devices on the same network. The port comes from the current page so
// it matches however the app is served (Vite dev on 5173, production on 3000).
export function useNetworkUrls(): string[] {
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    api
      .get<NetworkInfo>('/network')
      .then((info) => {
        if (!alive || !info || !Array.isArray(info.addresses)) return;
        const port = window.location.port ? `:${window.location.port}` : '';
        setUrls(info.addresses.map((a) => `http://${a}${port}`));
      })
      .catch(() => {
        // Offline or older backend — stay hidden rather than show a broken box.
      });
    return () => {
      alive = false;
    };
  }, []);

  return urls;
}

interface Props {
  className?: string;
  // 'card' = standalone box (login page); 'compact' = small footer block.
  variant?: 'card' | 'compact';
}

export default function NetworkUrl({ className = '', variant = 'card' }: Props) {
  const urls = useNetworkUrls();
  const [copied, setCopied] = useState('');
  // URL currently shown as a QR code in the modal (null = closed).
  const [qrUrl, setQrUrl] = useState('');

  if (urls.length === 0) return null;

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      window.setTimeout(() => setCopied((c) => (c === url ? '' : c)), 1500);
    } catch {
      // Clipboard unavailable (insecure context) — ignore.
    }
  };

  const rows = (
    <ul className={variant === 'card' ? 'mt-2 space-y-1.5' : 'mt-1 space-y-1'}>
      {urls.map((url) => (
        <li key={url} dir="ltr" className="flex items-center gap-1.5 min-w-0">
          <span
            className={`flex-1 min-w-0 truncate font-mono text-ink-600 ${
              variant === 'card' ? 'text-xs' : 'text-[10px]'
            }`}
          >
            {url}
          </span>
          <button
            type="button"
            onClick={() => setQrUrl(url)}
            aria-label={t('network.qr')}
            title={t('network.qr')}
            className={`shrink-0 rounded-md text-ink-400 hover:text-rose-600 hover:bg-cream-100 transition-colors ${
              variant === 'card' ? 'p-1' : 'p-0.5'
            }`}
          >
            <QrCode className={variant === 'card' ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
          </button>
          <button
            type="button"
            onClick={() => copy(url)}
            aria-label={t('common.copy')}
            title={t('common.copy')}
            className={`shrink-0 rounded-md text-ink-400 hover:text-rose-600 hover:bg-cream-100 transition-colors ${
              variant === 'card' ? 'p-1' : 'p-0.5'
            }`}
          >
            {copied === url ? (
              <Check className={variant === 'card' ? 'w-3.5 h-3.5 text-green-600' : 'w-3 h-3 text-green-600'} />
            ) : (
              <Copy className={variant === 'card' ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
            )}
          </button>
        </li>
      ))}
    </ul>
  );

  const qrModal = (
    <Modal open={qrUrl !== ''} onClose={() => setQrUrl('')} title={t('network.qrTitle')} size="sm">
      <div className="flex flex-col items-center">
        {/* White card with padding so the QR keeps a clean quiet zone. */}
        <div className="bg-white rounded-2xl border border-cream-200 shadow-card p-5">
          {qrUrl && (
            <QRCodeSVG
              value={qrUrl}
              size={208}
              marginSize={2}
              level="M"
            />
          )}
        </div>
        <p
          dir="ltr"
          className="mt-4 w-full text-center font-mono text-sm text-ink-700 bg-cream-50 border border-cream-200 rounded-xl px-3 py-2 break-all select-all"
        >
          {qrUrl}
        </p>
        <p className="mt-3 text-xs leading-relaxed text-ink-400 text-center">
          {t('network.qrHint')}
        </p>
      </div>
    </Modal>
  );

  if (variant === 'compact') {
    return (
      <div className={`text-ink-400 ${className}`}>
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-ink-400">
          <Wifi className="w-3 h-3" />
          {t('network.title')}
        </div>
        {rows}
        {qrModal}
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-cream-200 bg-cream-50 px-4 py-3 ${className}`}>
      <div className="flex items-center gap-2 text-xs font-semibold text-ink-500">
        <Wifi className="w-3.5 h-3.5 text-rose-500" />
        {t('network.title')}
      </div>
      {rows}
      <p className="mt-2 text-[11px] leading-relaxed text-ink-400">{t('network.hint')}</p>
      {qrModal}
    </div>
  );
}
