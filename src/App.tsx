import React, { useState, useEffect, useRef } from 'react';
import { 
  DEFAULT_SCHOOL_ID,
  getActiveSchoolId,
  setActiveSchoolId,
  getEnrolledSchools,
  getActiveEnrolledSchool,
  findEnrolledSchool,
  getActiveSchoolBranding,
  hasPublishedResultsOnline,
  getLoginSession,
  deleteLoginSession,
  awaitDatabaseReady,
  portalLoginWithCredentials,
  registerAuthAccount,
  loginAuthAccount,
  completeAuthProfileLink,
  logoutAllSessions,
  requestAuthPasswordReset,
  updateAuthPassword,
  restoreSupabaseAuthSession,
  refreshTenantBundle,
  getDatabaseSchemaStatus,
  saveSystemExpired
} from './lib/storage';
import { supabase } from './lib/supabase';
import { Staff, Student, EnrolledSchool } from './types';
import AdminPortal from './components/AdminPortal';
import StaffPortal from './components/StaffPortal';
import JHSTeacherPortal from './components/JHSTeacherPortal';
import StudentPortal from './components/StudentPortal';
import MockAnalyzerPortal from './components/MockAnalyzerPortal';
import { SALAFIYA_SVG_LOGO, generateSchoolCrestDataUrl } from './lib/logoHelper';
import { 
  ShieldCheck, Key, GraduationCap, Briefcase, 
  ArrowRight, Sparkles, X, Lock, CheckCircle, 
  Clock, BarChart3,
  Building2, AlertTriangle
} from 'lucide-react';

function CustomPadlock({ status, className = "w-12 h-12" }: { status: 'trial' | 'opened' | 'expired'; className?: string }) {
  const shackleStyle = "transition-transform duration-500 origin-[10px_14px]";
  let shackleTransform = "";
  let bodyColor = "fill-slate-700 stroke-slate-800";
  let shackleColor = "stroke-slate-600";
  let glowClass = "";
  
  if (status === 'expired') {
    shackleTransform = "translate(0, 0) rotate(0)";
    bodyColor = "fill-red-500 stroke-red-600";
    shackleColor = "stroke-red-400";
    glowClass = "animate-pulse drop-shadow-[0_0_12px_rgba(239,68,68,0.8)]";
  } else if (status === 'trial') {
    shackleTransform = "translate(-2px, -4px) rotate(-35deg)";
    bodyColor = "fill-amber-500 stroke-amber-600";
    shackleColor = "stroke-amber-400";
    glowClass = "drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]";
  } else { // opened / wide open
    shackleTransform = "translate(-5px, -8px) rotate(-85deg)";
    bodyColor = "fill-emerald-500 stroke-emerald-600";
    shackleColor = "stroke-emerald-400";
    glowClass = "drop-shadow-[0_0_10px_rgba(16,185,129,0.5)]";
  }

  return (
    <svg 
      viewBox="0 0 32 32" 
      className={`${className} ${glowClass} transition-all duration-300`}
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Shackle */}
      <path 
        d="M10 14V9C10 5.68629 12.6863 3 16 3C19.3137 3 22 5.68629 22 9V14" 
        strokeWidth="2.5" 
        strokeLinecap="round"
        className={`${shackleColor} ${shackleStyle}`}
        style={{ transform: shackleTransform, transformOrigin: '10px 14px' }}
      />
      {/* Body */}
      <rect 
        x="6" 
        y="13" 
        width="20" 
        height="16" 
        rx="4" 
        className={`${bodyColor} transition-colors duration-500`}
        strokeWidth="2.5"
      />
      {/* Keyhole */}
      <circle cx="16" cy="20" r="2" className="fill-slate-900" />
      <path d="M16 22V25" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="stroke-slate-900" />
    </svg>
  );
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedPortal, setSelectedPortal] = useState<string | null>(() => {
    return localStorage.getItem('sms_selected_portal');
  });

  // Pop-up active state: 'student' | 'staff' | 'admin' | 'mock' | null
  const [activeLoginPopup, setActiveLoginPopup] = useState<'student' | 'staff' | 'admin' | 'mock' | null>(null);

  // Student Portal state
  const [authenticatedStudent, setAuthenticatedStudent] = useState<Student | null>(null);
  const [studentAdmissionInput, setStudentAdmissionInput] = useState('');
  const [studentLoginError, setStudentLoginError] = useState<string | null>(null);

  // Staff Portal Login state
  const [authenticatedStaff, setAuthenticatedStaff] = useState<Staff | null>(null);
  const [staffIdInput, setStaffIdInput] = useState('');
  const [staffLoginError, setStaffLoginError] = useState<string | null>(null);

  // Mock Analyzer Teacher Login state
  const [authenticatedMockStaff, setAuthenticatedMockStaff] = useState<Staff | null>(null);
  const [mockStaffIdInput, setMockStaffIdInput] = useState('');
  const [mockLoginError, setMockLoginError] = useState<string | null>(null);

  // Admin Login state
  const [adminLoggedIn, setAdminLoggedIn] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminLoginError, setAdminLoginError] = useState<string | null>(null);

  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionId, setSessionId] = useState<string | null>(() => localStorage.getItem('sms_session_id'));

  // Supabase Email/Password Auth UI state inside existing portal modals
  const [loginAuthMode, setLoginAuthMode] = useState<'quick' | 'email'>('quick');
  const [emailAuthAction, setEmailAuthAction] = useState<'signin' | 'register' | 'reset'>('signin');
  const [authEmailInput, setAuthEmailInput] = useState('');
  const [authPasswordInput, setAuthPasswordInput] = useState('');
  const [authFullNameInput, setAuthFullNameInput] = useState('');
  const [authIdentifierInput, setAuthIdentifierInput] = useState('');
  const [authPasscodeInput, setAuthPasscodeInput] = useState('');
  const [authStatusMsg, setAuthStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);
  const [isQuickAuthSubmitting, setIsQuickAuthSubmitting] = useState(false);
  const [needsProfileCompletion, setNeedsProfileCompletion] = useState(false);

  // Password recovery modal state (when user clicks Supabase reset link)
  const [showPasswordRecoveryModal, setShowPasswordRecoveryModal] = useState(false);
  const [recoveryNewPassword, setRecoveryNewPassword] = useState('');
  const [recoveryStatusMsg, setRecoveryStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [schemaNotice, setSchemaNotice] = useState<string>('');

  // Multi-school workspace state
  const [activeSchoolIdState, setActiveSchoolIdState] = useState<string>(() => getActiveSchoolId());
  const [enrolledSchools, setEnrolledSchools] = useState<EnrolledSchool[]>(() => getEnrolledSchools());
  const [showSchoolSwitcherModal, setShowSchoolSwitcherModal] = useState(false);
  const [schoolCodeInput, setSchoolCodeInput] = useState('');
  const [schoolSwitchError, setSchoolSwitchError] = useState<string | null>(null);
  const [isSwitchingSchool, setIsSwitchingSchool] = useState(false);
  const adminUrlPromptHandledRef = useRef(false);

  // Supabase Auth listener & database session restoration
  useEffect(() => {
    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setShowPasswordRecoveryModal(true);
      }
    });

    const restoreSession = async () => {
      try {
        const timeoutPromise = new Promise<void>((resolve) => setTimeout(resolve, 2000));
        await Promise.race([awaitDatabaseReady(), timeoutPromise]);
      } catch (e) {
        console.warn('Supabase initialization await timed out:', e);
      }

      const schemaStatus = getDatabaseSchemaStatus();
      if (!schemaStatus.schemaReady && schemaStatus.message) {
        setSchemaNotice(schemaStatus.message);
      }

      // 1. Check Supabase Auth session first
      try {
        const authRestored = await restoreSupabaseAuthSession();
        if (authRestored) {
          setActiveSchoolIdState(getActiveSchoolId());
          const { profile, userDetails } = authRestored;
          if (profile.role === 'super_admin' || profile.role === 'school_admin') {
            setAdminLoggedIn(true);
            setSelectedPortal('ADMIN PORTAL');
          } else if (profile.role === 'staff' && userDetails) {
            const lastPortal = localStorage.getItem('sms_selected_portal');
            if (lastPortal === 'MOCK ANALYZER') {
              setAuthenticatedMockStaff(userDetails);
              setSelectedPortal('MOCK ANALYZER');
            } else {
              setAuthenticatedStaff(userDetails);
              setSelectedPortal('STAFF PORTAL');
            }
          } else if (profile.role === 'student' && userDetails) {
            setAuthenticatedStudent(userDetails);
            setSelectedPortal('STUDENT PORTAL');
          }
          setSessionLoading(false);
          return;
        }
      } catch (e) {
        console.warn('Supabase Auth restoration skipped:', e);
      }

      // 2. Fallback to database-backed portal session (Quick ID/Passcode)
      const storedSessionId = localStorage.getItem('sms_session_id');
      if (storedSessionId) {
        try {
          const sessionPromise = getLoginSession(storedSessionId);
          const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500));
          const session = await Promise.race([sessionPromise, timeoutPromise]);

          if (session) {
            if (session.schoolId && session.schoolId !== getActiveSchoolId()) {
              await setActiveSchoolId(session.schoolId);
              setActiveSchoolIdState(getActiveSchoolId());
            } else {
              await refreshTenantBundle(getActiveSchoolId());
            }
            if (session.role === 'student') {
              setAuthenticatedStudent(session.userDetails);
              setSelectedPortal('STUDENT PORTAL');
            } else if (session.role === 'staff') {
              setAuthenticatedStaff(session.userDetails);
              setSelectedPortal('STAFF PORTAL');
            } else if (session.role === 'mock_staff') {
              setAuthenticatedMockStaff(session.userDetails);
              setSelectedPortal('MOCK ANALYZER');
            } else if (session.role === 'admin') {
              setAdminLoggedIn(true);
              setSelectedPortal('ADMIN PORTAL');
            }
          } else {
            localStorage.removeItem('sms_session_id');
            setSessionId(null);
          }
        } catch (e) {
          console.error('Failed to restore session from Supabase:', e);
        }
      }
      setSessionLoading(false);
    };
    restoreSession();

    const handleSchemaChange = () => {
      const st = getDatabaseSchemaStatus();
      setSchemaNotice(st.schemaReady ? '' : st.message);
    };
    window.addEventListener('sms_schema_status_changed', handleSchemaChange);
    return () => {
      authSub?.subscription?.unsubscribe();
      window.removeEventListener('sms_schema_status_changed', handleSchemaChange);
    };
  }, []);

  // Check if any results are published by Admin
  const areResultsPublished = hasPublishedResultsOnline();

  // System Expiration & Regulator state
  const [systemStatus, setSystemStatus] = useState<'trial' | 'opened' | 'expired'>(() => {
    const saved = localStorage.getItem('sms_system_status');
    if (saved === 'trial' || saved === 'opened' || saved === 'expired') {
      return saved as 'trial' | 'opened' | 'expired';
    }
    const legacy = localStorage.getItem('sms_system_expired') === 'true';
    return legacy ? 'expired' : 'opened';
  });

  const [showSystemPasswordModal, setShowSystemPasswordModal] = useState(false);
  const [systemPasswordInput, setSystemPasswordInput] = useState('');
  const [systemPasswordError, setSystemPasswordError] = useState<string | null>(null);
  const [showSystemRegulatorPage, setShowSystemRegulatorPage] = useState(false);
  const [showExpiredModal, setShowExpiredModal] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [dummyState, setDummyState] = useState(0);

  useEffect(() => {
    const handleUpdate = () => {
      setDummyState(prev => prev + 1);
      setEnrolledSchools(getEnrolledSchools());
      setActiveSchoolIdState(getActiveSchoolId());
    };
    const handleSchoolsUpdate = () => {
      setEnrolledSchools(getEnrolledSchools());
    };
    const handleSchoolChanged = () => {
      setActiveSchoolIdState(getActiveSchoolId());
    };
    const handleSyncError = (e: Event) => {
      const detail = (e as CustomEvent<string>)?.detail;
      if (detail) {
        setToast({ type: 'error', message: detail });
        setTimeout(() => setToast(null), 5000);
      }
    };
    window.addEventListener('sms_data_updated', handleUpdate);
    window.addEventListener('sms_schools_updated', handleSchoolsUpdate);
    window.addEventListener('sms_school_changed', handleSchoolChanged);
    window.addEventListener('sms_sync_error', handleSyncError);
    return () => {
      window.removeEventListener('sms_data_updated', handleUpdate);
      window.removeEventListener('sms_schools_updated', handleSchoolsUpdate);
      window.removeEventListener('sms_school_changed', handleSchoolChanged);
      window.removeEventListener('sms_sync_error', handleSyncError);
    };
  }, []);

  const activeEnrolledSchool = activeSchoolIdState === DEFAULT_SCHOOL_ID
    ? null
    : (enrolledSchools.find(
        s => s.id === activeSchoolIdState || s.schoolCode.trim().toUpperCase() === activeSchoolIdState
      ) || getActiveEnrolledSchool());

  const schoolBranding = getActiveSchoolBranding();

  // Real-time portal gate status for partner schools
  const partnerPortalGate: 'open' | 'pending' | 'closed' | 'not_found' = (() => {
    if (activeSchoolIdState === DEFAULT_SCHOOL_ID) return 'open';
    if (!activeEnrolledSchool) {
      return sessionLoading ? 'open' : 'not_found';
    }
    if (activeEnrolledSchool.status !== 'approved') return 'pending';
    if (!activeEnrolledSchool.isPortalOpen) return 'closed';
    return 'open';
  })();

  const isAdminUrlRequested = () => {
    const pathLower = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const params = new URLSearchParams(window.location.search);
    const portalParam = (params.get('portal') || '').trim().toUpperCase();
    const hashLower = window.location.hash.replace(/^#/, '').replace(/\/+$/, '').toLowerCase();
    return (
      pathLower === '/admin' ||
      pathLower.endsWith('/admin') ||
      portalParam === 'ADMIN' ||
      portalParam === 'ADMIN PORTAL' ||
      params.has('admin') ||
      hashLower === '/admin' ||
      hashLower === 'admin'
    );
  };

  // 1. Parse URL path/query parameters to auto-login / open Admin Desk or select portal
  useEffect(() => {
    if (sessionLoading) return;

    const parseUrlAndLogin = async () => {
      const params = new URLSearchParams(window.location.search);
      const schoolParam = params.get('school')?.trim();
      const portalParam = params.get('portal')?.toUpperCase();
      const idParam = params.get('id')?.trim().toUpperCase();

      if (schoolParam) {
        const normalizedParam = schoolParam.toLowerCase() === DEFAULT_SCHOOL_ID
          ? DEFAULT_SCHOOL_ID
          : schoolParam.toUpperCase();
        if (normalizedParam !== getActiveSchoolId()) {
          await setActiveSchoolId(normalizedParam);
          setActiveSchoolIdState(getActiveSchoolId());
        }
      }

      if (isAdminUrlRequested()) {
        if (adminLoggedIn) {
          if (selectedPortal !== 'ADMIN PORTAL') {
            setSelectedPortal('ADMIN PORTAL');
          }
        } else if (!adminUrlPromptHandledRef.current && activeLoginPopup !== 'admin') {
          adminUrlPromptHandledRef.current = true;
          handlePortalClick('ADMIN PORTAL');
        }
        return;
      }

      if (!portalParam) return;

      if (portalParam === 'STUDENT' || portalParam === 'STUDENT PORTAL') {
        if (idParam) {
          if (!authenticatedStudent || authenticatedStudent.admissionNumber.toUpperCase() !== idParam) {
            const res = await portalLoginWithCredentials('student', {
              identifier: idParam,
              schoolId: getActiveSchoolId(),
            });
            if (res.ok && res.userDetails) {
              if (res.sessionId) {
                localStorage.setItem('sms_session_id', res.sessionId);
                setSessionId(res.sessionId);
              }
              setAuthenticatedStudent(res.userDetails as Student);
              setSelectedPortal('STUDENT PORTAL');
              setActiveLoginPopup(null);
            }
          }
        } else {
          if (selectedPortal !== 'STUDENT PORTAL') {
            setSelectedPortal('STUDENT PORTAL');
          }
        }
      } else if (portalParam === 'STAFF' || portalParam === 'STAFF PORTAL') {
        if (idParam) {
          if (!authenticatedStaff || authenticatedStaff.staffId.toUpperCase() !== idParam) {
            const res = await portalLoginWithCredentials('staff', {
              identifier: idParam,
              schoolId: getActiveSchoolId(),
            });
            if (res.ok && res.userDetails) {
              if (res.sessionId) {
                localStorage.setItem('sms_session_id', res.sessionId);
                setSessionId(res.sessionId);
              }
              setAuthenticatedStaff(res.userDetails as Staff);
              setSelectedPortal('STAFF PORTAL');
              setActiveLoginPopup(null);
            }
          }
        } else {
          if (selectedPortal !== 'STAFF PORTAL') {
            setSelectedPortal('STAFF PORTAL');
          }
        }
      } else if (portalParam === 'MOCK' || portalParam === 'MOCK ANALYZER') {
        if (idParam) {
          if (!authenticatedMockStaff || authenticatedMockStaff.staffId.toUpperCase() !== idParam) {
            const res = await portalLoginWithCredentials('mock_staff', {
              identifier: idParam,
              schoolId: getActiveSchoolId(),
            });
            if (res.ok && res.userDetails) {
              if (res.sessionId) {
                localStorage.setItem('sms_session_id', res.sessionId);
                setSessionId(res.sessionId);
              }
              setAuthenticatedMockStaff(res.userDetails as Staff);
              setSelectedPortal('MOCK ANALYZER');
              setActiveLoginPopup(null);
            }
          }
        } else {
          if (selectedPortal !== 'MOCK ANALYZER') {
            setSelectedPortal('MOCK ANALYZER');
          }
        }
      }
    };

    parseUrlAndLogin();
  }, [sessionLoading, dummyState, authenticatedStudent, authenticatedStaff, authenticatedMockStaff, selectedPortal, adminLoggedIn, activeLoginPopup, activeSchoolIdState]);

  // 2. Sync active school, portal, and logged in user back to URL parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pathLower = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const isAdminPath = pathLower === '/admin' || pathLower.endsWith('/admin');
    let nextPath = window.location.pathname;
    let updated = false;

    if (activeSchoolIdState !== DEFAULT_SCHOOL_ID) {
      if (params.get('school') !== activeSchoolIdState) {
        params.set('school', activeSchoolIdState);
        updated = true;
      }
    } else if (params.has('school')) {
      params.delete('school');
      updated = true;
    }

    if (selectedPortal === 'STUDENT PORTAL') {
      if (params.get('portal') !== 'student') {
        params.set('portal', 'student');
        updated = true;
      }
      if (authenticatedStudent) {
        if (params.get('id') !== authenticatedStudent.admissionNumber) {
          params.set('id', authenticatedStudent.admissionNumber);
          updated = true;
        }
      } else {
        if (params.has('id')) {
          params.delete('id');
          updated = true;
        }
      }
    } else if (selectedPortal === 'STAFF PORTAL') {
      if (params.get('portal') !== 'staff') {
        params.set('portal', 'staff');
        updated = true;
      }
      if (authenticatedStaff) {
        if (params.get('id') !== authenticatedStaff.staffId) {
          params.set('id', authenticatedStaff.staffId);
          updated = true;
        }
      } else {
        if (params.has('id')) {
          params.delete('id');
          updated = true;
        }
      }
    } else if (selectedPortal === 'MOCK ANALYZER') {
      if (params.get('portal') !== 'mock') {
        params.set('portal', 'mock');
        updated = true;
      }
      if (authenticatedMockStaff) {
        if (params.get('id') !== authenticatedMockStaff.staffId) {
          params.set('id', authenticatedMockStaff.staffId);
          updated = true;
        }
      } else {
        if (params.has('id')) {
          params.delete('id');
          updated = true;
        }
      }
    } else if (selectedPortal === 'ADMIN PORTAL') {
      if (!isAdminPath && params.get('portal') !== 'admin') {
        params.set('portal', 'admin');
        updated = true;
      }
      if (params.has('id')) {
        params.delete('id');
        updated = true;
      }
    } else if (activeLoginPopup !== 'admin') {
      if (isAdminPath) {
        nextPath = nextPath.replace(/\/admin\/?$/i, '') || '/';
        updated = true;
      }
      if (params.has('portal') || params.has('id') || params.has('admin')) {
        params.delete('portal');
        params.delete('id');
        params.delete('admin');
        updated = true;
      }
    }

    if (updated) {
      const newQuery = params.toString();
      const newUrl = `${nextPath}${newQuery ? '?' + newQuery : ''}`;
      try {
        window.history.replaceState(null, '', newUrl);
      } catch (e) {
        console.warn('replaceState failed (file:// or mobile wrapper context):', e);
      }
    }
  }, [selectedPortal, authenticatedStudent, authenticatedStaff, authenticatedMockStaff, adminLoggedIn, activeSchoolIdState, activeLoginPopup]);

  // Sync state to localStorage for session persistence across refreshes and devices
  useEffect(() => {
    if (selectedPortal) {
      localStorage.setItem('sms_selected_portal', selectedPortal);
    } else {
      localStorage.removeItem('sms_selected_portal');
    }
  }, [selectedPortal]);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const handleLogoutClearUrl = () => {
    const params = new URLSearchParams(window.location.search);
    params.delete('portal');
    params.delete('id');
    params.delete('admin');
    const cleanedPath = window.location.pathname.replace(/\/admin\/?$/i, '') || '/';
    const newQuery = params.toString();
    const newUrl = `${cleanedPath}${newQuery ? '?' + newQuery : ''}`;
    try {
      window.history.replaceState(null, '', newUrl);
    } catch (e) {
      console.warn('replaceState failed during logout (file:// or mobile wrapper context):', e);
    }
  };

  const handlePortalLogout = async () => {
    handleLogoutClearUrl();
    try {
      await logoutAllSessions(sessionId);
    } catch (err) {
      console.error('Error signing out:', err);
    }
    localStorage.removeItem('sms_session_id');
    setSessionId(null);
    setAuthenticatedStudent(null);
    setAuthenticatedStaff(null);
    setAuthenticatedMockStaff(null);
    setAdminLoggedIn(false);
    setSelectedPortal(null);
  };

  const handleSelectSchool = async (targetCodeOrId: string) => {
    setSchoolSwitchError(null);
    setIsSwitchingSchool(true);
    try {
      const trimmed = targetCodeOrId.trim();
      let resolvedId = DEFAULT_SCHOOL_ID;
      let resolvedName = 'Salafiya Islamic Basic School';

      if (trimmed.toLowerCase() !== DEFAULT_SCHOOL_ID && trimmed !== '') {
        const matched = await findEnrolledSchool(trimmed);
        if (!matched) {
          setSchoolSwitchError(`School code "${trimmed.toUpperCase()}" was not found. Please check the code assigned by the administrator.`);
          setIsSwitchingSchool(false);
          return;
        }
        resolvedId = matched.id;
        resolvedName = matched.name;
      }

      if (resolvedId !== activeSchoolIdState) {
        if (sessionId) {
          try {
            await deleteLoginSession(sessionId);
          } catch {}
        }
        localStorage.removeItem('sms_session_id');
        setSessionId(null);
        setAuthenticatedStudent(null);
        setAuthenticatedStaff(null);
        setAuthenticatedMockStaff(null);
        setAdminLoggedIn(false);
        setSelectedPortal(null);
        setActiveLoginPopup(null);
        await setActiveSchoolId(resolvedId);
        setActiveSchoolIdState(getActiveSchoolId());
      }

      setShowSchoolSwitcherModal(false);
      setSchoolCodeInput('');
      showToast('success', `Switched workspace to ${resolvedName}.`);
    } catch (err) {
      console.error('Error switching school:', err);
      setSchoolSwitchError('Unable to switch school right now. Please try again.');
    } finally {
      setIsSwitchingSchool(false);
    }
  };

  const updateSystemStatus = (status: 'trial' | 'opened' | 'expired') => {
    setSystemStatus(status);
    localStorage.setItem('sms_system_status', status);
    localStorage.setItem('sms_system_expired', status === 'expired' ? 'true' : 'false');
  };

  const portals = [
    { 
      name: 'STUDENT PORTAL', 
      description: 'Access terminal report cards, view standings, and classmate statistics.' 
    },
    { 
      name: 'STAFF PORTAL', 
      description: 'Record terminal exam scores, manage attendance, and select interests.' 
    },
    {
      name: 'MOCK ANALYZER',
      description: 'Enter Basic 9 BECE mock scores, auto-grade, and submit to Admin.'
    }
  ];

  const resetModalAuthFields = () => {
    setLoginAuthMode('quick');
    setEmailAuthAction('signin');
    setAuthEmailInput('');
    setAuthPasswordInput('');
    setAuthFullNameInput('');
    setAuthIdentifierInput('');
    setAuthPasscodeInput('');
    setAuthStatusMsg(null);
    setNeedsProfileCompletion(false);
  };

  // Open the login pop-up on card click
  const handlePortalClick = (portalName: string) => {
    setMenuOpen(false);
    setStudentLoginError(null);
    setStaffLoginError(null);
    setMockLoginError(null);
    setAdminLoginError(null);
    resetModalAuthFields();

    if (systemStatus === 'expired') {
      setShowExpiredModal(true);
      return;
    }

    if (partnerPortalGate !== 'open') {
      showToast(
        'error',
        partnerPortalGate === 'pending'
          ? 'This school portal is awaiting administrator approval.'
          : partnerPortalGate === 'closed'
            ? (activeEnrolledSchool?.closedReason || 'This school portal is currently closed by the administrator.')
            : 'School portal could not be verified.'
      );
      return;
    }

    // Direct block if they try to open another portal while logged into one
    if (authenticatedStudent && portalName !== 'STUDENT PORTAL') {
      showToast('error', 'Please logout of Student Portal first.');
      return;
    }
    if (authenticatedStaff && portalName !== 'STAFF PORTAL') {
      showToast('error', 'Please logout of Staff Portal first.');
      return;
    }
    if (authenticatedMockStaff && portalName !== 'MOCK ANALYZER') {
      showToast('error', 'Please logout of Mock Analyzer first.');
      return;
    }
    if (adminLoggedIn && portalName !== 'ADMIN PORTAL') {
      showToast('error', 'Please logout of Admin Portal first.');
      return;
    }

    if (portalName === 'STUDENT PORTAL') {
      if (authenticatedStudent) {
        setSelectedPortal('STUDENT PORTAL');
      } else {
        setActiveLoginPopup('student');
      }
    } else if (portalName === 'STAFF PORTAL') {
      if (authenticatedStaff) {
        setSelectedPortal('STAFF PORTAL');
      } else {
        setActiveLoginPopup('staff');
      }
    } else if (portalName === 'MOCK ANALYZER') {
      if (authenticatedMockStaff) {
        setSelectedPortal('MOCK ANALYZER');
      } else {
        setActiveLoginPopup('mock');
      }
    } else if (portalName === 'ADMIN PORTAL') {
      if (adminLoggedIn) {
        setSelectedPortal('ADMIN PORTAL');
      } else {
        setActiveLoginPopup('admin');
      }
    }
  };

  const handlePortalSelectFromMenu = (portalName: string) => {
    setMenuOpen(false);
    handlePortalClick(portalName);
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentLoginError(null);
    if (partnerPortalGate !== 'open') {
      setStudentLoginError('This school portal is currently closed or pending approval.');
      return;
    }
    const formatInput = studentAdmissionInput.trim().toUpperCase();
    if (!formatInput) return;

    setIsQuickAuthSubmitting(true);
    try {
      const res = await portalLoginWithCredentials('student', {
        identifier: formatInput,
        schoolId: activeSchoolIdState,
      });
      if (res.ok && res.userDetails) {
        if (res.sessionId) {
          localStorage.setItem('sms_session_id', res.sessionId);
          setSessionId(res.sessionId);
        }
        setAuthenticatedStudent(res.userDetails as Student);
        setSelectedPortal('STUDENT PORTAL');
        setActiveLoginPopup(null);
        setStudentAdmissionInput('');
      } else {
        setStudentLoginError(
          res.error || `Admission Number "${formatInput}" not found for ${schoolBranding.name}. Please contact the school administrator.`
        );
      }
    } finally {
      setIsQuickAuthSubmitting(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffLoginError(null);
    if (partnerPortalGate !== 'open') {
      setStaffLoginError('This school portal is currently closed or pending approval.');
      return;
    }

    const inputId = staffIdInput.trim().toUpperCase();
    if (!inputId) return;

    setIsQuickAuthSubmitting(true);
    try {
      const res = await portalLoginWithCredentials('staff', {
        identifier: inputId,
        schoolId: activeSchoolIdState,
      });
      if (res.ok && res.userDetails) {
        if (res.sessionId) {
          localStorage.setItem('sms_session_id', res.sessionId);
          setSessionId(res.sessionId);
        }
        setAuthenticatedStaff(res.userDetails as Staff);
        setSelectedPortal('STAFF PORTAL');
        setActiveLoginPopup(null);
        setStaffIdInput('');
      } else {
        setStaffLoginError(
          res.error || `Staff ID "${inputId}" is not registered for ${schoolBranding.name}. Please contact the school administrator.`
        );
      }
    } finally {
      setIsQuickAuthSubmitting(false);
    }
  };

  const handleMockLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMockLoginError(null);
    if (partnerPortalGate !== 'open') {
      setMockLoginError('This school portal is currently closed or pending approval.');
      return;
    }

    const inputId = mockStaffIdInput.trim().toUpperCase();
    if (!inputId) return;

    setIsQuickAuthSubmitting(true);
    try {
      const res = await portalLoginWithCredentials('mock_staff', {
        identifier: inputId,
        schoolId: activeSchoolIdState,
      });
      if (res.ok && res.userDetails) {
        if (res.sessionId) {
          localStorage.setItem('sms_session_id', res.sessionId);
          setSessionId(res.sessionId);
        }
        setAuthenticatedMockStaff(res.userDetails as Staff);
        setSelectedPortal('MOCK ANALYZER');
        setActiveLoginPopup(null);
        setMockStaffIdInput('');
      } else {
        setMockLoginError(
          res.error || `Staff ID "${inputId}" is not registered for ${schoolBranding.name}. Please contact the school administrator.`
        );
      }
    } finally {
      setIsQuickAuthSubmitting(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminLoginError(null);
    if (partnerPortalGate !== 'open') {
      setAdminLoginError('This school portal is currently closed or awaiting primary administrator approval.');
      return;
    }

    const entered = adminPassword.trim();
    setIsQuickAuthSubmitting(true);
    try {
      const res = await portalLoginWithCredentials('admin', {
        passcode: entered,
        schoolId: activeSchoolIdState,
      });

      if (res.ok) {
        if (res.sessionId) {
          localStorage.setItem('sms_session_id', res.sessionId);
          setSessionId(res.sessionId);
        }
        setAdminLoggedIn(true);
        setSelectedPortal('ADMIN PORTAL');
        setActiveLoginPopup(null);
        setAdminPassword('');
        setAdminLoginError(null);
      } else {
        setAdminLoginError(
          res.error || (activeSchoolIdState === DEFAULT_SCHOOL_ID ? 'Incorrect password.' : 'Incorrect school administrator passcode.')
        );
      }
    } finally {
      setIsQuickAuthSubmitting(false);
    }
  };

  const handleSupabaseEmailAuth = async (
    e: React.FormEvent,
    portalTarget: 'student' | 'staff' | 'mock' | 'admin'
  ) => {
    e.preventDefault();
    setAuthStatusMsg(null);
    setIsAuthSubmitting(true);

    const roleForDb: 'admin' | 'staff' | 'student' =
      portalTarget === 'admin' ? 'admin' : portalTarget === 'student' ? 'student' : 'staff';

    try {
      if (needsProfileCompletion) {
        const res = await completeAuthProfileLink({
          role: roleForDb,
          schoolId: activeSchoolIdState,
          identifier: authIdentifierInput,
          passcode: authPasscodeInput,
          fullName: authFullNameInput,
        });
        if (!res.ok || !res.profile) {
          setAuthStatusMsg({ type: 'error', text: res.error || 'Could not link account profile.' });
          return;
        }
        setNeedsProfileCompletion(false);
        if (portalTarget === 'admin') {
          setAdminLoggedIn(true);
          setSelectedPortal('ADMIN PORTAL');
        } else if (portalTarget === 'student' && res.userDetails) {
          setAuthenticatedStudent(res.userDetails);
          setSelectedPortal('STUDENT PORTAL');
        } else if (portalTarget === 'mock' && res.userDetails) {
          setAuthenticatedMockStaff(res.userDetails);
          setSelectedPortal('MOCK ANALYZER');
        } else if (res.userDetails) {
          setAuthenticatedStaff(res.userDetails);
          setSelectedPortal('STAFF PORTAL');
        }
        setActiveLoginPopup(null);
        return;
      }

      if (emailAuthAction === 'reset') {
        const res = await requestAuthPasswordReset(authEmailInput);
        if (!res.ok) {
          setAuthStatusMsg({ type: 'error', text: res.error || 'Unable to send reset email.' });
        } else {
          setAuthStatusMsg({
            type: 'success',
            text: 'Password reset link sent to your email. Check your inbox to set a new password.',
          });
        }
        return;
      }

      if (emailAuthAction === 'register') {
        const res = await registerAuthAccount({
          email: authEmailInput,
          password: authPasswordInput,
          fullName: authFullNameInput,
          role: roleForDb,
          schoolId: activeSchoolIdState,
          identifier: authIdentifierInput,
          passcode: authPasscodeInput,
        });
        if (!res.ok) {
          setAuthStatusMsg({ type: 'error', text: res.error || 'Registration failed.' });
          return;
        }
        if (res.needsEmailConfirmation) {
          setAuthStatusMsg({
            type: 'success',
            text: 'Account created! Please check your email to confirm your address, then sign in.',
          });
          setEmailAuthAction('signin');
          return;
        }
        if (res.profile) {
          const loginRestore = await restoreSupabaseAuthSession();
          setActiveSchoolIdState(getActiveSchoolId());
          if (res.profile.role === 'super_admin' || res.profile.role === 'school_admin') {
            setAdminLoggedIn(true);
            setSelectedPortal('ADMIN PORTAL');
          } else if (res.profile.role === 'student' && loginRestore?.userDetails) {
            setAuthenticatedStudent(loginRestore.userDetails);
            setSelectedPortal('STUDENT PORTAL');
          } else if (res.profile.role === 'staff' && loginRestore?.userDetails) {
            if (portalTarget === 'mock') {
              setAuthenticatedMockStaff(loginRestore.userDetails);
              setSelectedPortal('MOCK ANALYZER');
            } else {
              setAuthenticatedStaff(loginRestore.userDetails);
              setSelectedPortal('STAFF PORTAL');
            }
          }
          setActiveLoginPopup(null);
        }
        return;
      }

      // Sign In
      const res = await loginAuthAccount({
        email: authEmailInput,
        password: authPasswordInput,
      });
      if (!res.ok) {
        setAuthStatusMsg({ type: 'error', text: res.error || 'Sign in failed.' });
        return;
      }
      if (res.needsProfileLink) {
        setNeedsProfileCompletion(true);
        setAuthStatusMsg({
          type: 'success',
          text: 'Email verified! Enter your school credentials below once to finish linking your account.',
        });
        return;
      }

      if (res.profile) {
        setActiveSchoolIdState(getActiveSchoolId());
        if (res.profile.role === 'super_admin' || res.profile.role === 'school_admin') {
          setAdminLoggedIn(true);
          setSelectedPortal('ADMIN PORTAL');
        } else if (res.profile.role === 'student' && res.userDetails) {
          setAuthenticatedStudent(res.userDetails);
          setSelectedPortal('STUDENT PORTAL');
        } else if (res.profile.role === 'staff' && res.userDetails) {
          if (portalTarget === 'mock') {
            setAuthenticatedMockStaff(res.userDetails);
            setSelectedPortal('MOCK ANALYZER');
          } else {
            setAuthenticatedStaff(res.userDetails);
            setSelectedPortal('STAFF PORTAL');
          }
        } else {
          setAuthStatusMsg({
            type: 'error',
            text: 'Your account profile could not find matching school records.',
          });
          return;
        }
        setActiveLoginPopup(null);
      }
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-[#FAF4E8] flex flex-col items-center justify-center p-6 text-slate-900 font-sans" id="session-restoration-loading">
        <div className="flex flex-col items-center max-w-md text-center">
          <img 
            src={schoolBranding.logoUrl} 
            alt={`${schoolBranding.name} Logo`} 
            className="w-24 h-24 object-contain mb-6 animate-pulse rounded-2xl"
            referrerPolicy="no-referrer"
          />
          <div className="relative w-12 h-12 mb-6">
            <div className="absolute inset-0 border-4 border-slate-200 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-t-emerald-600 rounded-full animate-spin"></div>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-800 mb-2">Restoring Secure Session</h2>
          <p className="text-sm text-slate-500 font-medium">Verifying credentials against Supabase database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${
      selectedPortal === 'STAFF PORTAL' 
        ? 'bg-[#EBF3FE]' 
        : selectedPortal === 'ADMIN PORTAL' 
          ? 'bg-[#FCF5E3]' 
          : selectedPortal === 'STUDENT PORTAL'
            ? 'bg-[#ECF8D7]'
            : selectedPortal === 'MOCK ANALYZER'
              ? 'bg-[#F0FDF4]'
              : 'bg-[#FAF4E8]'
    } text-slate-900 overflow-y-auto flex flex-col font-sans select-none relative overflow-x-hidden transition-all duration-500`} id="app-viewport">
      
      {/* Decorative background gradients for beautiful premium accent */}
      {selectedPortal === null ? (
        <>
          <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-emerald-600/5 via-transparent to-transparent pointer-events-none z-0" />
          <div className="absolute top-[25%] right-[15%] w-[350px] h-[350px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none z-0" />
          <div className="absolute bottom-[20%] left-[10%] w-[400px] h-[400px] bg-amber-500/5 rounded-full blur-[120px] pointer-events-none z-0" />
          
          {/* Subtle Background School Watermark (Centered) */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 overflow-hidden">
            <img 
              src={schoolBranding.logoUrl} 
              alt={`${schoolBranding.name} Watermark`} 
              className="w-[82vw] h-[82vw] max-w-[600px] max-h-[600px] object-contain opacity-[0.06] select-none"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = schoolBranding.isDefaultSchool ? SALAFIYA_SVG_LOGO : generateSchoolCrestDataUrl(schoolBranding.name);
              }}
            />
          </div>
        </>
      ) : (
        <>
          <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-emerald-100/20 via-transparent to-transparent pointer-events-none z-0" />
          <div className="absolute top-[20%] right-[10%] w-[400px] h-[400px] bg-emerald-300/10 rounded-full blur-[120px] pointer-events-none z-0" />
          <div className="absolute bottom-[10%] left-[5%] w-[500px] h-[500px] bg-amber-300/10 rounded-full blur-[140px] pointer-events-none z-0" />
        </>
      )}

      {/* HEADER BAR */}
      <header className="w-full px-6 py-6 flex items-center justify-between gap-4 z-45 print:hidden relative z-20" id="main-header">
        
        {/* LOGO & SCHOOL NAME OR SCHOOL WORKSPACE SWITCHER */}
        {selectedPortal !== null ? (
          <div 
            className="flex items-center gap-3 cursor-pointer" 
            onClick={() => {
              handleLogoutClearUrl();
              setSelectedPortal(null);
              setMenuOpen(false);
              setAuthenticatedStaff(null);
              setAuthenticatedMockStaff(null);
              setAuthenticatedStudent(null);
              setAdminLoggedIn(false);
            }}
            id="logo-brand"
          >
            <img 
              src={schoolBranding.logoUrl} 
              alt={`${schoolBranding.name} Logo`} 
              className="w-10 h-10 object-contain rounded-xl shadow-md bg-white p-1 border border-slate-200/80"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = schoolBranding.isDefaultSchool ? SALAFIYA_SVG_LOGO : generateSchoolCrestDataUrl(schoolBranding.name);
              }}
            />
            <div>
              <h1 className="font-display font-extrabold text-base tracking-tight leading-none text-slate-900 uppercase">
                {schoolBranding.name}
              </h1>
              <p className="text-[10px] font-bold tracking-widest uppercase mt-0.5 text-slate-500">
                {schoolBranding.location}
              </p>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSchoolSwitchError(null);
              setSchoolCodeInput('');
              setShowSchoolSwitcherModal(true);
            }}
            className="inline-flex items-center gap-2.5 bg-white/95 hover:bg-white border border-slate-200/90 text-slate-900 px-3 py-1.5 rounded-xl shadow-sm text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0"
            id="switch-school-button"
          >
            <img
              src={schoolBranding.logoUrl}
              alt={`${schoolBranding.name} Crest`}
              className="w-7 h-7 object-contain rounded-lg bg-slate-50 p-0.5 border border-slate-200/80 shrink-0"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = schoolBranding.isDefaultSchool ? SALAFIYA_SVG_LOGO : generateSchoolCrestDataUrl(schoolBranding.name);
              }}
            />
            <span className="truncate max-w-[165px] sm:max-w-xs">{schoolBranding.name}</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md">
              <Building2 className="w-3 h-3 text-emerald-700 shrink-0" />
              <span>Switch School</span>
            </span>
          </button>
        )}

        {/* THREE WHITE LINES BUTTON (Top Right Side) */}
        {selectedPortal === null && (
          <div className="relative">
            <button
              id="hamburger-menu-button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="w-12 h-12 rounded-full bg-slate-900 hover:bg-slate-850 flex flex-col items-center justify-center gap-1 focus:outline-none cursor-pointer shadow-md transition-all active:scale-95 z-50"
              aria-label="Toggle Portal Navigation Menu"
            >
              {/* Three beautiful white lines */}
              <span className={`h-0.75 w-5 bg-white rounded-full transition-all duration-300 ${menuOpen ? 'rotate-45 translate-y-1.75' : ''}`}></span>
              <span className={`h-0.75 w-5 bg-white rounded-full transition-all duration-300 ${menuOpen ? 'opacity-0' : 'opacity-100'}`}></span>
              <span className={`h-0.75 w-5 bg-white rounded-full transition-all duration-300 ${menuOpen ? '-rotate-45 -translate-y-1.75' : ''}`}></span>
            </button>

            {/* VERTICAL DROPDOWN MENU */}
            {menuOpen && (
              <div 
                className="absolute right-0 mt-4 w-72 bg-slate-900 text-white rounded-2xl shadow-2xl overflow-hidden transform origin-top-right transition-all duration-300 z-50 py-3 border border-slate-800 animate-fade-in"
                id="vertical-portal-dropdown"
              >
                <div className="px-5 py-2 border-b border-slate-800 mb-2">
                  <p className="text-[9px] font-extrabold tracking-widest text-teal-400 uppercase">
                    SCHOOL PORTALS
                  </p>
                </div>

                {portals.map((portal) => (
                  <button
                    key={portal.name}
                    onClick={() => handlePortalSelectFromMenu(portal.name)}
                    className="w-full px-5 py-3.5 text-left transition-all duration-200 flex flex-col gap-1 hover:bg-slate-800 text-slate-200"
                    id={`portal-btn-${portal.name.replace(' ', '-').toLowerCase()}`}
                  >
                    <span className="text-sm font-bold tracking-wide">{portal.name}</span>
                    <span className="text-[10px] leading-relaxed text-slate-400">
                      {portal.description}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

      </header>

      {/* CENTERED MAIN CONTENT */}
      <main className={`flex-grow flex flex-col items-center px-4 md:px-6 relative z-10 ${selectedPortal === null ? 'justify-center pb-8' : 'justify-start pb-20'}`}>
        
        {/* WELCOMING HERO & VERTICAL CLICKABLE PORTAL CARDS */}
        {selectedPortal === null && (
          <div className="w-full max-w-5xl mx-auto py-2 md:py-6 flex flex-col items-center justify-center gap-6 md:gap-8 flex-grow animate-fade-in" id="landing-page">
            
            {/* HERO TYPOGRAPHY SECTION */}
            <div className="text-center flex flex-col items-center gap-4 px-4 max-w-2xl" id="hero-title">
              <div className="relative flex items-center justify-center mb-1">
                <div className="absolute -inset-3 rounded-full bg-gradient-to-br from-emerald-500/20 via-amber-400/15 to-emerald-700/10 blur-xl pointer-events-none" />
                <div className="relative p-3.5 md:p-4 bg-white rounded-3xl border border-amber-500/30 ring-4 ring-emerald-900/5 shadow-xl shadow-slate-900/10 transition-transform duration-300 hover:scale-[1.03]">
                  <img 
                    src={schoolBranding.logoUrl} 
                    alt={`${schoolBranding.name} Logo`} 
                    className="w-24 h-24 md:w-28 md:h-28 object-contain rounded-2xl"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = schoolBranding.isDefaultSchool ? SALAFIYA_SVG_LOGO : generateSchoolCrestDataUrl(schoolBranding.name);
                    }}
                  />
                </div>
              </div>
              <div className="inline-flex items-center gap-2 text-emerald-950 font-display font-black text-xs uppercase tracking-widest bg-white/90 px-4 py-1.5 rounded-xl border border-emerald-700/20 shadow-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>
                  {schoolBranding.name}
                  {!schoolBranding.isDefaultSchool && activeEnrolledSchool && ` · Code: ${activeEnrolledSchool.schoolCode}`}
                </span>
              </div>
              <h2 className="font-display font-black text-3xl md:text-5xl text-slate-900 tracking-tight leading-tight">
                School Management Portal
              </h2>
              <p className="text-slate-700 text-xs md:text-sm font-semibold max-w-md mx-auto">
                Authenticate your credentials below to access your workspace, monitor activities, track attendance, and process continuous terminal assessment.
              </p>
            </div>

            {schemaNotice && (
              <div className="w-full max-w-2xl bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl p-4 text-xs font-semibold flex items-start gap-3 shadow-sm">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Supabase Database Initialization Required</p>
                  <p className="mt-0.5 text-amber-800">{schemaNotice}</p>
                </div>
              </div>
            )}

            {partnerPortalGate !== 'open' ? (
              <div
                className="w-full max-w-xl bg-white rounded-3xl border border-slate-200 shadow-xl p-8 text-center space-y-5 mt-4"
                id="partner-portal-locked-banner"
              >
                <div className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center border ${
                  partnerPortalGate === 'pending'
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}>
                  {partnerPortalGate === 'pending' ? <Clock className="w-7 h-7" /> : <Lock className="w-7 h-7" />}
                </div>
                <div className="space-y-2">
                  <h3 className="font-display font-black text-2xl text-slate-900">
                    {partnerPortalGate === 'pending'
                      ? 'School Portal Pending Approval'
                      : partnerPortalGate === 'closed'
                        ? 'School Portal Temporarily Closed'
                        : 'School Portal Not Found'}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
                    {partnerPortalGate === 'pending'
                      ? `${schoolBranding.name} has been enrolled and is waiting for approval from the primary administrator before teachers, students, and school admins can log in.`
                      : partnerPortalGate === 'closed'
                        ? (activeEnrolledSchool?.closedReason || `${schoolBranding.name}'s portal is currently closed by the primary administrator. Please contact the administrator to reopen access.`)
                        : `We could not find an enrolled school matching "${activeSchoolIdState}".`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => handleSelectSchool(DEFAULT_SCHOOL_ID)}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-5 rounded-xl text-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Return to Salafiya Portal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSchoolSwitchError(null);
                      setShowSchoolSwitcherModal(true);
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 px-5 rounded-xl text-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Switch Another School
                  </button>
                </div>
              </div>
            ) : (
            <div className="w-full max-w-2xl flex flex-col gap-8 px-4 mt-6" id="portal-access-section">
              {/* STUDENT PORTAL CARD */}
              <button 
                onClick={() => handlePortalClick('STUDENT PORTAL')}
                className={`group w-full bg-slate-900/90 hover:bg-slate-900/95 text-white rounded-3xl border transition-all duration-300 cursor-pointer p-6 md:p-8 flex items-center justify-between gap-5 md:gap-6 shadow-xl hover:shadow-2xl hover:-translate-y-1 text-left ${
                  systemStatus === 'expired'
                    ? 'border-red-500/30'
                    : areResultsPublished 
                      ? 'border-amber-500/40 hover:border-amber-400' 
                      : 'border-slate-800 hover:border-emerald-500'
                }`}
                id="homepage-student-card"
              >
                <div className="flex items-center gap-5 md:gap-6">
                  <div className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
                    systemStatus === 'expired'
                      ? 'bg-red-600 text-white'
                      : 'bg-[#0F766E] text-white shadow-emerald-950/30'
                  }`}>
                    <GraduationCap className="w-8 h-8 md:w-10 md:h-10" />
                  </div>
                  <div>
                    <h4 className="font-display font-black text-xl md:text-2xl lg:text-3xl text-white flex items-center gap-2 leading-none mb-2">
                      Student Portal
                      {areResultsPublished && systemStatus !== 'expired' && (
                        <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                          Results Live
                        </span>
                      )}
                    </h4>
                    <p className="text-slate-300 text-xs md:text-sm font-semibold leading-relaxed">Access terminal reports & class standings</p>
                  </div>
                </div>
                <div className="text-emerald-400 group-hover:translate-x-2 transition-transform duration-300 shrink-0">
                  <ArrowRight className="w-6 h-6 md:w-8 md:h-8" />
                </div>
              </button>

              {/* STAFF PORTAL CARD */}
              <button 
                onClick={() => handlePortalClick('STAFF PORTAL')}
                className={`group w-full bg-slate-900/90 hover:bg-slate-900/95 text-white rounded-3xl border transition-all duration-300 cursor-pointer p-6 md:p-8 flex items-center justify-between gap-5 md:gap-6 shadow-xl hover:shadow-2xl hover:-translate-y-1 text-left ${
                  systemStatus === 'expired'
                    ? 'border-red-500/30'
                    : 'border-slate-800 hover:border-blue-500'
                }`}
                id="homepage-staff-card"
              >
                <div className="flex items-center gap-5 md:gap-6">
                  <div className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
                    systemStatus === 'expired'
                      ? 'bg-red-600 text-white'
                      : 'bg-[#1E3A8A] text-white shadow-blue-950/30'
                  }`}>
                    <Briefcase className="w-8 h-8 md:w-10 md:h-10" />
                  </div>
                  <div>
                    <h4 className="font-display font-black text-xl md:text-2xl lg:text-3xl text-white leading-none mb-2">Staff Portal</h4>
                    <p className="text-slate-300 text-xs md:text-sm font-semibold leading-relaxed">Log attendance, record assessment, & publish terms</p>
                  </div>
                </div>
                <div className="text-blue-400 group-hover:translate-x-2 transition-transform duration-300 shrink-0">
                  <ArrowRight className="w-6 h-6 md:w-8 md:h-8" />
                </div>
              </button>

              {/* MOCK ANALYZER CARD */}
              <button 
                onClick={() => handlePortalClick('MOCK ANALYZER')}
                className={`group w-full bg-slate-900/90 hover:bg-slate-900/95 text-white rounded-3xl border transition-all duration-300 cursor-pointer p-6 md:p-8 flex items-center justify-between gap-5 md:gap-6 shadow-xl hover:shadow-2xl hover:-translate-y-1 text-left ${
                  systemStatus === 'expired'
                    ? 'border-red-500/30'
                    : 'border-slate-800 hover:border-teal-500'
                }`}
                id="homepage-mock-analyzer-card"
              >
                <div className="flex items-center gap-5 md:gap-6">
                  <div className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
                    systemStatus === 'expired'
                      ? 'bg-red-600 text-white'
                      : 'bg-teal-600 text-white shadow-teal-950/30'
                  }`}>
                    <BarChart3 className="w-8 h-8 md:w-10 md:h-10" />
                  </div>
                  <div>
                    <h4 className="font-display font-black text-xl md:text-2xl lg:text-3xl text-white leading-none mb-2">Mock Analyzer</h4>
                    <p className="text-slate-300 text-xs md:text-sm font-semibold leading-relaxed">Enter Basic 9 BECE mock scores, auto-grade, & submit to Admin</p>
                  </div>
                </div>
                <div className="text-teal-400 group-hover:translate-x-2 transition-transform duration-300 shrink-0">
                  <ArrowRight className="w-6 h-6 md:w-8 md:h-8" />
                </div>
              </button>
            </div>
            )}

            {/* FLOATING ACTION BUTTON (Right bottom corner) */}

            {/* Floating WhatsApp contact button (right bottom corner) */}
            <a
              href="https://wa.me/233249582934"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat on WhatsApp (0249582934)"
              title="Chat on WhatsApp (0249582934)"
              id="homepage-whatsapp-button"
              className="fixed bottom-6 right-6 z-40 w-13 h-13 rounded-full bg-[#25D366] hover:bg-[#20bd5a] text-white shadow-lg shadow-emerald-950/20 flex items-center justify-center transition-all hover:scale-110 active:scale-95 border-2 border-white/80 cursor-pointer"
            >
              <svg
                viewBox="0 0 32 32"
                className="w-7 h-7 fill-current"
                aria-hidden="true"
              >
                <path d="M16.004 3.2C8.936 3.2 3.2 8.936 3.2 16.004c0 2.256.59 4.46 1.71 6.404L3.092 29.05l6.814-1.787a12.74 12.74 0 0 0 6.098 1.547h.005c7.065 0 12.796-5.736 12.796-12.804C28.805 8.936 23.07 3.2 16.004 3.2zm0 23.43h-.004a10.58 10.58 0 0 1-5.394-1.477l-.387-.23-4.043 1.06 1.08-3.94-.252-.402a10.58 10.58 0 0 1-1.622-5.637c0-5.854 4.765-10.619 10.622-10.619 2.836 0 5.502 1.106 7.507 3.112a10.547 10.547 0 0 1 3.112 7.508c0 5.857-4.765 10.625-10.62 10.625zm5.825-7.957c-.319-.16-1.889-.932-2.182-1.038-.293-.107-.506-.16-.72.16-.213.319-.825 1.038-1.012 1.251-.186.213-.373.24-.692.08-.32-.16-1.35-.498-2.571-1.586-.95-.847-1.592-1.894-1.778-2.213-.187-.32-.02-.493.14-.652.144-.143.32-.373.479-.559.16-.187.213-.32.32-.533.106-.213.053-.4-.027-.56-.08-.159-.72-1.733-.986-2.372-.259-.622-.523-.538-.72-.548-.186-.009-.399-.011-.612-.011s-.559.08-.852.4c-.293.319-1.119 1.093-1.119 2.665s1.145 3.091 1.305 3.304c.16.213 2.254 3.443 5.462 4.828.763.33 1.358.527 1.822.674.766.243 1.463.209 2.014.127.614-.092 1.889-.772 2.155-1.518.266-.746.266-1.385.186-1.518-.08-.133-.293-.213-.612-.373z" />
              </svg>
            </a>

          </div>
        )}
        
        {selectedPortal !== null && partnerPortalGate !== 'open' ? (
          <div className="w-full max-w-xl bg-white rounded-3xl border border-slate-200 shadow-xl p-8 text-center space-y-5 my-12">
            <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-red-700 mx-auto flex items-center justify-center">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h3 className="font-display font-black text-2xl text-slate-900">
                {partnerPortalGate === 'pending' ? 'Portal Approval Revoked' : 'School Portal Closed'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {partnerPortalGate === 'closed'
                  ? (activeEnrolledSchool?.closedReason || `${schoolBranding.name}'s portal has been closed by the primary administrator.`)
                  : `${schoolBranding.name} requires primary administrator approval to remain active.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handlePortalLogout}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-5 rounded-xl text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                Logout &amp; Return
              </button>
              <button
                type="button"
                onClick={() => handleSelectSchool(DEFAULT_SCHOOL_ID)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 px-5 rounded-xl text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                Switch to Salafiya Portal
              </button>
            </div>
          </div>
        ) : (
          <>
            {selectedPortal === 'ADMIN PORTAL' && adminLoggedIn && (
              <div className="w-full">
                <AdminPortal
                  isSuperAdmin={activeSchoolIdState === DEFAULT_SCHOOL_ID}
                  isSystemExpired={systemStatus === 'expired'}
                  onSystemExpiredChange={(expired) => {
                    updateSystemStatus(expired ? 'expired' : 'opened');
                    saveSystemExpired(expired);
                  }}
                  onLogout={handlePortalLogout}
                />
              </div>
            )}

            {selectedPortal === 'STAFF PORTAL' && authenticatedStaff && (
              <div className="w-full">
                {authenticatedStaff.isB7ToB9 ? (
                  <JHSTeacherPortal 
                    currentStaff={authenticatedStaff} 
                    onLogout={handlePortalLogout} 
                  />
                ) : (
                  <StaffPortal 
                    currentStaff={authenticatedStaff} 
                    onLogout={handlePortalLogout} 
                  />
                )}
              </div>
            )}

            {selectedPortal === 'STUDENT PORTAL' && authenticatedStudent && (
              <div className="w-full">
                <StudentPortal 
                  preAuthenticatedStudent={authenticatedStudent}
                  onLogout={handlePortalLogout}
                />
              </div>
            )}

            {selectedPortal === 'MOCK ANALYZER' && authenticatedMockStaff && (
              <div className="w-full">
                <MockAnalyzerPortal
                  currentStaff={authenticatedMockStaff}
                  onLogout={handlePortalLogout}
                />
              </div>
            )}
          </>
        )}

      </main>

      {/* HOMEPAGE FOOTER */}
      {selectedPortal === null && (
        <footer className="w-full text-center py-4 border-t border-slate-300 bg-slate-900/5 text-slate-600 text-[10px] font-semibold tracking-wider print:hidden uppercase mt-auto" id="homepage-footer">
          <p>{schoolBranding.name} · Location: {schoolBranding.location} © {new Date().getFullYear()}</p>
        </footer>
      )}

      {/* OVERLAY POP-UP LOGIN MODALS */}
      {activeLoginPopup === 'student' && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-8 border border-slate-200/85 shadow-2xl space-y-5 text-left relative overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-amber-500"></div>
            <button 
              onClick={() => setActiveLoginPopup(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 transition-all p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-center space-y-2.5">
              <div className="flex justify-center mb-1">
                <img 
                  src={schoolBranding.logoUrl} 
                  alt={`${schoolBranding.name} Logo`} 
                  className="w-16 h-16 object-contain rounded-2xl bg-white p-1.5 shadow-md border border-slate-100 transition-transform hover:scale-105 duration-200"
                  referrerPolicy="no-referrer"
                />
              </div>
              <h3 className="font-display font-extrabold text-2xl text-slate-900 tracking-tight">Student Portal Access</h3>
              <p className="text-sm text-slate-600 font-semibold leading-relaxed max-w-xs mx-auto">
                {loginAuthMode === 'quick'
                  ? `Please enter your registered Admission Number for ${schoolBranding.name}.`
                  : `Sign in, register, or reset your student account for ${schoolBranding.name}.`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => { setLoginAuthMode('quick'); setAuthStatusMsg(null); }}
                className={`py-2 rounded-lg transition-colors cursor-pointer ${loginAuthMode === 'quick' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Admission ID
              </button>
              <button
                type="button"
                onClick={() => { setLoginAuthMode('email'); setStudentLoginError(null); }}
                className={`py-2 rounded-lg transition-colors cursor-pointer ${loginAuthMode === 'email' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Email Account
              </button>
            </div>

            {loginAuthMode === 'quick' ? (
              <form onSubmit={handleStudentLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-black text-slate-700 uppercase tracking-wider">Admission Number</label>
                  <input 
                    type="text"
                    value={studentAdmissionInput}
                    onChange={(e) => setStudentAdmissionInput(e.target.value)}
                    placeholder="e.g. SIS-2026-001"
                    className="w-full bg-slate-50 border border-slate-200 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 rounded-xl py-3.5 px-4 text-sm font-black font-mono tracking-wider text-slate-900 uppercase outline-none transition-all duration-200"
                    required
                    autoFocus
                  />
                </div>
                {studentLoginError && (
                  <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600 animate-fade-in font-bold">
                    {studentLoginError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={isQuickAuthSubmitting}
                  className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white font-black py-4 rounded-xl text-sm transition-all shadow-lg shadow-amber-500/10 hover:shadow-amber-500/20 active:scale-98 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                >
                  {isQuickAuthSubmitting ? 'Verifying...' : 'Access Dashboard'}
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => handleSupabaseEmailAuth(e, 'student')} className="space-y-3">
                {!needsProfileCompletion && (
                  <div className="flex items-center justify-between text-xs font-bold border-b border-slate-100 pb-2">
                    <button type="button" onClick={() => { setEmailAuthAction('signin'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'signin' ? 'text-amber-600 underline' : 'text-slate-500'}`}>Sign In</button>
                    <button type="button" onClick={() => { setEmailAuthAction('register'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'register' ? 'text-amber-600 underline' : 'text-slate-500'}`}>Register Account</button>
                    <button type="button" onClick={() => { setEmailAuthAction('reset'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'reset' ? 'text-amber-600 underline' : 'text-slate-500'}`}>Reset Password</button>
                  </div>
                )}
                {(emailAuthAction === 'register' || needsProfileCompletion) && (
                  <>
                    <input type="text" value={authFullNameInput} onChange={(e) => setAuthFullNameInput(e.target.value)} placeholder="Student Full Name" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-amber-500" required />
                    <input type="text" value={authIdentifierInput} onChange={(e) => setAuthIdentifierInput(e.target.value)} placeholder="Registered Admission Number" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-mono font-bold uppercase text-slate-900 outline-none focus:border-amber-500" required />
                  </>
                )}
                {!needsProfileCompletion && (
                  <input type="email" value={authEmailInput} onChange={(e) => setAuthEmailInput(e.target.value)} placeholder="Email address" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-amber-500" required />
                )}
                {emailAuthAction !== 'reset' && !needsProfileCompletion && (
                  <input type="password" value={authPasswordInput} onChange={(e) => setAuthPasswordInput(e.target.value)} placeholder="Password (min 6 characters)" minLength={6} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-amber-500" required />
                )}
                {authStatusMsg && (
                  <div className={`p-3 rounded-xl text-xs font-bold border ${authStatusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
                    {authStatusMsg.text}
                  </div>
                )}
                <button type="submit" disabled={isAuthSubmitting} className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white font-black py-3.5 rounded-xl text-sm transition-all cursor-pointer">
                  {isAuthSubmitting ? 'Please wait...' : needsProfileCompletion ? 'Link Student Account' : emailAuthAction === 'register' ? 'Create Student Account' : emailAuthAction === 'reset' ? 'Send Password Reset Email' : 'Sign In'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {activeLoginPopup === 'staff' && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-8 border border-slate-200/85 shadow-2xl space-y-5 text-left relative overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-emerald-600"></div>
            <button 
              onClick={() => setActiveLoginPopup(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 transition-all p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-center space-y-2.5">
              <div className="flex justify-center mb-1">
                <img 
                  src={schoolBranding.logoUrl} 
                  alt={`${schoolBranding.name} Logo`} 
                  className="w-16 h-16 object-contain rounded-2xl bg-white p-1.5 shadow-md border border-slate-100 transition-transform hover:scale-105 duration-200"
                  referrerPolicy="no-referrer"
                />
              </div>
              <h3 className="font-display font-extrabold text-2xl text-slate-900 tracking-tight">Staff Portal Access</h3>
              <p className="text-sm text-slate-600 font-semibold leading-relaxed max-w-xs mx-auto">
                {loginAuthMode === 'quick'
                  ? `Please enter your assigned Staff ID for ${schoolBranding.name}.`
                  : `Sign in, register, or reset your staff account for ${schoolBranding.name}.`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => { setLoginAuthMode('quick'); setAuthStatusMsg(null); }}
                className={`py-2 rounded-lg transition-colors cursor-pointer ${loginAuthMode === 'quick' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Staff ID
              </button>
              <button
                type="button"
                onClick={() => { setLoginAuthMode('email'); setStaffLoginError(null); }}
                className={`py-2 rounded-lg transition-colors cursor-pointer ${loginAuthMode === 'email' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Email Account
              </button>
            </div>

            {loginAuthMode === 'quick' ? (
              <form onSubmit={handleStaffLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-black text-slate-700 uppercase tracking-wider">Staff ID</label>
                  <input 
                    type="text"
                    value={staffIdInput}
                    onChange={(e) => setStaffIdInput(e.target.value)}
                    placeholder="e.g. T01"
                    className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 rounded-xl py-3.5 px-4 text-sm font-black font-mono tracking-wider text-slate-900 uppercase outline-none transition-all duration-200"
                    required
                    autoFocus
                  />
                </div>
                {staffLoginError && (
                  <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600 animate-fade-in font-bold">
                    {staffLoginError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={isQuickAuthSubmitting}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black py-4 rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 active:scale-98 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-550/40"
                >
                  {isQuickAuthSubmitting ? 'Verifying...' : 'Access Dashboard'}
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => handleSupabaseEmailAuth(e, 'staff')} className="space-y-3">
                {!needsProfileCompletion && (
                  <div className="flex items-center justify-between text-xs font-bold border-b border-slate-100 pb-2">
                    <button type="button" onClick={() => { setEmailAuthAction('signin'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'signin' ? 'text-emerald-700 underline' : 'text-slate-500'}`}>Sign In</button>
                    <button type="button" onClick={() => { setEmailAuthAction('register'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'register' ? 'text-emerald-700 underline' : 'text-slate-500'}`}>Register Account</button>
                    <button type="button" onClick={() => { setEmailAuthAction('reset'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'reset' ? 'text-emerald-700 underline' : 'text-slate-500'}`}>Reset Password</button>
                  </div>
                )}
                {(emailAuthAction === 'register' || needsProfileCompletion) && (
                  <>
                    <input type="text" value={authFullNameInput} onChange={(e) => setAuthFullNameInput(e.target.value)} placeholder="Staff Full Name" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500" required />
                    <input type="text" value={authIdentifierInput} onChange={(e) => setAuthIdentifierInput(e.target.value)} placeholder="Registered Staff ID (e.g. T01)" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-mono font-bold uppercase text-slate-900 outline-none focus:border-emerald-500" required />
                  </>
                )}
                {!needsProfileCompletion && (
                  <input type="email" value={authEmailInput} onChange={(e) => setAuthEmailInput(e.target.value)} placeholder="Email address" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500" required />
                )}
                {emailAuthAction !== 'reset' && !needsProfileCompletion && (
                  <input type="password" value={authPasswordInput} onChange={(e) => setAuthPasswordInput(e.target.value)} placeholder="Password (min 6 characters)" minLength={6} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500" required />
                )}
                {authStatusMsg && (
                  <div className={`p-3 rounded-xl text-xs font-bold border ${authStatusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
                    {authStatusMsg.text}
                  </div>
                )}
                <button type="submit" disabled={isAuthSubmitting} className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black py-3.5 rounded-xl text-sm transition-all cursor-pointer">
                  {isAuthSubmitting ? 'Please wait...' : needsProfileCompletion ? 'Link Staff Account' : emailAuthAction === 'register' ? 'Create Staff Account' : emailAuthAction === 'reset' ? 'Send Password Reset Email' : 'Sign In'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {activeLoginPopup === 'mock' && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-8 border border-slate-200/85 shadow-2xl space-y-5 text-left relative overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-teal-600"></div>
            <button 
              onClick={() => setActiveLoginPopup(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 transition-all p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-center space-y-2.5">
              <div className="flex justify-center mb-1">
                <img 
                  src={schoolBranding.logoUrl} 
                  alt={`${schoolBranding.name} Logo`} 
                  className="w-16 h-16 object-contain rounded-2xl bg-white p-1.5 shadow-md border border-slate-100 transition-transform hover:scale-105 duration-200"
                  referrerPolicy="no-referrer"
                />
              </div>
              <h3 className="font-display font-extrabold text-2xl text-slate-900 tracking-tight">BECE Mock Analyzer</h3>
              <p className="text-sm text-slate-600 font-semibold leading-relaxed max-w-xs mx-auto">Enter your registered Staff ID for {schoolBranding.name} to enter Basic 9 mock scores.</p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => { setLoginAuthMode('quick'); setAuthStatusMsg(null); }}
                className={`py-2 rounded-lg transition-colors cursor-pointer ${loginAuthMode === 'quick' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Staff ID
              </button>
              <button
                type="button"
                onClick={() => { setLoginAuthMode('email'); setMockLoginError(null); }}
                className={`py-2 rounded-lg transition-colors cursor-pointer ${loginAuthMode === 'email' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Email Account
              </button>
            </div>

            {loginAuthMode === 'quick' ? (
              <form onSubmit={handleMockLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-black text-slate-700 uppercase tracking-wider">Staff ID</label>
                  <input 
                    type="text"
                    value={mockStaffIdInput}
                    onChange={(e) => setMockStaffIdInput(e.target.value)}
                    placeholder="e.g. T01"
                    className="w-full bg-slate-50 border border-slate-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 rounded-xl py-3.5 px-4 text-sm font-black font-mono tracking-wider text-slate-900 uppercase outline-none transition-all duration-200"
                    required
                    autoFocus
                  />
                </div>
                {mockLoginError && (
                  <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600 animate-fade-in font-bold">
                    {mockLoginError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={isQuickAuthSubmitting}
                  className="w-full bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-black py-4 rounded-xl text-sm transition-all shadow-lg shadow-teal-500/10 hover:shadow-teal-500/20 active:scale-98 cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                >
                  {isQuickAuthSubmitting ? 'Verifying...' : 'Open Mock Analyzer'}
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => handleSupabaseEmailAuth(e, 'mock')} className="space-y-3">
                {!needsProfileCompletion && (
                  <div className="flex items-center justify-between text-xs font-bold border-b border-slate-100 pb-2">
                    <button type="button" onClick={() => { setEmailAuthAction('signin'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'signin' ? 'text-teal-700 underline' : 'text-slate-500'}`}>Sign In</button>
                    <button type="button" onClick={() => { setEmailAuthAction('register'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'register' ? 'text-teal-700 underline' : 'text-slate-500'}`}>Register Account</button>
                    <button type="button" onClick={() => { setEmailAuthAction('reset'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'reset' ? 'text-teal-700 underline' : 'text-slate-500'}`}>Reset Password</button>
                  </div>
                )}
                {(emailAuthAction === 'register' || needsProfileCompletion) && (
                  <>
                    <input type="text" value={authFullNameInput} onChange={(e) => setAuthFullNameInput(e.target.value)} placeholder="Staff Full Name" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-teal-500" required />
                    <input type="text" value={authIdentifierInput} onChange={(e) => setAuthIdentifierInput(e.target.value)} placeholder="Registered Staff ID (e.g. T01)" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-mono font-bold uppercase text-slate-900 outline-none focus:border-teal-500" required />
                  </>
                )}
                {!needsProfileCompletion && (
                  <input type="email" value={authEmailInput} onChange={(e) => setAuthEmailInput(e.target.value)} placeholder="Email address" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-teal-500" required />
                )}
                {emailAuthAction !== 'reset' && !needsProfileCompletion && (
                  <input type="password" value={authPasswordInput} onChange={(e) => setAuthPasswordInput(e.target.value)} placeholder="Password (min 6 characters)" minLength={6} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-teal-500" required />
                )}
                {authStatusMsg && (
                  <div className={`p-3 rounded-xl text-xs font-bold border ${authStatusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
                    {authStatusMsg.text}
                  </div>
                )}
                <button type="submit" disabled={isAuthSubmitting} className="w-full bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-black py-3.5 rounded-xl text-sm transition-all cursor-pointer">
                  {isAuthSubmitting ? 'Please wait...' : needsProfileCompletion ? 'Link Staff Account' : emailAuthAction === 'register' ? 'Create Staff Account' : emailAuthAction === 'reset' ? 'Send Password Reset Email' : 'Sign In'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {activeLoginPopup === 'admin' && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 rounded-3xl max-w-md w-full p-8 border border-slate-800 shadow-2xl space-y-5 text-left relative text-white overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-amber-400"></div>
            <button 
              onClick={() => {
                setActiveLoginPopup(null);
                handleLogoutClearUrl();
              }}
              className="absolute top-5 right-5 text-slate-500 hover:text-slate-300 transition-all p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-center space-y-2.5">
              <div className="flex justify-center mb-1">
                <img 
                  src={schoolBranding.logoUrl} 
                  alt={`${schoolBranding.name} Logo`} 
                  className="w-16 h-16 object-contain rounded-2xl bg-white p-1.5 shadow-md border border-slate-800 transition-transform hover:scale-105 duration-200"
                  referrerPolicy="no-referrer"
                />
              </div>
              <h3 className="font-display font-black text-2xl text-white tracking-tight uppercase">Admin Desk Access</h3>
              <p className="text-sm text-slate-300 font-semibold leading-relaxed max-w-xs mx-auto">
                {loginAuthMode === 'quick'
                  ? (schoolBranding.isDefaultSchool
                      ? 'Please enter the security passcode to access administrator management tools.'
                      : `Enter the school administrator passcode assigned to ${schoolBranding.name}.`)
                  : `Sign in, register, or reset your administrator email account for ${schoolBranding.name}.`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-slate-800 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => { setLoginAuthMode('quick'); setAuthStatusMsg(null); }}
                className={`py-2 rounded-lg transition-colors cursor-pointer ${loginAuthMode === 'quick' ? 'bg-slate-950 text-amber-400 shadow-xs' : 'text-slate-400 hover:text-white'}`}
              >
                Passcode
              </button>
              <button
                type="button"
                onClick={() => { setLoginAuthMode('email'); setAdminLoginError(null); }}
                className={`py-2 rounded-lg transition-colors cursor-pointer ${loginAuthMode === 'email' ? 'bg-slate-950 text-amber-400 shadow-xs' : 'text-slate-400 hover:text-white'}`}
              >
                Email Account
              </button>
            </div>

            {loginAuthMode === 'quick' ? (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-black text-slate-200 uppercase tracking-wider">Administrator Passcode</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                    <input 
                      type="password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter security passcode"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 focus:ring-4 focus:ring-amber-400/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-black text-white outline-none transition-all duration-200"
                      required
                      autoFocus
                    />
                  </div>
                </div>
                {adminLoginError && (
                  <div className="p-3 bg-red-950/40 border border-red-900 rounded-xl text-sm text-red-300 animate-fade-in font-bold">
                    {adminLoginError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={isQuickAuthSubmitting}
                  className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-black py-4 rounded-xl text-sm transition-colors shadow-md active:scale-95 cursor-pointer"
                >
                  {isQuickAuthSubmitting ? 'Verifying...' : 'Enter Admin Desk'}
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => handleSupabaseEmailAuth(e, 'admin')} className="space-y-3">
                {!needsProfileCompletion && (
                  <div className="flex items-center justify-between text-xs font-bold border-b border-slate-800 pb-2">
                    <button type="button" onClick={() => { setEmailAuthAction('signin'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'signin' ? 'text-amber-400 underline' : 'text-slate-400'}`}>Sign In</button>
                    <button type="button" onClick={() => { setEmailAuthAction('register'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'register' ? 'text-amber-400 underline' : 'text-slate-400'}`}>Register Admin</button>
                    <button type="button" onClick={() => { setEmailAuthAction('reset'); setAuthStatusMsg(null); }} className={`cursor-pointer ${emailAuthAction === 'reset' ? 'text-amber-400 underline' : 'text-slate-400'}`}>Reset Password</button>
                  </div>
                )}
                {(emailAuthAction === 'register' || needsProfileCompletion) && (
                  <>
                    <input type="text" value={authFullNameInput} onChange={(e) => setAuthFullNameInput(e.target.value)} placeholder="Administrator Full Name" className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-white outline-none focus:border-amber-400" required />
                    <input type="password" value={authPasscodeInput} onChange={(e) => setAuthPasscodeInput(e.target.value)} placeholder="School Admin Passcode (Verification)" className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-white outline-none focus:border-amber-400" required />
                  </>
                )}
                {!needsProfileCompletion && (
                  <input type="email" value={authEmailInput} onChange={(e) => setAuthEmailInput(e.target.value)} placeholder="Admin Email address" className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-white outline-none focus:border-amber-400" required />
                )}
                {emailAuthAction !== 'reset' && !needsProfileCompletion && (
                  <input type="password" value={authPasswordInput} onChange={(e) => setAuthPasswordInput(e.target.value)} placeholder="Password (min 6 characters)" minLength={6} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3.5 text-sm font-semibold text-white outline-none focus:border-amber-400" required />
                )}
                {authStatusMsg && (
                  <div className={`p-3 rounded-xl text-xs font-bold border ${authStatusMsg.type === 'success' ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300' : 'bg-red-950/40 border-red-900 text-red-300'}`}>
                    {authStatusMsg.text}
                  </div>
                )}
                <button type="submit" disabled={isAuthSubmitting} className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-black py-3.5 rounded-xl text-sm transition-colors cursor-pointer">
                  {isAuthSubmitting ? 'Please wait...' : needsProfileCompletion ? 'Link Admin Account' : emailAuthAction === 'register' ? 'Create Admin Account' : emailAuthAction === 'reset' ? 'Send Password Reset Email' : 'Sign In'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* PASSWORD RECOVERY MODAL */}
      {showPasswordRecoveryModal && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 z-[120] animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-8 border border-slate-200 shadow-2xl space-y-5 relative text-left">
            <button
              type="button"
              onClick={() => setShowPasswordRecoveryModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-display font-black text-xl text-slate-900">Set New Password</h3>
            <p className="text-xs text-slate-600">Enter a new password for your Supabase user account.</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setRecoveryStatusMsg(null);
                const res = await updateAuthPassword(recoveryNewPassword);
                if (res.ok) {
                  setRecoveryStatusMsg({ type: 'success', text: 'Password updated! You can now sign in with your new password.' });
                  setRecoveryNewPassword('');
                  setTimeout(() => setShowPasswordRecoveryModal(false), 1800);
                } else {
                  setRecoveryStatusMsg({ type: 'error', text: res.error || 'Could not update password.' });
                }
              }}
              className="space-y-4"
            >
              <input
                type="password"
                value={recoveryNewPassword}
                onChange={(e) => setRecoveryNewPassword(e.target.value)}
                placeholder="New password (min 6 characters)"
                minLength={6}
                required
                className="w-full bg-slate-50 border border-slate-300 rounded-xl py-3 px-4 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
              />
              {recoveryStatusMsg && (
                <div className={`p-3 rounded-xl text-xs font-bold border ${recoveryStatusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
                  {recoveryStatusMsg.text}
                </div>
              )}
              <button type="submit" className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3.5 rounded-xl text-sm cursor-pointer">
                Update Password
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SYSTEM PASSWORD VERIFICATION MODAL */}
      {showSystemPasswordModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[110] animate-fade-in" id="system-password-modal">
          <div className="bg-slate-950 rounded-3xl max-w-md w-full p-8 border border-slate-800 shadow-2xl space-y-6 text-left relative text-white">
            <button 
              onClick={() => setShowSystemPasswordModal(false)}
              className="absolute top-5 right-5 text-slate-500 hover:text-slate-300 transition-colors p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-center space-y-2">
              <div className="flex justify-center mb-2">
                <div className="w-12 h-12 bg-slate-800 rounded-xl flex items-center justify-center text-amber-400">
                  <CustomPadlock status={systemStatus} className="w-8 h-8" />
                </div>
              </div>
              <h3 className="font-display font-black text-xl text-white tracking-tight uppercase">System Verification</h3>
              <p className="text-xs text-slate-400 font-medium">Please enter the security password to unlock the System Regulator Panel.</p>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              setSystemPasswordError(null);
              const entered = systemPasswordInput.trim();
              if (entered === 'Mohammed10' || entered.toLowerCase() === 'mohammed10') {
                setShowSystemPasswordModal(false);
                setSystemPasswordInput('');
                setShowSystemRegulatorPage(true);
                showToast('success', 'Regulator verification successful!');
              } else {
                setSystemPasswordError('Incorrect system passcode.');
              }
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">System Passcode</label>
                <div className="relative">
                  <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                  <input 
                    type="password"
                    value={systemPasswordInput}
                    onChange={(e) => setSystemPasswordInput(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-slate-900 border border-slate-800 focus:border-amber-400 rounded-xl py-3.5 pl-11 pr-4 text-xs font-bold text-white outline-none transition-all"
                    required
                    autoFocus
                  />
                </div>
              </div>
              {systemPasswordError && (
                <div className="p-3 bg-red-950/40 border border-red-900 rounded-xl text-xs text-red-300 animate-fade-in font-medium">
                  {systemPasswordError}
                </div>
              )}
              <button
                type="submit"
                className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black py-3.5 rounded-xl text-xs transition-colors shadow-md active:scale-95 cursor-pointer"
              >
                Verify Passcode
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SYSTEM LICENSE REGULATOR PAGE */}
      {showSystemRegulatorPage && (
        <div className="fixed inset-0 bg-slate-900 text-slate-100 flex flex-col z-[100] animate-fade-in" id="system-regulator-page">
          {/* Header */}
          <header className="p-6 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CustomPadlock status={systemStatus} className="w-8 h-8" />
              <div>
                <h1 className="font-display font-black text-lg tracking-tight uppercase">System Licence Regulator</h1>
                <p className="text-[10px] text-slate-400 font-medium tracking-wide">Manage school portal lifecycle & renewals</p>
              </div>
            </div>
            <button 
              onClick={() => setShowSystemRegulatorPage(false)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold px-4 py-2 rounded-xl text-xs transition-colors cursor-pointer"
            >
              ✕ Exit Panel
            </button>
          </header>

          {/* Middle content: 4 buttons */}
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-2xl mx-auto space-y-8">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider">
                Licence Control
              </div>
              <h2 className="font-display font-black text-3xl md:text-4xl text-white tracking-tight">
                Configure System License State
              </h2>
              <p className="text-slate-400 text-xs md:text-sm max-w-md mx-auto leading-relaxed">
                Toggle between the different license states below to control user access. Trials and Opened portals allow free usage, while Expired blocks access.
              </p>
            </div>

            {/* Grid of 4 buttons in the middle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
              {/* TRIAL */}
              <button 
                onClick={() => {
                  updateSystemStatus('trial');
                  showToast('success', 'System state updated to TRIAL.');
                }}
                className={`flex flex-col items-center gap-4 p-6 rounded-2xl border text-left transition-all duration-300 cursor-pointer ${
                  systemStatus === 'trial' 
                    ? 'bg-amber-500/10 border-amber-500 shadow-lg shadow-amber-500/5' 
                    : 'bg-slate-800/50 border-slate-700/60 hover:bg-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-400">
                  <CustomPadlock status="trial" className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">1. Trial</h3>
                  <p className="text-xs text-slate-400 mt-1">Keeps the padlock half-opened. Portals remain open on a trial basis.</p>
                </div>
              </button>

              {/* OPENED */}
              <button 
                onClick={() => {
                  updateSystemStatus('opened');
                  showToast('success', 'System state updated to OPENED.');
                }}
                className={`flex flex-col items-center gap-4 p-6 rounded-2xl border text-left transition-all duration-300 cursor-pointer ${
                  systemStatus === 'opened' 
                    ? 'bg-emerald-500/10 border-emerald-500 shadow-lg shadow-emerald-500/5' 
                    : 'bg-slate-800/50 border-slate-700/60 hover:bg-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400">
                  <CustomPadlock status="opened" className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">2. Opened</h3>
                  <p className="text-xs text-slate-400 mt-1">Keeps padlock wide open. System is fully authorized and unlocked.</p>
                </div>
              </button>

              {/* EXPIRED */}
              <button 
                onClick={() => {
                  updateSystemStatus('expired');
                  showToast('error', 'System state updated to EXPIRED (Locked).');
                }}
                className={`flex flex-col items-center gap-4 p-6 rounded-2xl border text-left transition-all duration-300 cursor-pointer ${
                  systemStatus === 'expired' 
                    ? 'bg-red-500/10 border-red-500 shadow-lg shadow-red-500/5' 
                    : 'bg-slate-800/50 border-slate-700/60 hover:bg-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-red-500/15 flex items-center justify-center text-red-400">
                  <CustomPadlock status="expired" className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">3. Expired</h3>
                  <p className="text-xs text-slate-400 mt-1">Closes padlock and turns it blinking red. Portals are completely suspended.</p>
                </div>
              </button>

              {/* RENEW */}
              <button 
                onClick={() => {
                  updateSystemStatus('opened');
                  showToast('success', 'System successfully RENEWED and reopened.');
                }}
                className="flex flex-col items-center gap-4 p-6 rounded-2xl border bg-gradient-to-br from-emerald-950/40 to-slate-900 border-emerald-500/40 hover:border-emerald-400 text-left transition-all duration-300 cursor-pointer hover:shadow-lg hover:shadow-emerald-500/5"
              >
                <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 animate-pulse">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">4. Renew</h3>
                  <p className="text-xs text-slate-400 mt-1">Reopens the padlock again. Restores standard active service instantly.</p>
                </div>
              </button>
            </div>

            <div className="text-slate-500 text-xs mt-4">
              Current System State: <span className="font-mono text-slate-300 uppercase font-black">{systemStatus}</span>
            </div>
          </div>
        </div>
      )}

      {/* EXPIRED LOCKOUT MODAL */}
      {showExpiredModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-[105] animate-fade-in" id="expired-lockout-modal">
          <div className="bg-slate-900 rounded-3xl max-w-md w-full p-8 border border-red-500/30 shadow-2xl space-y-6 text-center relative text-white">
            <button 
              onClick={() => setShowExpiredModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-200 transition-colors p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 animate-pulse">
                <CustomPadlock status="expired" className="w-10 h-10" />
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-display font-black text-2xl text-white tracking-tight uppercase">System License Suspended</h3>
              <p className="text-xs text-slate-400 leading-relaxed font-medium">
                The yearly system subscription has expired. Please contact the administrator or system provider to renew the service.
              </p>
            </div>

            <div className="p-4 bg-slate-800/60 border border-slate-700/50 rounded-2xl text-left space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">Service Location</span>
                <span className="text-white font-black">{schoolBranding.location}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-semibold">License Status</span>
                <span className="text-red-400 font-black uppercase animate-pulse">Expired</span>
              </div>
            </div>

            <button
              onClick={() => {
                setShowExpiredModal(false);
                setSystemPasswordInput('');
                setSystemPasswordError(null);
                setShowSystemPasswordModal(true);
              }}
              className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black py-3.5 rounded-xl text-xs transition-colors shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <Key className="w-4 h-4" /> Enter Renewal Key / Passcode
            </button>
          </div>
        </div>
      )}

      {/* SCHOOL SWITCHER & PARTNER SCHOOL CODE MODAL */}
      {showSchoolSwitcherModal && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in"
          id="school-switcher-modal"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 md:p-8 border border-slate-200 shadow-2xl space-y-5 relative text-left max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setShowSchoolSwitcherModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 pr-8">
              <div className="inline-flex items-center gap-2 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                <Building2 className="w-4 h-4" />
                <span>School Portal Directory</span>
              </div>
              <h3 className="font-display font-black text-xl text-slate-900">
                Select or Enter School Workspace
              </h3>
              <p className="text-xs text-slate-600">
                Switch between Salafiya Islamic Basic School or any enrolled partner school workspace using its assigned School Code.
              </p>
            </div>

            {/* Enter School Code Directly */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSelectSchool(schoolCodeInput);
              }}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
            >
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Enter Partner School Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={schoolCodeInput}
                  onChange={(e) => {
                    setSchoolCodeInput(e.target.value.toUpperCase());
                    setSchoolSwitchError(null);
                  }}
                  placeholder="e.g. ALFARUQ-01"
                  className="flex-1 bg-white border border-slate-300 focus:border-slate-900 rounded-xl py-2.5 px-3 text-xs font-mono font-bold uppercase text-slate-900 outline-none"
                />
                <button
                  type="submit"
                  disabled={isSwitchingSchool || !schoolCodeInput.trim()}
                  className="bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl text-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isSwitchingSchool ? 'Opening...' : 'Open School'}
                </button>
              </div>
              {schoolSwitchError && (
                <p className="text-xs text-red-600 font-semibold">{schoolSwitchError}</p>
              )}
            </form>

            {/* Quick Select List */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Available Schools ({1 + enrolledSchools.length})
              </p>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                <button
                  type="button"
                  onClick={() => handleSelectSchool(DEFAULT_SCHOOL_ID)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                    activeSchoolIdState === DEFAULT_SCHOOL_ID
                      ? 'bg-emerald-50 border-emerald-300 text-slate-900'
                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">
                      Salafiya Islamic Basic School
                    </p>
                    <p className="text-xs text-slate-500">
                      New Suame, Kumasi · Primary School
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-md shrink-0">
                    {activeSchoolIdState === DEFAULT_SCHOOL_ID ? 'Active' : 'Open'}
                  </span>
                </button>

                {enrolledSchools.map((sch) => {
                  const isActive = activeSchoolIdState === sch.id;
                  const statusLabel = sch.status !== 'approved'
                    ? 'Pending Approval'
                    : sch.isPortalOpen
                      ? (isActive ? 'Active' : 'Open')
                      : 'Closed';
                  const statusStyle = sch.status !== 'approved'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : sch.isPortalOpen
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-red-50 text-red-800 border-red-200';
                  return (
                    <button
                      key={sch.id}
                      type="button"
                      onClick={() => handleSelectSchool(sch.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50 border-emerald-300'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 truncate">{sch.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          <span className="font-mono font-semibold text-slate-700">{sch.schoolCode}</span> · {sch.location}
                        </p>
                      </div>
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-md border shrink-0 ${statusStyle}`}>
                        {statusLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING TOAST COMPONENT */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[200] p-4 rounded-xl text-xs font-bold shadow-2xl border animate-fade-in flex items-center gap-2.5 max-w-sm bg-slate-950 text-white border-slate-800">
          {toast.type === 'success' ? (
            <CheckCircle className="w-4.5 h-4.5 text-emerald-400 shrink-0" />
          ) : (
            <X className="w-4.5 h-4.5 text-red-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

    </div>
  );
}
