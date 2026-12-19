import { Router } from 'express';
import { all, get, run, uid, nowIso } from './db.js';

export const router2 = Router();

function ok(res, data) { return res.json(data); }
function bad(res, status, msg) { return res.status(status).json({ error: msg }); }
function audit(actorId, action, targetType, targetId, details = {}) {
  run('INSERT INTO audit_logs (id, actor_user_id, action, target_type, target_id, details_json, created_at) VALUES (?,?,?,?,?,?,?)',
    uid('log_'), actorId || null, action, targetType, targetId || '', JSON.stringify(details), nowIso());
}
function requireAdmin(req, res, next) {
  if (!req.user) return bad(res, 401, 'Authentication required.');
  if (req.user.role !== 'admin') return bad(res, 403, 'Admin access required.');
  next();
}
function requireUser(req, res, next) {
  if (!req.user) return bad(res, 401, 'Authentication required.');
  next();
}
function safeJson(s, fallback) { try { return JSON.parse(s); } catch { return fallback; } }

// ---------- SUBMISSIONS (user) ----------
router2.post('/submissions/start', requireUser, (req, res) => {
  const { surveyId } = req.body || {};
  const survey = get('SELECT * FROM surveys WHERE id=?', surveyId);
  if (!survey) return bad(res, 404, 'Survey not found.');
  if (survey.status !== 'published') return bad(res, 400, 'Survey is not available.');
  const version = get('SELECT * FROM survey_versions WHERE survey_id=? ORDER BY version_num DESC LIMIT 1', survey.id);
  if (!version) return bad(res, 400, 'Survey has no questions.');
  // Resume existing in-progress submission for this user+survey+version
  const existing = get(`SELECT * FROM submissions WHERE survey_id=? AND survey_version_id=? AND user_id=? AND status='in_progress' ORDER BY started_at DESC LIMIT 1`,
    survey.id, version.id, req.user.id);
  if (existing) {
    const answers = all('SELECT * FROM answers WHERE submission_id=? ORDER BY created_at ASC', existing.id);
    return ok(res, { submission: existing, resumed: true, answers });
  }
  const id = uid('sub_');
  const now = nowIso();
  run(`INSERT INTO submissions (id,survey_id,survey_version_id,user_id,status,started_at,consent_given,metadata_json) VALUES (?,?,?,?,?,?,?,?)`,
    id, survey.id, version.id, survey.is_anonymous ? null : req.user.id, 'in_progress', now, 1, JSON.stringify({}));
  audit(req.user.id, 'submission.start', 'submission', id, { surveyId: survey.id });
  return ok(res, { submission: get('SELECT * FROM submissions WHERE id=?', id), resumed: false, answers: [] });
});

router2.post('/submissions/:id/answers', requireUser, (req, res) => {
  const sub = get('SELECT * FROM submissions WHERE id=?', req.params.id);
  if (!sub) return bad(res, 404, 'Submission not found.');
  if (sub.user_id !== req.user.id) return bad(res, 403, 'Not your submission.');
  if (sub.status === 'completed') return bad(res, 400, 'Submission already completed.');
  const { answers } = req.body || {};
  if (!Array.isArray(answers)) return bad(res, 400, 'Answers array required.');
  // Replace answers for simplicity (idempotent save)
  run('DELETE FROM answers WHERE submission_id=?', sub.id);
  const now = nowIso();
  for (const a of answers) {
    run(`INSERT INTO answers (id,submission_id,question_id,question_text,dimension,answer_text,answer_value,skipped,created_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
      uid('ans_'), sub.id,
      String(a.questionId || a.question_id || ''),
      String(a.questionText || a.question_text || a.question || '').slice(0, 500),
      String(a.dimension || 'general').slice(0, 40),
      String(a.answerText ?? a.answer_text ?? a.answer ?? '').slice(0, 5000),
      Number.isFinite(a.answerValue ?? a.answer_value) ? (a.answerValue ?? a.answer_value) : null,
      a.skipped ? 1 : 0,
      now
    );
  }
  return ok(res, { ok: true, count: answers.length });
});

router2.post('/submissions/:id/complete', requireUser, (req, res) => {
  const sub = get('SELECT * FROM submissions WHERE id=?', req.params.id);
  if (!sub) return bad(res, 404, 'Submission not found.');
  if (sub.user_id !== req.user.id) return bad(res, 403, 'Not your submission.');
  const now = nowIso();
  run("UPDATE submissions SET status='completed', completed_at=? WHERE id=?", now, sub.id);
  // Build AI summary
  const answers = all('SELECT * FROM answers WHERE submission_id=? ORDER BY created_at ASC', sub.id);
  const summary = buildSummary(answers, req.user);
  const existing = get('SELECT id FROM ai_summaries WHERE submission_id=?', sub.id);
  if (existing) {
    run('UPDATE ai_summaries SET summary_json=?, created_at=? WHERE submission_id=?', JSON.stringify(summary), now, sub.id);
  } else {
    run('INSERT INTO ai_summaries (id,submission_id,user_id,summary_json,created_at) VALUES (?,?,?,?,?)',
      uid('sum_'), sub.id, req.user.id, JSON.stringify(summary), now);
  }
  audit(req.user.id, 'submission.complete', 'submission', sub.id, { surveyId: sub.survey_id });
  return ok(res, { ok: true, summary });
});

router2.get('/my/submissions', requireUser, (req, res) => {
  const rows = all(`
    SELECT sub.*, s.title as survey_title, sv.version_num
    FROM submissions sub
    JOIN surveys s ON s.id=sub.survey_id
    JOIN survey_versions sv ON sv.id=sub.survey_version_id
    WHERE sub.user_id=?
    ORDER BY sub.started_at DESC
  `, req.user.id);
  return ok(res, { submissions: rows });
});

router2.get('/my/submissions/:id', requireUser, (req, res) => {
  const sub = get('SELECT * FROM submissions WHERE id=?', req.params.id);
  if (!sub) return bad(res, 404, 'Submission not found.');
  if (sub.user_id !== req.user.id) return bad(res, 403, 'Not your submission.');
  const survey = get('SELECT * FROM surveys WHERE id=?', sub.survey_id);
  const answers = all('SELECT * FROM answers WHERE submission_id=? ORDER BY created_at ASC', sub.id);
  const summaryRow = get('SELECT * FROM ai_summaries WHERE submission_id=?', sub.id);
  return ok(res, { submission: sub, survey, answers, summary: summaryRow ? safeJson(summaryRow.summary_json, null) : null });
});

router2.delete('/my/account', requireUser, (req, res) => {
  const uidUser = req.user.id;
  // anonymize/delete personal data
  run('DELETE FROM ai_summaries WHERE user_id=?', uidUser);
  run(`DELETE FROM answers WHERE submission_id IN (SELECT id FROM submissions WHERE user_id=?)`, uidUser);
  run('DELETE FROM submissions WHERE user_id=?', uidUser);
  run('DELETE FROM sessions WHERE user_id=?', uidUser);
  audit(uidUser, 'user.delete', 'user', uidUser, {});
  run('DELETE FROM users WHERE id=?', uidUser);
  res.clearCookie('ss_session', { httpOnly:true, sameSite:'lax', path:'/' });
  return ok(res, { ok: true });
});

// ---------- ADMIN ----------
router2.get('/admin/overview', requireAdmin, (req, res) => {
  const totalUsers = get("SELECT COUNT(*) as n FROM users WHERE role='user'")?.n || 0;
  const totalSurveys = get('SELECT COUNT(*) as n FROM surveys')?.n || 0;
  const completed = get("SELECT COUNT(*) as n FROM submissions WHERE status='completed'")?.n || 0;
  const inProgress = get("SELECT COUNT(*) as n FROM submissions WHERE status='in_progress'")?.n || 0;
  const total = completed + inProgress;
  const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);
  const recent = all(`
    SELECT sub.id, sub.status, sub.started_at, sub.completed_at, s.title as survey_title, u.name as user_name, u.email as user_email
    FROM submissions sub
    JOIN surveys s ON s.id=sub.survey_id
    LEFT JOIN users u ON u.id=sub.user_id
    ORDER BY COALESCE(sub.completed_at, sub.started_at) DESC LIMIT 8
  `);
  return ok(res, { stats: { totalUsers, totalSurveys, completed, inProgress, completionRate }, recent });
});

router2.get('/admin/users', requireAdmin, (req, res) => {
  const users = all(`SELECT u.id,u.name,u.email,u.role,u.language,u.created_at,
    (SELECT COUNT(*) FROM submissions s WHERE s.user_id=u.id AND s.status='completed') as completed_count
    FROM users u ORDER BY u.created_at DESC`);
  return ok(res, { users });
});

router2.get('/admin/submissions', requireAdmin, (req, res) => {
  const { surveyId, status } = req.query;
  const conds = [];
  const params = [];
  if (surveyId) { conds.push('sub.survey_id=?'); params.push(String(surveyId)); }
  if (status) { conds.push('sub.status=?'); params.push(String(status)); }
  const where = conds.length ? ('WHERE ' + conds.join(' AND ')) : '';
  const rows = all(`
    SELECT sub.*, s.title as survey_title, s.is_anonymous, u.name as user_name, u.email as user_email
    FROM submissions sub
    JOIN surveys s ON s.id=sub.survey_id
    LEFT JOIN users u ON u.id=sub.user_id
    ${where}
    ORDER BY COALESCE(sub.completed_at, sub.started_at) DESC LIMIT 200
  `, ...params);
  // Mask identity for anonymous surveys
  const safe = rows.map(r => ({
    ...r,
    user_name: r.is_anonymous ? '(anonymous)' : r.user_name,
    user_email: r.is_anonymous ? '' : r.user_email,
    user_id: r.is_anonymous ? null : r.user_id,
  }));
  return ok(res, { submissions: safe });
});

router2.get('/admin/submissions/:id', requireAdmin, (req, res) => {
  const sub = get('SELECT * FROM submissions WHERE id=?', req.params.id);
  if (!sub) return bad(res, 404, 'Not found.');
  const survey = get('SELECT * FROM surveys WHERE id=?', sub.survey_id);
  const user = sub.user_id ? get('SELECT id,name,email,role,created_at FROM users WHERE id=?', sub.user_id) : null;
  const answers = all('SELECT * FROM answers WHERE submission_id=? ORDER BY created_at ASC', sub.id);
  const summaryRow = get('SELECT * FROM ai_summaries WHERE submission_id=?', sub.id);
  const safeUser = (survey?.is_anonymous) ? null : user;
  return ok(res, { submission: sub, survey, user: safeUser, answers, summary: summaryRow ? safeJson(summaryRow.summary_json, null) : null });
});

router2.get('/admin/analytics', requireAdmin, (req, res) => {
  const { surveyId } = req.query;
  const params = [];
  let where = "WHERE sub.status='completed'";
  if (surveyId) { where += ' AND sub.survey_id=?'; params.push(String(surveyId)); }

  const totalCompleted = get(`SELECT COUNT(*) as n FROM submissions sub ${where}`, ...params)?.n || 0;
  const totalAll = get(`SELECT COUNT(*) as n FROM submissions sub ${surveyId ? 'WHERE sub.survey_id=?' : ''}`, ...(surveyId ? [String(surveyId)] : []))?.n || 0;
  const completionRate = totalAll === 0 ? 0 : Math.round((totalCompleted / totalAll) * 100);

  // dimension counts
  const dimRows = all(`
    SELECT a.dimension, COUNT(*) as responses,
           SUM(CASE WHEN a.skipped=0 AND TRIM(a.answer_text)<>'' THEN 1 ELSE 0 END) as answered
    FROM answers a JOIN submissions sub ON sub.id=a.submission_id
    ${where}
    GROUP BY a.dimension ORDER BY responses DESC
  `, ...params);

  // common themes from text answers (simple keyword frequency)
  const textRows = all(`
    SELECT a.answer_text, a.dimension FROM answers a JOIN submissions sub ON sub.id=a.submission_id
    ${where} AND a.skipped=0 AND TRIM(a.answer_text)<>''
  `, ...params);
  const themes = extractThemes(textRows.map(r => r.answer_text));

  // rating distributions (scale questions stored as answer_value)
  const ratingRows = all(`
    SELECT a.question_text, a.answer_value as value, COUNT(*) as count
    FROM answers a JOIN submissions sub ON sub.id=a.submission_id
    ${where} AND a.answer_value IS NOT NULL
    GROUP BY a.question_text, a.answer_value ORDER BY a.question_text, a.answer_value
  `, ...params);

  // timeline (completions per day)
  const timeline = all(`
    SELECT substr(sub.completed_at,1,10) as day, COUNT(*) as count
    FROM submissions sub
    ${where} AND sub.completed_at IS NOT NULL
    GROUP BY day ORDER BY day ASC LIMIT 60
  `, ...params);

  // question response rates
  const questionStats = all(`
    SELECT a.question_text, a.dimension,
      COUNT(*) as total,
      SUM(CASE WHEN a.skipped=0 AND TRIM(a.answer_text)<>'' THEN 1 ELSE 0 END) as answered,
      SUM(CASE WHEN a.skipped=1 OR TRIM(a.answer_text)='' THEN 1 ELSE 0 END) as skipped
    FROM answers a JOIN submissions sub ON sub.id=a.submission_id
    ${where}
    GROUP BY a.question_text, a.dimension ORDER BY total DESC LIMIT 30
  `, ...params);

  return ok(res, {
    totalCompleted, totalAll, completionRate,
    dimensions: dimRows,
    themes,
    ratings: ratingRows,
    timeline,
    questionStats,
  });
});

router2.post('/admin/ai-query', requireAdmin, (req, res) => {
  const { question, surveyId } = req.body || {};
  if (!question || !String(question).trim()) return bad(res, 400, 'Question is required.');
  const params = [];
  let where = "WHERE sub.status='completed'";
  if (surveyId) { where += ' AND sub.survey_id=?'; params.push(String(surveyId)); }

  const totalCompleted = get(`SELECT COUNT(*) as n FROM submissions sub ${where}`, ...params)?.n || 0;
  const textRows = all(`
    SELECT a.answer_text, a.dimension, a.question_text FROM answers a JOIN submissions sub ON sub.id=a.submission_id
    ${where} AND a.skipped=0 AND TRIM(a.answer_text)<>''`, ...params);
  const themes = extractThemes(textRows.map(r => r.answer_text), 12);
  const dimRows = all(`
    SELECT a.dimension, SUM(CASE WHEN a.skipped=0 AND TRIM(a.answer_text)<>'' THEN 1 ELSE 0 END) as answered
    FROM answers a JOIN submissions sub ON sub.id=a.submission_id ${where}
    GROUP BY a.dimension ORDER BY answered DESC`, ...params);
  const recent = all(`
    SELECT a.answer_text, a.dimension FROM answers a JOIN submissions sub ON sub.id=a.submission_id
    ${where} AND a.skipped=0 AND TRIM(a.answer_text)<>'' ORDER BY sub.completed_at DESC LIMIT 50`, ...params);

  const answer = answerAnalyticsQuestion(String(question), { totalCompleted, themes, dimRows, recent, surveyId: surveyId || null });
  audit(req.user.id, 'admin.ai_query', 'analytics', surveyId || '', { question: String(question).slice(0,200) });
  return ok(res, { answer, meta: { totalCompleted, surveyId: surveyId || null, filtersApplied: !!surveyId } });
});

router2.get('/admin/export.csv', requireAdmin, (req, res) => {
  const { surveyId } = req.query;
  const params = [];
  let where = '';
  if (surveyId) { where = 'WHERE sub.survey_id=?'; params.push(String(surveyId)); }
  const rows = all(`
    SELECT sub.id as submission_id, sub.status, sub.started_at, sub.completed_at,
           s.title as survey_title, sv.version_num,
           CASE WHEN s.is_anonymous=1 THEN '' ELSE u.name END as user_name,
           CASE WHEN s.is_anonymous=1 THEN '' ELSE u.email END as user_email,
           a.dimension, a.question_text, a.answer_text, a.skipped
    FROM submissions sub
    JOIN surveys s ON s.id=sub.survey_id
    JOIN survey_versions sv ON sv.id=sub.survey_version_id
    LEFT JOIN users u ON u.id=sub.user_id
    LEFT JOIN answers a ON a.submission_id=sub.id
    ${where}
    ORDER BY sub.started_at DESC, a.created_at ASC
    LIMIT 5000
  `, ...params);
  const header = ['submission_id','status','started_at','completed_at','survey_title','version','user_name','user_email','dimension','question','answer','skipped'];
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s;
  };
  const csv = [header.join(','), ...rows.map(r => header.map(h => esc(r[h])).join(','))].join('\n');
  audit(req.user.id, 'admin.export_csv', 'survey', surveyId || '', { rows: rows.length });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="survey-export.csv"');
  return res.send(csv);
});

// ---------- helpers ----------
function buildSummary(answers, user) {
  const byDim = {};
  for (const a of answers) {
    if (a.skipped || !String(a.answer_text || '').trim()) continue;
    const d = a.dimension || 'general';
    if (!byDim[d]) byDim[d] = [];
    byDim[d].push(String(a.answer_text).trim());
  }
  const pick = (d) => (byDim[d] || []).join('; ');
  const name = pick('identity') || user?.name || 'Participant';
  const profile = [
    `${name} completed this survey.`,
    pick('personality') ? `They described themselves as ${pick('personality')}.` : '',
    pick('interests') ? `Interests include ${pick('interests')}.` : '',
    pick('strengths') ? `Strengths: ${pick('strengths')}.` : '',
    pick('goals') ? `Goals: ${pick('goals')}.` : '',
    pick('motivation') ? `Motivations: ${pick('motivation')}.` : '',
    pick('skills') ? `Skills to develop: ${pick('skills')}.` : '',
    pick('growth') ? `Areas to improve: ${pick('growth')}.` : '',
  ].filter(Boolean).join(' ');
  return {
    name,
    generatedAt: nowIso(),
    profile,
    dimensions: {
      interests: pick('interests'),
      strengths: pick('strengths'),
      goals: pick('goals'),
      motivation: pick('motivation'),
      skills: pick('skills'),
      growth: pick('growth'),
      unique: pick('unique'),
      extra: pick('extra'),
    },
    themes: extractThemes(answers.filter(a=>!a.skipped).map(a=>a.answer_text), 6).map(t=>t.word),
    disclaimer: 'This summary is generated from the responses you provided and may require your review.',
  };
}

const STOP = new Set('the a an and or but if to of in for on with is are was were be been i you he she they we it my your our their me us them this that these those so at by as from have has had do does did will would can could should about into than then very just also more most some any not no yes im am its its own too up out what when how who which want like get make really something things thing much many'.split(/\s+/));

function extractThemes(texts, limit = 10) {
  const freq = new Map();
  for (const t of texts) {
    const words = String(t || '').toLowerCase().replace(/[^a-z0-9\u00C0-\u024F\u0900-\u097F\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));
    for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);
  }
  return [...freq.entries()].sort((a,b)=>b[1]-a[1]).slice(0, limit).map(([word, count]) => ({ word, count }));
}

function answerAnalyticsQuestion(question, ctx) {
  const q = question.toLowerCase();
  const { totalCompleted, themes, dimRows, recent } = ctx;
  const topThemes = themes.slice(0,5).map(t=>`${t.word} (${t.count})`).join(', ') || 'no text responses yet';
  const topDims = dimRows.slice(0,5).map(d=>`${d.dimension}: ${d.answered} answered`).join('; ') || 'no data';
  if (totalCompleted === 0) {
    return `There are no completed submissions yet${ctx.surveyId ? ' for this survey' : ''}. Once users complete surveys, I can summarize themes, completion rates, and common answers.`;
  }
  if (q.includes('how many') || q.includes('total') || q.includes('count') || q.includes('completion')) {
    return `Based on stored data${ctx.surveyId ? ' for the selected survey' : ' across surveys'}, there are ${totalCompleted} completed submissions. Top response dimensions: ${topDims}. (Sample size: ${totalCompleted} completed submissions.)`;
  }
  if (q.includes('common') || q.includes('theme') || q.includes('top') || q.includes('most') || q.includes('challenge') || q.includes('interest') || q.includes('skill') || q.includes('improve')) {
    return `From ${totalCompleted} completed submission(s), the most common words/themes in open responses are: ${topThemes}. These are keyword frequencies (not clinical or causal claims). You can filter by survey for a narrower view.`;
  }
  if (q.includes('summar')) {
    return `Summary (n=${totalCompleted} completed): Responses were received across dimensions (${topDims}). Common themes/keywords: ${topThemes}. This summary is based only on stored responses and simple frequency analysis.`;
  }
  if (q.includes('negative') || q.includes('positive')) {
    return `Sentiment classification is not inferred beyond the actual words used. From ${totalCompleted} completed submission(s), common response themes are: ${topThemes}. For reliable sentiment, add explicit rating/scale questions to the survey.`;
  }
  // default grounded answer
  const examples = recent.slice(0,3).map(r => `"${String(r.answer_text).slice(0,80)}"`).join('; ');
  return `Based on ${totalCompleted} completed submission(s)${ctx.surveyId ? ' (filtered to selected survey)' : ''}: top themes are ${topThemes}. Top dimensions by answered responses: ${topDims}. Recent response examples (truncated): ${examples || 'none'}. This answer uses stored survey data only.`;
}


