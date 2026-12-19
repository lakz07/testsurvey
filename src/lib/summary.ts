import type { Answer, GeneratedReport } from './types';

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function splitList(text: string): string[] {
  const raw = text
    .split(/[,;\n]|\band\b|\by\b|\baur\b/gi)
    .map((s) => clean(s))
    .filter((s) => s.length > 1 && s.length < 60);
  // Deduplicate case-insensitively while preserving order.
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const k = item.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(item);
    }
  }
  return out.slice(0, 8);
}

function sentenceCase(text: string): string {
  const t = clean(text);
  if (!t) return t;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function answerFor(answers: Answer[], id: string): string {
  const a = answers.find((x) => x.questionId === id);
  if (!a || a.skipped) return '';
  return clean(a.answer);
}

function firstName(full: string): string {
  const t = clean(full);
  if (!t) return 'You';
  return t.split(/\s+/)[0];
}

function pickKeywords(text: string, fallback: string[]): string[] {
  const items = splitList(text);
  if (items.length > 0) return items;
  const t = clean(text);
  if (!t) return fallback;
  // If no delimiters, return the whole answer as a single item.
  return [sentenceCase(t)];
}

function uniqueNonEmpty(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const it of items.map(clean).filter(Boolean)) {
    const k = it.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(it);
    }
  }
  return out;
}

export function improveAnswer(text: string): string {
  const t = clean(text);
  if (!t) return t;
  // Light cleanup only: normalize spacing/punctuation, capitalize first letter.
  // Do not add facts or change meaning.
  const parts = t
    .split(/(?<=[.!?])\s+/)
    .map((p) => sentenceCase(p.trim()))
    .filter(Boolean);
  let result = parts.join(' ');
  if (result && !/[.!?]$/.test(result) && result.length > 40) result += '.';
  return result;
}

export function generateReport(answers: Answer[]): GeneratedReport {
  const name = answerFor(answers, 'name') || 'Friend';
  const threeWords = answerFor(answers, 'three_words');
  const interestsRaw = answerFor(answers, 'interests');
  const strengthsRaw = answerFor(answers, 'strengths');
  const improveRaw = answerFor(answers, 'improve');
  const goalsRaw = answerFor(answers, 'goals');
  const motivationRaw = answerFor(answers, 'motivation');
  const skillsRaw = answerFor(answers, 'skills');
  const uniqueRaw = answerFor(answers, 'unique');
  const extraRaw = answerFor(answers, 'extra');

  const interests = pickKeywords(interestsRaw, []);
  const strengths = pickKeywords(strengthsRaw, []);
  const improvements = pickKeywords(improveRaw, []);
  const goals = pickKeywords(goalsRaw, []);
  const motivations = pickKeywords(motivationRaw, []);
  const skills = pickKeywords(skillsRaw, []);

  const fn = firstName(name);
  const date = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const introParts: string[] = [];
  introParts.push(`${name} completed this personal survey on ${date}.`);
  if (threeWords) introParts.push(`They described themselves as ${threeWords}.`);
  const intro = introParts.join(' ');

  const summaryBits: string[] = [];
  if (interestsRaw) summaryBits.push(`${fn} shared an interest in ${interestsRaw}.`);
  if (strengthsRaw) summaryBits.push(`They identified strengths such as ${strengthsRaw}.`);
  if (goalsRaw) summaryBits.push(`Their current goals include ${goalsRaw}.`);
  if (motivationRaw) summaryBits.push(`They are motivated by ${motivationRaw}.`);
  if (improveRaw) summaryBits.push(`They also want to improve in ${improveRaw}.`);
  if (skillsRaw) summaryBits.push(`Skills they would like to develop include ${skillsRaw}.`);
  if (uniqueRaw) summaryBits.push(`Something unique they shared: ${uniqueRaw}.`);
  if (extraRaw) summaryBits.push(`Additional note: ${extraRaw}.`);
  const summary =
    summaryBits.length > 0
      ? summaryBits.join(' ')
      : `${fn} completed the survey. Add more answers to build a richer personal profile.`;

  const profileFirstPerson = buildFirstPerson({ fn: name, threeWords, interestsRaw, strengthsRaw, goalsRaw, motivationRaw, skillsRaw, improveRaw, uniqueRaw });
  const profileThirdPerson = buildThirdPerson({ fn, threeWords, interestsRaw, strengthsRaw, goalsRaw, motivationRaw, skillsRaw, improveRaw, uniqueRaw });

  return {
    name,
    date,
    intro,
    summary,
    interests: uniqueNonEmpty(interests),
    strengths: uniqueNonEmpty(strengths),
    improvements: uniqueNonEmpty(improvements),
    goals: uniqueNonEmpty(goals),
    motivations: uniqueNonEmpty(motivations),
    skills: uniqueNonEmpty(skills),
    unique: uniqueRaw,
    additional: extraRaw,
    profileFirstPerson,
    profileThirdPerson,
    answers,
  };
}

function buildFirstPerson(d: {
  fn: string; threeWords: string; interestsRaw: string; strengthsRaw: string; goalsRaw: string;
  motivationRaw: string; skillsRaw: string; improveRaw: string; uniqueRaw: string;
}): string {
  const parts: string[] = [];
  parts.push(`I'm ${d.fn}${d.threeWords ? `, and I would describe myself as ${d.threeWords}` : ''}.`);
  if (d.interestsRaw) parts.push(`I'm interested in ${d.interestsRaw}.`);
  if (d.strengthsRaw) parts.push(`I see my strengths as ${d.strengthsRaw}.`);
  if (d.goalsRaw) parts.push(`Right now, my goals are ${d.goalsRaw}.`);
  if (d.motivationRaw) parts.push(`What keeps me motivated is ${d.motivationRaw}.`);
  if (d.skillsRaw) parts.push(`I'm looking to grow by developing skills in ${d.skillsRaw}.`);
  if (d.improveRaw) parts.push(`I'm also working on improving ${d.improveRaw}.`);
  if (d.uniqueRaw) parts.push(`Something that makes me unique is ${d.uniqueRaw}.`);
  return parts.join(' ');
}

function buildThirdPerson(d: {
  fn: string; threeWords: string; interestsRaw: string; strengthsRaw: string; goalsRaw: string;
  motivationRaw: string; skillsRaw: string; improveRaw: string; uniqueRaw: string;
}): string {
  const parts: string[] = [];
  parts.push(`${d.fn}${d.threeWords ? ` describes themselves as ${d.threeWords}` : ' shared a personal profile'}.`);
  if (d.interestsRaw) parts.push(`Their interests include ${d.interestsRaw}.`);
  if (d.strengthsRaw) parts.push(`They highlighted strengths such as ${d.strengthsRaw}.`);
  if (d.goalsRaw) parts.push(`Their current goals are ${d.goalsRaw}.`);
  if (d.motivationRaw) parts.push(`They are motivated by ${d.motivationRaw}.`);
  if (d.skillsRaw) parts.push(`They want to develop skills in ${d.skillsRaw}.`);
  if (d.improveRaw) parts.push(`They are also focused on improving ${d.improveRaw}.`);
  if (d.uniqueRaw) parts.push(`A unique detail they shared is ${d.uniqueRaw}.`);
  return parts.join(' ');
}

// Adaptive follow-up: return a single follow-up question or null.
// Kept short and only when it adds value. Max 1 follow-up per interview enforced by caller.
export function getFollowUp(questionId: string, answer: string, language: string): { id: string; text: string; simpler: string; placeholder: string } | null {
  const a = answer.toLowerCase();
  const es = language === 'es';
  const hi = language === 'hi';
  const t = (en: string, esT: string, hiT: string) => (es ? esT : hi ? hiT : en);

  if (questionId === 'interests') {
    if (/(comput|coding|program|software|tech|कोड|प्रोग्राम|computad)/i.test(a)) {
      return { id: 'fu_interests_tech', text: t('Which area of computers or tech interests you the most?', '¿Qué área de la tecnología te interesa más?', 'कंप्यूटर/टेक्नोलॉजी का कौन सा क्षेत्र आपको सबसे ज़्यादा पसंद है?'), simpler: t('What part of tech do you like most?', '¿Qué parte de la tecnología te gusta más?', 'टेक का कौन सा हिस्सा सबसे अच्छा लगता है?'), placeholder: t('e.g. web development, AI, games...', 'p. ej. desarrollo web, IA, juegos...', 'जैसे: वेब डेवलपमेंट, AI, गेम्स...') };
    }
    if (/(music|sing|guitar|piano|संगीत|गाना|música)/i.test(a)) {
      return { id: 'fu_interests_music', text: t('What kind of music do you enjoy the most, or do you play an instrument?', '¿Qué tipo de música disfrutas más o tocas algún instrumento?', 'आपको किस तरह का संगीत पसंद है, या क्या आप कोई वाद्य बजाते हैं?'), simpler: t('What music do you like?', '¿Qué música te gusta?', 'आपको कौन सा संगीत पसंद है?'), placeholder: t('e.g. pop, classical, I play guitar...', 'p. ej. pop, clásica, toco la guitarra...', 'जैसे: पॉप, शास्त्रीय, मैं गिटार बजाता हूँ...') };
    }
    if (/(sport|football|basket|cricket|gym|run|खेल|क्रिकेट|deporte)/i.test(a)) {
      return { id: 'fu_interests_sport', text: t('What do you enjoy most about that sport or activity?', '¿Qué es lo que más disfrutas de ese deporte o actividad?', 'उस खेल या गतिविधि में आपको सबसे ज़्यादा क्या पसंद है?'), simpler: t('Why do you like that sport?', '¿Por qué te gusta ese deporte?', 'आपको वह खेल क्यों पसंद है?'), placeholder: t('e.g. teamwork, staying fit, competition...', 'p. ej. trabajo en equipo, estar en forma...', 'जैसे: टीमवर्क, फिट रहना...') };
    }
    if (/(read|book|write|पढ़|लिख|leer|escrib)/i.test(a)) {
      return { id: 'fu_interests_read', text: t('What kind of books or topics do you like most?', '¿Qué tipo de libros o temas te gustan más?', 'आपको किस तरह की किताबें या विषय पसंद हैं?'), simpler: t('What do you like to read?', '¿Qué te gusta leer?', 'आप क्या पढ़ना पसंद करते हैं?'), placeholder: t('e.g. fiction, science, biographies...', 'p. ej. ficción, ciencia, biografías...', 'जैसे: कहानियाँ, विज्ञान...') };
    }
    if (/(art|draw|paint|design|कला|चित्र|arte|dibu)/i.test(a)) {
      return { id: 'fu_interests_art', text: t('What kind of art or design do you enjoy creating?', '¿Qué tipo de arte o diseño disfrutas crear?', 'आप किस तरह की कला या डिज़ाइन बनाना पसंद करते हैं?'), simpler: t('What do you like to create?', '¿Qué te gusta crear?', 'आप क्या बनाना पसंद करते हैं?'), placeholder: t('e.g. digital art, sketches, UI design...', 'p. ej. arte digital, bocetos...', 'जैसे: डिजिटल आर्ट, स्केच...') };
    }
  }

  if (questionId === 'goals') {
    if (/(career|job|work|business|company|नौकरी|करियर|trabajo|negocio)/i.test(a)) {
      return { id: 'fu_goals_career', text: t('What is one small step you can take toward that goal soon?', '¿Cuál es un pequeño paso que puedes dar pronto hacia esa meta?', 'उस लक्ष्य की ओर आप जल्द कौन सा छोटा कदम उठा सकते हैं?'), simpler: t('What is your next step?', '¿Cuál es tu próximo paso?', 'आपका अगला कदम क्या है?'), placeholder: t('e.g. take a course, apply for roles...', 'p. ej. hacer un curso, postularme...', 'जैसे: कोर्स करना, आवेदन करना...') };
    }
    if (/(study|learn|degree|school|college|पढ़ाई|डिग्री|estudi)/i.test(a)) {
      return { id: 'fu_goals_study', text: t('What subject or skill are you most excited to learn?', '¿Qué materia o habilidad te entusiasma más aprender?', 'कौन सा विषय या कौशल सीखने के लिए आप सबसे उत्साहित हैं?'), simpler: t('What do you want to learn most?', '¿Qué es lo que más quieres aprender?', 'आप सबसे ज़्यादा क्या सीखना चाहते हैं?'), placeholder: t('e.g. data science, languages...', 'p. ej. ciencia de datos, idiomas...', 'जैसे: डेटा साइंस, भाषाएँ...') };
    }
  }

  if (questionId === 'strengths') {
    if (a.length > 0 && a.length < 18) {
      return { id: 'fu_strengths_example', text: t('Can you give a small example of when you used that strength?', '¿Puedes dar un pequeño ejemplo de cuándo usaste esa fortaleza?', 'क्या आप एक छोटा उदाहरण दे सकते हैं जब आपने इस ताकत का उपयोग किया?'), simpler: t('When did you use this strength?', '¿Cuándo usaste esta fortaleza?', 'आपने यह ताकत कब इस्तेमाल की?'), placeholder: t('e.g. I helped my team solve a problem...', 'p. ej. ayudé a mi equipo a resolver un problema...', 'जैसे: मैंने टीम की समस्या हल करने में मदद की...') };
    }
  }

  return null;
}
