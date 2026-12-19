export type User = { id: string; name: string; email: string; role: 'user' | 'admin'; language: string; createdAt?: string };

async function req<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    credentials: 'include',
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any).error || `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  me: () => req<{ user: User | null }>('/api/auth/me'),
  register: (body: { name: string; email: string; password: string; language?: string }) =>
    req<{ user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    req<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => req<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  surveys: () => req<{ surveys: any[] }>('/api/surveys'),
  survey: (id: string) => req<{ survey: any; version: any; questions: any[] }>(`/api/surveys/${id}`),
  createSurvey: (body: any) => req<{ survey: any; versionId: string }>('/api/surveys', { method: 'POST', body: JSON.stringify(body) }),
  updateSurvey: (id: string, body: any) => req<{ survey: any }>(`/api/surveys/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  setSurveyStatus: (id: string, status: string) => req<{ survey: any }>(`/api/surveys/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }),
  startSubmission: (surveyId: string) => req<{ submission: any; resumed: boolean; answers: any[] }>('/api/submissions/start', { method: 'POST', body: JSON.stringify({ surveyId }) }),
  saveAnswers: (submissionId: string, answers: any[]) => req<{ ok: boolean }>(`/api/submissions/${submissionId}/answers`, { method: 'POST', body: JSON.stringify({ answers }) }),
  completeSubmission: (submissionId: string) => req<{ ok: boolean; summary: any }>(`/api/submissions/${submissionId}/complete`, { method: 'POST' }),
  mySubmissions: () => req<{ submissions: any[] }>('/api/my/submissions'),
  mySubmission: (id: string) => req<{ submission: any; survey: any; answers: any[]; summary: any }>(`/api/my/submissions/${id}`),
  deleteAccount: () => req<{ ok: boolean }>('/api/my/account', { method: 'DELETE' }),
  adminOverview: () => req<{ stats: any; recent: any[] }>('/api/admin/overview'),
  adminUsers: () => req<{ users: any[] }>('/api/admin/users'),
  adminSubmissions: (params: { surveyId?: string; status?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.surveyId) q.set('surveyId', params.surveyId);
    if (params.status) q.set('status', params.status);
    const s = q.toString();
    return req<{ submissions: any[] }>(`/api/admin/submissions${s ? `?${s}` : ''}`);
  },
  adminSubmission: (id: string) => req<{ submission: any; survey: any; user: any; answers: any[]; summary: any }>(`/api/admin/submissions/${id}`),
  adminAnalytics: (surveyId?: string) => req<any>(`/api/admin/analytics${surveyId ? `?surveyId=${encodeURIComponent(surveyId)}` : ''}`),
  adminAiQuery: (question: string, surveyId?: string) => req<{ answer: string; meta: any }>('/api/admin/ai-query', { method: 'POST', body: JSON.stringify({ question, surveyId: surveyId || null }) }),
  exportCsvUrl: (surveyId?: string) => `/api/admin/export.csv${surveyId ? `?surveyId=${encodeURIComponent(surveyId)}` : ''}`,
};
