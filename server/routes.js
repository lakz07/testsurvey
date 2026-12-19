import { Router } from 'express';
import { all, get, run, uid, nowIso } from './db.js';
import { createSession, deleteSession, hashPassword, sanitizeUser, verifyPassword } from './auth.js';

export const router = Router();

function ok(res, data) { return res.json(data); }
function bad(res, status, msg) { return res.status(status).json({ error: msg }); }
function audit(actorId, action, targetType, targetId, details = {}) {
  run('INSERT INTO audit_logs (id, actor_user_id, action, target_type, target_id, details_json, created_at) VALUES (?,?,?,?,?,?,?)',
    uid('log_'), actorId || null, action, targetType, targetId || '', JSON.stringify(details), nowIso());
}

// ---------- AUTH ----------
router.post('/auth/register', (req, res) => {
  const { name, email, password, language } = req.body || {};
  if (!name || !String(name).trim()) return bad(res, 400, 'Name is required.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) return bad(res, 400, 'A valid email is required.');
  if (!password || String(password).length < 8) return bad(res, 400, 'Password must be at least 8 characters.');
  const existing = get('SELECT id FROM users WHERE lower(email)=lower(?)', String(email).trim());
  if (existing) return bad(res, 409, 'An account with this email already exists.');
  const id = uid('usr_');
  const now = nowIso();
  run('INSERT INTO users (id,name,email,password_hash,role,language,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)',
    id, String(name).trim(), String(email).trim().toLowerCase(), hashPassword(String(password)), 'user', (language || 'en').slice(0,10), now, now);
  const session = createSession(id);
  setSessionCookie(res, session.token, session.expiresAt);
  const user = get('SELECT * FROM users WHERE id=?', id);
  audit(id, 'user.register', 'user', id, {});
  return ok(res, { user: sanitizeUser(user) });
});

router.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return bad(res, 400, 'Email and password are required.');
  const user = get('SELECT * FROM users WHERE lower(email)=lower(?)', String(email).trim());
  if (!user || !verifyPassword(String(password), user.password_hash)) return bad(res, 401, 'Invalid email or password.');
  const session = createSession(user.id);
  setSessionCookie(res, session.token, session.expiresAt);
  audit(user.id, 'user.login', 'user', user.id, {});
  return ok(res, { user: sanitizeUser(user) });
});

router.post('/auth/logout', (req, res) => {
  const token = readCookie(req, 'ss_session');
  if (token) deleteSession(token);
  res.clearCookie('ss_session', cookieOpts());
  if (req.user) audit(req.user.id, 'user.logout', 'user', req.user.id, {});
  return ok(res, { ok: true });
});

router.get('/auth/me', (req, res) => {
  return ok(res, { user: sanitizeUser(req.user) });
});

function cookieOpts(expiresAt) {
  const opts = { httpOnly: true, sameSite: 'lax', path: '/', secure: false };
  if (expiresAt) opts.expires = new Date(expiresAt);
  return opts;
}
function setSessionCookie(res, token, expiresAt) { res.cookie('ss_session', token, cookieOpts(expiresAt)); }
function readCookie(req, name) {
  // cookie-parser will populate req.cookies; fallback manual parse
  if (req.cookies && req.cookies[name]) return req.cookies[name];
  const header = req.headers.cookie || '';
  const m = header.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));
  return m ? decodeURIComponent(m.slice(name.length+1)) : null;
}

// ---------- SURVEYS (public/user) ----------
router.get('/surveys', (req, res) => {
  const isAdmin = req.user?.role === 'admin';
  const rows = isAdmin
    ? all(`SELECT s.*, (SELECT COUNT(*) FROM submissions sub WHERE sub.survey_id=s.id AND sub.status='completed') as completed_count,
            (SELECT COUNT(*) FROM survey_versions sv WHERE sv.survey_id=s.id) as version_count
           FROM surveys s ORDER BY s.updated_at DESC`)
    : all(`SELECT s.id,s.title,s.description,s.objective,s.status,s.is_anonymous,s.created_at,s.updated_at,
            (SELECT COUNT(*) FROM submissions sub WHERE sub.survey_id=s.id AND sub.status='completed') as completed_count
           FROM surveys s WHERE s.status='published' ORDER BY s.updated_at DESC`);
  return ok(res, { surveys: rows.map(normalizeSurveyRow) });
});

router.get('/surveys/:id', (req, res) => {
  const survey = get('SELECT * FROM surveys WHERE id=?', req.params.id);
  if (!survey) return bad(res, 404, 'Survey not found.');
  if (survey.status !== 'published' && req.user?.role !== 'admin') return bad(res, 403, 'This survey is not available.');
  const version = get('SELECT * FROM survey_versions WHERE survey_id=? ORDER BY version_num DESC LIMIT 1', survey.id);
  const questions = version ? all('SELECT * FROM questions WHERE survey_version_id=? ORDER BY position ASC', version.id) : [];
  return ok(res, { survey: normalizeSurveyRow(survey), version, questions: questions.map(normalizeQuestion) });
});

// ---------- ADMIN: SURVEYS ----------
router.post('/surveys', requireAdmin, (req, res) => {
  const { title, description, objective, isAnonymous, questions } = req.body || {};
  if (!title || !String(title).trim()) return bad(res, 400, 'Title is required.');
  const id = uid('srv_');
  const now = nowIso();
  run('INSERT INTO surveys (id,title,description,objective,status,is_anonymous,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
    id, String(title).trim(), String(description||'').trim(), String(objective||'').trim(), 'draft', isAnonymous ? 1 : 0, req.user.id, now, now);
  const versionId = createVersion(id, String(title).trim(), String(description||'').trim(), Array.isArray(questions) ? questions : defaultQuestions());
  audit(req.user.id, 'survey.create', 'survey', id, { title });
  return ok(res, { survey: get('SELECT * FROM surveys WHERE id=?', id), versionId });
});

router.put('/surveys/:id', requireAdmin, (req, res) => {
  const survey = get('SELECT * FROM surveys WHERE id=?', req.params.id);
  if (!survey) return bad(res, 404, 'Survey not found.');
  const { title, description, objective, isAnonymous, status, questions } = req.body || {};
  const now = nowIso();
  run(`UPDATE surveys SET title=?, description=?, objective=?, is_anonymous=?, status=?, updated_at=? WHERE id=?`,
    String(title ?? survey.title).trim(),
    String(description ?? survey.description).trim(),
    String(objective ?? survey.objective).trim(),
    isAnonymous === undefined ? survey.is_anonymous : (isAnonymous ? 1 : 0),
    ['draft','published','paused','closed'].includes(status) ? status : survey.status,
    now, survey.id);
  // If questions provided, create a new version to preserve history.
  if (Array.isArray(questions) && questions.length > 0) {
    createVersion(survey.id, String(title ?? survey.title).trim(), String(description ?? survey.description).trim(), questions);
  }
  audit(req.user.id, 'survey.update', 'survey', survey.id, {});
  return ok(res, { survey: normalizeSurveyRow(get('SELECT * FROM surveys WHERE id=?', survey.id)) });
});

router.post('/surveys/:id/status', requireAdmin, (req, res) => {
  const survey = get('SELECT * FROM surveys WHERE id=?', req.params.id);
  if (!survey) return bad(res, 404, 'Survey not found.');
  const { status } = req.body || {};
  if (!['draft','published','paused','closed'].includes(status)) return bad(res, 400, 'Invalid status.');
  run('UPDATE surveys SET status=?, updated_at=? WHERE id=?', status, nowIso(), survey.id);
  audit(req.user.id, 'survey.status', 'survey', survey.id, { status });
  return ok(res, { survey: normalizeSurveyRow(get('SELECT * FROM surveys WHERE id=?', survey.id)) });
});

function createVersion(surveyId, title, description, questions) {
  const vNumRow = get('SELECT COALESCE(MAX(version_num),0) as n FROM survey_versions WHERE survey_id=?', surveyId);
  const versionNum = (vNumRow?.n || 0) + 1;
  const versionId = uid('sv_');
  run('INSERT INTO survey_versions (id,survey_id,version_num,title,description,config_json,created_at) VALUES (?,?,?,?,?,?,?)',
    versionId, surveyId, versionNum, title, description, '{}', nowIso());
  const qs = questions.length ? questions : defaultQuestions();
  qs.forEach((q, i) => {
    run(`INSERT INTO questions (id,survey_version_id,position,dimension,text,simpler_text,type,required,options_json,scale_min,scale_max,followup_enabled)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      uid('q_'), versionId, i + 1,
      String(q.dimension || 'general').slice(0,40),
      String(q.text || '').trim(),
      String(q.simplerText || q.simpler_text || '').trim(),
      ['text','scale','choice','multi'].includes(q.type) ? q.type : 'text',
      q.required === false ? 0 : 1,
      JSON.stringify(Array.isArray(q.options) ? q.options : []),
      Number.isFinite(q.scaleMin) ? q.scaleMin : (q.type === 'scale' ? 1 : null),
      Number.isFinite(q.scaleMax) ? q.scaleMax : (q.type === 'scale' ? 5 : null),
      q.followupEnabled ? 1 : 0
    );
  });
  return versionId;
}

function defaultQuestions() {
  return [
    { dimension:'identity', text:'What should we call you?', simplerText:'What is your name or nickname?', type:'text', required:true },
    { dimension:'personality', text:'How would you describe yourself in three words?', simplerText:'Pick three words that describe you.', type:'text', required:true },
    { dimension:'interests', text:'What are your main interests or hobbies?', simplerText:'What do you enjoy doing in your free time?', type:'text', required:true },
    { dimension:'strengths', text:'What are your strengths?', simplerText:'What are you good at?', type:'text', required:true },
    { dimension:'growth', text:'What is one thing you want to improve about yourself?', simplerText:'What is something you want to get better at?', type:'text', required:true },
    { dimension:'goals', text:'What are your main goals right now?', simplerText:'What do you want to achieve?', type:'text', required:true },
    { dimension:'motivation', text:'What motivates you?', simplerText:'What keeps you going when things are hard?', type:'text', required:true },
    { dimension:'skills', text:'What skills would you like to develop?', simplerText:'What new skill do you want to learn?', type:'text', required:true },
    { dimension:'unique', text:'What is something unique about you?', simplerText:'What makes you different from others?', type:'text', required:false },
    { dimension:'extra', text:'Is there anything else you want to share?', simplerText:'Anything else you would like to add?', type:'text', required:false },
  ];
}

function normalizeSurveyRow(s) {
  if (!s) return s;
  return { ...s, is_anonymous: !!s.is_anonymous, isAnonymous: !!s.is_anonymous, completedCount: s.completed_count ?? 0, versionCount: s.version_count ?? 0 };
}
function normalizeQuestion(q) {
  return { ...q, options: safeJson(q.options_json, []), required: !!q.required, followupEnabled: !!q.followup_enabled, simplerText: q.simpler_text };
}
function safeJson(s, fallback) { try { return JSON.parse(s); } catch { return fallback; } }

function requireAdmin(req, res, next) {
  if (!req.user) return bad(res, 401, 'Authentication required.');
  if (req.user.role !== 'admin') return bad(res, 403, 'Admin access required.');
  next();
}
function requireUser(req, res, next) {
  if (!req.user) return bad(res, 401, 'Authentication required.');
  next();
}
