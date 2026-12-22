const SESSION_USER_KEY = 'nios_pwa_user_cache_v1';

const DEMO_ROLES = [
  { role: 'monitoring_center', label: 'A · Monitoring Center' },
  { role: 'institute', label: 'B · Institute Admin' },
  { role: 'teacher', label: 'C · Teacher / Mentor' },
  { role: 'student', label: 'D · Student' }
];

const DEMO_FALLBACK_PROFILES = {
  monitoring_center: {
    id: 'demo-center-1',
    email: 'coordinator@nios-center.org',
    name: 'Asha Verma',
    role: 'monitoring_center',
    centerCode: 'MC-DEL-01',
    monitoringCenterId: 1,
    authMode: 'demo'
  },
  coordinator: {
    id: 'demo-center-1',
    email: 'coordinator@nios-center.org',
    name: 'Asha Verma',
    role: 'monitoring_center',
    centerCode: 'MC-DEL-01',
    monitoringCenterId: 1,
    authMode: 'demo'
  },
  institute: {
    id: 'demo-institute-1',
    email: 'institute@nios-center.org',
    name: 'Dr. Arvind Kulkarni',
    role: 'institute',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    authMode: 'demo'
  },
  teacher: {
    id: 'demo-teacher-1',
    email: 'mentor@nios-center.org',
    name: 'Rohan Nair',
    role: 'teacher',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    teacherId: 1,
    authMode: 'demo'
  },
  mentor: {
    id: 'demo-teacher-1',
    email: 'mentor@nios-center.org',
    name: 'Rohan Nair',
    role: 'teacher',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    teacherId: 1,
    authMode: 'demo'
  },
  field: {
    id: 'demo-field-1',
    email: 'field@nios-center.org',
    name: 'Meena Kumari',
    role: 'field',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    authMode: 'demo'
  },
  student: {
    id: 'demo-student-1',
    email: 'kavita@nios-learner.org',
    name: 'Kavita Sharma',
    role: 'student',
    centerCode: 'DL-041',
    monitoringCenterId: 1,
    instituteId: 1,
    teacherId: 1,
    studentId: 1,
    authMode: 'demo'
  }
};

export function isDemoModeEnabled() {
  return Boolean(import.meta.env && import.meta.env.VITE_DEMO_MODE === 'true');
}

export function getAvailableDemoRoles() {
  if (!isDemoModeEnabled()) return [];
  return DEMO_ROLES.map((item) => ({ ...item }));
}

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Sessions use HttpOnly cookies; no bearer secret is persisted in localStorage.
export function getStoredToken() {
  return '';
}

export function saveSession(user) {
  const session = { user };
  localStorage.setItem(SESSION_USER_KEY, JSON.stringify(session));
  return session;
}

export function clearSession() {
  localStorage.removeItem(SESSION_USER_KEY);
}

export async function fetchActiveSession() {
  try {
    const res = await fetch('/api/auth', {
      method: 'GET',
      credentials: 'same-origin'
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.user) {
        return saveSession(data.user);
      }
    }
    if (res.status === 401) {
      clearSession();
      return null;
    }
  } catch {
    // Offline: keep cached non-sensitive user profile for display only
  }
  return getStoredSession();
}

export async function signInWithCredentials(email, password) {
  const res = await fetch('/api/auth', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.user) {
    return {
      ok: false,
      status: res.status,
      error: data.error || 'Sign in failed'
    };
  }

  return { ok: true, session: saveSession(data.user) };
}

export async function signOut() {
  try {
    await fetch('/api/auth', {
      method: 'DELETE',
      credentials: 'same-origin'
    });
  } catch {
    // Always clear local cached profile even if offline
  }
  clearSession();
}

export async function signInWithRole(role) {
  if (!isDemoModeEnabled()) {
    throw new Error('Role switching is only available when VITE_DEMO_MODE=true');
  }

  const normalizedRole = String(role || 'coordinator').trim().toLowerCase();
  const fallbackProfile = DEMO_FALLBACK_PROFILES[normalizedRole] || DEMO_FALLBACK_PROFILES.coordinator;

  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'demo_login', role: normalizedRole })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.user) {
        return saveSession(data.user);
      }
    }
  } catch {
    // Offline local demo preview fallback (only reachable when VITE_DEMO_MODE === 'true')
  }

  return saveSession(fallbackProfile);
}
