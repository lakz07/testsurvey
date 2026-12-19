import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, initDb, get, run, uid, nowIso } from './db.js';
import { createSession, getUserBySessionToken, hashPassword, sanitizeUser } from './auth.js';
import { router } from './routes.js';
import { router2 } from './routes_more.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Attach user from session cookie
app.use((req, _res, next) => {
  const token = req.cookies?.ss_session;
  req.user = getUserBySessionToken(token);
  next();
});

app.use('/api', router);
app.use('/api', router2);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Serve built frontend (production)
const distDir = path.join(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Error handler
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ error: status === 400 ? 'Bad request' : 'Internal server error' });
});

function seed() {
  initDb();
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@selfscope.local';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin123!';
  const existingAdmin = get("SELECT id FROM users WHERE role='admin' LIMIT 1");
  if (!existingAdmin) {
    const id = uid('usr_');
    const now = nowIso();
    run(`INSERT INTO users (id,name,email,password_hash,role,language,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)`,
      id, 'Administrator', adminEmail.toLowerCase(), hashPassword(adminPassword), 'admin', 'en', now, now);
    console.log(`[seed] Admin created: ${adminEmail} / ${adminPassword}`);
  } else {
    console.log('[seed] Admin exists.');
  }

  const surveyCount = get('SELECT COUNT(*) as n FROM surveys')?.n || 0;
  if (surveyCount === 0) {
    const admin = get("SELECT id FROM users WHERE role='admin' LIMIT 1");
    const surveyId = uid('srv_');
    const now = nowIso();
    run(`INSERT INTO surveys (id,title,description,objective,status,is_anonymous,created_by,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
      surveyId,
      'Personal Growth & Wellbeing Survey',
      'A friendly survey to understand your interests, strengths, goals, and growth areas.',
      'Collect personal self-reflection responses and generate a personal profile summary.',
      'published', 0, admin.id, now, now);
    const vId = uid('sv_');
    run(`INSERT INTO survey_versions (id,survey_id,version_num,title,description,config_json,created_at) VALUES (?,?,?,?,?,?,?)`,
      vId, surveyId, 1, 'Personal Growth & Wellbeing Survey', 'Default version', '{}', now);
    const qs = [
      { d:'identity', t:'What should we call you?', s:'What is your name or nickname?', type:'text', req:1 },
      { d:'personality', t:'How would you describe yourself in three words?', s:'Pick three words that describe you.', type:'text', req:1 },
      { d:'interests', t:'What are your main interests or hobbies?', s:'What do you enjoy doing in your free time?', type:'text', req:1 },
      { d:'strengths', t:'What are your strengths?', s:'What are you good at?', type:'text', req:1 },
      { d:'growth', t:'What is one thing you want to improve about yourself?', s:'What is something you want to get better at?', type:'text', req:1 },
      { d:'goals', t:'What are your main goals right now?', s:'What do you want to achieve?', type:'text', req:1 },
      { d:'motivation', t:'What motivates you?', s:'What keeps you going when things are hard?', type:'text', req:1 },
      { d:'skills', t:'What skills would you like to develop?', s:'What new skill do you want to learn?', type:'text', req:1 },
      { d:'satisfaction', t:'How satisfied do you feel with your personal growth right now?', s:'Rate your growth satisfaction.', type:'scale', req:0, min:1, max:5 },
      { d:'extra', t:'Is there anything else you want to share?', s:'Anything else you would like to add?', type:'text', req:0 },
    ];
    qs.forEach((q, i) => {
      run(`INSERT INTO questions (id,survey_version_id,position,dimension,text,simpler_text,type,required,options_json,scale_min,scale_max,followup_enabled)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        uid('q_'), vId, i+1, q.d, q.t, q.s, q.type, q.req, '[]', q.min ?? null, q.max ?? null, 1);
    });
    console.log('[seed] Default survey created.');
  }
}

seed();
const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.log(`SelfScope server running on http://localhost:${port}`);
});


