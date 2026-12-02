import {
  Subject,
  Student,
  Staff,
  ScoreRecord,
  AttendanceRecord,
  InterestRecord,
  CommentRecord,
  PublishedResults,
  JhsSubmission,
  GradeSetting,
  BECE_MOCK_SUBJECTS,
  MockAssignment,
  MockSubmission,
  MockExamSummary,
  MockStudentSummary,
  MockStudentSubjectResult,
  EnrolledSchool,
  SchoolBranding,
  SALAFIYA_LOGO_URL,
} from '../types';
import {
  supabase,
  toSafeId,
  subscribeToTableChanges,
  testSupabaseConnection,
  SupabaseUserProfile,
} from './supabase';
import { generateSchoolCrestDataUrl } from './logoHelper';
import type { RealtimeChannel } from '@supabase/supabase-js';

export const DEFAULT_SCHOOL_ID = 'salafiya';

const normalizeSchoolId = (raw?: string | null): string => {
  const cleaned = (raw || '').trim();
  if (!cleaned || cleaned.toLowerCase() === DEFAULT_SCHOOL_ID) {
    return DEFAULT_SCHOOL_ID;
  }
  return toSafeId(cleaned.toUpperCase());
};

const resolveInitialSchoolId = (): string => {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlSchool = params.get('school');
      if (urlSchool && urlSchool.trim()) {
        const normalized = normalizeSchoolId(urlSchool);
        localStorage.setItem('sms_active_school_id', normalized);
        return normalized;
      }
      const stored = localStorage.getItem('sms_active_school_id');
      if (stored && stored.trim()) {
        return normalizeSchoolId(stored);
      }
    } catch {}
  }
  return DEFAULT_SCHOOL_ID;
};

const getActivePortalSessionId = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('sms_session_id');
  } catch {
    return null;
  }
};

let activeSchoolId: string = resolveInitialSchoolId();
let schemaReadyFlag = true;
let lastSchemaMessage = '';

export const getDatabaseSchemaStatus = () => ({
  schemaReady: schemaReadyFlag,
  message: lastSchemaMessage,
});

// Root registry of enrolled partner schools (never scoped by tenant)
let enrolledSchoolsCache: EnrolledSchool[] = [];

// Tenant-scoped in-memory caches
let subjectsCache: Subject[] = [];
let studentsCache: Student[] = [];
let staffCache: Staff[] = [];
let scoresCache: ScoreRecord[] = [];
let attendanceCache: AttendanceRecord[] = [];
let interestsCache: InterestRecord[] = [];
let commentsCache: CommentRecord[] = [];
let publishedResultsCache: PublishedResults[] = [];
let jhsSubmissionsCache: JhsSubmission[] = [];
let gradingKG_Cache: GradeSetting[] = [];
let gradingB1B6_Cache: GradeSetting[] = [];
let gradingB7B8_Cache: GradeSetting[] = [];
let settingsCache: Record<string, string> = {};
let mockAssignmentsCache: MockAssignment[] = [];
let mockSubmissionsCache: MockSubmission[] = [];
let mockSummariesCache: MockExamSummary[] = [];
let hasPublishedResultsFlag = false;

let databaseReadyResolver: (() => void) | null = null;
let databaseReadyPromise: Promise<void> = new Promise<void>((resolve) => {
  databaseReadyResolver = resolve;
});

const resetDatabaseReadyPromise = () => {
  databaseReadyPromise = new Promise<void>((resolve) => {
    databaseReadyResolver = resolve;
  });
};

const markDatabaseReady = () => {
  if (databaseReadyResolver) {
    databaseReadyResolver();
    databaseReadyResolver = null;
  }
};

export const awaitDatabaseReady = async () => {
  return databaseReadyPromise;
};

// Write queue to guarantee sequential execution and prevent out-of-order upserts
let writeQueue: Promise<void> = Promise.resolve();
const enqueueWrite = (task: () => Promise<void>): Promise<void> => {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
};

const emitSyncError = (message: string) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sms_sync_error', { detail: message }));
  }
};

const handleSchemaError = (err: unknown) => {
  const msg = err instanceof Error ? err.message : String((err as any)?.message || err);
  const code = (err as any)?.code || '';
  if (
    code === 'PGRST202' ||
    code === 'PGRST205' ||
    msg.includes('Could not find the function') ||
    msg.includes('Could not find the table')
  ) {
    schemaReadyFlag = false;
    lastSchemaMessage =
      'Supabase connected, but database tables/functions are not initialized yet. Please run supabase/schema.sql in your Supabase SQL Editor.';
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sms_schema_status_changed'));
    }
  }
};

const mapSchoolRow = (row: any): EnrolledSchool => ({
  id: row.id,
  schoolCode: row.school_code ?? row.schoolCode ?? row.id,
  name: row.name,
  location: row.location || 'Ghana',
  contactPhone: row.contact_phone ?? row.contactPhone ?? '',
  headteacherName: row.headteacher_name ?? row.headteacherName ?? '',
  adminPasscode: row.admin_passcode ?? row.adminPasscode ?? '',
  logoUrl: row.logo_url ?? row.logoUrl ?? '',
  status: (row.status === 'approved' ? 'approved' : 'pending'),
  isPortalOpen: Boolean(row.is_portal_open ?? row.isPortalOpen),
  closedReason: row.closed_reason ?? row.closedReason ?? '',
  createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  updatedAt: row.updated_at ?? row.updatedAt ?? new Date().toISOString(),
  approvedAt: row.approved_at ?? row.approvedAt ?? null,
});

export const loadPublicSchools = async (): Promise<void> => {
  try {
    const { data, error } = await supabase.rpc('rpc_get_public_schools');
    if (error) {
      handleSchemaError(error);
      return;
    }
    schemaReadyFlag = true;
    lastSchemaMessage = '';
    const list = Array.isArray(data) ? data.map(mapSchoolRow) : [];
    // Preserve adminPasscode for schools already fetched by super_admin if present
    const passMap = new Map(enrolledSchoolsCache.map(s => [s.id, s.adminPasscode]));
    enrolledSchoolsCache = list
      .map(s => ({ ...s, adminPasscode: s.adminPasscode || passMap.get(s.id) || '' }))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sms_schools_updated'));
      window.dispatchEvent(new CustomEvent('sms_data_updated'));
    }
  } catch (err) {
    handleSchemaError(err);
  }
};

export const loadAdminSchools = async (): Promise<void> => {
  try {
    const sessionId = getActivePortalSessionId();
    const { data, error } = await supabase.rpc('rpc_list_schools_admin', {
      p_session_id: sessionId,
    });
    if (error) return;
    if (Array.isArray(data)) {
      enrolledSchoolsCache = data.map(mapSchoolRow).sort((a, b) => a.name.localeCompare(b.name));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sms_schools_updated'));
        window.dispatchEvent(new CustomEvent('sms_data_updated'));
      }
    }
  } catch {}
};

const clearTenantCaches = () => {
  subjectsCache = [];
  studentsCache = [];
  staffCache = [];
  scoresCache = [];
  attendanceCache = [];
  interestsCache = [];
  commentsCache = [];
  publishedResultsCache = [];
  jhsSubmissionsCache = [];
  gradingKG_Cache = [];
  gradingB1B6_Cache = [];
  gradingB7B8_Cache = [];
  settingsCache = {};
  mockAssignmentsCache = [];
  mockSubmissionsCache = [];
  mockSummariesCache = [];
  hasPublishedResultsFlag = false;
};

export const refreshTenantBundle = async (schoolId: string = activeSchoolId): Promise<void> => {
  try {
    const sessionId = getActivePortalSessionId();
    const { data, error } = await supabase.rpc('rpc_load_school_bundle', {
      p_school_id: schoolId,
      p_session_id: sessionId,
    });

    if (error) {
      handleSchemaError(error);
      markDatabaseReady();
      return;
    }

    schemaReadyFlag = true;
    lastSchemaMessage = '';

    if (!data || data.authorized === false) {
      clearTenantCaches();
      hasPublishedResultsFlag = Boolean(data?.has_published_results);
      markDatabaseReady();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sms_data_updated'));
      }
      return;
    }

    subjectsCache = Array.isArray(data.subjects) ? data.subjects : [];
    studentsCache = Array.isArray(data.students) ? data.students : [];
    staffCache = Array.isArray(data.staff) ? data.staff : [];
    scoresCache = Array.isArray(data.scores) ? data.scores : [];
    attendanceCache = Array.isArray(data.attendance) ? data.attendance : [];
    interestsCache = Array.isArray(data.interests) ? data.interests : [];
    commentsCache = Array.isArray(data.comments) ? data.comments : [];
    publishedResultsCache = Array.isArray(data.published_results) ? data.published_results : [];
    jhsSubmissionsCache = Array.isArray(data.jhs_submissions) ? data.jhs_submissions : [];
    settingsCache = data.settings && typeof data.settings === 'object' ? data.settings : {};
    mockAssignmentsCache = Array.isArray(data.mock_assignments) ? data.mock_assignments : [];
    mockSubmissionsCache = Array.isArray(data.mock_submissions) ? data.mock_submissions : [];
    mockSummariesCache = Array.isArray(data.mock_summaries) ? data.mock_summaries : [];

    const allGrades = Array.isArray(data.grading_scales) ? data.grading_scales : [];
    gradingKG_Cache = allGrades.filter((g: any) => g.level === 'KG');
    gradingB1B6_Cache = allGrades.filter((g: any) => g.level === 'B1-B6');
    gradingB7B8_Cache = allGrades.filter((g: any) => g.level === 'B7-B8');

    hasPublishedResultsFlag = publishedResultsCache.some(r => r.isOnline);

    if (schoolId === DEFAULT_SCHOOL_ID && data.role === 'admin') {
      await loadAdminSchools();
    }

    markDatabaseReady();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sms_data_updated'));
    }
  } catch (err) {
    handleSchemaError(err);
    markDatabaseReady();
  }
};

let realtimeChannel: RealtimeChannel | null = null;
let realtimeRefreshTimer: ReturnType<typeof setTimeout> | null = null;

const attachTenantRealtime = (schoolId: string) => {
  if (realtimeChannel) {
    try {
      supabase.removeChannel(realtimeChannel);
    } catch {}
    realtimeChannel = null;
  }

  realtimeChannel = subscribeToTableChanges(
    `tenant-${schoolId}`,
    [
      'schools',
      'subjects',
      'students',
      'staff',
      'scores',
      'attendance',
      'interests',
      'comments',
      'published_results',
      'jhs_submissions',
      'grading_scales',
      'school_settings',
      'mock_assignments',
      'mock_submissions',
      'mock_summaries',
    ],
    () => {
      if (realtimeRefreshTimer) clearTimeout(realtimeRefreshTimer);
      realtimeRefreshTimer = setTimeout(() => {
        loadPublicSchools();
        refreshTenantBundle(activeSchoolId);
      }, 250);
    }
  );
};

// Initial startup bootstrap
(async () => {
  try {
    const conn = await testSupabaseConnection();
    schemaReadyFlag = conn.schemaReady;
    lastSchemaMessage = conn.schemaReady ? '' : conn.message;
    await loadPublicSchools();
    await refreshTenantBundle(activeSchoolId);
    attachTenantRealtime(activeSchoolId);
  } catch {
    markDatabaseReady();
  }
})();

export const getActiveSchoolId = (): string => activeSchoolId;

export const setActiveSchoolId = async (nextSchoolId: string): Promise<void> => {
  const normalized = normalizeSchoolId(nextSchoolId);
  if (normalized === activeSchoolId) return;

  activeSchoolId = normalized;
  try {
    localStorage.setItem('sms_active_school_id', normalized);
  } catch {}

  clearTenantCaches();
  resetDatabaseReadyPromise();
  attachTenantRealtime(normalized);
  await refreshTenantBundle(normalized);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sms_school_changed', { detail: normalized }));
    window.dispatchEvent(new CustomEvent('sms_data_updated'));
  }
};

const syncTableRows = async <T>(
  table: string,
  newData: T[],
  cache: T[],
  getId: (item: T) => string,
  transformRow?: (item: T) => any
) => {
  const changedRows: any[] = [];
  for (const item of newData) {
    const docId = getId(item);
    if (!docId) continue;
    const cachedItem = cache.find(c => getId(c) === docId);
    if (!cachedItem || JSON.stringify(cachedItem) !== JSON.stringify(item)) {
      changedRows.push(transformRow ? transformRow(item) : item);
    }
  }

  if (changedRows.length === 0) return;

  return enqueueWrite(async () => {
    const CHUNK_SIZE = 200;
    const sessionId = getActivePortalSessionId();
    for (let i = 0; i < changedRows.length; i += CHUNK_SIZE) {
      const chunk = changedRows.slice(i, i + CHUNK_SIZE);
      const { error } = await supabase.rpc('rpc_upsert_school_data', {
        p_school_id: activeSchoolId,
        p_table: table,
        p_rows: chunk,
        p_session_id: sessionId,
      });
      if (error) {
        handleSchemaError(error);
        console.error(`Error syncing table ${table} to Supabase:`, error);
        emitSyncError(`Could not save ${table.replace(/_/g, ' ')}: ${error.message}`);
        throw new Error(error.message);
      }
    }
  });
};

// ================= MULTI-SCHOOL REGISTRY & BRANDING =================

export const getEnrolledSchools = (): EnrolledSchool[] => enrolledSchoolsCache;

export const getActiveEnrolledSchool = (): EnrolledSchool | null => {
  if (activeSchoolId === DEFAULT_SCHOOL_ID) return null;
  return (
    enrolledSchoolsCache.find(
      s => s.id === activeSchoolId || s.schoolCode.trim().toUpperCase() === activeSchoolId
    ) || null
  );
};

export const findEnrolledSchool = async (codeOrId: string): Promise<EnrolledSchool | null> => {
  const target = normalizeSchoolId(codeOrId);
  if (!target || target === DEFAULT_SCHOOL_ID) return null;

  const cached = enrolledSchoolsCache.find(
    s => s.id === target || s.schoolCode.trim().toUpperCase() === target
  );
  if (cached) return cached;

  await loadPublicSchools();
  return (
    enrolledSchoolsCache.find(
      s => s.id === target || s.schoolCode.trim().toUpperCase() === target
    ) || null
  );
};

export const saveEnrolledSchool = async (school: EnrolledSchool): Promise<void> => {
  const idx = enrolledSchoolsCache.findIndex(s => s.id === school.id);
  if (idx > -1) {
    enrolledSchoolsCache[idx] = school;
  } else {
    enrolledSchoolsCache = [...enrolledSchoolsCache, school].sort((a, b) => a.name.localeCompare(b.name));
  }

  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_upsert_school_data', {
      p_school_id: DEFAULT_SCHOOL_ID,
      p_table: 'schools',
      p_rows: [school],
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      emitSyncError(`Could not save partner school: ${error.message}`);
      throw new Error(error.message);
    }
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sms_schools_updated'));
    window.dispatchEvent(new CustomEvent('sms_data_updated'));
  }
};

export const deleteEnrolledSchool = async (schoolId: string): Promise<void> => {
  const safeId = toSafeId(schoolId);
  enrolledSchoolsCache = enrolledSchoolsCache.filter(s => s.id !== safeId);

  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_delete_school_record', {
      p_school_id: DEFAULT_SCHOOL_ID,
      p_table: 'schools',
      p_key: safeId,
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      emitSyncError(`Could not remove partner school: ${error.message}`);
      throw new Error(error.message);
    }
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sms_schools_updated'));
    window.dispatchEvent(new CustomEvent('sms_data_updated'));
  }
};

export const getActiveSchoolBranding = (): SchoolBranding => {
  if (activeSchoolId === DEFAULT_SCHOOL_ID) {
    return {
      id: DEFAULT_SCHOOL_ID,
      name: 'Salafiya Islamic Basic School',
      location: 'New Suame, Kumasi',
      logoUrl: SALAFIYA_LOGO_URL,
      isDefaultSchool: true,
    };
  }
  const school = getActiveEnrolledSchool();
  if (school) {
    return {
      id: school.id,
      name: school.name,
      location: school.location || 'Ghana',
      logoUrl:
        school.logoUrl && school.logoUrl.trim()
          ? school.logoUrl.trim()
          : generateSchoolCrestDataUrl(school.name),
      isDefaultSchool: false,
    };
  }
  return {
    id: activeSchoolId,
    name: activeSchoolId,
    location: 'Partner School Portal',
    logoUrl: generateSchoolCrestDataUrl(activeSchoolId),
    isDefaultSchool: false,
  };
};

// ================= PORTAL & SUPABASE AUTHENTICATION =================

export const verifyAdminPasscode = async (
  passcode: string,
  schoolId: string = activeSchoolId
): Promise<boolean> => {
  try {
    const { data, error } = await supabase.rpc('rpc_verify_admin_passcode', {
      p_school_id: normalizeSchoolId(schoolId),
      p_passcode: passcode,
    });
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
};

export const portalLoginWithCredentials = async (
  role: 'student' | 'staff' | 'mock_staff' | 'admin',
  opts: { identifier?: string; passcode?: string; schoolId?: string }
): Promise<{
  ok: boolean;
  error?: string;
  sessionId?: string;
  userDetails?: any;
  schoolId?: string;
}> => {
  const targetSchool = normalizeSchoolId(opts.schoolId || activeSchoolId);
  try {
    const { data, error } = await supabase.rpc('rpc_portal_login', {
      p_school_id: targetSchool,
      p_role: role,
      p_identifier: opts.identifier || null,
      p_passcode: opts.passcode || null,
    });
    if (error) {
      handleSchemaError(error);
      return { ok: false, error: error.message || 'Login failed.' };
    }
    if (!data || !data.ok) {
      return { ok: false, error: data?.error || 'Invalid credentials.' };
    }
    if (data.session_id) {
      try {
        localStorage.setItem('sms_session_id', data.session_id);
      } catch {}
    }
    await refreshTenantBundle(targetSchool);
    return {
      ok: true,
      sessionId: data.session_id,
      userDetails: data.user_details,
      schoolId: data.school_id,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unable to reach Supabase.' };
  }
};

export const registerAuthAccount = async (params: {
  email: string;
  password: string;
  fullName: string;
  role: 'admin' | 'staff' | 'student';
  schoolId?: string;
  identifier?: string;
  passcode?: string;
}): Promise<{
  ok: boolean;
  needsEmailConfirmation?: boolean;
  profile?: SupabaseUserProfile;
  error?: string;
}> => {
  const targetSchool = normalizeSchoolId(params.schoolId || activeSchoolId);
  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined,
      data: {
        full_name: params.fullName.trim(),
        role: params.role,
        school_id: targetSchool,
        linked_identifier: (params.identifier || '').trim().toUpperCase(),
      },
    },
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  if (!data.session) {
    return {
      ok: true,
      needsEmailConfirmation: true,
    };
  }

  const { data: profileData, error: profError } = await supabase.rpc('rpc_register_user_profile', {
    p_school_id: targetSchool,
    p_role: params.role,
    p_full_name: params.fullName.trim(),
    p_identifier: params.identifier?.trim() || null,
    p_passcode: params.passcode?.trim() || null,
  });

  if (profError) {
    await supabase.auth.signOut();
    return { ok: false, error: profError.message };
  }

  await refreshTenantBundle(targetSchool);
  return { ok: true, profile: profileData as SupabaseUserProfile };
};

export const loginAuthAccount = async (params: {
  email: string;
  password: string;
  linkFallback?: {
    role: 'admin' | 'staff' | 'student';
    schoolId?: string;
    identifier?: string;
    passcode?: string;
    fullName?: string;
  };
}): Promise<{
  ok: boolean;
  needsProfileLink?: boolean;
  profile?: SupabaseUserProfile;
  userDetails?: any;
  error?: string;
}> => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: params.email.trim(),
    password: params.password,
  });

  if (error || !data.user) {
    return { ok: false, error: error?.message || 'Sign in failed.' };
  }

  let { data: prof, error: profErr } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', data.user.id)
    .maybeSingle();

  if (profErr) {
    handleSchemaError(profErr);
    return { ok: false, error: profErr.message };
  }

  if (!prof && params.linkFallback) {
    const targetSchool = normalizeSchoolId(params.linkFallback.schoolId || activeSchoolId);
    const { data: linkedProf, error: linkErr } = await supabase.rpc('rpc_register_user_profile', {
      p_school_id: targetSchool,
      p_role: params.linkFallback.role,
      p_full_name:
        params.linkFallback.fullName ||
        (data.user.user_metadata?.full_name as string) ||
        params.email.split('@')[0],
      p_identifier: params.linkFallback.identifier || null,
      p_passcode: params.linkFallback.passcode || null,
    });
    if (linkErr) {
      return { ok: false, error: linkErr.message };
    }
    prof = linkedProf;
  }

  if (!prof) {
    return {
      ok: true,
      needsProfileLink: true,
    };
  }

  const profile = prof as SupabaseUserProfile;
  await setActiveSchoolId(profile.school_id);
  await refreshTenantBundle(profile.school_id);

  let userDetails: any = { username: 'admin', schoolId: profile.school_id, email: profile.email };
  if (profile.role === 'staff') {
    userDetails =
      staffCache.find(s => s.staffId.toUpperCase() === (profile.linked_identifier || '').toUpperCase()) ||
      null;
  } else if (profile.role === 'student') {
    userDetails =
      studentsCache.find(
        s => s.admissionNumber.toUpperCase() === (profile.linked_identifier || '').toUpperCase()
      ) || null;
  }

  return { ok: true, profile, userDetails };
};

export const completeAuthProfileLink = async (params: {
  role: 'admin' | 'staff' | 'student';
  schoolId?: string;
  identifier?: string;
  passcode?: string;
  fullName?: string;
}): Promise<{ ok: boolean; profile?: SupabaseUserProfile; userDetails?: any; error?: string }> => {
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) {
    return { ok: false, error: 'Please sign in first.' };
  }
  const targetSchool = normalizeSchoolId(params.schoolId || activeSchoolId);
  const { data: linkedProf, error } = await supabase.rpc('rpc_register_user_profile', {
    p_school_id: targetSchool,
    p_role: params.role,
    p_full_name:
      params.fullName ||
      (userRes.user.user_metadata?.full_name as string) ||
      userRes.user.email ||
      'User',
    p_identifier: params.identifier || null,
    p_passcode: params.passcode || null,
  });
  if (error) {
    return { ok: false, error: error.message };
  }

  const profile = linkedProf as SupabaseUserProfile;
  await setActiveSchoolId(profile.school_id);
  await refreshTenantBundle(profile.school_id);

  let userDetails: any = { username: 'admin', schoolId: profile.school_id, email: profile.email };
  if (profile.role === 'staff') {
    userDetails =
      staffCache.find(s => s.staffId.toUpperCase() === (profile.linked_identifier || '').toUpperCase()) ||
      null;
  } else if (profile.role === 'student') {
    userDetails =
      studentsCache.find(
        s => s.admissionNumber.toUpperCase() === (profile.linked_identifier || '').toUpperCase()
      ) || null;
  }

  return { ok: true, profile, userDetails };
};

export const requestAuthPasswordReset = async (email: string): Promise<{ ok: boolean; error?: string }> => {
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
};

export const updateAuthPassword = async (newPassword: string): Promise<{ ok: boolean; error?: string }> => {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
};

export const restoreSupabaseAuthSession = async (): Promise<{
  profile: SupabaseUserProfile;
  userDetails: any;
} | null> => {
  try {
    const { data } = await supabase.auth.getSession();
    if (!data?.session?.user) return null;

    const { data: prof } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', data.session.user.id)
      .maybeSingle();

    if (!prof) return null;
    const profile = prof as SupabaseUserProfile;

    if (profile.school_id && profile.school_id !== activeSchoolId) {
      await setActiveSchoolId(profile.school_id);
    } else {
      await refreshTenantBundle(profile.school_id);
    }

    let userDetails: any = { username: 'admin', schoolId: profile.school_id, email: profile.email };
    if (profile.role === 'staff') {
      userDetails =
        staffCache.find(s => s.staffId.toUpperCase() === (profile.linked_identifier || '').toUpperCase()) ||
        null;
    } else if (profile.role === 'student') {
      userDetails =
        studentsCache.find(
          s => s.admissionNumber.toUpperCase() === (profile.linked_identifier || '').toUpperCase()
        ) || null;
    }

    return { profile, userDetails };
  } catch {
    return null;
  }
};

export const logoutAllSessions = async (sessionId: string | null): Promise<void> => {
  if (sessionId) {
    await deleteLoginSession(sessionId);
  }
  try {
    await supabase.auth.signOut();
  } catch {}
  clearTenantCaches();
};

export const findStudentByAdmission = async (admissionNumber: string): Promise<Student | null> => {
  const formatInput = (admissionNumber || '').trim().toUpperCase();
  if (!formatInput) return null;

  const fromCache = studentsCache.find(s => s.admissionNumber.trim().toUpperCase() === formatInput);
  if (fromCache) return fromCache;

  const res = await portalLoginWithCredentials('student', {
    identifier: formatInput,
    schoolId: activeSchoolId,
  });
  if (res.ok && res.userDetails) {
    return res.userDetails as Student;
  }
  return null;
};

export const findStaffById = async (staffId: string): Promise<Staff | null> => {
  const inputId = (staffId || '').trim().toUpperCase();
  if (!inputId) return null;

  const fromCache = staffCache.find(s => s.staffId.trim().toUpperCase() === inputId);
  if (fromCache) return fromCache;

  const res = await portalLoginWithCredentials('staff', {
    identifier: inputId,
    schoolId: activeSchoolId,
  });
  if (res.ok && res.userDetails) {
    return res.userDetails as Staff;
  }
  return null;
};

// ================= SYNCHRONOUS CACHE GETTERS & PERSISTENT SETTERS =================

export const getSubjects = (): Subject[] => subjectsCache;
export const getStudents = (): Student[] => studentsCache;
export const getStaff = (): Staff[] => staffCache;
export const getScoreRecords = (): ScoreRecord[] => scoresCache;
export const getAttendanceRecords = (): AttendanceRecord[] => attendanceCache;
export const getInterestRecords = (): InterestRecord[] => interestsCache;
export const getCommentRecords = (): CommentRecord[] => commentsCache;
export const getPublishedResults = (): PublishedResults[] => publishedResultsCache;
export const getJhsSubmissions = (): JhsSubmission[] => jhsSubmissionsCache;
export const hasPublishedResultsOnline = (): boolean =>
  hasPublishedResultsFlag || publishedResultsCache.some(r => r.isOnline);

export const saveSubjects = (data: Subject[]) => {
  const prev = subjectsCache;
  subjectsCache = data;
  syncTableRows('subjects', data, prev, item => item.id).catch(console.error);
};

export const saveStudents = (data: Student[]) => {
  const prev = studentsCache;
  studentsCache = data;
  syncTableRows('students', data, prev, item => item.admissionNumber).catch(console.error);
};

export const saveStaff = (data: Staff[]) => {
  const prev = staffCache;
  staffCache = data;
  syncTableRows('staff', data, prev, item => item.staffId).catch(console.error);
};

export const deleteStudent = async (admissionNumber: string) => {
  studentsCache = studentsCache.filter(s => s.admissionNumber !== admissionNumber);
  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_delete_school_record', {
      p_school_id: activeSchoolId,
      p_table: 'students',
      p_key: admissionNumber,
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      console.error('Error deleting student from Supabase:', error);
      emitSyncError(`Could not delete student: ${error.message}`);
    }
  });
};

export const deleteStaff = async (staffId: string) => {
  staffCache = staffCache.filter(s => s.staffId !== staffId);
  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_delete_school_record', {
      p_school_id: activeSchoolId,
      p_table: 'staff',
      p_key: staffId,
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      console.error('Error deleting staff from Supabase:', error);
      emitSyncError(`Could not delete staff member: ${error.message}`);
    }
  });
};

export const deleteSubject = async (subjectId: string) => {
  subjectsCache = subjectsCache.filter(s => s.id !== subjectId);
  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_delete_school_record', {
      p_school_id: activeSchoolId,
      p_table: 'subjects',
      p_key: subjectId,
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      console.error('Error deleting subject from Supabase:', error);
      emitSyncError(`Could not delete subject: ${error.message}`);
    }
  });
};

export const saveScoreRecords = (data: ScoreRecord[]) => {
  const prev = scoresCache;
  scoresCache = data;
  syncTableRows('scores', data, prev, item => `${item.studentId}_${item.subjectId}`).catch(console.error);
};

export const saveAttendanceRecords = (data: AttendanceRecord[]) => {
  const prev = attendanceCache;
  attendanceCache = data;
  syncTableRows('attendance', data, prev, item => item.studentId).catch(console.error);
};

export const saveInterestRecords = (data: InterestRecord[]) => {
  const prev = interestsCache;
  interestsCache = data;
  syncTableRows('interests', data, prev, item => item.studentId).catch(console.error);
};

export const saveCommentRecords = (data: CommentRecord[]) => {
  const prev = commentsCache;
  commentsCache = data;
  syncTableRows('comments', data, prev, item => item.studentId).catch(console.error);
};

export const savePublishedResults = (data: PublishedResults[]) => {
  const prev = publishedResultsCache;
  publishedResultsCache = data;
  hasPublishedResultsFlag = data.some(r => r.isOnline);
  syncTableRows('published_results', data, prev, item => item.className).catch(console.error);
};

export const saveJhsSubmissions = (data: JhsSubmission[]) => {
  const prev = jhsSubmissionsCache;
  jhsSubmissionsCache = data;
  syncTableRows('jhs_submissions', data, prev, item => `${item.className}_${item.subjectId}`).catch(
    console.error
  );
};

// ================= SCHOOL SETTINGS =================

const getSettingVal = (key: string, defaultVal: string): string => {
  return settingsCache[key] !== undefined ? settingsCache[key] : defaultVal;
};

const saveSettingVal = async (key: string, value: string) => {
  settingsCache[key] = value;
  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_upsert_school_data', {
      p_school_id: activeSchoolId,
      p_table: 'school_settings',
      p_rows: [{ key, value }],
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      console.error(`Error saving setting [${key}] to Supabase:`, error);
      emitSyncError(`Could not save setting: ${error.message}`);
    }
  });
};

export const getAcademicYear = (): string => getSettingVal('academicYear', '');
export const saveAcademicYear = (val: string) => saveSettingVal('academicYear', val);

export const getAcademicTerm = (): string => getSettingVal('academicTerm', '');
export const saveAcademicTerm = (val: string) => saveSettingVal('academicTerm', val);

export const getTotalAttendanceKG = (): number => parseInt(getSettingVal('totalAttendanceKG', '0'), 10) || 0;
export const saveTotalAttendanceKG = (val: number) => saveSettingVal('totalAttendanceKG', val.toString());

export const getTotalAttendancePrimary = (): number =>
  parseInt(getSettingVal('totalAttendancePrimary', '0'), 10) || 0;
export const saveTotalAttendancePrimary = (val: number) =>
  saveSettingVal('totalAttendancePrimary', val.toString());

export const getTotalAttendanceJHS = (): number => parseInt(getSettingVal('totalAttendanceJHS', '0'), 10) || 0;
export const saveTotalAttendanceJHS = (val: number) => saveSettingVal('totalAttendanceJHS', val.toString());

export const getVacationDateKG = (): string => getSettingVal('vacationDateKG', '');
export const saveVacationDateKG = (val: string) => saveSettingVal('vacationDateKG', val);

export const getVacationDatePrimary = (): string => getSettingVal('vacationDatePrimary', '');
export const saveVacationDatePrimary = (val: string) => saveSettingVal('vacationDatePrimary', val);

export const getVacationDateJHS = (): string => getSettingVal('vacationDateJHS', '');
export const saveVacationDateJHS = (val: string) => saveSettingVal('vacationDateJHS', val);

export const getReopeningDateKG = (): string => getSettingVal('reopeningDateKG', '');
export const saveReopeningDateKG = (val: string) => saveSettingVal('reopeningDateKG', val);

export const getReopeningDatePrimary = (): string => getSettingVal('reopeningDatePrimary', '');
export const saveReopeningDatePrimary = (val: string) => saveSettingVal('reopeningDatePrimary', val);

export const getReopeningDateJHS = (): string => getSettingVal('reopeningDateJHS', '');
export const saveReopeningDateJHS = (val: string) => saveSettingVal('reopeningDateJHS', val);

export const getSystemExpired = (): boolean => getSettingVal('systemExpired', 'false') === 'true';
export const saveSystemExpired = (val: boolean) => saveSettingVal('systemExpired', val ? 'true' : 'false');

export const getHeadteacherName = (): string => {
  const configured = getSettingVal('headteacherName', '');
  if (configured) return configured;
  const school = getActiveEnrolledSchool();
  return school?.headteacherName || '';
};
export const saveHeadteacherName = (val: string) => saveSettingVal('headteacherName', val);

export const getClassTeacherName = (className: string): string => {
  const staffList = staffCache;
  const cls = (className || '').toUpperCase().trim();
  const isJhsClass = ['B7', 'B8', 'B9'].includes(cls);

  if (isJhsClass) {
    const teacher = staffList.find(
      s =>
        s.isB7ToB9 &&
        s.isMainClassTeacher &&
        s.mainClasses?.map(c => c.toUpperCase().trim()).includes(cls)
    );
    return teacher ? teacher.name : '';
  } else {
    const teacher = staffList.find(s => !s.isB7ToB9 && s.className?.toUpperCase().trim() === cls);
    return teacher ? teacher.name : '';
  }
};

export interface ReportCardOptions {
  showHeader: boolean;
  showWatermark: boolean;
  showPupilData: boolean;
  showPosition: boolean;
  showAttendance: boolean;
  showInterest: boolean;
  showDates: boolean;
  showSubjectRank: boolean;
  showComments: boolean;
  showVerification: boolean;
}

export const getReportCardOptions = (): ReportCardOptions => {
  return {
    showHeader: getSettingVal('reportOpt_showHeader', 'true') === 'true',
    showWatermark: getSettingVal('reportOpt_showWatermark', 'true') === 'true',
    showPupilData: getSettingVal('reportOpt_showPupilData', 'true') === 'true',
    showPosition: getSettingVal('reportOpt_showPosition', 'true') === 'true',
    showAttendance: getSettingVal('reportOpt_showAttendance', 'true') === 'true',
    showInterest: getSettingVal('reportOpt_showInterest', 'true') === 'true',
    showDates: getSettingVal('reportOpt_showDates', 'true') === 'true',
    showSubjectRank: getSettingVal('reportOpt_showSubjectRank', 'true') === 'true',
    showComments: getSettingVal('reportOpt_showComments', 'true') === 'true',
    showVerification: getSettingVal('reportOpt_showVerification', 'true') === 'true',
  };
};

export const saveReportCardOptions = async (options: ReportCardOptions) => {
  const rows: { key: string; value: string }[] = [];
  Object.entries(options).forEach(([key, val]) => {
    const settingKey = `reportOpt_${key}`;
    const strVal = val ? 'true' : 'false';
    settingsCache[settingKey] = strVal;
    rows.push({ key: settingKey, value: strVal });
  });

  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_upsert_school_data', {
      p_school_id: activeSchoolId,
      p_table: 'school_settings',
      p_rows: rows,
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      console.error('Error saving report card options:', error);
      emitSyncError(`Could not save report options: ${error.message}`);
    }
  });
};

export const getStaffPortalDraft = async (staffId: string): Promise<Record<string, any>> => {
  try {
    const sessionId = getActivePortalSessionId();
    const { data, error } = await supabase.rpc('rpc_get_staff_draft', {
      p_school_id: activeSchoolId,
      p_staff_id: staffId,
      p_session_id: sessionId,
    });
    if (!error && data && typeof data === 'object') {
      return data as Record<string, any>;
    }
  } catch (err) {
    console.error('Error getting staff draft from Supabase:', err);
  }
  return {};
};

export const saveStaffPortalDraft = async (staffId: string, data: Record<string, any>) => {
  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_save_staff_draft', {
      p_school_id: activeSchoolId,
      p_staff_id: staffId,
      p_data: data,
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      console.error('Error saving staff draft to Supabase:', error);
      emitSyncError(`Could not save draft: ${error.message}`);
    }
  });
};

export const getCompletedCA = (className: string, staffId: string): string[] => {
  const val = getSettingVal(`completed_ca_${className}_${staffId}`, '[]');
  try {
    return JSON.parse(val);
  } catch {
    return [];
  }
};

export const saveCompletedCA = (className: string, staffId: string, val: string[]) => {
  saveSettingVal(`completed_ca_${className}_${staffId}`, JSON.stringify(val));
};

export const getCompletedExam = (className: string, staffId: string): string[] => {
  const val = getSettingVal(`completed_exam_${className}_${staffId}`, '[]');
  try {
    return JSON.parse(val);
  } catch {
    return [];
  }
};

export const saveCompletedExam = (className: string, staffId: string, val: string[]) => {
  saveSettingVal(`completed_exam_${className}_${staffId}`, JSON.stringify(val));
};

export const clearAllData = async () => {
  await clearSelectedData({
    students: true,
    staff: true,
    subjects: true,
    scores: true,
    attendance: true,
    grading: true,
    settings: true,
  });
};

export const clearSelectedData = async (options: {
  students?: boolean;
  staff?: boolean;
  subjects?: boolean;
  scores?: boolean;
  attendance?: boolean;
  grading?: boolean;
  settings?: boolean;
}) => {
  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_clear_school_data', {
      p_school_id: activeSchoolId,
      p_options: options,
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      throw new Error(error.message);
    }
  });
  await refreshTenantBundle(activeSchoolId);
};

// ================= GRADING SYSTEM =================

const DEFAULT_BECE_GRADES: GradeSetting[] = [
  { id: '1', grade: '1', minScore: 90, maxScore: 100, remark: 'Excellent' },
  { id: '2', grade: '2', minScore: 80, maxScore: 89, remark: 'Very Good' },
  { id: '3', grade: '3', minScore: 70, maxScore: 79, remark: 'Good' },
  { id: '4', grade: '4', minScore: 60, maxScore: 69, remark: 'High Average' },
  { id: '5', grade: '5', minScore: 55, maxScore: 59, remark: 'Average' },
  { id: '6', grade: '6', minScore: 50, maxScore: 54, remark: 'Low Average' },
  { id: '7', grade: '7', minScore: 45, maxScore: 49, remark: 'Pass' },
  { id: '8', grade: '8', minScore: 40, maxScore: 44, remark: 'Weak Pass' },
  { id: '9', grade: '9', minScore: 0, maxScore: 39, remark: 'Fail' },
];

export const getClassLevel = (className: string): 'KG' | 'B1-B6' | 'B7-B8' => {
  const cls = className.toUpperCase();
  if (cls.startsWith('KG')) return 'KG';
  if (['B1', 'B2', 'B3', 'B4', 'B5', 'B6'].includes(cls)) return 'B1-B6';
  return 'B7-B8';
};

export const getSubjectLevelForClass = (className: string): 'KG' | 'B1-B3' | 'B4-B6' | 'B7-B9' => {
  const cls = (className || '').toUpperCase().trim();
  if (cls.startsWith('KG')) return 'KG';
  if (['B1', 'B2', 'B3'].includes(cls)) return 'B1-B3';
  if (['B4', 'B5', 'B6'].includes(cls)) return 'B4-B6';
  return 'B7-B9';
};

export const getSubjectsForClass = (allSubjects: Subject[], className: string): Subject[] => {
  const level = getSubjectLevelForClass(className);
  return (allSubjects || []).filter(sub => {
    const subLevel = sub.level || 'All';
    return subLevel === 'All' || subLevel === level;
  });
};

export const getGradingSystem = (level: 'KG' | 'B1-B6' | 'B7-B8'): GradeSetting[] => {
  let list: GradeSetting[] = [];
  if (level === 'KG') list = gradingKG_Cache;
  else if (level === 'B1-B6') list = gradingB1B6_Cache;
  else list = gradingB7B8_Cache;

  if (list && list.length > 0) return list;
  return [...DEFAULT_BECE_GRADES];
};

export const saveGradingSystem = (level: 'KG' | 'B1-B6' | 'B7-B8', grades: GradeSetting[]) => {
  if (level === 'KG') gradingKG_Cache = grades;
  else if (level === 'B1-B6') gradingB1B6_Cache = grades;
  else gradingB7B8_Cache = grades;

  enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_replace_grading_scales', {
      p_school_id: activeSchoolId,
      p_level: level,
      p_rows: grades,
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      console.error(`Error syncing grading_scales (${level}) to Supabase:`, error);
      emitSyncError(`Could not save grading scale: ${error.message}`);
    }
  }).catch(console.error);
};

export const calculateGradeForScore = (className: string, score: number): { grade: string; remark: string } => {
  const level = getClassLevel(className);
  const grades = getGradingSystem(level);
  const matched = grades.find(g => score >= g.minScore && score <= g.maxScore);
  if (matched) return { grade: matched.grade, remark: matched.remark };
  return { grade: '-', remark: '-' };
};

export const getWorkflowStep = (className: string): number => {
  const stepStr = getSettingVal(`workflowStep_${className.toUpperCase()}`, '1');
  return parseInt(stepStr) || 1;
};

export const saveWorkflowStep = (className: string, step: number) => {
  saveSettingVal(`workflowStep_${className.toUpperCase()}`, step.toString());
};

// ================= PORTAL SESSION HELPERS =================

export const createLoginSession = async (
  role: 'student' | 'staff' | 'admin' | 'mock_staff',
  userDetails: any,
  schoolId: string = activeSchoolId
): Promise<string> => {
  const res = await portalLoginWithCredentials(role, {
    identifier:
      role === 'student'
        ? userDetails.admissionNumber
        : role === 'staff' || role === 'mock_staff'
          ? userDetails.staffId
          : undefined,
    schoolId,
  });
  return res.sessionId || '';
};

export const getLoginSession = async (
  sessionId: string
): Promise<{ role: 'student' | 'staff' | 'admin' | 'mock_staff'; userDetails: any; schoolId?: string } | null> => {
  try {
    const { data, error } = await supabase.rpc('rpc_get_portal_session', {
      p_session_id: sessionId,
    });
    if (error || !data) return null;
    return {
      role: data.role as 'student' | 'staff' | 'admin' | 'mock_staff',
      userDetails: data.userDetails,
      schoolId: data.schoolId ? normalizeSchoolId(data.schoolId) : DEFAULT_SCHOOL_ID,
    };
  } catch (error) {
    console.error('Error fetching login session:', error);
    return null;
  }
};

export const deleteLoginSession = async (sessionId: string): Promise<void> => {
  try {
    await supabase.rpc('rpc_delete_portal_session', { p_session_id: sessionId });
  } catch (error) {
    console.error('Error deleting login session:', error);
  }
};

// ================= MOCK ANALYZER STORAGE & BECE ENGINE =================

export const getMockAssignments = (): MockAssignment[] => mockAssignmentsCache;

export const saveMockAssignment = async (assignment: MockAssignment): Promise<void> => {
  const idx = mockAssignmentsCache.findIndex(a => a.subjectId === assignment.subjectId);
  if (idx > -1) {
    mockAssignmentsCache[idx] = assignment;
  } else {
    mockAssignmentsCache = [...mockAssignmentsCache, assignment];
  }

  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_upsert_school_data', {
      p_school_id: activeSchoolId,
      p_table: 'mock_assignments',
      p_rows: [assignment],
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      emitSyncError(`Could not save mock assignment: ${error.message}`);
      throw new Error(error.message);
    }
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sms_data_updated'));
  }
};

export const getMockSubmissions = (): MockSubmission[] => mockSubmissionsCache;

export const saveMockSubmission = async (submission: MockSubmission): Promise<void> => {
  const idx = mockSubmissionsCache.findIndex(s => s.id === submission.id);
  if (idx > -1) {
    mockSubmissionsCache[idx] = submission;
  } else {
    mockSubmissionsCache = [...mockSubmissionsCache, submission];
  }

  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_upsert_school_data', {
      p_school_id: activeSchoolId,
      p_table: 'mock_submissions',
      p_rows: [submission],
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      emitSyncError(`Could not save mock submission: ${error.message}`);
      throw new Error(error.message);
    }
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sms_data_updated'));
  }
};

export const getMockSummaries = (): MockExamSummary[] => mockSummariesCache;

export const saveMockSummary = async (summary: MockExamSummary): Promise<void> => {
  const idx = mockSummariesCache.findIndex(s => s.id === summary.id);
  if (idx > -1) {
    mockSummariesCache[idx] = summary;
  } else {
    mockSummariesCache = [...mockSummariesCache, summary];
  }

  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_upsert_school_data', {
      p_school_id: activeSchoolId,
      p_table: 'mock_summaries',
      p_rows: [summary],
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      emitSyncError(`Could not save mock summary: ${error.message}`);
      throw new Error(error.message);
    }
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sms_data_updated'));
  }
};

export const getActiveMockExam = (): { id: string; name: string } => {
  return {
    id: getSettingVal('activeMockExamId', 'mock_1'),
    name: getSettingVal('activeMockExamName', 'BECE Mock 1'),
  };
};

export const saveActiveMockExam = async (id: string, name: string): Promise<void> => {
  settingsCache['activeMockExamId'] = id;
  settingsCache['activeMockExamName'] = name;

  await enqueueWrite(async () => {
    const sessionId = getActivePortalSessionId();
    const { error } = await supabase.rpc('rpc_upsert_school_data', {
      p_school_id: activeSchoolId,
      p_table: 'school_settings',
      p_rows: [
        { key: 'activeMockExamId', value: id },
        { key: 'activeMockExamName', value: name },
      ],
      p_session_id: sessionId,
    });
    if (error) {
      handleSchemaError(error);
      console.error('Error saving active mock exam settings:', error);
      emitSyncError(`Could not save mock exam setting: ${error.message}`);
    }
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sms_data_updated'));
  }
};

export const getBasic9Students = (): Student[] => {
  return studentsCache
    .filter(s => {
      const cls = (s.className || '').trim().toUpperCase();
      return cls === 'B9' || cls === 'BASIC 9' || cls === 'JHS 3';
    })
    .sort((a, b) => a.name.localeCompare(b.name));
};

export const calculateBeceGrade = (
  rawScore: number
): { grade: string; gradeNum: number; remark: string } => {
  const clamped = Math.max(0, Math.min(100, Math.round(rawScore)));
  const configured = getGradingSystem('B7-B8');
  const scale = configured && configured.length > 0 ? configured : DEFAULT_BECE_GRADES;

  const sortedScale = [...scale].sort((a, b) => b.minScore - a.minScore);
  const matched =
    sortedScale.find(g => clamped >= g.minScore && clamped <= g.maxScore) ||
    sortedScale.find(g => clamped >= g.minScore) ||
    DEFAULT_BECE_GRADES[DEFAULT_BECE_GRADES.length - 1];

  const parsedNum = parseInt(matched.grade, 10);
  const gradeNum = !isNaN(parsedNum) && parsedNum >= 1 && parsedNum <= 9 ? parsedNum : 9;
  return {
    grade: matched.grade,
    gradeNum,
    remark: matched.remark,
  };
};

export const getBeceAggregateRemark = (aggregate: number): string => {
  if (aggregate <= 9) return 'Distinction';
  if (aggregate <= 15) return 'Very Good';
  if (aggregate <= 24) return 'Good / Credit';
  if (aggregate <= 30) return 'Pass';
  if (aggregate <= 36) return 'Weak Pass';
  return 'Needs Improvement';
};

export const generateMockExamSummary = (
  mockExamId: string,
  mockExamName: string,
  includeDrafts: boolean = false
): MockExamSummary => {
  const b9Students = getBasic9Students();
  const relevantSubmissions = mockSubmissionsCache.filter(
    sub => sub.mockExamId === mockExamId && (includeDrafts || sub.status === 'submitted')
  );

  const coreSubjects = BECE_MOCK_SUBJECTS.filter(s => s.category === 'core');
  const electiveSubjects = BECE_MOCK_SUBJECTS.filter(s => s.category === 'elective');

  const rawSummaries: MockStudentSummary[] = b9Students.map(student => {
    const admNorm = student.admissionNumber.trim().toUpperCase();
    const missingSubjects: string[] = [];

    const coreResults: MockStudentSubjectResult[] = coreSubjects.map(sub => {
      const subData = relevantSubmissions.find(s => s.subjectId === sub.id);
      const entry = subData?.scores.find(sc => sc.admissionNumber.trim().toUpperCase() === admNorm);

      if (entry && entry.score !== null && entry.score !== undefined && !isNaN(entry.score)) {
        const g = calculateBeceGrade(entry.score);
        return {
          subjectId: sub.id,
          subjectName: sub.name,
          shortName: sub.shortName,
          category: 'core',
          score: entry.score,
          grade: g.grade,
          gradeNum: g.gradeNum,
          remark: g.remark,
          usedInAggregate: true,
        };
      }

      missingSubjects.push(sub.shortName);
      return {
        subjectId: sub.id,
        subjectName: sub.name,
        shortName: sub.shortName,
        category: 'core',
        score: null,
        grade: '9',
        gradeNum: 9,
        remark: 'Not Entered',
        usedInAggregate: true,
      };
    });

    const electiveResultsRaw: MockStudentSubjectResult[] = electiveSubjects.map(sub => {
      const subData = relevantSubmissions.find(s => s.subjectId === sub.id);
      const entry = subData?.scores.find(sc => sc.admissionNumber.trim().toUpperCase() === admNorm);

      if (entry && entry.score !== null && entry.score !== undefined && !isNaN(entry.score)) {
        const g = calculateBeceGrade(entry.score);
        return {
          subjectId: sub.id,
          subjectName: sub.name,
          shortName: sub.shortName,
          category: 'elective',
          score: entry.score,
          grade: g.grade,
          gradeNum: g.gradeNum,
          remark: g.remark,
          usedInAggregate: false,
        };
      }

      return {
        subjectId: sub.id,
        subjectName: sub.name,
        shortName: sub.shortName,
        category: 'elective',
        score: null,
        grade: '-',
        gradeNum: 9,
        remark: 'Not Entered',
        usedInAggregate: false,
      };
    });

    const scoredElectives = electiveResultsRaw
      .filter(e => e.score !== null)
      .sort((a, b) => {
        if (a.gradeNum !== b.gradeNum) return a.gradeNum - b.gradeNum;
        return (b.score ?? 0) - (a.score ?? 0);
      });

    const bestTwoIds = new Set(scoredElectives.slice(0, 2).map(e => e.subjectId));
    const electiveResults = electiveResultsRaw.map(e => ({
      ...e,
      usedInAggregate: bestTwoIds.has(e.subjectId),
    }));

    const bestTwoElectives = scoredElectives.slice(0, 2).map(e => ({
      ...e,
      usedInAggregate: true,
    }));

    const hasMissingCore = missingSubjects.length > 0;
    const missingElectiveCount = Math.max(0, 2 - bestTwoElectives.length);
    if (missingElectiveCount > 0) {
      missingSubjects.push(`${missingElectiveCount} Elective(s)`);
    }

    const coreGradeSum = coreResults.reduce((sum, r) => sum + r.gradeNum, 0);
    const bestTwoElectiveGradeSum =
      bestTwoElectives.reduce((sum, r) => sum + r.gradeNum, 0) + missingElectiveCount * 9;
    const aggregate = coreGradeSum + bestTwoElectiveGradeSum;

    const coreScoreSum = coreResults.reduce((sum, r) => sum + (r.score ?? 0), 0);
    const bestTwoScoreSum = bestTwoElectives.reduce((sum, r) => sum + (r.score ?? 0), 0);
    const bestSixTotal = parseFloat((coreScoreSum + bestTwoScoreSum).toFixed(2));

    const allScored = [...coreResults, ...electiveResults].filter(r => r.score !== null);
    const overallTotal = parseFloat(allScored.reduce((sum, r) => sum + (r.score ?? 0), 0).toFixed(2));
    const averageScore =
      allScored.length > 0 ? parseFloat((overallTotal / allScored.length).toFixed(1)) : 0;

    return {
      admissionNumber: student.admissionNumber,
      studentName: student.name,
      gender: student.gender,
      coreResults,
      electiveResults,
      bestTwoElectives,
      aggregate,
      bestSixTotal,
      overallTotal,
      averageScore,
      position: 1,
      aggregateRemark: getBeceAggregateRemark(aggregate),
      isComplete: !hasMissingCore && missingElectiveCount === 0,
      missingSubjects,
    };
  });

  rawSummaries.sort((a, b) => {
    if (a.aggregate !== b.aggregate) return a.aggregate - b.aggregate;
    if (a.bestSixTotal !== b.bestSixTotal) return b.bestSixTotal - a.bestSixTotal;
    return b.overallTotal - a.overallTotal;
  });

  for (let i = 0; i < rawSummaries.length; i++) {
    if (
      i > 0 &&
      rawSummaries[i].aggregate === rawSummaries[i - 1].aggregate &&
      rawSummaries[i].bestSixTotal === rawSummaries[i - 1].bestSixTotal
    ) {
      rawSummaries[i].position = rawSummaries[i - 1].position;
    } else {
      rawSummaries[i].position = i + 1;
    }
  }

  return {
    id: mockExamId,
    mockExamId,
    mockExamName,
    generatedAt: new Date().toISOString(),
    generatedBy: 'Administrator',
    totalStudents: b9Students.length,
    submittedSubjectsCount: relevantSubmissions.length,
    studentSummaries: rawSummaries,
  };
};
