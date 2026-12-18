/**
 * Database Sync Service for Neon Postgres
 * Bridges frontend state & localStorage with remote Neon Postgres database.
 */

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[dbSync] Failed to cache ${key} in localStorage:`, err?.message || err);
  }
}

// Helper fetch wrapper
async function apiCall(endpoint, method = 'GET', data = null) {
  try {
    const options = {
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (data && method !== 'GET') {
      options.body = JSON.stringify(data);
    }
    const res = await fetch(endpoint, options);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { ok: false, error: err.error || 'Request failed' };
    }
    const json = await res.json();
    return { ok: true, data: json };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// 1. STUDENTS (بيانات الطالب)
export async function syncStudent(student) {
  // Always update localStorage first for instant UI response
  const users = JSON.parse(localStorage.getItem('soroban_users') || '[]');
  const idx = users.findIndex(u => u.id === student.id || u.name === student.name);
  if (idx >= 0) {
    users[idx] = { ...users[idx], ...student };
  } else {
    users.push(student);
  }
  safeSetStorage('soroban_users', users);

  // Sync with Neon Postgres
  const res = await apiCall('/api/students', 'POST', student);
  return res;
}

export async function fetchStudents() {
  const res = await apiCall('/api/students');
  if (res.ok && Array.isArray(res.data)) {
    safeSetStorage('soroban_users', res.data);
    return res.data;
  }
  return JSON.parse(localStorage.getItem('soroban_users') || '[]');
}

// 2. COACHES (بيانات المدرب)
export async function syncCoach(coach) {
  const coaches = JSON.parse(localStorage.getItem('soroban_coaches') || '[]');
  const idx = coaches.findIndex(c => c.id === coach.id);
  if (idx >= 0) {
    coaches[idx] = { ...coaches[idx], ...coach };
  } else {
    coaches.push(coach);
  }
  safeSetStorage('soroban_coaches', coaches);

  return await apiCall('/api/coaches', 'POST', coach);
}

export async function fetchCoaches() {
  const res = await apiCall('/api/coaches');
  if (res.ok && Array.isArray(res.data)) {
    safeSetStorage('soroban_coaches', res.data);
    return res.data;
  }
  return JSON.parse(localStorage.getItem('soroban_coaches') || '[]');
}

// 3. COMPETITIONS (المسابقات)
export async function syncCompetition(competition) {
  const comps = JSON.parse(localStorage.getItem('soroban_competitions') || '[]');
  const idx = comps.findIndex(c => c.id === competition.id);
  if (idx >= 0) {
    comps[idx] = { ...comps[idx], ...competition };
  } else {
    comps.push(competition);
  }
  safeSetStorage('soroban_competitions', comps);

  return await apiCall('/api/competitions', 'POST', competition);
}

export async function fetchCompetitions() {
  const res = await apiCall('/api/competitions');
  if (res.ok && Array.isArray(res.data)) {
    safeSetStorage('soroban_competitions', res.data);
    return res.data;
  }
  return JSON.parse(localStorage.getItem('soroban_competitions') || '[]');
}

// 4. RESULTS (نتائج المسابقات والتدريب)
export async function syncResult(result) {
  const results = JSON.parse(localStorage.getItem('soroban_results') || '[]');
  results.push(result);
  safeSetStorage('soroban_results', results);

  return await apiCall('/api/results', 'POST', result);
}

export async function fetchResults() {
  const res = await apiCall('/api/results');
  if (res.ok && Array.isArray(res.data)) {
    safeSetStorage('soroban_results', res.data);
    return res.data;
  }
  return JSON.parse(localStorage.getItem('soroban_results') || '[]');
}

// 5. DELETIONS & CLEANUP (حذف البيانات العالقة)
export async function deleteStudent(id) {
  const users = JSON.parse(localStorage.getItem('soroban_users') || '[]');
  const filtered = users.filter(u => u.id !== id);
  localStorage.setItem('soroban_users', JSON.stringify(filtered));
  return await apiCall(`/api/students/${encodeURIComponent(id)}`, 'DELETE');
}

export async function deleteCompetition(id) {
  const comps = JSON.parse(localStorage.getItem('soroban_competitions') || '[]');
  const filtered = comps.filter(c => c.id !== id);
  localStorage.setItem('soroban_competitions', JSON.stringify(filtered));
  return await apiCall(`/api/competitions/${encodeURIComponent(id)}`, 'DELETE');
}

export async function deleteResult(id) {
  const results = JSON.parse(localStorage.getItem('soroban_results') || '[]');
  const filtered = results.filter(r => r.id !== id);
  localStorage.setItem('soroban_results', JSON.stringify(filtered));
  return await apiCall(`/api/results/${encodeURIComponent(id)}`, 'DELETE');
}

export async function deleteResultsByLevel(levelId, optionalIds = []) {
  const results = JSON.parse(localStorage.getItem('soroban_results') || '[]');
  const idsToDelete = new Set(optionalIds.map(String));
  const filtered = results.filter(r => {
    if (idsToDelete.size > 0) {
      return !idsToDelete.has(String(r.id));
    }
    return (r.levelId || r.level_id) !== levelId;
  });
  localStorage.setItem('soroban_results', JSON.stringify(filtered));

  // If explicit IDs provided, use batch delete or fallback to level endpoint
  if (optionalIds.length > 0) {
    return await apiCall('/api/results/delete-batch', 'POST', { ids: optionalIds, levelId });
  }
  return await apiCall(`/api/results/level/${encodeURIComponent(levelId)}`, 'DELETE');
}

export async function deleteResultsByIds(ids) {
  const idSet = new Set(ids.map(String));
  const results = JSON.parse(localStorage.getItem('soroban_results') || '[]');
  const filtered = results.filter(r => !idSet.has(String(r.id)));
  localStorage.setItem('soroban_results', JSON.stringify(filtered));
  return await apiCall('/api/results/delete-batch', 'POST', { ids });
}

export async function deleteCoach(id) {
  const coaches = JSON.parse(localStorage.getItem('soroban_coaches') || '[]');
  const filtered = coaches.filter(c => c.id !== id);
  localStorage.setItem('soroban_coaches', JSON.stringify(filtered));
  return await apiCall(`/api/coaches/${encodeURIComponent(id)}`, 'DELETE');
}

export async function clearAllDatabase() {
  localStorage.removeItem('soroban_users');
  localStorage.removeItem('soroban_results');
  localStorage.removeItem('soroban_competitions');
  localStorage.removeItem('soroban_coaches');
  return await apiCall('/api/clear-all', 'POST');
}

// Status checker
export async function checkNeonStatus() {
  return await apiCall('/api/status');
}
