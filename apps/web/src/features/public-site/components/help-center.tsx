'use client';
import { TextField } from '@attendo/ui/components/text-field';
import { useRef, useState } from 'react';
import { useEarlyInput } from '../../../lib/forms/use-early-input';
import { matchesTerms, searchTerms } from '../help-search';

// The help page's questions with their search box (PUB-F-002). The server renders every question
// into the page (PUB-N-009); in the browser, typing hides the ones that don't match and a status
// line says how many do, for screen readers too. The words arrive resolved from en.json.

interface HelpQuestionView {
  id: string;
  question: string;
  answer: string;
}

export interface HelpTopicView {
  id: string;
  title: string;
  questions: HelpQuestionView[];
}

export interface HelpSearchCopy {
  label: string;
  /** "No answers match...", "1 answer matches", "2 answers match" and on, by the number of matches. */
  matches: readonly string[];
}

function statusText(copy: HelpSearchCopy, searching: boolean, count: number): string {
  return searching ? (copy.matches[count] ?? '') : '';
}

export function HelpCenter({ topics, copy }: { topics: HelpTopicView[]; copy: HelpSearchCopy }) {
  const [query, setQuery] = useState('');
  const search = useRef<HTMLDivElement>(null);
  useEarlyInput(search);
  const terms = searchTerms(query);
  const shown = topics
    .map((topic) => ({
      ...topic,
      questions: topic.questions.filter((entry) =>
        matchesTerms(`${topic.title} ${entry.question} ${entry.answer}`, terms),
      ),
    }))
    .filter((topic) => topic.questions.length > 0);
  const count = shown.reduce((total, topic) => total + topic.questions.length, 0);

  return (
    <>
      <div ref={search} role="search" className="mt-8">
        <TextField
          label={copy.label}
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          autoComplete="off"
          enterKeyHint="search"
        />
      </div>
      <p role="status" className="mt-3 min-h-6 text-small text-ink-2">
        {statusText(copy, terms.length > 0, count)}
      </p>
      <div className="mt-6 flex flex-col gap-12">
        {shown.map((topic) => (
          <section key={topic.id} aria-labelledby={topic.id}>
            <h2 id={topic.id} className="font-display text-h2">
              {topic.title}
            </h2>
            <div className="mt-4 flex flex-col gap-6">
              {topic.questions.map((entry) => (
                <div key={entry.id}>
                  <h3 id={entry.id} className="font-display text-h3">
                    {entry.question}
                  </h3>
                  <p className="mt-2 max-w-[60ch] text-ink-2">{entry.answer}</p>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
