'use client';

import {
  ArrowLeft,
  CircleAlert,
  MessagesSquare,
  NotebookPen,
  Phone,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Theater,
  Lightbulb,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { Icon, IconBadge } from '@/components/Icon';
import { useAuth } from '@/lib/auth';
import { LIFELINE_PHONE, type ChatMessage } from '@/lib/lesson-chat';
import { loginHref } from '@/lib/login';
import { PLUS } from '@/lib/plans';
import {
  MAX_GOAL_LENGTH,
  MAX_REHEARSAL_MESSAGE,
  MOODS,
  PARTNERS,
  type MoodId,
  type PartnerId,
  type RehearsalFeedback,
  type RehearsalReply,
  type RehearsalRequest,
  type RehearsalSetup,
  type RehearsalStatus,
} from '@/lib/rehearsal';
import { useMistakes } from '@/lib/store';
import { accountHeaders, loadSupabase } from '@/lib/supabase';
import type { Mistake } from '@/lib/types';

type Phase = 'setup' | 'chatting' | 'feedback' | 'support';

const rehearseHref = (id: string) => `/rehearse?mistake=${encodeURIComponent(id)}`;

/** The caller's plan and this month's rehearsals. Null while loading; 'error' if it failed. */
function useRehearsalStatus(enabled: boolean) {
  const [status, setStatus] = useState<RehearsalStatus | 'error' | null>(null);
  const refresh = async () => {
    try {
      const supabase = await loadSupabase();
      const { data, error } = (await supabase?.rpc('my_rehearsal_status')) ?? { data: null, error: true };
      if (error || !data) throw new Error('status');
      setStatus(data as RehearsalStatus);
    } catch {
      setStatus('error');
    }
  };
  useEffect(() => {
    if (enabled) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  return { status, refresh };
}

export function RehearseView({ mistakeId }: { mistakeId: string }) {
  const auth = useAuth();
  const { ready, mine, getMine } = useMistakes();
  const loggedIn = !!auth.user;
  const { status, refresh } = useRehearsalStatus(auth.ready && loggedIn);

  const header = (
    <header className="page-header">
      <p className="eyebrow">Plus</p>
      <h1 className="page-header__title">Rehearse the conversation</h1>
      <p className="page-header__lead">
        Practise the awkward follow-up before you have it for real, with an AI playing the other person.
      </p>
    </header>
  );

  const wrap = (children: ReactNode) => (
    <div className="container page page--narrow rehearse">
      {header}
      {children}
    </div>
  );

  if (!auth.ready || (loggedIn && (status === null || !ready))) {
    return wrap(<div className="card card--skeleton" aria-busy="true" />);
  }

  if (!auth.available) {
    return wrap(
      <EmptyState icon={Theater} title="Rehearsals need an account">
        <p>They&rsquo;re not available on this copy of the site, because there are no accounts.</p>
      </EmptyState>,
    );
  }

  if (!loggedIn) {
    return wrap(
      <EmptyState
        icon={Theater}
        title="Log in to rehearse"
        action={
          <Link href={loginHref(mistakeId ? rehearseHref(mistakeId) : '/rehearse')} className="btn btn--primary">
            Log in with Google
          </Link>
        }
      >
        <p>Rehearsals are part of Plus, so you&rsquo;ll need to be logged in.</p>
      </EmptyState>,
    );
  }

  if (status === 'error' || status === null) {
    return wrap(
      <EmptyState
        icon={CircleAlert}
        title="Couldn’t check your plan"
        action={
          <button type="button" className="btn btn--primary" onClick={() => void refresh()}>
            Try again
          </button>
        }
      >
        <p>Something went wrong on our end. Give it another go in a moment.</p>
      </EmptyState>,
    );
  }

  if (status.plan !== 'plus') {
    return wrap(
      <EmptyState
        icon={Theater}
        title="Rehearsals are part of Plus"
        action={
          <Link href="/pricing" className="btn btn--accent">
            See what&rsquo;s in Plus
          </Link>
        }
      >
        <p>
          Plus lets you practise the follow-up to any mistake you&rsquo;ve logged: the apology, the &ldquo;I missed
          the deadline&rdquo; email, the &ldquo;I forgot your name&rdquo; moment.
        </p>
      </EmptyState>,
    );
  }

  const mistake = mistakeId ? getMine(mistakeId) : undefined;
  if (!mistake) {
    return wrap(<PickMistake mine={mine} notFound={!!mistakeId} />);
  }

  return wrap(<Rehearsal mistake={mistake} status={status} onStarted={refresh} />);
}

function Allowance({ status }: { status: RehearsalStatus }) {
  const monthly = status.monthly ?? PLUS.rehearsalsPerMonth;
  const left = Math.max(0, monthly - (status.used ?? 0));
  return (
    <p className="rehearse__allowance">
      <Icon icon={Sparkles} size={16} /> {left} of {monthly} rehearsals left this month
    </p>
  );
}

function PickMistake({ mine, notFound }: { mine: Mistake[]; notFound: boolean }) {
  if (mine.length === 0) {
    return (
      <EmptyState
        icon={NotebookPen}
        title="Log a mistake first"
        action={
          <Link href="/log" className="btn btn--primary">
            Log a mistake
          </Link>
        }
      >
        <p>Rehearsals follow on from a mistake you&rsquo;ve logged, so the AI knows what happened.</p>
      </EmptyState>
    );
  }
  return (
    <section className="rehearse__pick" aria-labelledby="pick-title">
      <h2 id="pick-title" className="section__title section__title--sm">
        Which mistake is the conversation about?
      </h2>
      {notFound && (
        <p className="rehearse__note">
          <Icon icon={CircleAlert} size={16} /> We couldn&rsquo;t find that one among your mistakes. Pick another below.
        </p>
      )}
      <ul className="rehearse__list">
        {mine.map((m) => (
          <li key={m.id}>
            <Link href={rehearseHref(m.id)} className="rehearse__pick-link">
              {m.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Rehearsal({
  mistake,
  status,
  onStarted,
}: {
  mistake: Mistake;
  status: RehearsalStatus;
  onStarted: () => Promise<void>;
}) {
  const [phase, setPhase] = useState<Phase>('setup');
  const [partner, setPartner] = useState<PartnerId>('boss');
  const [mood, setMood] = useState<MoodId>('kind');
  const [goal, setGoal] = useState('');
  const [goalError, setGoalError] = useState('');
  const [rehearsalId, setRehearsalId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [outOfReplies, setOutOfReplies] = useState(false);
  const [feedback, setFeedback] = useState<RehearsalFeedback | null>(null);
  const goalRef = useRef<HTMLTextAreaElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLOListElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);

  const repliesLimit = status.replies ?? PLUS.repliesPerRehearsal;
  const replies = messages.filter((m) => m.role === 'bot').length;
  const partnerInfo = PARTNERS.find((p) => p.id === partner)!;
  const them = partnerInfo.label.replace(/^My /, 'Your ');

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, busy]);

  useEffect(() => {
    if (phase === 'chatting') inputRef.current?.focus({ preventScroll: true });
    if (phase === 'feedback' || phase === 'support') resultRef.current?.focus();
  }, [phase]);

  const setup: RehearsalSetup = { partner, mood, goal: goal.trim() };

  const start = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!goal.trim()) {
      setGoalError('Tell us what you need to say, even roughly.');
      goalRef.current?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const supabase = await loadSupabase();
      const { data, error: rpcError } = (await supabase?.rpc('start_rehearsal')) ?? { data: null, error: true };
      if (rpcError || !data) throw new Error('Couldn’t start the rehearsal. Please try again.');
      const result = data as { status: string; id?: string };
      if (result.status === 'month') throw new Error('You’ve used all this month’s rehearsals. They top up on the 1st.');
      if (result.status !== 'ok' || !result.id) throw new Error('Rehearsals are part of Plus, and your plan doesn’t include them right now.');
      setRehearsalId(result.id);
      setMessages([]);
      setFeedback(null);
      setOutOfReplies(false);
      setPhase('chatting');
      void onStarted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  async function ask(chat: ChatMessage[], mode: RehearsalRequest['mode']): Promise<boolean> {
    setBusy(true);
    setError('');
    try {
      const payload: RehearsalRequest = {
        rehearsalId,
        mode,
        setup,
        mistake: { title: mistake.title, whatHappened: mistake.whatHappened, lesson: mistake.lesson },
        messages: chat,
      };
      const res = await fetch('/api/rehearse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await accountHeaders()) },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as (RehearsalReply & { error?: string; limit?: string }) | null;
      if (!res.ok || !data?.reply) {
        if (data?.limit === 'done') setOutOfReplies(true);
        throw new Error(data?.error || 'Something went wrong. Please try again.');
      }
      if (data.stage === 'support') {
        setMessages([...chat, { role: 'bot', text: data.reply }]);
        setPhase('support');
      } else if (data.stage === 'feedback' && data.feedback) {
        setFeedback(data.feedback);
        setPhase('feedback');
      } else {
        const next: ChatMessage[] = [...chat, { role: 'bot', text: data.reply }];
        setMessages(next);
        if (next.filter((m) => m.role === 'bot').length >= repliesLimit) setOutOfReplies(true);
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (busy) return;
    if (!text) {
      setError('Type what you’d say first. A rough start is fine.');
      inputRef.current?.focus();
      return;
    }
    const chat: ChatMessage[] = [...messages, { role: 'user', text }];
    setMessages(chat);
    setDraft('');
    const ok = await ask(chat, 'reply');
    if (!ok) {
      setMessages(messages);
      setDraft(text);
    }
    inputRef.current?.focus({ preventScroll: true });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  };

  const finish = () => void ask(messages, 'feedback');

  const again = () => {
    setPhase('setup');
    setMessages([]);
    setFeedback(null);
    setRehearsalId('');
    setError('');
    setOutOfReplies(false);
  };

  const errorNote = error ? (
    <p className="field__error" role="alert">
      <Icon icon={CircleAlert} size={16} className="field__error-icon" />
      <span>{error}</span>
    </p>
  ) : null;

  const mistakeCard = (
    <div className="rehearse__mistake">
      <p className="rehearse__mistake-label">Following on from</p>
      <p className="rehearse__mistake-title">{mistake.title}</p>
      <Link href={`/mistakes/${encodeURIComponent(mistake.id)}`} className="back-link">
        <Icon icon={ArrowLeft} size={16} /> Back to the mistake
      </Link>
    </div>
  );

  if (phase === 'setup') {
    return (
      <>
        {mistakeCard}
        <form className="rehearse__setup" onSubmit={start} noValidate aria-labelledby="setup-title">
          <h2 id="setup-title" className="section__title section__title--sm">
            Set the scene
          </h2>
          <fieldset className="field">
            <legend className="field__label">Who are you talking to?</legend>
            <div className="choice-grid choice-grid--chips">
              {PARTNERS.map((p) => (
                <label key={p.id} className="choice choice--chip">
                  <input
                    type="radio"
                    name="partner"
                    value={p.id}
                    checked={partner === p.id}
                    onChange={() => setPartner(p.id)}
                  />
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="field">
            <legend className="field__label">How are they likely to take it?</legend>
            <div className="choice-grid choice-grid--chips">
              {MOODS.map((m) => (
                <label key={m.id} className="choice choice--chip">
                  <input type="radio" name="mood" value={m.id} checked={mood === m.id} onChange={() => setMood(m.id)} />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="rehearse-goal" className="field__label">
              What do you need to say?
            </label>
            <p id="rehearse-goal-hint" className="field__hint">
              For example: &ldquo;Apologise for the mix-up and explain how I&rsquo;ll fix it by Friday.&rdquo;
            </p>
            <textarea
              id="rehearse-goal"
              ref={goalRef}
              className="input input--textarea"
              rows={3}
              maxLength={MAX_GOAL_LENGTH}
              value={goal}
              aria-invalid={goalError ? true : undefined}
              aria-describedby={`rehearse-goal-hint${goalError ? ' rehearse-goal-error' : ''}`}
              onChange={(e) => {
                setGoal(e.target.value);
                if (goalError) setGoalError('');
              }}
            />
            {goalError && (
              <p id="rehearse-goal-error" className="field__error">
                <Icon icon={CircleAlert} size={16} className="field__error-icon" />
                {goalError}
              </p>
            )}
          </div>
          <ul className="lesson-chat__notice">
            <li>
              <Icon icon={ShieldCheck} size={16} className="inline-icon" /> Your messages and this mistake are sent to
              Google&rsquo;s Gemini so it can play the part. Leave out real names and private details.
            </li>
            <li>Nothing is saved. Each rehearsal has up to {repliesLimit} replies, then you get feedback.</li>
          </ul>
          {errorNote}
          <div className="rehearse__start">
            <button type="submit" className="btn btn--primary" disabled={busy}>
              <Icon icon={Theater} size={18} /> {busy ? 'Starting…' : 'Start rehearsing'}
            </button>
            <Allowance status={status} />
          </div>
        </form>
      </>
    );
  }

  if (phase === 'feedback' && feedback) {
    return (
      <>
        {mistakeCard}
        <section className="rehearse__feedback" aria-labelledby="feedback-title">
          <h2 id="feedback-title" ref={resultRef} tabIndex={-1} className="section__title section__title--sm">
            How you went
          </h2>
          {feedback.wentWell.length > 0 && (
            <div className="rehearse__feedback-block">
              <h3>
                <IconBadge icon={ThumbsUp} tone="sage" size="sm" /> What worked
              </h3>
              <ul>
                {feedback.wentWell.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          {feedback.tryNext.length > 0 && (
            <div className="rehearse__feedback-block">
              <h3>
                <IconBadge icon={Lightbulb} tone="sun" size="sm" /> Try next time
              </h3>
              <ul>
                {feedback.tryNext.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          {feedback.strongerLine && (
            <div className="rehearse__line">
              <p className="rehearse__mistake-label">A strong way to open</p>
              <p>&ldquo;{feedback.strongerLine}&rdquo;</p>
            </div>
          )}
          {messages.length > 0 && (
            <div className="rehearse__transcript">
              <h3>
                <IconBadge icon={MessagesSquare} tone="lilac" size="sm" /> Your conversation
              </h3>
              <ol className="lesson-chat__log rehearse__transcript-log" aria-label={`Your conversation with ${them.toLowerCase()}`}>
                {messages.map((m, i) => (
                  <li key={i} className={`lesson-chat__msg lesson-chat__msg--${m.role}`}>
                    <span className="rehearse__speaker">
                      {m.role === 'user' ? 'You' : them}
                      <span className="sr-only">:</span>
                    </span>
                    {m.text}
                  </li>
                ))}
              </ol>
            </div>
          )}
          <div className="btn-row">
            <button type="button" className="btn btn--primary" onClick={again}>
              <Icon icon={RotateCcw} size={18} /> Rehearse again
            </button>
            <Link href={`/mistakes/${encodeURIComponent(mistake.id)}`} className="btn btn--ghost">
              Back to the mistake
            </Link>
          </div>
          <Allowance status={status} />
        </section>
      </>
    );
  }

  const canType = phase === 'chatting' && !outOfReplies;

  return (
    <>
      {mistakeCard}
      <section className="lesson-chat rehearse__chat" aria-labelledby="rehearse-chat-title">
        <div className="lesson-chat__header">
          <h2 id="rehearse-chat-title" className="lesson-chat__title">
            <Icon icon={MessagesSquare} size={20} className="inline-icon" /> Talking to {them.toLowerCase()}
          </h2>
          {phase === 'chatting' && (
            <span className="rehearse__count">
              {Math.max(0, repliesLimit - replies)} replies left
            </span>
          )}
        </div>

        {messages.length === 0 && (
          <p className="rehearse__hint">You go first. How would you open the conversation, or the email?</p>
        )}

        <ol ref={logRef} className="lesson-chat__log" role="log" aria-label={`Rehearsal with ${them.toLowerCase()}`}>
          {messages.map((m, i) => (
            <li key={i} className={`lesson-chat__msg lesson-chat__msg--${m.role}`}>
              <span className="sr-only">{m.role === 'user' ? 'You:' : `${them}:`} </span>
              {m.text}
            </li>
          ))}
          {busy && (
            <li className="lesson-chat__msg lesson-chat__msg--bot lesson-chat__typing">
              <span className="sr-only">{them} is typing…</span>
              <span aria-hidden="true" />
              <span aria-hidden="true" />
              <span aria-hidden="true" />
            </li>
          )}
        </ol>

        {errorNote}

        {canType && (
          <form className="lesson-chat__form" onSubmit={send} noValidate>
            <label htmlFor="rehearse-input" className="sr-only">
              What you say
            </label>
            <textarea
              id="rehearse-input"
              ref={inputRef}
              className="input input--textarea lesson-chat__input"
              rows={2}
              maxLength={MAX_REHEARSAL_MESSAGE}
              placeholder="Say it how you'd say it…"
              value={draft}
              aria-describedby="rehearse-input-hint"
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError('');
              }}
              onKeyDown={onKeyDown}
            />
            <button type="submit" className="btn btn--primary" disabled={busy}>
              <Icon icon={Send} size={18} /> Send
            </button>
            <p id="rehearse-input-hint" className="lesson-chat__hint">
              Enter to send, Shift + Enter for a new line.
            </p>
          </form>
        )}

        {phase === 'chatting' && (
          <div className="lesson-chat__offer">
            {outOfReplies && <p>That&rsquo;s the end of this rehearsal. Let&rsquo;s see how you went.</p>}
            <button
              type="button"
              className={`btn ${outOfReplies ? 'btn--primary' : 'btn--secondary'}`}
              onClick={finish}
              disabled={busy || replies === 0}
            >
              <Icon icon={Sparkles} size={18} /> Finish and get feedback
            </button>
          </div>
        )}

        {phase === 'support' && (
          <div className="lesson-chat__support">
            <h3 ref={resultRef} tabIndex={-1} className="sr-only">
              Rehearsal stopped
            </h3>
            <p>
              <Icon icon={Phone} size={18} className="inline-icon" /> Lifeline:{' '}
              <a href={`tel:${LIFELINE_PHONE.replace(/\s/g, '')}`}>{LIFELINE_PHONE}</a>, free, any time. In an
              emergency, call <a href="tel:000">000</a>.
            </p>
            <button type="button" className="btn btn--ghost" onClick={again}>
              Close the rehearsal
            </button>
          </div>
        )}
      </section>
    </>
  );
}
