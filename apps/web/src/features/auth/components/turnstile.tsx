'use client';
import { useEffect, useEffectEvent, useRef } from 'react';

// AUTH-F-002 and AUTH-F-004: Cloudflare Turnstile on sign-up and "Forgot password", the only
// third-party script (PERF-N-015), loaded only on those two pages: the first widget adds the
// script, after the page's own code, so 'strict-dynamic' lets it run (SEC-S-028). The token goes
// to the server action, which checks it with Cloudflare (fails closed). A token works once, so
// the form bumps `resetKey` after every answer to get a new one.

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface RenderOptions {
  sitekey: string;
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => boolean;
  theme: 'auto' | 'light' | 'dark';
  size: 'flexible' | 'compact';
  language: string;
}

export interface TurnstileApi {
  render(container: HTMLElement, options: RenderOptions): string | undefined;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;

/** The widget follows a theme the student fixed (SET-F-010 sets data-theme on <html>), else the device. */
function widgetTheme(): RenderOptions['theme'] {
  const fixed = document.documentElement.dataset.theme;
  return fixed === 'light' || fixed === 'dark' ? fixed : 'auto';
}

/** The flexible widget needs 300 px; a 320 px phone leaves the form 288, so it gets the compact one. */
const FLEXIBLE_MIN_WIDTH = 300;

/** Adds the script once per page; a widget that mounts while it loads waits for the same load. */
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.addEventListener('load', () => {
      loading = null;
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error('turnstile_missing'));
    });
    script.addEventListener('error', () => {
      // A later widget (the next visit to the form) tries again.
      loading = null;
      reject(new Error('turnstile_unavailable'));
    });
    document.head.append(script);
  });
  return loading;
}

export interface TurnstileProps {
  siteKey: string;
  /** The region's name for screen readers. */
  label: string;
  /** A fresh token, or null when it expired or the check failed. */
  onToken: (token: string | null) => void;
  /** Change it to ask for a new token. */
  resetKey: number;
}

export function Turnstile({ siteKey, label, onToken, resetKey }: TurnstileProps) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | undefined>(undefined);
  const report = useEffectEvent(onToken);

  useEffect(() => {
    let cancelled = false;
    loadTurnstile().then(
      (api) => {
        if (cancelled || !container.current) return;
        widget.current = api.render(container.current, {
          sitekey: siteKey,
          callback: (token) => {
            report(token);
          },
          'expired-callback': () => {
            report(null);
          },
          // Handled here: the form shows AUTH-108 if it's sent without a token.
          'error-callback': () => {
            report(null);
            return true;
          },
          theme: widgetTheme(),
          size: container.current.clientWidth < FLEXIBLE_MIN_WIDTH ? 'compact' : 'flexible',
          language: 'en',
        });
      },
      () => {
        report(null);
      },
    );
    return () => {
      cancelled = true;
      if (widget.current !== undefined) window.turnstile?.remove(widget.current);
      widget.current = undefined;
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetKey === 0 || widget.current === undefined) return;
    report(null);
    window.turnstile?.reset(widget.current);
  }, [resetKey]);

  return <div ref={container} role="group" aria-label={label} className="min-h-16" />;
}
