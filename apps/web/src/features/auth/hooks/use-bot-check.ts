'use client';
import { useState, type SubmitEvent } from 'react';
import { fail, type AuthResult } from '../server/result';
import type { useAuthSubmit } from './use-auth-submit';

// AUTH-F-002 and AUTH-F-004: the bot check between its widget (components/turnstile.tsx) and the
// form that sends its token. The check starts with the page and takes a second or two, longer on a
// slow connection, so a press may come first, or right after a try that spent the token. The form
// then waits, and is submitted again by itself once the check has answered, with what its fields
// hold by then: AUTH-108 is for a check that failed. A student who leaves the page meanwhile isn't
// held up, and nothing is sent.

/** Some checks want a tick in the widget first: after this long the press gives up and says so. */
const PATIENCE_MS = 10_000;

/** One form's check. */
function createBotCheck(setWaiting: (waiting: boolean) => void) {
  /** A token, which works once; null when the check failed; undefined while it runs. */
  let answer: string | null | undefined;
  let goOn: (() => void) | undefined;
  let widget: string | undefined;

  function report(next?: string | null) {
    answer = next;
    if (next !== undefined) goOn?.();
  }

  return {
    /** For the widget: the check's answer, or nothing when a new check has begun by itself. */
    report,
    /** For the widget: its ID once it is on the page, or nothing when it can't be shown. */
    onWidget: (id: string | undefined) => {
      widget = id;
      if (!id) report(null);
    },
    /** For the form: hands `task` a token. Every try, sent or not, ends with a new check. */
    submit: (
      event: SubmitEvent<HTMLFormElement>,
      run: ReturnType<typeof useAuthSubmit>['run'],
      task: (token: string) => Promise<AuthResult>,
    ) => {
      event.preventDefault();
      const form = event.currentTarget;
      const token = answer;
      if (token === undefined && !goOn) {
        const timer = setTimeout(() => goOn?.(), PATIENCE_MS);
        goOn = () => {
          clearTimeout(timer);
          setWaiting(false);
          // Does nothing for a form that has left the page.
          form.requestSubmit();
          goOn = undefined;
        };
        setWaiting(true);
        return;
      }
      run(async () => {
        try {
          return typeof token === 'string' ? await task(token) : fail('AUTH-108');
        } finally {
          if (widget && token !== undefined) {
            answer = undefined;
            window.turnstile?.reset(widget);
          }
        }
      });
    },
  };
}

export type BotCheck = ReturnType<typeof createBotCheck>;

export function useBotCheck() {
  const [waiting, setWaiting] = useState(false);
  const [check] = useState(() => createBotCheck(setWaiting));
  return { check, waiting };
}
