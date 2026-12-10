// Quiet test output (Stage 0 TG3): locally, and for Claude, Vitest prints one dot per test and
// Playwright one line, while every failure still prints in full. CI keeps the GitHub reporters,
// which annotate the pull request. Each vitest.config and playwright.config imports these.
const inCi = process.env.GITHUB_ACTIONS === 'true';

/** Vitest `test.reporters`. */
export const vitestReporters = inCi ? ['default', 'github-actions'] : ['dot'];

/** @type {['github' | 'list' | 'line'][]} Playwright `reporter`. */
export const playwrightReporter = inCi ? [['github'], ['list']] : [['line']];
