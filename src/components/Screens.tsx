import type { ReactNode } from 'react';
import { improveAnswer } from '../lib/summary';
import { LANGUAGES } from '../lib/survey';
import type { Answer, GeneratedReport, Mode, SurveyLength, Template } from '../lib/types';

type UIText = {
  startSurvey: string;
  startSurveyDesc: string;
  talkToAi: string;
  talkToAiDesc: string;
  quick: string;
  full: string;
  next: string;
  skip: string;
  simpler: string;
  back: string;
  review: string;
  generate: string;
  edit: string;
  download: string;
  print: string;
  regenerate: string;
  startOver: string;
  deleteData: string;
  listening: string;
  tapToSpeak: string;
  stop: string;
  transcript: string;
  useAnswer: string;
  privacyNote: string;
  questionOf: (i: number, total: number) => string;
  remaining: (n: number) => string;
  welcomeTitle: string;
  welcomeSub: string;
  chooseMode: string;
  voiceUnsupported: string;
  profileTitle: string;
  reviewTitle: string;
  reviewSub: string;
};

interface QLike { id: string; text: string; simpler: string; placeholder: string; optional?: boolean; }

export function HeaderBar({ step, onHome, onDelete, hasData, t }: { step: string; onHome: () => void; onDelete: () => void; hasData: boolean; t: UIText }) {
  return (
    <header className="border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <button onClick={onHome} className="flex items-center gap-3 rounded-lg text-left" aria-label="Go to home">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-brand-ink font-semibold text-lg" aria-hidden="true">S</div>
          <div>
            <div className="text-base font-semibold tracking-tight text-ink">SelfScope <span className="text-brand">AI</span></div>
            <div className="text-xs text-ink-subtle">Personal survey & profile generator</div>
          </div>
        </button>
        <div className="flex items-center gap-2">
          {hasData && step !== 'home' && (
            <button onClick={onDelete} className="rounded-lg px-3 py-2 text-sm text-ink-muted hover:bg-danger-soft hover:text-danger transition-colors">
              {t.deleteData}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function HomeScreen({
  t, language, setLanguage, length, setLength, onStart, speechSupported,
}: {
  t: UIText; language: string; setLanguage: (l: string) => void;
  length: SurveyLength; setLength: (l: SurveyLength) => void;
  onStart: (mode: Mode) => void; speechSupported: boolean;
}) {
  return (
    <div className="animate-rise">
      <div className="mx-auto max-w-3xl py-8 sm:py-14 text-center">
        <p className="inline-flex items-center rounded-full bg-brand-soft px-3 py-1 text-sm font-medium text-brand mb-5">
          A friendly AI interview, just for you
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl leading-tight tracking-tight text-ink mb-4">
          {t.welcomeTitle}
        </h1>
        <p className="text-lg text-ink-muted max-w-2xl mx-auto mb-8">
          {t.welcomeSub}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mb-8">
          <label className="text-sm text-ink-muted">
            <span className="sr-only">Language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink shadow-sm focus:border-brand"
              aria-label="Language"
            >
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>
          <div className="inline-flex rounded-lg border border-line bg-surface p-1 shadow-sm" role="radiogroup" aria-label="Survey length">
            <button
              role="radio"
              aria-checked={length === 'quick'}
              onClick={() => setLength('quick')}
              className={`rounded-md px-3 py-2 text-sm transition-colors ${length === 'quick' ? 'bg-brand-soft text-brand font-medium' : 'text-ink-muted hover:text-ink'}`}
            >
              {t.quick}
            </button>
            <button
              role="radio"
              aria-checked={length === 'full'}
              onClick={() => setLength('full')}
              className={`rounded-md px-3 py-2 text-sm transition-colors ${length === 'full' ? 'bg-brand-soft text-brand font-medium' : 'text-ink-muted hover:text-ink'}`}
            >
              {t.full}
            </button>
          </div>
        </div>

        <p className="text-sm font-medium text-ink-muted mb-5">{t.chooseMode}</p>

        <div className="grid gap-4 sm:grid-cols-2 max-w-3xl mx-auto text-left">
          <button
            onClick={() => onStart('text')}
            className="group rounded-2xl border border-line bg-surface p-6 shadow-sm hover:shadow-md hover:border-line-strong transition-all text-left"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand mb-4">
              <IconKeyboard />
            </div>
            <h2 className="text-xl font-semibold text-ink mb-2 group-hover:text-brand transition-colors">{t.startSurvey}</h2>
            <p className="text-ink-muted text-sm leading-relaxed">{t.startSurveyDesc}</p>
            <div className="mt-5 inline-flex items-center text-sm font-medium text-brand">
              Start typing <span className="ml-2" aria-hidden="true">â†’</span>
            </div>
          </button>

          <button
            onClick={() => onStart('voice')}
            className="group rounded-2xl border border-line bg-surface p-6 shadow-sm hover:shadow-md hover:border-line-strong transition-all text-left"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f3eee6] text-[#8a5a1f] mb-4">
              <IconMic />
            </div>
            <h2 className="text-xl font-semibold text-ink mb-2 group-hover:text-brand transition-colors">{t.talkToAi}</h2>
            <p className="text-ink-muted text-sm leading-relaxed">{t.talkToAiDesc}</p>
            {!speechSupported && (
              <p className="mt-3 text-xs text-ink-subtle">Voice works best in Chrome/Edge. Text fallback is always available.</p>
            )}
            <div className="mt-5 inline-flex items-center text-sm font-medium text-brand">
              Start talking <span className="ml-2" aria-hidden="true">â†’</span>
            </div>
          </button>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-3 text-left max-w-3xl mx-auto">
          <Feature icon="âœ¨" title="Adaptive" desc="The AI asks a follow-up only when it helps." />
          <Feature icon="ðŸ”’" title="Private" desc="Your answers stay on this device. No recordings stored." />
          <Feature icon="ðŸ“„" title="PDF ready" desc="Get a clean, professional survey sheet to download." />
        </div>
      </div>
    </div>
  );
}

function Feature({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface/70 p-4">
      <div className="text-lg mb-2" aria-hidden="true">{icon}</div>
      <div className="font-medium text-ink text-sm">{title}</div>
      <div className="text-sm text-ink-muted mt-1">{desc}</div>
    </div>
  );
}

export function InterviewScreen({
  t, mode, question, questionNumber, total, isFollowUp, draft, setDraft, useSimpler, setUseSimpler,
  onNext, onSkip, onBack, canProceed, isListening, transcript, setTranscript, onStartListening, onStopListening,
  voiceError, speechSupported, ttsSupported, onSpeakQuestion,
}: {
  t: UIText; mode: Mode; language: string; question: QLike; questionNumber: number; total: number; isFollowUp: boolean;
  draft: string; setDraft: (v: string) => void; useSimpler: boolean; setUseSimpler: (v: boolean) => void;
  onNext: () => void; onSkip: () => void; onBack: () => void; canProceed: boolean;
  isListening: boolean; transcript: string; setTranscript: (v: string) => void;
  onStartListening: () => void; onStopListening: () => void; voiceError: string | null;
  speechSupported: boolean; ttsSupported: boolean; onSpeakQuestion: () => void;
}) {
  const progressPct = total === 0 ? 0 : Math.round((questionNumber / total) * 100);
  const shownText = useSimpler ? question.simpler : question.text;
  const remaining = Math.max(0, total - questionNumber);

  return (
    <div className="mx-auto max-w-3xl animate-rise">
      <div className="mb-6">
        <div className="flex items-center justify-between gap-4 mb-2 text-sm text-ink-muted">
          <span>{isFollowUp ? 'A quick follow-up' : t.questionOf(questionNumber, total)}</span>
          <span>{t.remaining(remaining)}</span>
        </div>
        <div className="h-2 w-full rounded-full bg-[#e7ecea] overflow-hidden" aria-hidden="true">
          <div className="h-full rounded-full bg-brand transition-all duration-300" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-sm">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-start gap-4">
            <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
              <IconSpark />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-brand mb-2">SelfScope AI</p>
              <h2 className="text-2xl sm:text-3xl font-serif leading-snug text-ink">{shownText}</h2>
            </div>
          </div>
          {mode === 'voice' && ttsSupported && (
            <button
              onClick={onSpeakQuestion}
              className="shrink-0 rounded-lg border border-line px-3 py-2 text-sm text-ink-muted hover:bg-surface-2"
              aria-label="Read question aloud"
              title="Read question aloud"
            >
              ðŸ”Š
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 mb-5">
          <button
            onClick={() => setUseSimpler(!useSimpler)}
            className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-muted hover:bg-surface-2"
          >
            {useSimpler ? 'Show original question' : t.simpler}
          </button>
          {isFollowUp && <span className="rounded-full bg-[#f6f1e8] px-3 py-1.5 text-xs text-[#7a5a21]">Optional follow-up Â· keeps it short</span>}
        </div>

        {mode === 'voice' && (
          <div className="mb-5 rounded-xl border border-line bg-bg-accent/50 p-4">
            <div className="flex flex-wrap items-center gap-3 mb-3">
              <button
                onClick={isListening ? onStopListening : onStartListening}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                  isListening
                    ? 'bg-[#d9534f] text-white animate-pulse-ring'
                    : 'bg-brand text-brand-ink hover:bg-brand-hover'
                }`}
                aria-pressed={isListening}
                aria-label={isListening ? t.stop : t.tapToSpeak}
              >
                <IconMic />
                {isListening ? t.stop : t.tapToSpeak}
              </button>
              <span className={`text-sm ${isListening ? 'text-[#c44a3a] font-medium' : 'text-ink-subtle'}`}>
                {isListening ? `â— ${t.listening}` : (speechSupported ? 'Microphone is off. Press to start.' : t.voiceUnsupported)}
              </span>
            </div>

            {voiceError && <p className="text-sm text-danger mb-3" role="alert">{voiceError}</p>}

            <label className="block">
              <span className="block text-sm font-medium text-ink mb-1.5">{t.transcript} <span className="font-normal text-ink-subtle">(you can edit this)</span></span>
              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Your spoken answer will appear here..."
                rows={4}
                className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-ink placeholder:text-ink-subtle/70 resize-y min-h-[110px] focus:border-brand"
              />
            </label>
            <p className="mt-2 text-xs text-ink-subtle">Tip: you can also type your answer below. We only use the transcript you confirm.</p>
          </div>
        )}

        <label className="block">
          <span className="block text-sm font-medium text-ink mb-1.5">
            {mode === 'voice' ? 'Your answer (type or use the transcript above)' : 'Your answer'}
          </span>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={question.placeholder}
            rows={mode === 'voice' ? 3 : 5}
            className="w-full rounded-xl border border-line bg-white px-4 py-3 text-ink placeholder:text-ink-subtle/70 resize-y min-h-[120px] focus:border-brand"
          />
        </label>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button onClick={onBack} className="rounded-lg px-4 py-2.5 text-sm text-ink-muted hover:bg-surface-2 border border-transparent hover:border-line">
            â† {t.back}
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={onSkip} className="rounded-lg px-4 py-2.5 text-sm text-ink-muted hover:bg-surface-2">
              {t.skip}
            </button>
            <button
              onClick={onNext}
              disabled={!canProceed && question.id !== 'extra'}
              className="rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink hover:bg-brand-hover disabled:opacity-45 disabled:hover:bg-brand transition-colors"
            >
              {(question.id === 'extra' && !(draft.trim() || transcript.trim())) ? 'Finish' : t.next} â†’
            </button>
          </div>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-ink-subtle">{t.privacyNote}</p>
    </div>
  );
}

export function ReviewScreen({
  t, answers, onChange, onBack, onGenerate,
}: {
  t: UIText; answers: Answer[]; onChange: (id: string, value: string) => void; onBack: () => void; onGenerate: () => void;
}) {
  return (
    <div className="mx-auto max-w-3xl animate-rise">
      <div className="mb-6">
        <p className="text-sm font-medium text-brand mb-2">Almost there</p>
        <h1 className="font-serif text-3xl sm:text-4xl text-ink mb-2">{t.reviewTitle}</h1>
        <p className="text-ink-muted">{t.reviewSub}</p>
      </div>

      <div className="space-y-4">
        {answers.map((a, i) => (
          <div key={a.questionId + '-' + i} className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-ink-subtle mb-1">Question {i + 1}</p>
                <h3 className="text-base font-medium text-ink">{a.question}</h3>
              </div>
              {a.skipped && <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs text-ink-subtle">Skipped</span>}
            </div>
            <textarea
              value={a.answer}
              onChange={(e) => onChange(a.questionId, e.target.value)}
              placeholder="Add your answer..."
              rows={a.answer.length > 120 ? 4 : 2}
              className="w-full rounded-xl border border-line bg-bg px-4 py-3 text-ink placeholder:text-ink-subtle/70 resize-y min-h-[72px] focus:border-brand"
              aria-label={`Answer for: ${a.question}`}
            />
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange(a.questionId, improveAnswer(a.answer))}
                className="text-xs text-brand hover:underline"
                disabled={!a.answer.trim()}
              >
                Tidy answer
              </button>
              <span className="text-xs text-ink-subtle">Â· cleans spacing without changing meaning</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <button onClick={onBack} className="rounded-lg px-4 py-2.5 text-sm text-ink-muted hover:bg-surface-2 border border-line">
          â† {t.back}
        </button>
        <button onClick={onGenerate} className="rounded-xl bg-brand px-6 py-3 text-sm font-medium text-brand-ink hover:bg-brand-hover transition-colors">
          {t.generate} â†’
        </button>
      </div>
    </div>
  );
}

export function ReportScreen({
  t, report, template, setTemplate, profileVoice, setProfileVoice, onRegenerate, onDownload, onBack, onStartOver,
}: {
  t: UIText; report: GeneratedReport; template: Template; setTemplate: (v: Template) => void;
  profileVoice: 'first' | 'third'; setProfileVoice: (v: 'first' | 'third') => void;
  onRegenerate: () => void; onDownload: () => void; onBack: () => void; onStartOver: () => void;
}) {
  const profileText = profileVoice === 'first' ? report.profileFirstPerson : report.profileThirdPerson;

  return (
    <div className="animate-rise">
      <div className="no-print mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-brand mb-2">Your survey is ready</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-ink mb-2">{t.profileTitle}</h1>
          <p className="text-ink-muted">Preview your sheet below. You can switch templates, regenerate, or go back to edit.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={onBack} className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm text-ink-muted hover:bg-surface-2">{t.edit}</button>
          <button onClick={onRegenerate} className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm text-ink-muted hover:bg-surface-2">{t.regenerate}</button>
          <button onClick={onDownload} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink hover:bg-brand-hover">{t.download}</button>
        </div>
      </div>

      <div className="no-print mb-5 flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface p-4">
        <div>
          <span className="block text-xs font-medium text-ink-subtle mb-2 uppercase tracking-wider">Template</span>
          <div className="flex flex-wrap gap-2">
            {(['minimal', 'professional', 'colorful'] as Template[]).map((tpl) => (
              <button
                key={tpl}
                onClick={() => setTemplate(tpl)}
                className={`rounded-lg px-3 py-2 text-sm capitalize border transition-colors ${template === tpl ? 'bg-brand-soft border-brand/30 text-brand font-medium' : 'border-line text-ink-muted hover:bg-surface-2'}`}
                aria-pressed={template === tpl}
              >
                {tpl}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="block text-xs font-medium text-ink-subtle mb-2 uppercase tracking-wider">Profile voice</span>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setProfileVoice('first')} className={`rounded-lg px-3 py-2 text-sm border ${profileVoice === 'first' ? 'bg-brand-soft border-brand/30 text-brand font-medium' : 'border-line text-ink-muted hover:bg-surface-2'}`} aria-pressed={profileVoice === 'first'}>First person</button>
            <button onClick={() => setProfileVoice('third')} className={`rounded-lg px-3 py-2 text-sm border ${profileVoice === 'third' ? 'bg-brand-soft border-brand/30 text-brand font-medium' : 'border-line text-ink-muted hover:bg-surface-2'}`} aria-pressed={profileVoice === 'third'}>Third person</button>
          </div>
        </div>
        <div className="ml-auto text-sm text-ink-subtle">
          <button onClick={onDownload} className="underline hover:text-ink">{t.print}</button>
          <span className="mx-2">Â·</span>
          <button onClick={onStartOver} className="underline hover:text-ink">{t.startOver}</button>
        </div>
      </div>

      {/* The printable report */}
      <div className={`report-page mx-auto max-w-4xl rounded-2xl border shadow-sm overflow-hidden ${templateStyles(template).page}`}>
        <div className={`px-8 py-10 sm:px-10 ${templateStyles(template).hero}`}>
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className={`text-sm font-medium uppercase tracking-[0.18em] mb-3 ${templateStyles(template).eyebrow}`}>Personal Survey Sheet</p>
              <h2 className={`font-serif text-3xl sm:text-4xl leading-tight mb-3 ${templateStyles(template).heroTitle}`}>{report.name}</h2>
              <p className={`max-w-2xl ${templateStyles(template).heroSub}`}>{report.intro}</p>
            </div>
            <div className={`rounded-xl px-4 py-3 text-sm ${templateStyles(template).dateBadge}`}>
              <div className="font-medium">Date</div>
              <div>{report.date}</div>
            </div>
          </div>
        </div>

        <div className="px-8 py-8 sm:px-10 space-y-8 bg-white">
          <ReportSection title="Personal Profile" template={template}>
            <p className="text-ink leading-relaxed">{profileText}</p>
          </ReportSection>

          <ReportSection title="Summary" template={template}>
            <p className="text-ink-muted leading-relaxed">{report.summary}</p>
          </ReportSection>

          <div className="grid gap-6 sm:grid-cols-2">
            <ReportSection title="Interests & Hobbies" template={template}>
              <TagList items={report.interests} empty="No interests shared." template={template} />
            </ReportSection>
            <ReportSection title="Strengths" template={template}>
              <TagList items={report.strengths} empty="No strengths shared." template={template} />
            </ReportSection>
            <ReportSection title="Goals" template={template}>
              <TagList items={report.goals} empty="No goals shared." template={template} />
            </ReportSection>
            <ReportSection title="Motivations" template={template}>
              <TagList items={report.motivations} empty="No motivations shared." template={template} />
            </ReportSection>
            <ReportSection title="Skills to Develop" template={template}>
              <TagList items={report.skills} empty="No skills shared." template={template} />
            </ReportSection>
            <ReportSection title="Areas to Improve" template={template}>
              <TagList items={report.improvements} empty="No improvement areas shared." template={template} />
            </ReportSection>
          </div>

          {report.unique && (
            <ReportSection title="What Makes You Unique" template={template}>
              <p className="text-ink-muted leading-relaxed">{report.unique}</p>
            </ReportSection>
          )}

          {report.additional && (
            <ReportSection title="Additional Notes" template={template}>
              <p className="text-ink-muted leading-relaxed">{report.additional}</p>
            </ReportSection>
          )}

          <div className="report-section border-t border-line pt-6">
            <h3 className={`text-sm font-semibold uppercase tracking-wider mb-4 ${templateStyles(template).sectionTitle}`}>Survey Responses</h3>
            <div className="space-y-4">
              {report.answers.map((a, i) => (
                <div key={a.questionId + '-' + i} className="grid gap-1 sm:grid-cols-[minmax(0,220px)_1fr] sm:gap-4">
                  <p className="text-sm font-medium text-ink">{a.question}</p>
                  <p className="text-sm text-ink-muted">{a.skipped || !a.answer ? <span className="italic text-ink-subtle">Skipped</span> : a.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={`px-8 py-5 sm:px-10 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${templateStyles(template).footer}`}>
          <span>SelfScope AI Â· Personal Survey Sheet</span>
          <span>Generated on {report.date}</span>
        </div>
      </div>

      <p className="no-print mt-4 text-center text-sm text-ink-subtle">
        Tip: when the print dialog opens, choose <span className="font-medium text-ink-muted">â€œSave as PDFâ€</span> to download your survey sheet.
      </p>
    </div>
  );
}

function ReportSection({ title, children, template }: { title: string; children: ReactNode; template: Template }) {
  return (
    <section className="report-section">
      <h3 className={`text-sm font-semibold uppercase tracking-wider mb-3 ${templateStyles(template).sectionTitle}`}>{title}</h3>
      {children}
    </section>
  );
}

function TagList({ items, empty, template }: { items: string[]; empty: string; template: Template }) {
  if (items.length === 0) return <p className="text-sm text-ink-subtle italic">{empty}</p>;
  const style = template === 'colorful'
    ? 'bg-[#f0f7f4] text-[#1f6a58] border-[#d6e9e2]'
    : template === 'minimal'
      ? 'bg-white text-ink-muted border-line'
      : 'bg-[#f6f8f7] text-ink-muted border-line';
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, i) => (
        <span key={i} className={`inline-flex rounded-full border px-3 py-1.5 text-sm ${style}`}>{item}</span>
      ))}
    </div>
  );
}

function templateStyles(template: Template) {
  if (template === 'minimal') {
    return {
      page: 'border-line bg-white',
      hero: 'bg-white border-b border-line',
      eyebrow: 'text-ink-subtle',
      heroTitle: 'text-ink',
      heroSub: 'text-ink-muted',
      dateBadge: 'bg-surface-2 text-ink-muted border border-line',
      sectionTitle: 'text-ink',
      footer: 'border-line text-ink-subtle bg-white',
    };
  }
  if (template === 'colorful') {
    return {
      page: 'border-[#d6e7e1] bg-white',
      hero: 'bg-[#1f7a64] text-white',
      eyebrow: 'text-[#cfe7df]',
      heroTitle: 'text-white',
      heroSub: 'text-[#e5f2ee]',
      dateBadge: 'bg-white/10 text-white border border-white/20',
      sectionTitle: 'text-[#1f6a58]',
      footer: 'border-[#d6e7e1] text-ink-subtle bg-[#fbfefd]',
    };
  }
  // professional
  return {
    page: 'border-line bg-white',
    hero: 'bg-[#f3f6f5] border-b border-line',
    eyebrow: 'text-brand',
    heroTitle: 'text-ink',
    heroSub: 'text-ink-muted',
    dateBadge: 'bg-white text-ink-muted border border-line',
    sectionTitle: 'text-brand',
    footer: 'border-line text-ink-subtle bg-[#fafbfa]',
  };
}

function IconKeyboard() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="2.5" />
      <path d="M7 9h.01M11 9h.01M15 9h.01M7 13h.01M17 13h.01M10 13h4" />
    </svg>
  );
}
function IconMic() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 11a7 7 0 0 1-14 0" />
      <path d="M12 18v4M8 22h8" />
    </svg>
  );
}
function IconSpark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z" />
      <path d="M18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1Z" />
    </svg>
  );
}




