'use client';
import { useEffect, useRef } from 'react';
import type { BotCheck } from '../hooks/use-bot-check';

// AUTH-F-002 and AUTH-F-004: Cloudflare Turnstile on sign-up and "Forgot password", the only
// third-party script (PERF-N-015), loaded only on those two pages: the first widget adds the
// script, after the page's own code, so 'strict-dynamic' lets it run (SEC-S-028). The token goes
// to the server action, which checks it with Cloudflare (fails closed). Between them is the form's
// `useBotCheck`.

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

let loading: Promise<TurnstileApi | undefined> | null = null;

/** The widget follows a theme the student fixed (SET-F-010 sets data-theme on <html>), else the device. */
function widgetTheme(): RenderOptions['theme'] {
  const fixed = document.documentElement.dataset.theme;
  return fixed === 'light' || fixed === 'dark' ? fixed : 'auto';
}

/** The flexible widget needs 300 px; a 320 px phone leaves the form 288, so it gets the compact one. */
const FLEXIBLE_MIN_WIDTH = 300;

/**
 * Adds the script once per page; a widget that mounts while it loads waits for the same load. If
 * it can't load, there is no API, and a later widget (the next visit to the form) tries again.
 */
async function loadTurnstile() {
  if (window.turnstile) return window.turnstile;
  loading ??= new Promise((resolve) => {
    const script = document.createElement('script');
    const done = () => {
      loading = null;
      resolve(window.turnstile);
    };
    script.src = SCRIPT_URL;
    script.addEventListener('load', done);
    script.addEventListener('error', done);
    document.head.append(script);
  });
  return loading;
}

export interface TurnstileProps {
  siteKey: string;
  /** The region's name for screen readers. */
  label: string;
  check: BotCheck;
}

export function Turnstile({ siteKey, label, check }: TurnstileProps) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let widget: string | undefined;
    void loadTurnstile().then((api) => {
      if (cancelled || !container.current) return;
      widget = api?.render(container.current, {
        sitekey: siteKey,
        callback: check.report,
        // The widget runs a new check by itself then.
        'expired-callback': () => {
          check.report();
        },
        // Handled here: the form shows AUTH-108 if it's sent without a token.
        'error-callback': () => {
          check.report(null);
          return true;
        },
        theme: widgetTheme(),
        size: container.current.clientWidth < FLEXIBLE_MIN_WIDTH ? 'compact' : 'flexible',
        language: 'en',
      });
      check.onWidget(widget);
    });
    return () => {
      cancelled = true;
      if (widget) window.turnstile?.remove(widget);
    };
  }, [siteKey, check]);

  return <div ref={container} role="group" aria-label={label} className="min-h-16" />;
}
