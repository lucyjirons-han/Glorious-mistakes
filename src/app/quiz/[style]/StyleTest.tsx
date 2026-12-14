'use client';

import { CircleAlert, Drama, Lightbulb, Phone, RotateCcw, Shuffle, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Icon, IconBadge } from '@/components/Icon';
import { LIFELINE_PHONE } from '@/lib/lesson-chat';
import { loginHref } from '@/lib/login';
import { QUIZ_STYLES, styleHref, yourResultHref, type StyleId } from '@/lib/quiz';
import {
  choiceLabel,
  MAX_SITUATION_LENGTH,
  SITUATION_IDEAS,
  type StyleTestOutcome,
  type StyleTestReply,
  type StyleTestRequest,
  type StyleTestScenario,
} from '@/lib/style-test';
import { accountHeaders } from '@/lib/supabase';

type Phase = 'closed' | 'situation' | 'scenario' | 'outcome' | 'support';

/**
 * "Test your style": after a quiz result, the person names a situation where they tend to slip
 * up, and the AI (/api/style-test, Gemini) writes a short scenario for this style with three
 * choices, then plays out the one they pick with ideas for next time. Nothing is saved.
 */
export function StyleTest({ styleId, you }: { styleId: StyleId; you: boolean }) {
  const style = QUIZ_STYLES[styleId];
  const [phase, setPhase] = useState<Phase>('closed');
  const [situation, setSituation] = useState('');
  const [scenario, setScenario] = useState<StyleTestScenario | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<StyleTestOutcome | null>(null);
  const [tried, setTried] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** True when a guest has reached their daily limit, so logging in would help. */
  const [offerLogin, setOfferLogin] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [supportText, setSupportText] = useState('');

  const startRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scenarioRef = useRef<HTMLHeadingElement>(null);
  const outcomeRef = useRef<HTMLHeadingElement>(null);
  const supportRef = useRef<HTMLParagraphElement>(null);

  // Land somewhere sensible whenever the panel changes shape.
  useEffect(() => {
    if (phase === 'situation') inputRef.current?.focus();
    if (phase === 'scenario') scenarioRef.current?.focus();
    if (phase === 'outcome') outcomeRef.current?.focus();
    if (phase === 'support') supportRef.current?.focus();
  }, [phase, scenario]);

  const close = () => {
    setPhase('closed');
    setScenario(null);
    setOutcome(null);
    setPicked(null);
    setTried([]);
    setError('');
    setInvalid(false);
    window.setTimeout(() => startRef.current?.focus(), 0);
  };

  async function ask(request: StyleTestRequest): Promise<StyleTestReply | null> {
    setBusy(true);
    setError('');
    setOfferLogin(false);
    try {
      const res = await fetch('/api/style-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await accountHeaders()) },
        body: JSON.stringify(request),
      });
      const data = (await res.json().catch(() => null)) as (StyleTestReply & { error?: string; limit?: string }) | null;
      if (!res.ok || !data?.stage) {
        setOfferLogin(data?.limit === 'guest');
        throw new Error(data?.error || 'Something went wrong. Please try again.');
      }
      if (data.stage === 'support') {
        setSupportText(data.reply);
        setPhase('support');
        return null;
      }
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      return null;
    } finally {
      setBusy(false);
    }
  }

  const newScenario = async (text = situation) => {
    const reply = await ask({ step: 'scenario', style: styleId, situation: text });
    if (!reply) return;
    if (reply.stage === 'unclear') {
      setPhase('situation');
      setError(reply.reply);
      setInvalid(true);
      inputRef.current?.focus();
      return;
    }
    if (reply.stage !== 'scenario') return;
    setScenario({ title: reply.title, scenario: reply.scenario, choices: reply.choices });
    setOutcome(null);
    setPicked(null);
    setTried([]);
    setPhase('scenario');
  };

  const submitSituation = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const text = situation.trim();
    if (!text) {
      setOfferLogin(false);
      setError('Pop in a situation first, or tap one of the ideas.');
      setInvalid(true);
      inputRef.current?.focus();
      return;
    }
    void newScenario(text);
  };

  const choose = async (index: number) => {
    if (!scenario || busy) return;
    setPicked(index);
    const reply = await ask({ step: 'outcome', style: styleId, situation: situation.trim(), scenario, choice: index });
    if (!reply || reply.stage !== 'outcome') {
      setPicked(null);
      return;
    }
    setOutcome({ outcome: reply.outcome, ideas: reply.ideas });
    setTried((t) => (t.includes(index) ? t : [...t, index]));
    setPhase('outcome');
  };

  const tryAnother = () => {
    setOutcome(null);
    setPicked(null);
    setError('');
    setPhase('scenario');
  };

  const toneStyle = { '--quiz-tone': `var(--${style.tone})` } as CSSProperties;
  const errorNote = error ? (
    <p id="style-test-error" className="field__error" role="alert">
      <Icon icon={CircleAlert} size={16} className="field__error-icon" />
      <span>
        {error}
        {offerLogin && (
          <>
            {' '}
            <Link href={loginHref(you ? yourResultHref(styleId) : styleHref(styleId))}>Log in</Link>
          </>
        )}
      </span>
    </p>
  ) : null;

  if (phase === 'closed') {
    return (
      <section className="style-test style-test--closed" aria-labelledby="style-test-title">
        <IconBadge icon={Drama} tone="lilac" size="lg" />
        <div className="style-test__intro">
          <h2 id="style-test-title" className="style-test__title">
            {you ? 'Test your style' : 'Take this style for a spin'}
          </h2>
          <p>
            Name a situation where you tend to slip up, and play through a short scenario as{' '}
            {style.name}. Pick what you&rsquo;d do and see how it goes.
          </p>
        </div>
        <button ref={startRef} type="button" className="btn btn--secondary" onClick={() => setPhase('situation')}>
          <Icon icon={Sparkles} size={18} /> {you ? 'Test your style' : 'Try it'}
        </button>
      </section>
    );
  }

  const header = (
    <div className="style-test__header">
      <h2 id="style-test-heading" className="style-test__title">
        <Icon icon={Drama} size={20} className="inline-icon" /> {you ? 'Test your style' : `Test drive ${style.name}`}
      </h2>
      <button type="button" className="style-test__link" onClick={close}>
        Close<span className="sr-only"> the style test</span>
      </button>
    </div>
  );

  if (phase === 'situation') {
    return (
      <section className="style-test" aria-labelledby="style-test-heading" aria-busy={busy}>
        {header}
        <form className="style-test__form" onSubmit={submitSituation} noValidate>
          <label htmlFor="style-test-situation" className="style-test__label">
            Where do you tend to slip up?
          </label>
          <p id="style-test-hint" className="style-test__hint">
            A few words is plenty, like &ldquo;a work presentation&rdquo; or &ldquo;cooking for guests&rdquo;.
          </p>
          <input
            id="style-test-situation"
            ref={inputRef}
            className="input"
            type="text"
            maxLength={MAX_SITUATION_LENGTH}
            autoComplete="off"
            value={situation}
            aria-invalid={invalid || undefined}
            aria-describedby={`style-test-hint${error ? ' style-test-error' : ''}`}
            onChange={(e) => {
              setSituation(e.target.value);
              if (error) setError('');
              setInvalid(false);
            }}
          />
          {errorNote}
          <div className="style-test__ideas-row" role="group" aria-label="Ideas">
            {SITUATION_IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                className="chip"
                disabled={busy}
                onClick={() => {
                  setSituation(idea);
                  setError('');
                  setInvalid(false);
                  void newScenario(idea);
                }}
              >
                {idea}
              </button>
            ))}
          </div>
          <p className="style-test__hint">
            What you type is sent to an AI service (Google&rsquo;s Gemini) to write the scenario.
            Nothing is saved. Leave out names and private details, and remember it&rsquo;s a bit of
            fun that can get things wrong.
          </p>
          <div className="btn-row">
            <button type="submit" className="btn btn--primary" disabled={busy}>
              {busy ? 'Writing your scenario…' : 'Write my scenario'}
            </button>
          </div>
        </form>
      </section>
    );
  }

  if (phase === 'support') {
    return (
      <section className="style-test" aria-labelledby="style-test-heading">
        {header}
        <p ref={supportRef} tabIndex={-1} className="style-test__focus">
          {supportText}
        </p>
        <p>
          <Icon icon={Phone} size={18} className="inline-icon" /> Lifeline:{' '}
          <a href={`tel:${LIFELINE_PHONE.replace(/\s/g, '')}`}>{LIFELINE_PHONE}</a>, free, any time. In an
          emergency, call <a href="tel:000">000</a>.
        </p>
      </section>
    );
  }

  if (!scenario) return null;
  const chosen = picked !== null ? scenario.choices[picked] : null;

  return (
    <section className="style-test" aria-labelledby="style-test-heading" aria-busy={busy}>
      {header}
      <p className="style-test__situation">
        <span className="style-test__situation-label">Situation:</span> {situation.trim()}
        <button
          type="button"
          className="style-test__link"
          onClick={() => {
            setError('');
            setPhase('situation');
          }}
        >
          Change<span className="sr-only"> the situation</span>
        </button>
      </p>

      <div className="style-test__scenario" style={toneStyle}>
        <h3 ref={scenarioRef} tabIndex={-1} className="style-test__scenario-title style-test__focus">
          {scenario.title}
        </h3>
        <p>{scenario.scenario}</p>
      </div>

      {phase === 'scenario' && (
        <div className="style-test__choices">
          <h3 className="style-test__subtitle">What do you do?</h3>
          <ul className="style-test__choice-list">
            {scenario.choices.map((c, i) => (
              <li key={i}>
                <button
                  type="button"
                  className="style-test__choice"
                  onClick={() => choose(i)}
                  disabled={busy}
                  aria-describedby={tried.includes(i) ? `style-test-tried-${i}` : undefined}
                >
                  <span>{c.text}</span>
                  {busy && picked === i && <span className="style-test__choice-note">Playing it out…</span>}
                  {tried.includes(i) && !(busy && picked === i) && (
                    <span id={`style-test-tried-${i}`} className="style-test__choice-note">
                      Tried
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {errorNote}
        </div>
      )}

      {phase === 'outcome' && chosen && outcome && (
        <div className="style-test__outcome">
          <h3 ref={outcomeRef} tabIndex={-1} className="style-test__subtitle style-test__focus">
            What happens next
          </h3>
          <p className="style-test__chosen">
            <span className="style-test__tag">{choiceLabel(chosen.kind, style.name)}</span>
            <span>
              <span className="sr-only">You chose: </span>
              {chosen.text}
            </span>
          </p>
          <p>{outcome.outcome}</p>
          <div className="style-test__ideas">
            <h4 className="style-test__ideas-title">
              <Icon icon={Lightbulb} size={18} className="inline-icon" /> Next time, you could…
            </h4>
            <ul>
              {outcome.ideas.map((idea) => (
                <li key={idea}>{idea}</li>
              ))}
            </ul>
          </div>
          <div className="btn-row">
            {tried.length < scenario.choices.length && (
              <button type="button" className="btn btn--primary" onClick={tryAnother} disabled={busy}>
                <Icon icon={RotateCcw} size={18} /> Try a different choice
              </button>
            )}
            <button type="button" className="btn btn--secondary" onClick={() => newScenario()} disabled={busy}>
              <Icon icon={Shuffle} size={18} /> {busy ? 'Writing a new one…' : 'New scenario'}
            </button>
          </div>
          {errorNote}
        </div>
      )}
    </section>
  );
}
