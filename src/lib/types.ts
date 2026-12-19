export type Mode = 'text' | 'voice';
export type Template = 'minimal' | 'colorful' | 'professional';
export type SurveyLength = 'quick' | 'full';

export interface Question {
  id: string;
  text: string;
  simpler: string;
  placeholder: string;
  dimension: 'identity' | 'personality' | 'interests' | 'strengths' | 'growth' | 'goals' | 'motivation' | 'skills' | 'unique' | 'extra';
  optional?: boolean;
}

export interface Answer {
  questionId: string;
  question: string;
  answer: string;
  skipped: boolean;
}

export interface SurveyDraft {
  mode: Mode;
  length: SurveyLength;
  language: string;
  answers: Answer[];
  createdAt: string;
}

export interface GeneratedReport {
  name: string;
  date: string;
  intro: string;
  summary: string;
  interests: string[];
  strengths: string[];
  improvements: string[];
  goals: string[];
  motivations: string[];
  skills: string[];
  unique: string;
  additional: string;
  profileFirstPerson: string;
  profileThirdPerson: string;
  answers: Answer[];
}
