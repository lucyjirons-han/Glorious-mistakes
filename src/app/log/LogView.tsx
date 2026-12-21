'use client';

import { CircleAlert, CircleHelp, Eye, Lightbulb, Link2, PartyPopper, Theater } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { LessonChat, type FormPrefill } from '@/components/LessonChat';
import { usePlan } from '@/components/PlusAction';
import { Icon, IconBadge } from '@/components/Icon';
import { mistakeHref } from '@/components/MistakeCard';
import { MistakeForm } from '@/components/MistakeForm';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { copyText } from '@/lib/clipboard';
import { CELEBRATIONS } from '@/lib/constants';
import { clearDraft, hasPending, savePending, takePending } from '@/lib/drafts';
import { isStyleId, QUIZ_STYLES, styleHref, type StyleId } from '@/lib/quiz';
import { useMistakes } from '@/lib/store';
import type { Mistake, MistakeInput } from '@/lib/types';

const CONFETTI_COLOURS = ['#C3B8E6', '#D0E8C6', '#B0D3D0', '#F6D5D8', '#F5C842'];

export function LogView() {
  const params = useSearchParams();
  const editId = params.get('edit');
  // Arriving from a quiz result (/log?style=fixer) shows that style's prompt above the form.
  const styleParam = params.get('style');
  const quizStyle = isStyleId(styleParam) ? styleParam : null;
  // Editing can start from the entry's own page; send people back there afterwards.
  const returnTo =
    editId && params.get('from') === 'entry' ? `/mistakes/${encodeURIComponent(editId)}` : '/mine';
  const router = useRouter();
  const toast = useToast();
  const auth = useAuth();
  const { ready, getMine, addMistake, updateMistake } = useMistakes();
  const [logged, setLogged] = useState<{ mistake: Mistake; message: string } | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [loginError, setLoginError] = useState('');
  // The lesson finder's latest suggestions, handed to the form.
  const [prefill, setPrefill] = useState<FormPrefill | null>(null);
  // An entry submitted before logging in, waiting to be saved now they're back.
  const [waiting, setWaiting] = useState(() => !editId && hasPending());
  const savedPending = useRef(false);

  // Back from logging in with an entry waiting: save it once everything has loaded.
  useEffect(() => {
    if (!waiting || !auth.user || !ready || savedPending.current) return;
    savedPending.current = true;
    const input = takePending();
    setWaiting(false);
    if (input) handleCreate(input);
    // handleCreate is recreated each render; this should run once, when the conditions are met.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, auth.user, ready]);

  if (editId) {
    if (!ready) return <div className="container page" aria-busy="true" />;
    const existing = getMine(editId);
    if (!existing) {
      return (
        <div className="container page page--narrow">
          <EmptyState
            icon={CircleHelp}
            title="We couldn't find that mistake"
            action={
              <Link href="/mine" className="btn btn--primary">
                Back to my mistakes
              </Link>
            }
          >
            <p>It may have been deleted, or it was saved on another device.</p>
          </EmptyState>
        </div>
      );
    }
    return (
      <div className="container page page--narrow">
        <header className="page-header">
          <p className="eyebrow">
            Editing
          </p>
          <h1 className="page-header__title">Polish your mistake</h1>
          <p className="page-header__lead">Hindsight is 20/20. Tweak away.</p>
        </header>
        <MistakeForm
          initial={existing}
          submitLabel="Save changes"
          onCancel={() => router.push(returnTo)}
          onSubmit={(input) => {
            updateMistake(existing.id, input);
            toast('Changes saved');
            router.push(returnTo);
          }}
        />
      </div>
    );
  }

  // New entries need a logged-in account (row level security insists on it too), but
  // visitors can write first: the form keeps a draft on this device, and submitting takes them
  // to Google, then back here, where the entry is saved (see ../../lib/drafts.ts). Without
  // Supabase there's no way to log in, so the device-storage fallback logs straight away.
  const needsLogin = auth.available && !auth.user;

  if (auth.available && !auth.ready) return <div className="container page" aria-busy="true" />;
  if (waiting && auth.user) return <div className="container page" aria-busy="true" />;

  function handleCreate(input: MistakeInput) {
    const mistake = addMistake(input);
    clearDraft();
    const message = CELEBRATIONS[Math.floor(Math.random() * CELEBRATIONS.length)];
    setLogged({ mistake, message });
  }

  const handleLoginAndSave = async (input: MistakeInput) => {
    savePending(input);
    setLoginError('');
    const problem = await auth.signInWithGoogle(quizStyle ? `/log?style=${quizStyle}` : '/log');
    if (problem) setLoginError(problem);
  };

  return (
    <div className="container page page--narrow">
      {logged ? (
        <Celebration
          mistake={logged.mistake}
          message={logged.message}
          onAnother={() => {
            setLogged(null);
            setPrefill(null);
            setFormKey((k) => k + 1);
          }}
        />
      ) : (
        <>
          <header className="page-header">
            <p className="eyebrow">
              New entry
            </p>
            <h1 className="page-header__title">Log a glorious mistake</h1>
            <p className="page-header__lead">
              Two questions, zero judgement. What happened, and what did you take from it?
            </p>
          </header>
          {quizStyle && <QuizLogPrompt style={quizStyle} />}
          <LessonChat
            onApply={(next) => {
              setPrefill(next);
              toast('Added to the form. Tweak away, then save when you’re ready.');
            }}
          />
          {loginError && (
            <p className="field__error" role="alert">
              <Icon icon={CircleAlert} size={16} className="field__error-icon" />
              {loginError} Your draft is still here.
            </p>
          )}
          <MistakeForm
            key={formKey}
            keepDraft
            submitLabel={needsLogin ? 'Log in and save' : 'Log my mistake'}
            submitNote={needsLogin ? 'Next: log in with Google, then it’s saved.' : undefined}
            onSubmit={needsLogin ? handleLoginAndSave : handleCreate}
            prefill={prefill}
          />
        </>
      )}
    </div>
  );
}

/** The prompt from a mistake style quiz result, shown above a new entry. */
function QuizLogPrompt({ style: id }: { style: StyleId }) {
  const style = QUIZ_STYLES[id];
  return (
    <aside className="quiz-log-prompt" aria-labelledby="quiz-log-prompt-title">
      <IconBadge icon={style.icon} tone={style.tone} size="lg" />
      <div>
        <p id="quiz-log-prompt-title" className="quiz-log-prompt__title">
          A prompt for <Link href={styleHref(id)}>{style.name}</Link>
        </p>
        <p>{style.logPrompt}</p>
      </div>
    </aside>
  );
}

function Celebration({
  mistake,
  message,
  onAnother,
}: {
  mistake: Mistake;
  message: string;
  onAnother: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const toast = useToast();
  const { user } = useAuth();
  const plan = usePlan();
  useEffect(() => {
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  const isPublic = mistake.visibility === 'public';

  return (
    <section className="celebration" aria-labelledby="celebration-title">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <span
            key={i}
            style={{
              left: `${(i * 37) % 100}%`,
              background: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
              animationDelay: `${(i % 8) * 0.12}s`,
              transform: `rotate(${i * 29}deg)`,
            }}
          />
        ))}
      </div>
      <IconBadge icon={PartyPopper} tone="sun" size="xl" className="celebration__icon" />
      <h1 id="celebration-title" ref={headingRef} tabIndex={-1} className="celebration__title">
        {message}
      </h1>
      <p className="celebration__text">
        {isPublic
          ? 'It’s live on the public feed. Watch the “been there”s roll in.'
          : 'Saved privately, just for you. Future you says thanks.'}
      </p>
      <blockquote className="celebration__lesson">
        <Icon icon={Lightbulb} size={18} className="inline-icon" /> {mistake.lesson}
      </blockquote>
      <div className="btn-row btn-row--center">
        <Link href={mistakeHref(mistake.id)} className="btn btn--primary">
          <Icon icon={Eye} size={18} /> See your entry
        </Link>
        {isPublic && (
          <button
            type="button"
            className="btn btn--secondary"
            onClick={async () => {
              await copyText(`${window.location.origin}${mistakeHref(mistake.id)}`);
              toast('Link copied! Go spread the joy.');
            }}
          >
            <Icon icon={Link2} size={18} /> Copy link
          </button>
        )}
        <button type="button" className="btn btn--ghost" onClick={onAnother}>
          Log another
        </button>
        <Link href="/mine" className="btn btn--ghost">
          My mistakes
        </Link>
      </div>
      {user && plan && (
        <aside className="celebration__rehearse" aria-labelledby="celebration-rehearse-title">
          <IconBadge icon={Theater} tone="lilac" size="lg" />
          <div>
            <h2 id="celebration-rehearse-title" className="celebration__rehearse-title">
              Got an awkward conversation to have about it?
            </h2>
            <p>
              {plan === 'plus'
                ? 'Practise it first, with an AI playing your boss, client or colleague.'
                : 'With Plus, you can practise it first, with an AI playing your boss, client or colleague.'}
            </p>
          </div>
          {plan === 'plus' ? (
            <Link href={`/rehearse?mistake=${encodeURIComponent(mistake.id)}`} className="btn btn--secondary">
              Rehearse it
            </Link>
          ) : (
            <Link href="/pricing" className="btn btn--secondary">
              See Plus
            </Link>
          )}
        </aside>
      )}
    </section>
  );
}
