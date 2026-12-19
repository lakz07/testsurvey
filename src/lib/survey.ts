import type { Question, SurveyLength } from './types';

export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'EspaÃ±ol' },
  { code: 'hi', label: 'à¤¹à¤¿à¤¨à¥à¤¦à¥€' },
] as const;

const QUESTIONS_EN: Question[] = [
  {
    id: 'name',
    dimension: 'identity',
    text: 'What should we call you?',
    simpler: 'What is your name or nickname?',
    placeholder: 'e.g. Alex, Sam, Priya...',
  },
  {
    id: 'three_words',
    dimension: 'personality',
    text: 'How would you describe yourself in three words?',
    simpler: 'Pick three words that describe you.',
    placeholder: 'e.g. curious, kind, creative',
  },
  {
    id: 'interests',
    dimension: 'interests',
    text: 'What are your main interests or hobbies?',
    simpler: 'What do you enjoy doing in your free time?',
    placeholder: 'e.g. reading, coding, music, sports...',
  },
  {
    id: 'strengths',
    dimension: 'strengths',
    text: 'What are your strengths?',
    simpler: 'What are you good at?',
    placeholder: 'e.g. problem-solving, teamwork, staying calm...',
  },
  {
    id: 'improve',
    dimension: 'growth',
    text: 'What is one thing you want to improve about yourself?',
    simpler: 'What is something you want to get better at?',
    placeholder: 'e.g. public speaking, time management...',
  },
  {
    id: 'goals',
    dimension: 'goals',
    text: 'What are your main goals right now?',
    simpler: 'What do you want to achieve?',
    placeholder: 'e.g. finish my degree, start a business...',
  },
  {
    id: 'motivation',
    dimension: 'motivation',
    text: 'What motivates you?',
    simpler: 'What keeps you going when things are hard?',
    placeholder: 'e.g. my family, learning new things...',
  },
  {
    id: 'skills',
    dimension: 'skills',
    text: 'What skills would you like to develop?',
    simpler: 'What new skill do you want to learn?',
    placeholder: 'e.g. writing, coding, leadership...',
  },
  {
    id: 'unique',
    dimension: 'unique',
    text: 'What is something unique about you?',
    simpler: 'What makes you different from others?',
    placeholder: 'e.g. I can learn languages quickly...',
  },
  {
    id: 'extra',
    dimension: 'extra',
    text: 'Is there anything else you want to share?',
    simpler: 'Anything else you would like to add?',
    placeholder: 'Anything on your mind...',
    optional: true,
  },
];

// Quick mode picks the most essential questions.
const QUICK_IDS = new Set(['name', 'three_words', 'interests', 'goals', 'strengths']);

export function getQuestions(length: SurveyLength, language: string): Question[] {
  // For now we ship full English content; Spanish/Hindi use the same structure with translated prompts.
  const base = language === 'es' ? QUESTIONS_ES : language === 'hi' ? QUESTIONS_HI : QUESTIONS_EN;
  return length === 'quick' ? base.filter((q) => QUICK_IDS.has(q.id)) : base;
}

const QUESTIONS_ES: Question[] = [
  { id: 'name', dimension: 'identity', text: 'Â¿CÃ³mo te gustarÃ­a que te llamemos?', simpler: 'Â¿CuÃ¡l es tu nombre o apodo?', placeholder: 'p. ej. Alex, Sam, Priya...' },
  { id: 'three_words', dimension: 'personality', text: 'Â¿CÃ³mo te describirÃ­as en tres palabras?', simpler: 'Elige tres palabras que te describan.', placeholder: 'p. ej. curioso, amable, creativo' },
  { id: 'interests', dimension: 'interests', text: 'Â¿CuÃ¡les son tus principales intereses o pasatiempos?', simpler: 'Â¿QuÃ© te gusta hacer en tu tiempo libre?', placeholder: 'p. ej. leer, programar, mÃºsica...' },
  { id: 'strengths', dimension: 'strengths', text: 'Â¿CuÃ¡les son tus fortalezas?', simpler: 'Â¿En quÃ© eres bueno/a?', placeholder: 'p. ej. resolver problemas, trabajar en equipo...' },
  { id: 'improve', dimension: 'growth', text: 'Â¿QuÃ© es algo que te gustarÃ­a mejorar de ti mismo/a?', simpler: 'Â¿En quÃ© te gustarÃ­a mejorar?', placeholder: 'p. ej. hablar en pÃºblico, gestionar el tiempo...' },
  { id: 'goals', dimension: 'goals', text: 'Â¿CuÃ¡les son tus metas principales ahora mismo?', simpler: 'Â¿QuÃ© quieres lograr?', placeholder: 'p. ej. terminar mis estudios, iniciar un negocio...' },
  { id: 'motivation', dimension: 'motivation', text: 'Â¿QuÃ© te motiva?', simpler: 'Â¿QuÃ© te anima cuando las cosas son difÃ­ciles?', placeholder: 'p. ej. mi familia, aprender cosas nuevas...' },
  { id: 'skills', dimension: 'skills', text: 'Â¿QuÃ© habilidades te gustarÃ­a desarrollar?', simpler: 'Â¿QuÃ© nueva habilidad quieres aprender?', placeholder: 'p. ej. escritura, programaciÃ³n, liderazgo...' },
  { id: 'unique', dimension: 'unique', text: 'Â¿QuÃ© es algo Ãºnico sobre ti?', simpler: 'Â¿QuÃ© te hace diferente a los demÃ¡s?', placeholder: 'p. ej. aprendo idiomas rÃ¡pido...' },
  { id: 'extra', dimension: 'extra', text: 'Â¿Hay algo mÃ¡s que quieras compartir?', simpler: 'Â¿Algo mÃ¡s que quieras aÃ±adir?', placeholder: 'Lo que tengas en mente...', optional: true },
];

const QUESTIONS_HI: Question[] = [
  { id: 'name', dimension: 'identity', text: 'à¤¹à¤® à¤†à¤ªà¤•à¥‹ à¤•à¥à¤¯à¤¾ à¤¬à¥à¤²à¤¾à¤à¤‚?', simpler: 'à¤†à¤ªà¤•à¤¾ à¤¨à¤¾à¤® à¤¯à¤¾ à¤‰à¤ªà¤¨à¤¾à¤® à¤•à¥à¤¯à¤¾ à¤¹à¥ˆ?', placeholder: 'à¤œà¥ˆà¤¸à¥‡: Alex, Sam, Priya...' },
  { id: 'three_words', dimension: 'personality', text: 'à¤†à¤ª à¤…à¤ªà¤¨à¥‡ à¤†à¤ª à¤•à¥‹ à¤¤à¥€à¤¨ à¤¶à¤¬à¥à¤¦à¥‹à¤‚ à¤®à¥‡à¤‚ à¤•à¥ˆà¤¸à¥‡ à¤¬à¤¤à¤¾à¤à¤‚à¤—à¥‡?', simpler: 'à¤…à¤ªà¤¨à¥‡ à¤²à¤¿à¤ à¤¤à¥€à¤¨ à¤¶à¤¬à¥à¤¦ à¤šà¥à¤¨à¥‡à¤‚à¥¤', placeholder: 'à¤œà¥ˆà¤¸à¥‡: à¤œà¤¿à¤œà¥à¤žà¤¾à¤¸à¥, à¤¦à¤¯à¤¾à¤²à¥, à¤°à¤šà¤¨à¤¾à¤¤à¥à¤®à¤•' },
  { id: 'interests', dimension: 'interests', text: 'à¤†à¤ªà¤•à¥€ à¤®à¥à¤–à¥à¤¯ à¤°à¥à¤šà¤¿à¤¯à¤¾à¤ à¤¯à¤¾ à¤¶à¥Œà¤• à¤•à¥à¤¯à¤¾ à¤¹à¥ˆà¤‚?', simpler: 'à¤–à¤¾à¤²à¥€ à¤¸à¤®à¤¯ à¤®à¥‡à¤‚ à¤†à¤ªà¤•à¥‹ à¤•à¥à¤¯à¤¾ à¤•à¤°à¤¨à¤¾ à¤ªà¤¸à¤‚à¤¦ à¤¹à¥ˆ?', placeholder: 'à¤œà¥ˆà¤¸à¥‡: à¤ªà¤¢à¤¼à¤¨à¤¾, à¤•à¥‹à¤¡à¤¿à¤‚à¤—, à¤¸à¤‚à¤—à¥€à¤¤...' },
  { id: 'strengths', dimension: 'strengths', text: 'à¤†à¤ªà¤•à¥€ à¤¤à¤¾à¤•à¤¤ à¤•à¥à¤¯à¤¾ à¤¹à¥ˆà¤‚?', simpler: 'à¤†à¤ª à¤•à¤¿à¤¸ à¤šà¥€à¤œà¤¼ à¤®à¥‡à¤‚ à¤…à¤šà¥à¤›à¥‡ à¤¹à¥ˆà¤‚?', placeholder: 'à¤œà¥ˆà¤¸à¥‡: à¤¸à¤®à¤¸à¥à¤¯à¤¾ à¤¹à¤² à¤•à¤°à¤¨à¤¾, à¤Ÿà¥€à¤® à¤µà¤°à¥à¤•...' },
  { id: 'improve', dimension: 'growth', text: 'à¤†à¤ª à¤…à¤ªà¤¨à¥‡ à¤†à¤ª à¤®à¥‡à¤‚ à¤•à¥à¤¯à¤¾ à¤¸à¥à¤§à¤¾à¤°à¤¨à¤¾ à¤šà¤¾à¤¹à¤¤à¥‡ à¤¹à¥ˆà¤‚?', simpler: 'à¤†à¤ª à¤•à¤¿à¤¸ à¤šà¥€à¤œà¤¼ à¤®à¥‡à¤‚ à¤¬à¥‡à¤¹à¤¤à¤° à¤¹à¥‹à¤¨à¤¾ à¤šà¤¾à¤¹à¤¤à¥‡ à¤¹à¥ˆà¤‚?', placeholder: 'à¤œà¥ˆà¤¸à¥‡: à¤¸à¤¾à¤°à¥à¤µà¤œà¤¨à¤¿à¤• à¤¬à¥‹à¤²à¤¨à¤¾, à¤¸à¤®à¤¯ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨...' },
  { id: 'goals', dimension: 'goals', text: 'à¤…à¤­à¥€ à¤†à¤ªà¤•à¥‡ à¤®à¥à¤–à¥à¤¯ à¤²à¤•à¥à¤·à¥à¤¯ à¤•à¥à¤¯à¤¾ à¤¹à¥ˆà¤‚?', simpler: 'à¤†à¤ª à¤•à¥à¤¯à¤¾ à¤¹à¤¾à¤¸à¤¿à¤² à¤•à¤°à¤¨à¤¾ à¤šà¤¾à¤¹à¤¤à¥‡ à¤¹à¥ˆà¤‚?', placeholder: 'à¤œà¥ˆà¤¸à¥‡: à¤ªà¤¢à¤¼à¤¾à¤ˆ à¤ªà¥‚à¤°à¥€ à¤•à¤°à¤¨à¤¾, à¤¬à¤¿à¤œà¤¼à¤¨à¥‡à¤¸ à¤¶à¥à¤°à¥‚ à¤•à¤°à¤¨à¤¾...' },
  { id: 'motivation', dimension: 'motivation', text: 'à¤†à¤ªà¤•à¥‹ à¤•à¥à¤¯à¤¾ à¤ªà¥à¤°à¥‡à¤°à¤¿à¤¤ à¤•à¤°à¤¤à¤¾ à¤¹à¥ˆ?', simpler: 'à¤®à¥à¤¶à¥à¤•à¤¿à¤² à¤¸à¤®à¤¯ à¤®à¥‡à¤‚ à¤†à¤ªà¤•à¥‹ à¤•à¥à¤¯à¤¾ à¤†à¤—à¥‡ à¤¬à¤¢à¤¼à¤¾à¤¤à¤¾ à¤¹à¥ˆ?', placeholder: 'à¤œà¥ˆà¤¸à¥‡: à¤®à¥‡à¤°à¤¾ à¤ªà¤°à¤¿à¤µà¤¾à¤°, à¤¨à¤ˆ à¤šà¥€à¤œà¤¼à¥‡à¤‚ à¤¸à¥€à¤–à¤¨à¤¾...' },
  { id: 'skills', dimension: 'skills', text: 'à¤†à¤ª à¤•à¥Œà¤¨ à¤¸à¥‡ à¤•à¥Œà¤¶à¤² à¤µà¤¿à¤•à¤¸à¤¿à¤¤ à¤•à¤°à¤¨à¤¾ à¤šà¤¾à¤¹à¤¤à¥‡ à¤¹à¥ˆà¤‚?', simpler: 'à¤†à¤ª à¤•à¥Œà¤¨ à¤¸à¤¾ à¤¨à¤¯à¤¾ à¤•à¥Œà¤¶à¤² à¤¸à¥€à¤–à¤¨à¤¾ à¤šà¤¾à¤¹à¤¤à¥‡ à¤¹à¥ˆà¤‚?', placeholder: 'à¤œà¥ˆà¤¸à¥‡: à¤²à¥‡à¤–à¤¨, à¤•à¥‹à¤¡à¤¿à¤‚à¤—, à¤¨à¥‡à¤¤à¥ƒà¤¤à¥à¤µ...' },
  { id: 'unique', dimension: 'unique', text: 'à¤†à¤ªà¤®à¥‡à¤‚ à¤•à¥à¤› à¤…à¤¨à¥‹à¤–à¤¾ à¤•à¥à¤¯à¤¾ à¤¹à¥ˆ?', simpler: 'à¤†à¤ª à¤¦à¥‚à¤¸à¤°à¥‹à¤‚ à¤¸à¥‡ à¤…à¤²à¤— à¤•à¥ˆà¤¸à¥‡ à¤¹à¥ˆà¤‚?', placeholder: 'à¤œà¥ˆà¤¸à¥‡: à¤®à¥ˆà¤‚ à¤œà¤²à¥à¤¦à¥€ à¤­à¤¾à¤·à¤¾à¤à¤ à¤¸à¥€à¤– à¤²à¥‡à¤¤à¤¾/à¤²à¥‡à¤¤à¥€ à¤¹à¥‚à¤...' },
  { id: 'extra', dimension: 'extra', text: 'à¤•à¥à¤¯à¤¾ à¤†à¤ª à¤•à¥à¤› à¤”à¤° à¤¸à¤¾à¤à¤¾ à¤•à¤°à¤¨à¤¾ à¤šà¤¾à¤¹à¤¤à¥‡ à¤¹à¥ˆà¤‚?', simpler: 'à¤•à¥à¤› à¤”à¤° à¤œà¥‹à¤¡à¤¼à¤¨à¤¾ à¤šà¤¾à¤¹à¥‡à¤‚à¤—à¥‡?', placeholder: 'à¤œà¥‹ à¤­à¥€ à¤†à¤ªà¤•à¥‡ à¤®à¤¨ à¤®à¥‡à¤‚ à¤¹à¥‹...', optional: true },
];

export function uiText(language: string) {
  const es = language === 'es';
  const hi = language === 'hi';
  return {
    startSurvey: es ? 'Iniciar mi encuesta' : hi ? 'à¤®à¥‡à¤°à¥€ à¤¸à¤°à¥à¤µà¥‡ à¤¶à¥à¤°à¥‚ à¤•à¤°à¥‡à¤‚' : 'Start My Survey',
    startSurveyDesc: es ? 'Responde escribiendo a tu ritmo.' : hi ? 'à¤…à¤ªà¤¨à¥€ à¤—à¤¤à¤¿ à¤¸à¥‡ à¤Ÿà¤¾à¤‡à¤ª à¤•à¤°à¤•à¥‡ à¤œà¤µà¤¾à¤¬ à¤¦à¥‡à¤‚à¥¤' : 'Answer questions by typing at your own pace.',
    talkToAi: es ? 'Hablar con la IA' : hi ? 'AI à¤¸à¥‡ à¤¬à¤¾à¤¤ à¤•à¤°à¥‡à¤‚' : 'Talk to AI',
    talkToAiDesc: es ? 'Responde con tu voz, como una conversaciÃ³n.' : hi ? 'à¤…à¤ªà¤¨à¥€ à¤†à¤µà¤¾à¤œà¤¼ à¤®à¥‡à¤‚ à¤œà¤µà¤¾à¤¬ à¤¦à¥‡à¤‚, à¤œà¥ˆà¤¸à¥‡ à¤¬à¤¾à¤¤à¤šà¥€à¤¤à¥¤' : 'Answer with your voice, like a conversation.',
    quick: es ? 'Encuesta rÃ¡pida (5 preguntas)' : hi ? 'à¤¤à¥à¤µà¤°à¤¿à¤¤ à¤¸à¤°à¥à¤µà¥‡ (5 à¤ªà¥à¤°à¤¶à¥à¤¨)' : 'Quick Survey (5 questions)',
    full: es ? 'Encuesta completa (10 preguntas)' : hi ? 'à¤ªà¥‚à¤°à¤¾ à¤¸à¤°à¥à¤µà¥‡ (10 à¤ªà¥à¤°à¤¶à¥à¤¨)' : 'Full Survey (10 questions)',
    next: es ? 'Siguiente' : hi ? 'à¤…à¤—à¤²à¤¾' : 'Next',
    skip: es ? 'Omitir pregunta' : hi ? 'à¤ªà¥à¤°à¤¶à¥à¤¨ à¤›à¥‹à¤¡à¤¼à¥‡à¤‚' : 'Skip question',
    simpler: es ? 'Hazla mÃ¡s simple' : hi ? 'à¤‡à¤¸à¥‡ à¤¸à¤°à¤² à¤¬à¤¨à¤¾à¤à¤‚' : 'Make it simpler',
    back: es ? 'AtrÃ¡s' : hi ? 'à¤ªà¥€à¤›à¥‡' : 'Back',
    review: es ? 'Revisar respuestas' : hi ? 'à¤œà¤µà¤¾à¤¬ à¤¦à¥‡à¤–à¥‡à¤‚' : 'Review answers',
    generate: es ? 'Generar mi hoja de encuesta' : hi ? 'à¤®à¥‡à¤°à¥€ à¤¸à¤°à¥à¤µà¥‡ à¤¶à¥€à¤Ÿ à¤¬à¤¨à¤¾à¤à¤‚' : 'Generate my survey sheet',
    edit: es ? 'Editar' : hi ? 'à¤¸à¤‚à¤ªà¤¾à¤¦à¤¿à¤¤ à¤•à¤°à¥‡à¤‚' : 'Edit',
    download: es ? 'Descargar PDF' : hi ? 'PDF à¤¡à¤¾à¤‰à¤¨à¤²à¥‹à¤¡ à¤•à¤°à¥‡à¤‚' : 'Download PDF',
    print: es ? 'VersiÃ³n imprimible' : hi ? 'à¤ªà¥à¤°à¤¿à¤‚à¤Ÿ à¤¸à¤‚à¤¸à¥à¤•à¤°à¤£' : 'Printable version',
    regenerate: es ? 'Regenerar resumen' : hi ? 'à¤¸à¤¾à¤°à¤¾à¤‚à¤¶ à¤«à¤¿à¤° à¤¬à¤¨à¤¾à¤à¤‚' : 'Regenerate summary',
    startOver: es ? 'Empezar de nuevo' : hi ? 'à¤«à¤¿à¤° à¤¸à¥‡ à¤¶à¥à¤°à¥‚ à¤•à¤°à¥‡à¤‚' : 'Start over',
    deleteData: es ? 'Borrar mis respuestas' : hi ? 'à¤®à¥‡à¤°à¥‡ à¤œà¤µà¤¾à¤¬ à¤®à¤¿à¤Ÿà¤¾à¤à¤‚' : 'Delete my responses',
    listening: es ? 'Escuchando...' : hi ? 'à¤¸à¥à¤¨ à¤°à¤¹à¤¾ à¤¹à¥‚à¤...' : 'Listening...',
    tapToSpeak: es ? 'Toca para hablar' : hi ? 'à¤¬à¥‹à¤²à¤¨à¥‡ à¤•à¥‡ à¤²à¤¿à¤ à¤Ÿà¥ˆà¤ª à¤•à¤°à¥‡à¤‚' : 'Tap to speak',
    stop: es ? 'Detener' : hi ? 'à¤°à¥‹à¤•à¥‡à¤‚' : 'Stop',
    transcript: es ? 'TranscripciÃ³n en vivo' : hi ? 'à¤²à¤¾à¤‡à¤µ à¤Ÿà¥à¤°à¤¾à¤‚à¤¸à¤•à¥à¤°à¤¿à¤ªà¥à¤Ÿ' : 'Live transcript',
    useAnswer: es ? 'Usar esta respuesta' : hi ? 'à¤¯à¤¹ à¤œà¤µà¤¾à¤¬ à¤‰à¤ªà¤¯à¥‹à¤— à¤•à¤°à¥‡à¤‚' : 'Use this answer',
    privacyNote: es ? 'Modo privado: tus respuestas se quedan en este dispositivo. No se guardan grabaciones.' : hi ? 'à¤ªà¥à¤°à¤¾à¤‡à¤µà¥‡à¤¸à¥€ à¤®à¥‹à¤¡: à¤†à¤ªà¤•à¥‡ à¤œà¤µà¤¾à¤¬ à¤‡à¤¸à¥€ à¤¡à¤¿à¤µà¤¾à¤‡à¤¸ à¤ªà¤° à¤°à¤¹à¤¤à¥‡ à¤¹à¥ˆà¤‚à¥¤ à¤°à¤¿à¤•à¥‰à¤°à¥à¤¡à¤¿à¤‚à¤— à¤¸à¥‡à¤µ à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹à¤¤à¥€à¥¤' : 'Privacy mode: your answers stay on this device. No recordings are stored.',
    questionOf: (i: number, total: number) => (es ? `Pregunta ${i} de ${total}` : hi ? `à¤ªà¥à¤°à¤¶à¥à¤¨ ${i} / ${total}` : `Question ${i} of ${total}`),
    remaining: (n: number) => (es ? `${n} restante${n === 1 ? '' : 's'}` : hi ? `${n} à¤¬à¤¾à¤•à¥€` : `${n} remaining`),
    welcomeTitle: es ? 'ConÃ³cete mejor' : hi ? 'à¤–à¥à¤¦ à¤•à¥‹ à¤¬à¥‡à¤¹à¤¤à¤° à¤œà¤¾à¤¨à¥‡à¤‚' : 'Get to know yourself better',
    welcomeSub: es
      ? 'Responde unas pocas preguntas sencillas y la IA crearÃ¡ una hoja de encuesta personal clara y profesional.'
      : hi
        ? 'à¤•à¥à¤› à¤†à¤¸à¤¾à¤¨ à¤¸à¤µà¤¾à¤²à¥‹à¤‚ à¤•à¥‡ à¤œà¤µà¤¾à¤¬ à¤¦à¥‡à¤‚ à¤”à¤° AI à¤†à¤ªà¤•à¥‡ à¤²à¤¿à¤ à¤à¤• à¤¸à¤¾à¤«à¤¼, à¤ªà¥‡à¤¶à¥‡à¤µà¤° à¤µà¥à¤¯à¤•à¥à¤¤à¤¿à¤—à¤¤ à¤¸à¤°à¥à¤µà¥‡ à¤¶à¥€à¤Ÿ à¤¬à¤¨à¤¾à¤à¤—à¤¾à¥¤'
        : 'Answer a few simple questions and AI will create a clean, professional personal survey sheet for you.',
    chooseMode: es ? 'Elige cÃ³mo quieres responder' : hi ? 'à¤œà¤µà¤¾à¤¬ à¤¦à¥‡à¤¨à¥‡ à¤•à¤¾ à¤¤à¤°à¥€à¤•à¤¾ à¤šà¥à¤¨à¥‡à¤‚' : 'Choose how you want to answer',
    voiceUnsupported: es ? 'La voz no estÃ¡ disponible en este navegador. Puedes escribir tus respuestas.' : hi ? 'à¤‡à¤¸ à¤¬à¥à¤°à¤¾à¤‰à¤œà¤¼à¤° à¤®à¥‡à¤‚ à¤†à¤µà¤¾à¤œà¤¼ à¤‰à¤ªà¤²à¤¬à¥à¤§ à¤¨à¤¹à¥€à¤‚ à¤¹à¥ˆà¥¤ à¤†à¤ª à¤Ÿà¤¾à¤‡à¤ª à¤•à¤° à¤¸à¤•à¤¤à¥‡ à¤¹à¥ˆà¤‚à¥¤' : 'Voice is not available in this browser. You can type your answers instead.',
    profileTitle: es ? 'Tu hoja de encuesta personal' : hi ? 'à¤†à¤ªà¤•à¥€ à¤µà¥à¤¯à¤•à¥à¤¤à¤¿à¤—à¤¤ à¤¸à¤°à¥à¤µà¥‡ à¤¶à¥€à¤Ÿ' : 'Your Personal Survey Sheet',
    reviewTitle: es ? 'Revisa tus respuestas' : hi ? 'à¤…à¤ªà¤¨à¥‡ à¤œà¤µà¤¾à¤¬à¥‹à¤‚ à¤•à¥€ à¤¸à¤®à¥€à¤•à¥à¤·à¤¾ à¤•à¤°à¥‡à¤‚' : 'Review your answers',
    reviewSub: es ? 'Puedes editar cualquier respuesta antes de generar tu hoja.' : hi ? 'à¤¶à¥€à¤Ÿ à¤¬à¤¨à¤¾à¤¨à¥‡ à¤¸à¥‡ à¤ªà¤¹à¤²à¥‡ à¤†à¤ª à¤•à¥‹à¤ˆ à¤­à¥€ à¤œà¤µà¤¾à¤¬ à¤¬à¤¦à¤² à¤¸à¤•à¤¤à¥‡ à¤¹à¥ˆà¤‚à¥¤' : 'You can edit any answer before generating your sheet.',
  };
}

export type UIText = ReturnType<typeof uiText>;

