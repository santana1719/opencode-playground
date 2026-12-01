import { useEffect, useRef, useState } from 'react';
import { ApiRequestError } from '../api-error.ts';
import { translate } from '../i18n.ts';
import { importGuestData, type GuestImportResult, type PersonalDataResponse } from '../personal-api.ts';
import type { Locale } from '../types.ts';

interface Props extends PersonalDataResponse {
  locale: Locale;
  onImported: () => void;
  onSessionExpired: () => void;
}

export default function GuestImportPanel({ entries, attempts, locale, onImported, onSessionExpired }: Props) {
  const t = translate(locale).guestImport;
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<GuestImportResult | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function confirm() {
    if (!confirming || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setFailed(false);
    let counts: GuestImportResult;
    try {
      counts = await importGuestData({ entries, attempts }, controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof ApiRequestError && error.status === 401) onSessionExpired();
      else setFailed(true);
      return;
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
    if (controller.signal.aborted) return;
    setResult(counts);
    setConfirming(false);
    // The account dashboard owns refresh failures; the import has committed.
    onImported();
  }

  return (
    <section aria-labelledby="guest-import-heading" className="panel mt-5 min-w-0 space-y-3 p-5 sm:p-6">
      <h2 id="guest-import-heading" className="text-lg font-bold">{t.heading}</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300">{t.description}</p>
      <p className="text-sm">{t.snapshot(entries.length, attempts.length)}</p>
      {result && <div role="status" className="space-y-1 text-sm">
        <p className="font-semibold">{t.success}</p>
        <p>{t.entryResult(result.entries.imported, result.entries.skipped)}</p>
        <p>{t.attemptResult(result.attempts.imported, result.attempts.skipped)}</p>
      </div>}
      {failed && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{t.error}</p>}
      {pending && <p role="status" className="text-sm">{t.pending}</p>}
      {confirming ? (
        <div className="space-y-3">
          <p className="text-sm">{t.confirmation}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="primary-button" disabled={pending} onClick={() => void confirm()}>{t.confirm}</button>
            <button type="button" className="secondary-button" disabled={pending} onClick={() => { setConfirming(false); setFailed(false); }}>{t.cancel}</button>
          </div>
        </div>
      ) : <button type="button" className="secondary-button" onClick={() => { setResult(null); setConfirming(true); }}>{t.review}</button>}
    </section>
  );
}
