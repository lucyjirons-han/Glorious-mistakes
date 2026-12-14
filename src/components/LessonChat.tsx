'use client';

import { CircleAlert, Lightbulb, MessageCircleHeart, Phone, RotateCcw, Send, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Icon, IconBadge } from './Icon';
import { getCategory, LIMITS } from '@/lib/constants';
import {
  LIFELINE_PHONE,
  MAX_MESSAGE_LENGTH,
  MAX_USER_MESSAGES,
  OPENING_QUESTION,
  type ChatMessage,
  type ChatMode,
  type ChatReply,
  type LessonSuggestion,
} from '@/lib/lesson-chat';
import { loginHref } from '@/lib/login';
import { accountHeaders } from '@/lib/supabase';
import type { MistakeInput } from '@/lib/types';

/** Changes the chat makes to the form, and the field to land on afterwards. */
export interface FormPrefill {
  apply: (values: MistakeInput) => MistakeInput;
  focus: 'title' | 'lesson';
}

type Phase = 'closed' | 'notice' | 'chatting' | 'offer' | 'done' | 'support' | 'out-of-time';

const SKIP_REPLY = 'No worries at all. Your suggestions are ready to pop into the form. Nice work today!';

/**
 * "Find the lesson": a short chat on /log that asks three questions and suggests a title,
 * category and lesson (plus an optional small thing to try). It only fills in the form;
 * nothing is saved or posted until the person submits it. Replies come from
 * /api/lesson-chat (Gemini).
 */
export function LessonChat({ onApply }: { onApply: (prefill: FormPrefill) => void }) {
  const [phase, setPhase] = useState<Phase>('closed');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** True when a guest has reached their daily limit, so logging in would help. */
  const [offerLogin, setOfferLogin] = useState(false);
  const [suggestion, setSuggestion] = useState<LessonSuggestion | null>(null);
  const [nextStep, setNextStep] = useState('');
  // Whether the suggestions are already in the form (so the small step can be added on its own).
  const [added, setAdded] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLOListElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const noticeRef = useRef<HTMLHeadingElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const userCount = messages.filter((m) => m.role === 'user').length;

  // Keep the newest message in view inside the chat box.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, busy]);

  // Land somewhere sensible whenever the chat changes shape.
  useEffect(() => {
    if (phase === 'notice') noticeRef.current?.focus();
    if (phase === 'chatting') inputRef.current?.focus({ preventScroll: true });
    if (phase === 'offer' || phase === 'done') resultRef.current?.focus();
  }, [phase]);

  const reset = () => {
    setMessages([]);
    setDraft('');
    setError('');
    setSuggestion(null);
    setNextStep('');
    setAdded(false);
    setBusy(false);
  };

  const start = () => {
    reset();
    setMessages([{ role: 'bot', text: OPENING_QUESTION }]);
    setPhase('chatting');
  };

  const close = () => {
    reset();
    setPhase('closed');
    // The panel shrinks back to its button; keep focus there.
    window.setTimeout(() => startRef.current?.focus(), 0);
  };

  async function ask(chat: ChatMessage[], mode: ChatMode) {
    setBusy(true);
    setError('');
    setOfferLogin(false);
    try {
      const res = await fetch('/api/lesson-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await accountHeaders()) },
        body: JSON.stringify({ messages: chat, mode }),
      });
      const data = (await res.json().catch(() => null)) as (ChatReply & { error?: string; limit?: string }) | null;
      if (!res.ok || !data?.reply) {
        setOfferLogin(data?.limit === 'guest');
        throw new Error(data?.error || 'Something went wrong. Please try again.');
      }
      setMessages([...chat, { role: 'bot', text: data.reply }]);
      if (data.stage === 'support') {
        setPhase('support');
      } else if (data.stage === 'suggest' && data.suggestion) {
        setSuggestion(data.suggestion);
        setPhase('offer');
      } else if (data.stage === 'next-step' && data.nextStep) {
        setNextStep(data.nextStep);
        setPhase('done');
      } else if (chat.filter((m) => m.role === 'user').length >= MAX_USER_MESSAGES - 1) {
        setPhase('out-of-time');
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
    if (!text || busy) {
      if (!text) {
        setOfferLogin(false);
        setError('Type a few words first. Even “I dunno” is a start.');
        inputRef.current?.focus();
      }
      return;
    }
    const chat: ChatMessage[] = [...messages, { role: 'user', text }];
    setMessages(chat);
    setDraft('');
    const ok = await ask(chat, 'chat');
    if (!ok) {
      // Put their words back so they can try again without retyping.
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

  const wantNextStep = async () => {
    const chat: ChatMessage[] = [...messages, { role: 'user', text: 'Yes please, one small thing to try.' }];
    setMessages(chat);
    const ok = await ask(chat, 'next-step');
    if (!ok) setMessages(messages);
  };

  const skipNextStep = () => {
    setMessages([...messages, { role: 'user', text: 'I’ll skip that, thanks.' }, { role: 'bot', text: SKIP_REPLY }]);
    setPhase('done');
  };

  /** The person's first answer, as a starting point for the story if they haven't written one. */
  const story = messages.find((m) => m.role === 'user')?.text ?? '';

  const addSuggestions = () => {
    if (!suggestion) return;
    const lesson = nextStep ? withNextStep(suggestion.lesson, nextStep) : suggestion.lesson;
    setAdded(true);
    onApply({
      focus: 'title',
      apply: (v) => ({
        ...v,
        title: suggestion.title,
        category: suggestion.category,
        lesson,
        whatHappened: v.whatHappened.trim() ? v.whatHappened : story.slice(0, LIMITS.whatHappened),
      }),
    });
  };

  const addNextStepOnly = () => {
    onApply({ focus: 'lesson', apply: (v) => ({ ...v, lesson: withNextStep(v.lesson, nextStep) }) });
  };

  if (phase === 'closed') {
    return (
      <aside className="lesson-chat lesson-chat--closed" aria-labelledby="lesson-chat-title">
        <IconBadge icon={MessageCircleHeart} tone="lilac" size="lg" />
        <div className="lesson-chat__intro">
          <h2 id="lesson-chat-title" className="lesson-chat__title">
            Not sure what the lesson is?
          </h2>
          <p>
            Have a quick chat with the lesson finder. Three questions, then it suggests a headline,
            category and lesson for you to tweak.
          </p>
        </div>
        <button ref={startRef} type="button" className="btn btn--secondary" onClick={() => setPhase('notice')}>
          <Icon icon={Sparkles} size={18} /> Help me find the lesson
        </button>
      </aside>
    );
  }

  if (phase === 'notice') {
    return (
      <section className="lesson-chat" aria-labelledby="lesson-chat-notice">
        <h2 id="lesson-chat-notice" ref={noticeRef} tabIndex={-1} className="lesson-chat__title">
          <Icon icon={ShieldCheck} size={20} className="inline-icon" /> Before we start
        </h2>
        <ul className="lesson-chat__notice">
          <li>
            Your messages are sent to an AI service (Google&rsquo;s Gemini) so it can reply. Please
            leave out names and private details, yours or anyone else&rsquo;s.
          </li>
          <li>Nothing is saved or posted. The suggestions just go into the form, and you decide what to keep.</li>
          <li>It&rsquo;s a friendly helper, not a counsellor, and it can get things wrong.</li>
        </ul>
        <div className="btn-row">
          <button type="button" className="btn btn--primary" onClick={start}>
            Start the chat
          </button>
          <button type="button" className="btn btn--ghost" onClick={close}>
            Not now
          </button>
        </div>
      </section>
    );
  }

  const canType = phase === 'chatting';
  // Shown beside whatever was just tried (the answer box or the small-step buttons), so it's in view.
  const errorNote = error ? (
    <p className="field__error" role="alert">
      <Icon icon={CircleAlert} size={16} className="field__error-icon" />
      <span>
        {error}
        {offerLogin && (
          <>
            {' '}
            <Link href={loginHref('/log')}>Log in</Link>
          </>
        )}
      </span>
    </p>
  ) : null;

  return (
    <section className="lesson-chat" aria-labelledby="lesson-chat-heading">
      <div className="lesson-chat__header">
        <h2 id="lesson-chat-heading" className="lesson-chat__title">
          <Icon icon={MessageCircleHeart} size={20} className="inline-icon" /> Lesson finder
        </h2>
        <button type="button" className="lesson-chat__close" onClick={close}>
          Close<span className="sr-only"> the lesson finder</span>
        </button>
      </div>

      <ol ref={logRef} className="lesson-chat__log" role="log" aria-label="Chat with the lesson finder">
        {messages.map((m, i) => (
          <li key={i} className={`lesson-chat__msg lesson-chat__msg--${m.role}`}>
            <span className="sr-only">{m.role === 'user' ? 'You:' : 'Lesson finder:'} </span>
            {m.text}
          </li>
        ))}
        {busy && (
          <li className="lesson-chat__msg lesson-chat__msg--bot lesson-chat__typing">
            <span className="sr-only">Lesson finder is typing…</span>
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </li>
        )}
      </ol>

      {canType && errorNote}

      {canType && (
        <form className="lesson-chat__form" onSubmit={send} noValidate>
          <label htmlFor="lesson-chat-input" className="sr-only">
            Your answer
          </label>
          <textarea
            id="lesson-chat-input"
            ref={inputRef}
            className="input input--textarea lesson-chat__input"
            rows={2}
            maxLength={MAX_MESSAGE_LENGTH}
            placeholder="Type your answer…"
            value={draft}
            aria-describedby="lesson-chat-hint"
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError('');
            }}
            onKeyDown={onKeyDown}
          />
          <button type="submit" className="btn btn--primary" disabled={busy}>
            <Icon icon={Send} size={18} /> Send
          </button>
          <p id="lesson-chat-hint" className="lesson-chat__hint">
            Enter to send, Shift + Enter for a new line. No names or private details, please.
          </p>
        </form>
      )}

      {suggestion && (phase === 'offer' || phase === 'done') && (
        <div className="lesson-chat__result">
          <h3 ref={resultRef} tabIndex={-1} className="lesson-chat__result-title">
            <Icon icon={Lightbulb} size={18} className="inline-icon" /> Suggestions for your entry
          </h3>
          <dl className="lesson-chat__suggestion">
            <dt>Headline</dt>
            <dd>{suggestion.title}</dd>
            <dt>Category</dt>
            <dd>{getCategory(suggestion.category).label}</dd>
            <dt>Lesson</dt>
            <dd>{suggestion.lesson}</dd>
            {nextStep && (
              <>
                <dt>Small thing to try</dt>
                <dd>{nextStep}</dd>
              </>
            )}
          </dl>
          <div className="btn-row">
            <button type="button" className="btn btn--primary" onClick={addSuggestions}>
              Add {nextStep ? 'all of this' : 'these'} to the form
            </button>
            {nextStep && added && (
              <button type="button" className="btn btn--ghost" onClick={addNextStepOnly}>
                Add just the small thing to my lesson
              </button>
            )}
          </div>
          {phase === 'offer' && (
            <div className="lesson-chat__offer">
              <p>Want one small thing to try next time? Totally optional.</p>
              <div className="btn-row">
                <button type="button" className="btn btn--secondary" onClick={wantNextStep} disabled={busy}>
                  {busy ? 'Finding one…' : 'Yes please'}
                </button>
                <button type="button" className="btn btn--ghost" onClick={skipNextStep} disabled={busy}>
                  Skip
                </button>
              </div>
              {errorNote}
            </div>
          )}
          <p className="lesson-chat__hint">You can change anything in the form before you save it.</p>
        </div>
      )}

      {phase === 'support' && (
        <div className="lesson-chat__support">
          <p>
            <Icon icon={Phone} size={18} className="inline-icon" /> Lifeline:{' '}
            <a href={`tel:${LIFELINE_PHONE.replace(/\s/g, '')}`}>{LIFELINE_PHONE}</a>, free, any time.
            In an emergency, call <a href="tel:000">000</a>.
          </p>
          <button type="button" className="btn btn--ghost" onClick={close}>
            Close the chat
          </button>
        </div>
      )}

      {phase === 'out-of-time' && (
        <div className="lesson-chat__offer">
          <p>That&rsquo;s our chat time up. You can fill in the form yourself, or start again.</p>
          <button type="button" className="btn btn--secondary" onClick={start}>
            <Icon icon={RotateCcw} size={18} /> Start again
          </button>
        </div>
      )}

      {phase === 'done' && (
        <button type="button" className="lesson-chat__restart" onClick={start}>
          <Icon icon={RotateCcw} size={16} className="inline-icon" /> Start a new chat
        </button>
      )}
    </section>
  );
}

/** Adds the small thing to try to the end of a lesson, keeping within the lesson's limit. */
function withNextStep(lesson: string, step: string): string {
  const base = lesson.trim();
  const combined = `${base}${base ? ' ' : ''}Small thing to try: ${step}`;
  return combined.slice(0, LIMITS.lesson);
}
