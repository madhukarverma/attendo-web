'use client';
import { useState } from 'react';

// AUTH-F-002 and AUTH-F-004: the bot check between its widget (components/turnstile.tsx) and the
// form that sends its token. The check starts with the page and takes a second or two, longer on a
// slow connection, so a press may come first, or right after a failed try, whose token is spent. It
// waits for the answer then: AUTH-108 is for a check that failed.

/** Some checks want a tick in the widget first: after this long the press gives up and says so. */
const PATIENCE_MS = 10_000;

/** One form's check. Its answer is a token, which works once, or null when the check failed. */
export function createBotCheck() {
  let answer: string | null | undefined;
  let waiting: ((answer: string | null) => void) | undefined;
  let runAgain: (() => void) | undefined;
  return {
    /** For the widget: the answer, or undefined when a new check has begun. */
    report: (next: string | null | undefined) => {
      answer = next;
      if (next !== undefined) waiting?.(next);
    },
    /** For the widget, once it is on the page: how to begin a new check. */
    onWidget: (reset: () => void) => {
      runAgain = reset;
    },
    /** For the form: the token to send, once there is one, or null. */
    nextToken: () =>
      new Promise<string | null>((resolve) => {
        waiting = resolve;
        if (answer === undefined) setTimeout(resolve, PATIENCE_MS, null);
        else resolve(answer);
      }),
    /** For the form: the token was spent on a try that failed. */
    renew: () => {
      if (!runAgain) return;
      answer = undefined;
      runAgain();
    },
  };
}

export type BotCheck = ReturnType<typeof createBotCheck>;

export function useBotCheck(): BotCheck {
  return useState(createBotCheck)[0];
}
