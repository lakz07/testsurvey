import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api, type User } from './lib/api';
import { createRecognition, langToBCP47, speak, speechRecognitionSupported, speechSynthesisSupported, stopSpeaking } from './lib/speech';

type Page = 'landing' | 'login' | 'register' | 'user' | 'take' | 'review' | 'myreport' | 'admin' | 'admin-survey' | 'admin-submission';

function fmtDate(s?: string | null) {
  if (!s) return '—';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? String(s) : d.toLocaleString();
}
function fmtDateShort(s?: string | null) {
  if (!s) return '—';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? String(s) : d.toLocaleDateString(undefined, { year:'numeric', month:'long', day:'numeric' });
}
function errMsg(e: unknown) { return e instanceof Error ? e.message : 'Something went wrong.'; }

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState<Page>('landing');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // survey taking state
  const [activeSurvey, setActiveSurvey] = useState<any>(null);
  const [, setActiveVersion] = useState<any>(null);
  const [activeQuestions, setActiveQuestions] = useState<any[]>([]);
  const [submission, setSubmission] = useState<any>(null);
  const [qIndex, setQIndex] = useState(0);
  const [answersMap, setAnswersMap] = useState<Record<string, { answerText: string; answerValue: number | null; skipped: boolean }>>({});
  const [draft, setDraft] = useState('');
  const [draftValue, setDraftValue] = useState<number | null>(null);
  const [useSimpler, setUseSimpler] = useState(false);
  const [mode, setMode] = useState<'text'|'voice'>('text');
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recRef = useRef<ReturnType<typeof createRecognition>>(null);
  const transcriptRef = useRef('');

  // reports / admin
  const [mySubs, setMySubs] = useState<any[]>([]);
  const [myReport, setMyReport] = useState<any>(null);
  const [adminStats, setAdminStats] = useState<any>(null);
  const [adminRecent, setAdminRecent] = useState<any[]>([]);
  const [adminSurveys, setAdminSurveys] = useState<any[]>([]);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [adminSubs, setAdminSubs] = useState<any[]>([]);
  const [adminAnalytics, setAdminAnalytics] = useState<any>(null);
  const [adminSelectedSurvey, setAdminSelectedSurvey] = useState<string>('');
  const [adminSubDetail, setAdminSubDetail] = useState<any>(null);
  const [aiQ, setAiQ] = useState('');
  const [aiA, setAiA] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const toast = (m: string) => { setNotice(m); window.setTimeout(()=>setNotice(null), 2600); };
  const clearError = () => setError(null);

  useEffect(() => { (async () => {
    try { const r = await api.me(); setUser(r.user); if (r.user) setPage(r.user.role === 'admin' ? 'admin' : 'user'); }
    catch { /* ignore */ }
    finally { setLoading(false); }
  })(); }, []);

  useEffect(() => { if (user?.role === 'admin') loadAdmin(); }, [user]);
  useEffect(() => { if (user && user.role === 'user') loadUser(); }, [user]);

  async function loadUser() {
    try { const [s, m] = await Promise.all([api.surveys(), api.mySubmissions()]); setAdminSurveys(s.surveys); setMySubs(m.submissions); }
    catch (e) { setError(errMsg(e)); }
  }
  async function loadAdmin() {
    try {
      const [o, s, u] = await Promise.all([api.adminOverview(), api.surveys(), api.adminUsers()]);
      setAdminStats(o.stats); setAdminRecent(o.recent); setAdminSurveys(s.surveys); setAdminUsers(u.users);
      const subs = await api.adminSubmissions(); setAdminSubs(subs.submissions);
      const an = await api.adminAnalytics(adminSelectedSurvey || undefined); setAdminAnalytics(an);
    } catch (e) { setError(errMsg(e)); }
  }
  async function refreshAnalytics(surveyId: string) {
    try { const an = await api.adminAnalytics(surveyId || undefined); setAdminAnalytics(an); } catch (e) { setError(errMsg(e)); }
  }

  async function handleLogout() {
    try { await api.logout(); } catch {}
    setUser(null); setPage('landing'); setMySubs([]); setAdminStats(null);
  }

  function stopListening() { try { recRef.current?.stop(); } catch {} setIsListening(false); }
  function startListening() {
    setVoiceError(null);
    if (!speechRecognitionSupported()) { setVoiceError('Voice recognition is not supported in this browser. Use text input.'); return; }
    stopSpeaking();
    const rec = createRecognition(langToBCP47(user?.language || 'en'));
    if (!rec) { setVoiceError('Voice recognition unavailable.'); return; }
    recRef.current = rec; transcriptRef.current = ''; setTranscript(''); setIsListening(true);
    rec.onresult = (event: unknown) => {
      const e = event as { resultIndex:number; results: ArrayLike<ArrayLike<{transcript:string}> & {isFinal:boolean}> };
      let fin=''; let interim='';
      for (let i=e.resultIndex;i<e.results.length;i++){ const r=e.results[i]; const chunk=r[0]?.transcript||''; if(r.isFinal) fin+=chunk; else interim+=chunk; }
      if (fin) transcriptRef.current = (transcriptRef.current + ' ' + fin).trim();
      setTranscript((transcriptRef.current + ' ' + interim).trim());
    };
    rec.onerror = (ev: unknown) => { const e = ev as {error?:string}; if(e.error && e.error!=='no-speech' && e.error!=='aborted') setVoiceError(`Mic issue: ${e.error}. You can type instead.`); setIsListening(false); };
    rec.onend = () => setIsListening(false);
    try { rec.start(); } catch { setVoiceError('Could not start microphone.'); setIsListening(false); }
  }

  async function openSurvey(survey: any) {
    clearError();
    try {
      const detail = await api.survey(survey.id);
      const start = await api.startSubmission(survey.id);
      setActiveSurvey(detail.survey); setActiveVersion(detail.version); setActiveQuestions(detail.questions);
      setSubmission(start.submission);
      const map: typeof answersMap = {};
      for (const a of (start.answers || [])) {
        map[a.question_id] = { answerText: a.answer_text || '', answerValue: a.answer_value ?? null, skipped: !!a.skipped };
      }
      setAnswersMap(map);
      setQIndex(0); setDraft(''); setDraftValue(null); setUseSimpler(false); setTranscript(''); transcriptRef.current='';
      setMode('text');
      setPage('take');
    } catch (e) { setError(errMsg(e)); }
  }

  const currentQ = activeQuestions[qIndex];
  const totalQ = activeQuestions.length;

  useEffect(() => {
    if (page !== 'take' || !currentQ) return;
    const existing = answersMap[currentQ.id];
    setDraft(existing?.answerText || ''); setDraftValue(existing?.answerValue ?? null); setTranscript(''); transcriptRef.current=''; setUseSimpler(false); setVoiceError(null);
  }, [page, qIndex, activeSurvey?.id]); // eslint-disable-line

  useEffect(() => {
    if (page !== 'take' || mode !== 'voice' || !currentQ || !speechSynthesisSupported()) return;
    const text = useSimpler ? (currentQ.simplerText || currentQ.text) : currentQ.text;
    const id = window.setTimeout(() => speak(text, langToBCP47(user?.language || 'en')), 250);
    return () => window.clearTimeout(id);
  }, [page, mode, currentQ?.id, useSimpler]);

  function persistCurrent(skipped: boolean) {
    if (!currentQ) return;
    const text = mode === 'voice' ? (draft.trim() || transcript.trim()) : draft.trim();
    const entry = { answerText: skipped ? '' : text, answerValue: currentQ.type === 'scale' ? (skipped ? null : draftValue) : null, skipped };
    setAnswersMap(prev => ({ ...prev, [currentQ.id]: entry }));
    return { ...answersMap, [currentQ.id]: entry };
  }

  async function saveProgress(map: typeof answersMap) {
    if (!submission) return;
    const payload = activeQuestions.map(q => {
      const a = map[q.id];
      return { questionId: q.id, questionText: q.text, dimension: q.dimension, answerText: a?.answerText || '', answerValue: a?.answerValue ?? null, skipped: !!a?.skipped };
    }).filter(a => answersMapHas(map, a.questionId));
    await api.saveAnswers(submission.id, payload);
  }
  function answersMapHas(map: typeof answersMap, qid: string) { return Object.prototype.hasOwnProperty.call(map, qid); }

  async function nextQuestion(skip=false) {
    if (!currentQ) return;
    if (isListening) stopListening(); stopSpeaking();
    const map = persistCurrent(skip)!;
    setAnswersMap(map);
    // autosave quietly
    try { await saveProgress(map); } catch { /* non-blocking */ }
    if (qIndex + 1 >= totalQ) { setPage('review'); }
    else { setQIndex(qIndex + 1); setDraft(''); setDraftValue(null); setTranscript(''); transcriptRef.current=''; }
  }
  function prevQuestion() {
    if (qIndex === 0) { setPage('user'); return; }
    stopSpeaking(); if (isListening) stopListening();
    setQIndex(qIndex - 1);
  }

  async function submitSurvey() {
    if (!submission) return;
    clearError();
    try {
      // ensure all current answers saved
      const payload = activeQuestions.map(q => {
        const a = answersMap[q.id];
        return { questionId: q.id, questionText: q.text, dimension: q.dimension, answerText: a?.answerText || '', answerValue: a?.answerValue ?? null, skipped: a ? !!a.skipped : true };
      });
      await api.saveAnswers(submission.id, payload);
      const r = await api.completeSubmission(submission.id);
      toast('Survey submitted!');
      setMyReport({ submission, survey: activeSurvey, answers: payload, summary: r.summary });
      await loadUser();
      setPage('myreport');
    } catch (e) { setError(errMsg(e)); }
  }

  async function viewMyReport(subId: string) {
    clearError();
    try { const r = await api.mySubmission(subId); setMyReport(r); setPage('myreport'); }
    catch (e) { setError(errMsg(e)); }
  }

  async function adminCreateSurvey() {
    const title = window.prompt('Survey title:');
    if (!title) return;
    try {
      await api.createSurvey({ title, description: '', objective: '', isAnonymous: false, questions: [] });
      toast('Survey created (draft).');
      await loadAdmin();
    } catch (e) { setError(errMsg(e)); }
  }
  async function adminSetStatus(id: string, status: string) {
    try { await api.setSurveyStatus(id, status); toast(`Survey ${status}.`); await loadAdmin(); } catch (e) { setError(errMsg(e)); }
  }
  async function adminViewSubmission(id: string) {
    try { const r = await api.adminSubmission(id); setAdminSubDetail(r); setPage('admin-submission'); } catch (e) { setError(errMsg(e)); }
  }
  async function runAiQuery() {
    if (!aiQ.trim()) return;
    setAiLoading(true); setAiA('');
    try { const r = await api.adminAiQuery(aiQ.trim(), adminSelectedSurvey || undefined); setAiA(r.answer); }
    catch (e) { setAiA(`Error: ${errMsg(e)}`); }
    finally { setAiLoading(false); }
  }

  if (loading) return <div className="min-h-screen bg-bg flex items-center justify-center text-ink-muted">Loading...</div>;

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="no-print border-b border-line bg-surface/90 backdrop-blur sticky top-0 z-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <button onClick={() => setPage(user ? (user.role==='admin'?'admin':'user') : 'landing')} className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-brand text-brand-ink flex items-center justify-center font-semibold text-lg">S</div>
            <div className="text-left">
              <div className="font-semibold tracking-tight">SelfScope <span className="text-brand">AI</span></div>
              <div className="text-xs text-ink-subtle">Survey & analytics platform</div>
            </div>
          </button>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <span className="hidden sm:inline text-sm text-ink-muted">{user.name} <span className="text-ink-subtle">({user.role})</span></span>
                {user.role === 'admin' && <NavBtn active={page==='admin'} onClick={()=>setPage('admin')}>Admin</NavBtn>}
                {user.role === 'user' && <NavBtn active={page==='user'} onClick={()=>setPage('user')}>My surveys</NavBtn>}
                <button onClick={handleLogout} className="rounded-lg border border-line px-3 py-2 text-sm text-ink-muted hover:bg-surface-2">Log out</button>
              </>
            ) : (
              <>
                <button onClick={()=>setPage('login')} className="rounded-lg px-3 py-2 text-sm text-ink-muted hover:bg-surface-2">Log in</button>
                <button onClick={()=>setPage('register')} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink hover:bg-brand-hover">Sign up</button>
              </>
            )}
          </div>
        </div>
      </header>

      {notice && <div className="no-print fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-full bg-ink text-white px-4 py-2 text-sm shadow-lg">{notice}</div>}
      {error && <div className="no-print mx-auto max-w-7xl px-4 sm:px-6 mt-4"><div className="rounded-xl border border-[#f0d2cf] bg-[#fff6f5] px-4 py-3 text-sm text-[#8a2f25] flex items-start justify-between gap-4"><span>{error}</span><button onClick={clearError} className="underline">Dismiss</button></div></div>}

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6">
        {page === 'landing' && <Landing onRegister={()=>setPage('register')} onLogin={()=>setPage('login')} />}
        {page === 'login' && <AuthScreen mode="login" onDone={(u)=>{ setUser(u); setPage(u.role==='admin'?'admin':'user'); }} onSwitch={()=>setPage('register')} />}
        {page === 'register' && <AuthScreen mode="register" onDone={(u)=>{ setUser(u); setPage('user'); }} onSwitch={()=>setPage('login')} />}

        {page === 'user' && user && (
          <UserDashboard user={user} surveys={adminSurveys.filter(s=>s.status==='published')} mySubs={mySubs} onTake={openSurvey} onViewReport={viewMyReport} onRefresh={loadUser} onDeleteAccount={async()=>{ if(!window.confirm('Delete your account and survey data? This cannot be undone.')) return; try { await api.deleteAccount(); setUser(null); setPage('landing'); toast('Account deleted.'); } catch(e){ setError(errMsg(e)); } }} />
        )}

        {page === 'take' && currentQ && (
          <TakeSurvey
            survey={activeSurvey} question={currentQ} index={qIndex} total={totalQ}
            mode={mode} setMode={setMode} useSimpler={useSimpler} setUseSimpler={setUseSimpler}
            draft={draft} setDraft={setDraft} draftValue={draftValue} setDraftValue={setDraftValue}
            transcript={transcript} setTranscript={(v:string)=>{setTranscript(v); transcriptRef.current=v;}}
            isListening={isListening} startListening={startListening} stopListening={stopListening}
            voiceError={voiceError} speechSupported={speechRecognitionSupported()} ttsSupported={speechSynthesisSupported()}
            onSpeak={()=>speak(useSimpler?(currentQ.simplerText||currentQ.text):currentQ.text, langToBCP47(user?.language||'en'))}
            onNext={()=>nextQuestion(false)} onSkip={()=>nextQuestion(true)} onBack={prevQuestion}
          />
        )}

        {page === 'review' && (
          <ReviewSubmit questions={activeQuestions} answersMap={answersMap} onEdit={(i:number)=>{ setQIndex(i); setPage('take'); }} onSubmit={submitSurvey} onBack={()=>{ setQIndex(Math.max(0,totalQ-1)); setPage('take'); }} />
        )}

        {page === 'myreport' && myReport && (
          <ReportView report={myReport} onBack={()=>setPage('user')} />
        )}

        {page === 'admin' && user?.role === 'admin' && (
          <AdminDashboard
            stats={adminStats} recent={adminRecent} surveys={adminSurveys} users={adminUsers} subs={adminSubs}
            analytics={adminAnalytics} selectedSurvey={adminSelectedSurvey}
            onSelectSurvey={(id:string)=>{ setAdminSelectedSurvey(id); refreshAnalytics(id); }}
            onCreateSurvey={adminCreateSurvey} onSetStatus={adminSetStatus}
            onViewSubmission={adminViewSubmission} onRefresh={loadAdmin}
            aiQ={aiQ} setAiQ={setAiQ} aiA={aiA} aiLoading={aiLoading} onAsk={runAiQuery}
          />
        )}

        {page === 'admin-submission' && adminSubDetail && (
          <AdminSubmissionDetail detail={adminSubDetail} onBack={()=>setPage('admin')} />
        )}
      </main>

      <footer className="no-print border-t border-line px-4 py-6 text-center text-sm text-ink-subtle">
        <p>Privacy: responses are stored for survey purposes. Anonymous surveys hide identity. You can request account deletion.</p>
      </footer>
    </div>
  );
}

function NavBtn({active, onClick, children}:{active?:boolean; onClick:()=>void; children:ReactNode}) {
  return <button onClick={onClick} className={`rounded-lg px-3 py-2 text-sm ${active?'bg-brand-soft text-brand font-medium':'text-ink-muted hover:bg-surface-2'}`}>{children}</button>;
}

function Landing({onRegister,onLogin}:{onRegister:()=>void; onLogin:()=>void}) {
  return (
    <div className="py-10 sm:py-16 animate-rise">
      <div className="max-w-3xl mx-auto text-center">
        <p className="inline-flex rounded-full bg-brand-soft px-3 py-1 text-sm font-medium text-brand mb-5">AI-guided surveys, real insights</p>
        <h1 className="font-serif text-4xl sm:text-5xl tracking-tight text-ink mb-4">Understand people better with smarter surveys.</h1>
        <p className="text-lg text-ink-muted mb-8 max-w-2xl mx-auto">SelfScope AI collects responses through a friendly chat/voice interview, stores them securely, and turns them into personal reports and admin analytics.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button onClick={onRegister} className="rounded-xl bg-brand px-6 py-3 text-sm font-medium text-brand-ink hover:bg-brand-hover">Create account</button>
          <button onClick={onLogin} className="rounded-xl border border-line bg-surface px-6 py-3 text-sm font-medium text-ink hover:bg-surface-2">Log in</button>
        </div>
        <p className="mt-4 text-sm text-ink-subtle">Demo admin: <span className="font-mono">admin@selfscope.local</span> / <span className="font-mono">Admin123!</span></p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3 mt-14 max-w-5xl mx-auto text-left">
        <InfoCard title="For users" desc="Register, take AI-guided text/voice surveys, review answers, and download a personal PDF report." />
        <InfoCard title="For admins" desc="Create surveys, monitor participation, analyze responses, filter results, and export CSV reports." />
        <InfoCard title="Privacy-aware" desc="Role-based access, anonymous survey mode, consent, and account/data deletion support." />
      </div>
    </div>
  );
}
function InfoCard({title,desc}:{title:string;desc:string}) {
  return <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm"><h3 className="font-semibold text-ink mb-2">{title}</h3><p className="text-sm text-ink-muted leading-relaxed">{desc}</p></div>;
}

function AuthScreen({mode,onDone,onSwitch}:{mode:'login'|'register'; onDone:(u:User)=>void; onSwitch:()=>void}) {
  const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false); const [err,setErr]=useState<string|null>(null);
  async function submit(e:React.FormEvent){ e.preventDefault(); setErr(null); setBusy(true);
    try {
      const r = mode==='register' ? await api.register({name,email,password,language:'en'}) : await api.login({email,password});
      onDone(r.user);
    } catch (e:any) { setErr(e.message || 'Failed'); } finally { setBusy(false); }
  }
  return (
    <div className="max-w-md mx-auto py-10 animate-rise">
      <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-sm">
        <h1 className="font-serif text-3xl text-ink mb-2">{mode==='register'?'Create your account':'Welcome back'}</h1>
        <p className="text-sm text-ink-muted mb-6">{mode==='register'?'Users can take surveys and get personal reports.':'Log in to access your surveys or admin dashboard.'}</p>
        {err && <div className="mb-4 rounded-lg bg-[#fff6f5] border border-[#f0d2cf] px-3 py-2 text-sm text-[#8a2f25]">{err}</div>}
        <form onSubmit={submit} className="space-y-4">
          {mode==='register' && <Field label="Full name"><input value={name} onChange={e=>setName(e.target.value)} className="w-full rounded-xl border border-line px-4 py-3 bg-white" required /></Field>}
          <Field label="Email"><input type="email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full rounded-xl border border-line px-4 py-3 bg-white" required /></Field>
          <Field label="Password"><input type="password" value={password} onChange={e=>setPassword(e.target.value)} className="w-full rounded-xl border border-line px-4 py-3 bg-white" minLength={8} required /></Field>
          {mode==='register' && <p className="text-xs text-ink-subtle">Password must be at least 8 characters. Public sign-up creates a user account (not admin).</p>}
          <button disabled={busy} className="w-full rounded-xl bg-brand px-4 py-3 text-sm font-medium text-brand-ink hover:bg-brand-hover disabled:opacity-50">{busy?'Please wait...':(mode==='register'?'Create account':'Log in')}</button>
        </form>
        <p className="mt-4 text-sm text-ink-muted">{mode==='register'?'Already have an account?':'Need an account?'} <button onClick={onSwitch} className="text-brand underline">{mode==='register'?'Log in':'Sign up'}</button></p>
      </div>
    </div>
  );
}
function Field({label,children}:{label:string;children:ReactNode}){ return <label className="block"><span className="block text-sm font-medium text-ink mb-1.5">{label}</span>{children}</label>; }

function UserDashboard({user,surveys,mySubs,onTake,onViewReport,onRefresh,onDeleteAccount}:{user:User; surveys:any[]; mySubs:any[]; onTake:(s:any)=>void; onViewReport:(id:string)=>void; onRefresh:()=>void; onDeleteAccount:()=>void}) {
  return (
    <div className="animate-rise space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand mb-1">User portal</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-ink">Welcome, {user.name.split(' ')[0]}</h1>
          <p className="text-ink-muted mt-1">Choose a survey, answer with text or voice, and get your personal report.</p>
        </div>
        <div className="flex gap-2"><button onClick={onRefresh} className="rounded-lg border border-line bg-surface px-4 py-2 text-sm text-ink-muted hover:bg-surface-2">Refresh</button><button onClick={onDeleteAccount} className="rounded-lg border border-line px-4 py-2 text-sm text-danger hover:bg-danger-soft">Delete account</button></div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Available surveys" value={surveys.length} />
        <StatCard label="Completed" value={mySubs.filter(s=>s.status==='completed').length} />
        <StatCard label="In progress" value={mySubs.filter(s=>s.status==='in_progress').length} />
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-ink mb-4">Available surveys</h2>
        {surveys.length===0 ? <p className="text-sm text-ink-muted">No published surveys right now.</p> : (
          <div className="grid gap-4 md:grid-cols-2">
            {surveys.map(s => (
              <div key={s.id} className="rounded-xl border border-line p-4 bg-bg/40">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-ink">{s.title}</h3>
                    <p className="text-sm text-ink-muted mt-1">{s.description || 'No description.'}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-xs text-brand">Published</span>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="text-xs text-ink-subtle">{s.isAnonymous ? 'Anonymous survey' : 'Identified survey'} · {s.completedCount || 0} completed</span>
                  <button onClick={()=>onTake(s)} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink hover:bg-brand-hover">Start / continue</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-ink mb-4">My submissions</h2>
        {mySubs.length===0 ? <p className="text-sm text-ink-muted">You haven't started any surveys yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-ink-subtle border-b border-line"><th className="py-2 pr-3">Survey</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Started</th><th className="py-2 pr-3">Completed</th><th className="py-2">Action</th></tr></thead>
              <tbody>
                {mySubs.map(s => (
                  <tr key={s.id} className="border-b border-line/60">
                    <td className="py-3 pr-3 font-medium text-ink">{s.survey_title}</td>
                    <td className="py-3 pr-3"><StatusPill status={s.status} /></td>
                    <td className="py-3 pr-3 text-ink-muted">{fmtDateShort(s.started_at)}</td>
                    <td className="py-3 pr-3 text-ink-muted">{fmtDateShort(s.completed_at)}</td>
                    <td className="py-3">{s.status==='completed' ? <button onClick={()=>onViewReport(s.id)} className="text-brand underline">View report</button> : <span className="text-ink-subtle">In progress</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({label,value}:{label:string;value:number|string}) {
  return <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm"><div className="text-sm text-ink-muted mb-1">{label}</div><div className="text-3xl font-semibold text-ink">{value}</div></div>;
}
function StatusPill({status}:{status:string}) {
  const styles: Record<string,string> = { completed:'bg-[#e8f3ee] text-[#1f6a58]', in_progress:'bg-[#f6f1e8] text-[#8a5a1f]', published:'bg-[#e8f3ee] text-[#1f6a58]', draft:'bg-[#f2f3f5] text-[#5f6772]', paused:'bg-[#f6f1e8] text-[#8a5a1f]', closed:'bg-[#fbeeed] text-[#a04338]' };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]||'bg-surface-2 text-ink-muted'}`}>{status.replace('_',' ')}</span>;
}

function TakeSurvey({
  survey, question, index, total, mode, setMode, useSimpler, setUseSimpler, draft, setDraft, draftValue, setDraftValue,
  transcript, setTranscript, isListening, startListening, stopListening, voiceError, speechSupported, ttsSupported,
  onSpeak, onNext, onSkip, onBack
}: any) {
  const shown = useSimpler ? (question.simplerText || question.text) : question.text;
  const progress = total === 0 ? 0 : Math.round(((index) / total) * 100);
  const canNext = question.type === 'scale' ? (draftValue !== null || question.required === false) : (draft.trim().length > 0 || transcript.trim().length > 0 || question.required === false);
  return (
    <div className="max-w-3xl mx-auto animate-rise">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-brand font-medium">{survey?.title}</p>
          <h1 className="font-serif text-2xl sm:text-3xl text-ink">AI-guided survey</h1>
        </div>
        <div className="inline-flex rounded-lg border border-line bg-surface p-1">
          <button onClick={()=>setMode('text')} className={`px-3 py-2 text-sm rounded-md ${mode==='text'?'bg-brand-soft text-brand font-medium':'text-ink-muted'}`}>Type</button>
          <button onClick={()=>setMode('voice')} className={`px-3 py-2 text-sm rounded-md ${mode==='voice'?'bg-brand-soft text-brand font-medium':'text-ink-muted'}`}>Voice</button>
        </div>
      </div>

      <div className="mb-5">
        <div className="flex items-center justify-between text-sm text-ink-muted mb-2"><span>Question {index+1} of {total}</span><span>{Math.max(0,total-(index+1))} remaining</span></div>
        <div className="h-2 rounded-full bg-[#e7ecea] overflow-hidden"><div className="h-full bg-brand rounded-full transition-all" style={{width:`${Math.max(5,progress)}%`}} /></div>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-sm">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-brand mb-2">SelfScope AI · {question.dimension}</p>
            <h2 className="font-serif text-2xl sm:text-3xl leading-snug text-ink">{shown}</h2>
          </div>
          {mode==='voice' && ttsSupported && <button onClick={onSpeak} className="rounded-lg border border-line px-3 py-2 text-sm text-ink-muted hover:bg-surface-2" title="Read aloud">🔊</button>}
        </div>
        <div className="flex gap-2 mb-5">
          <button onClick={()=>setUseSimpler(!useSimpler)} className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-muted hover:bg-surface-2">{useSimpler ? 'Show original' : 'Make it simpler'}</button>
          {!question.required && <span className="rounded-full bg-surface-2 px-3 py-1.5 text-xs text-ink-subtle">Optional</span>}
        </div>

        {mode==='voice' && (
          <div className="mb-5 rounded-xl border border-line bg-bg-accent/50 p-4">
            <div className="flex flex-wrap items-center gap-3 mb-3">
              <button onClick={isListening?stopListening:startListening} className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium ${isListening?'bg-[#d9534f] text-white':'bg-brand text-brand-ink hover:bg-brand-hover'}`}>
                {isListening ? 'Stop' : 'Tap to speak'}
              </button>
              <span className={`text-sm ${isListening?'text-[#c44a3a] font-medium':'text-ink-subtle'}`}>{isListening ? '● Listening...' : (speechSupported ? 'Mic is off.' : 'Voice not supported in this browser; type below.')}</span>
            </div>
            {voiceError && <p className="text-sm text-danger mb-2">{voiceError}</p>}
            <label className="block"><span className="block text-sm font-medium text-ink mb-1.5">Live transcript (editable)</span>
              <textarea value={transcript} onChange={e=>setTranscript(e.target.value)} rows={3} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-ink resize-y" placeholder="Spoken answer appears here..." />
            </label>
          </div>
        )}

        {question.type === 'scale' ? (
          <div className="mb-2">
            <p className="text-sm font-medium text-ink mb-3">Choose a rating ({question.scale_min ?? 1}–{question.scale_max ?? 5})</p>
            <div className="flex flex-wrap gap-2">
              {Array.from({length: (question.scale_max ?? 5) - (question.scale_min ?? 1) + 1}, (_,i)=>(question.scale_min ?? 1)+i).map(n => (
                <button key={n} onClick={()=>setDraftValue(n)} className={`h-11 w-11 rounded-xl border text-sm font-medium ${draftValue===n?'bg-brand text-brand-ink border-brand':'border-line bg-white text-ink hover:bg-surface-2'}`}>{n}</button>
              ))}
            </div>
            <label className="block mt-4"><span className="block text-sm font-medium text-ink mb-1.5">Optional note</span>
              <textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={3} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-ink resize-y" placeholder="Add context (optional)..." />
            </label>
          </div>
        ) : (
          <label className="block">
            <span className="block text-sm font-medium text-ink mb-1.5">{mode==='voice' ? 'Your answer (type or use transcript)' : 'Your answer'}</span>
            <textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={5} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-ink resize-y min-h-[120px]" placeholder="Type your answer here..." />
          </label>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button onClick={onBack} className="rounded-lg px-4 py-2.5 text-sm text-ink-muted hover:bg-surface-2 border border-line">← Back</button>
          <div className="flex gap-3">
            <button onClick={onSkip} className="rounded-lg px-4 py-2.5 text-sm text-ink-muted hover:bg-surface-2">Skip</button>
            <button onClick={onNext} disabled={!canNext} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink hover:bg-brand-hover disabled:opacity-45">{index+1>=total ? 'Review answers' : 'Next'} →</button>
          </div>
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-ink-subtle">Your progress is saved as you go. Audio is not stored.</p>
    </div>
  );
}

function ReviewSubmit({questions, answersMap, onEdit, onSubmit, onBack}:{questions:any[]; answersMap:any; onEdit:(i:number)=>void; onSubmit:()=>void; onBack:()=>void}) {
  const [busy,setBusy]=useState(false);
  return (
    <div className="max-w-3xl mx-auto animate-rise">
      <p className="text-sm font-medium text-brand mb-2">Almost done</p>
      <h1 className="font-serif text-3xl text-ink mb-2">Review your answers</h1>
      <p className="text-ink-muted mb-6">Check your responses before submitting. You can jump back to edit any question.</p>
      <div className="space-y-3">
        {questions.map((q,i)=>{
          const a = answersMap[q.id];
          const val = a ? (q.type==='scale' && a.answerValue!=null ? `Rating: ${a.answerValue}${a.answerText?` — ${a.answerText}`:''}` : (a.answerText || (a.skipped?'Skipped':''))) : 'Not answered';
          return (
            <div key={q.id} className="rounded-xl border border-line bg-surface p-4 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-ink-subtle mb-1">Q{i+1} · {q.dimension}</p>
                <p className="text-sm font-medium text-ink mb-1">{q.text}</p>
                <p className="text-sm text-ink-muted whitespace-pre-wrap">{val || <span className="italic">Skipped</span>}</p>
              </div>
              <button onClick={()=>onEdit(i)} className="shrink-0 text-sm text-brand underline">Edit</button>
            </div>
          );
        })}
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <button onClick={onBack} className="rounded-lg border border-line px-4 py-2.5 text-sm text-ink-muted hover:bg-surface-2">← Back</button>
        <button onClick={async()=>{setBusy(true); try{await onSubmit();} finally{setBusy(false);} }} disabled={busy} className="rounded-xl bg-brand px-6 py-3 text-sm font-medium text-brand-ink hover:bg-brand-hover disabled:opacity-50">{busy?'Submitting...':'Submit survey'}</button>
      </div>
    </div>
  );
}

function ReportView({report,onBack}:{report:any; onBack:()=>void}) {
  const summary = report.summary || {};
  const survey = report.survey || {};
  const answers = report.answers || [];
  const dims = summary.dimensions || {};
  return (
    <div className="max-w-4xl mx-auto animate-rise">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <p className="text-sm font-medium text-brand mb-1">Personal report</p>
          <h1 className="font-serif text-3xl text-ink">{survey.title || 'Survey Report'}</h1>
          <p className="text-ink-muted text-sm mt-1">Generated from your submitted answers. Review before sharing.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onBack} className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm text-ink-muted hover:bg-surface-2">Back</button>
          <button onClick={()=>window.print()} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink hover:bg-brand-hover">Download PDF</button>
        </div>
      </div>

      <div className="report-page rounded-2xl border border-line bg-white shadow-sm overflow-hidden">
        <div className="px-8 py-8 bg-[#f3f6f5] border-b border-line">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-brand mb-2">Personal Survey Report</p>
          <h2 className="font-serif text-3xl text-ink mb-2">{summary.name || 'Participant'}</h2>
          <p className="text-ink-muted">{survey.title} · {fmtDateShort(report.submission?.completed_at || summary.generatedAt)}</p>
        </div>
        <div className="px-8 py-8 space-y-6">
          <section className="report-section">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-brand mb-2">AI Summary</h3>
            <p className="text-ink-muted leading-relaxed">{summary.profile || 'No summary available.'}</p>
            {summary.disclaimer && <p className="mt-3 text-xs text-ink-subtle italic">{summary.disclaimer}</p>}
          </section>
          <div className="grid gap-6 sm:grid-cols-2">
            {[
              ['Interests', dims.interests], ['Strengths', dims.strengths], ['Goals', dims.goals],
              ['Motivations', dims.motivation], ['Skills to develop', dims.skills], ['Areas to improve', dims.growth],
            ].map(([label,val]) => (
              <section key={String(label)} className="report-section">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-brand mb-2">{label}</h3>
                <p className="text-sm text-ink-muted">{val || <span className="italic text-ink-subtle">Not provided</span>}</p>
              </section>
            ))}
          </div>
          {(dims.unique || dims.extra) && (
            <section className="report-section">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-brand mb-2">Additional notes</h3>
              <p className="text-sm text-ink-muted">{[dims.unique, dims.extra].filter(Boolean).join(' ')}</p>
            </section>
          )}
          <section className="report-section border-t border-line pt-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-brand mb-4">Your responses</h3>
            <div className="space-y-3">
              {answers.map((a:any, i:number) => (
                <div key={i} className="grid gap-1 sm:grid-cols-[minmax(0,240px)_1fr] sm:gap-4">
                  <p className="text-sm font-medium text-ink">{a.question_text || a.questionText}</p>
                  <p className="text-sm text-ink-muted">{a.skipped ? <span className="italic text-ink-subtle">Skipped</span> : (a.answer_value != null ? `Rating: ${a.answer_value}${a.answer_text?` — ${a.answer_text}`:''}` : a.answer_text || a.answerText || '—')}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
        <div className="px-8 py-4 border-t border-line text-xs text-ink-subtle flex justify-between gap-4">
          <span>SelfScope AI · Personal Survey Report</span>
          <span>{fmtDateShort(report.submission?.completed_at || summary.generatedAt)}</span>
        </div>
      </div>
      <p className="no-print mt-4 text-center text-sm text-ink-subtle">Tip: choose “Save as PDF” in the print dialog.</p>
    </div>
  );
}

function AdminDashboard({stats,recent,surveys,_users,subs,analytics,selectedSurvey,onSelectSurvey,onCreateSurvey,onSetStatus,onViewSubmission,onRefresh,aiQ,setAiQ,aiA,aiLoading,onAsk}: any) { void _users;
  const [tab,setTab]=useState<'overview'|'surveys'|'submissions'|'analytics'>('overview');
  return (
    <div className="animate-rise space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand mb-1">Admin portal</p>
          <h1 className="font-serif text-3xl sm:text-4xl text-ink">Analytics dashboard</h1>
          <p className="text-ink-muted mt-1">Manage surveys, monitor participation, and analyze results.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onRefresh} className="rounded-lg border border-line bg-surface px-4 py-2 text-sm text-ink-muted hover:bg-surface-2">Refresh</button>
          <button onClick={onCreateSurvey} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink hover:bg-brand-hover">+ New survey</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['overview','surveys','submissions','analytics'] as const).map(t => (
          <button key={t} onClick={()=>setTab(t)} className={`rounded-lg px-4 py-2 text-sm capitalize ${tab===t?'bg-brand-soft text-brand font-medium':'border border-line bg-surface text-ink-muted hover:bg-surface-2'}`}>{t}</button>
        ))}
      </div>

      {tab==='overview' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Total users" value={stats?.totalUsers ?? '—'} />
            <StatCard label="Surveys" value={stats?.totalSurveys ?? '—'} />
            <StatCard label="Completed" value={stats?.completed ?? '—'} />
            <StatCard label="In progress" value={stats?.inProgress ?? '—'} />
            <StatCard label="Completion rate" value={`${stats?.completionRate ?? 0}%`} />
          </div>
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-ink mb-4">Recent submissions</h2>
            <SimpleTable rows={recent||[]} cols={[
              {k:'survey_title',label:'Survey'},
              {k:'user_name',label:'User', render:(r:any)=>r.user_name||'(anonymous)'},
              {k:'status',label:'Status', render:(r:any)=><StatusPill status={r.status} />},
              {k:'completed_at',label:'Completed', render:(r:any)=>fmtDateShort(r.completed_at||r.started_at)},
            ]} />
          </section>
        </>
      )}

      {tab==='surveys' && (
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-ink mb-4">Surveys</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-ink-subtle border-b border-line"><th className="py-2 pr-3">Title</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Anonymous</th><th className="py-2 pr-3">Completed</th><th className="py-2">Actions</th></tr></thead>
              <tbody>
                {(surveys||[]).map((s:any)=>(
                  <tr key={s.id} className="border-b border-line/60">
                    <td className="py-3 pr-3"><div className="font-medium text-ink">{s.title}</div><div className="text-xs text-ink-subtle">{s.description}</div></td>
                    <td className="py-3 pr-3"><StatusPill status={s.status} /></td>
                    <td className="py-3 pr-3 text-ink-muted">{s.isAnonymous?'Yes':'No'}</td>
                    <td className="py-3 pr-3 text-ink-muted">{s.completedCount||0}</td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        {s.status!=='published' && <button onClick={()=>onSetStatus(s.id,'published')} className="text-brand underline text-xs">Publish</button>}
                        {s.status==='published' && <button onClick={()=>onSetStatus(s.id,'paused')} className="text-[#8a5a1f] underline text-xs">Pause</button>}
                        {s.status!=='closed' && <button onClick={()=>onSetStatus(s.id,'closed')} className="text-danger underline text-xs">Close</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab==='submissions' && (
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold text-ink">Submissions</h2>
            <div className="flex gap-2 items-center">
              <select value={selectedSurvey} onChange={e=>onSelectSurvey(e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2 text-sm">
                <option value="">All surveys</option>
                {(surveys||[]).map((s:any)=><option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
              <a href={api.exportCsvUrl(selectedSurvey||undefined)} className="rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink-muted hover:bg-surface-2" target="_blank" rel="noreferrer">Export CSV</a>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-ink-subtle border-b border-line"><th className="py-2 pr-3">Survey</th><th className="py-2 pr-3">User</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Completed</th><th className="py-2">Action</th></tr></thead>
              <tbody>
                {(subs||[]).filter((r:any)=>!selectedSurvey || r.survey_id===selectedSurvey).map((r:any)=>(
                  <tr key={r.id} className="border-b border-line/60">
                    <td className="py-3 pr-3 text-ink">{r.survey_title}</td>
                    <td className="py-3 pr-3 text-ink-muted">{r.user_name || '(anonymous)'}{r.user_email?` (${r.user_email})`:''}</td>
                    <td className="py-3 pr-3"><StatusPill status={r.status} /></td>
                    <td className="py-3 pr-3 text-ink-muted">{fmtDateShort(r.completed_at||r.started_at)}</td>
                    <td className="py-3"><button onClick={()=>onViewSubmission(r.id)} className="text-brand underline">View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-ink-subtle">Individual identities are hidden for anonymous surveys.</p>
        </section>
      )}

      {tab==='analytics' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm text-ink-muted">Filter by survey:</label>
            <select value={selectedSurvey} onChange={e=>onSelectSurvey(e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2 text-sm">
              <option value="">All surveys</option>
              {(surveys||[]).map((s:any)=><option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <a href={api.exportCsvUrl(selectedSurvey||undefined)} className="rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink-muted hover:bg-surface-2" target="_blank" rel="noreferrer">Export CSV</a>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Completed (filtered)" value={analytics?.totalCompleted ?? '—'} />
            <StatCard label="Total submissions" value={analytics?.totalAll ?? '—'} />
            <StatCard label="Completion rate" value={`${analytics?.completionRate ?? 0}%`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
              <h3 className="font-semibold text-ink mb-4">Top response themes (keywords)</h3>
              <BarList items={(analytics?.themes||[]).map((t:any)=>({label:t.word, value:t.count}))} />
            </section>
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
              <h3 className="font-semibold text-ink mb-4">Responses by dimension</h3>
              <BarList items={(analytics?.dimensions||[]).map((d:any)=>({label:d.dimension, value:d.answered}))} />
            </section>
          </div>

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
            <h3 className="font-semibold text-ink mb-4">Question response rates</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-ink-subtle border-b border-line"><th className="py-2 pr-3">Question</th><th className="py-2 pr-3">Dimension</th><th className="py-2 pr-3">Answered</th><th className="py-2 pr-3">Skipped</th></tr></thead>
                <tbody>
                  {(analytics?.questionStats||[]).map((q:any,i:number)=>(
                    <tr key={i} className="border-b border-line/60"><td className="py-2 pr-3 text-ink">{q.question_text}</td><td className="py-2 pr-3 text-ink-muted">{q.dimension}</td><td className="py-2 pr-3">{q.answered}</td><td className="py-2 pr-3">{q.skipped}</td></tr>
                  ))}
                  {(!analytics?.questionStats || analytics.questionStats.length===0) && <tr><td className="py-3 text-ink-muted" colSpan={4}>No data yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
            <h3 className="font-semibold text-ink mb-2">AI analytics assistant</h3>
            <p className="text-sm text-ink-muted mb-4">Ask questions about stored survey data. Answers are grounded in database results and show sample context.</p>
            <div className="flex gap-2 mb-3">
              <input value={aiQ} onChange={e=>setAiQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter') onAsk();}} placeholder="e.g. What are the most common themes?" className="flex-1 rounded-xl border border-line bg-white px-4 py-3 text-sm" />
              <button onClick={onAsk} disabled={aiLoading} className="rounded-xl bg-brand px-5 py-3 text-sm font-medium text-brand-ink hover:bg-brand-hover disabled:opacity-50">{aiLoading?'Thinking...':'Ask'}</button>
            </div>
            {aiA && <div className="rounded-xl bg-bg-accent border border-line p-4 text-sm text-ink whitespace-pre-wrap">{aiA}</div>}
            <div className="mt-3 flex flex-wrap gap-2">
              {['Summarize the main feedback themes','What are the most common interests?','How many users completed the survey?'].map(s=>(
                <button key={s} onClick={()=>setAiQ(s)} className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-muted hover:bg-surface-2">{s}</button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function BarList({items}:{items:{label:string; value:number}[]}) {
  const max = Math.max(1, ...items.map(i=>Number(i.value)||0));
  if (!items.length) return <p className="text-sm text-ink-muted">No data yet.</p>;
  return (
    <div className="space-y-3">
      {items.slice(0,10).map((it, i) => (
        <div key={i}>
          <div className="flex items-center justify-between text-sm mb-1"><span className="text-ink">{it.label}</span><span className="text-ink-subtle">{it.value}</span></div>
          <div className="h-2.5 rounded-full bg-[#e7ecea] overflow-hidden"><div className="h-full bg-brand rounded-full" style={{width:`${(Number(it.value)/max)*100}%`}} /></div>
        </div>
      ))}
    </div>
  );
}

function SimpleTable({rows,cols}:{rows:any[]; cols:{k:string;label:string;render?:(r:any)=>any}[]}) {
  if (!rows.length) return <p className="text-sm text-ink-muted">No data yet.</p>;
  return <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-ink-subtle border-b border-line">{cols.map(c=><th key={c.k} className="py-2 pr-3">{c.label}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i} className="border-b border-line/60">{cols.map(c=><td key={c.k} className="py-3 pr-3 text-ink-muted">{c.render?c.render(r):String(r[c.k]??'—')}</td>)}</tr>)}</tbody></table></div>;
}

function AdminSubmissionDetail({detail,onBack}:{detail:any; onBack:()=>void}) {
  const {submission, survey, user, answers, summary} = detail;
  return (
    <div className="max-w-4xl mx-auto animate-rise">
      <div className="no-print flex items-center justify-between gap-3 mb-6">
        <div>
          <p className="text-sm font-medium text-brand mb-1">Submission detail</p>
          <h1 className="font-serif text-3xl text-ink">{survey?.title || 'Survey'}</h1>
          <p className="text-sm text-ink-muted mt-1">{user ? `${user.name} (${user.email})` : 'Anonymous / identity hidden'} · {fmtDate(submission?.completed_at || submission?.started_at)}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onBack} className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm text-ink-muted hover:bg-surface-2">Back</button>
          <button onClick={()=>window.print()} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink hover:bg-brand-hover">Export PDF</button>
        </div>
      </div>
      <div className="report-page rounded-2xl border border-line bg-white shadow-sm overflow-hidden">
        <div className="px-8 py-8 bg-[#f3f6f5] border-b border-line">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-brand mb-2">Admin Report View</p>
          <h2 className="font-serif text-2xl text-ink">{user?.name || 'Anonymous respondent'}</h2>
          <p className="text-ink-muted text-sm">{survey?.title} · Status: {submission?.status}</p>
        </div>
        <div className="px-8 py-8 space-y-6">
          {summary && <section className="report-section"><h3 className="text-sm font-semibold uppercase tracking-wider text-brand mb-2">AI Summary</h3><p className="text-sm text-ink-muted leading-relaxed">{summary.profile}</p></section>}
          <section className="report-section">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-brand mb-4">Responses</h3>
            <div className="space-y-3">
              {(answers||[]).map((a:any,i:number)=>(
                <div key={i} className="grid gap-1 sm:grid-cols-[minmax(0,240px)_1fr] sm:gap-4">
                  <p className="text-sm font-medium text-ink">{a.question_text}</p>
                  <p className="text-sm text-ink-muted">{a.skipped ? <span className="italic">Skipped</span> : (a.answer_value!=null ? `Rating: ${a.answer_value}${a.answer_text?` — ${a.answer_text}`:''}` : a.answer_text)}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}





