import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Plus,
  CheckCircle,
  XCircle,
  Lock,
  Unlock,
  Copy,
  Edit3,
  Trash2,
  Search,
  AlertTriangle,
  ExternalLink,
  Eye,
  EyeOff,
  X,
  Upload
} from 'lucide-react';
import { EnrolledSchool } from '../types';
import {
  getEnrolledSchools,
  saveEnrolledSchool,
  deleteEnrolledSchool,
  DEFAULT_SCHOOL_ID
} from '../lib/storage';
import { uploadSchoolCrestImage } from '../lib/supabase';
import { generateSchoolCrestDataUrl } from '../lib/logoHelper';

export default function SchoolEnrollmentAdmin() {
  const [schools, setSchools] = useState<EnrolledSchool[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed' | 'pending'>('all');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form state (enroll or edit)
  const [editingSchoolId, setEditingSchoolId] = useState<string | null>(null);
  const [schoolName, setSchoolName] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [location, setLocation] = useState('');
  const [headteacherName, setHeadteacherName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [approveImmediately, setApproveImmediately] = useState(true);
  const [openImmediately, setOpenImmediately] = useState(true);
  const [closedReason, setClosedReason] = useState('');

  // Revealed passcodes
  const [visiblePasscodes, setVisiblePasscodes] = useState<Record<string, boolean>>({});

  // Close portal modal / Delete confirmation modal
  const [closingTarget, setClosingTarget] = useState<EnrolledSchool | null>(null);
  const [closeReasonInput, setCloseReasonInput] = useState('');
  const [deletingTarget, setDeletingTarget] = useState<EnrolledSchool | null>(null);
  const [isUploadingCrest, setIsUploadingCrest] = useState(false);

  const handleCrestFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploadingCrest(true);
    try {
      const codeForPath = (schoolCode || schoolName || 'SCHOOL').trim();
      const { publicUrl } = await uploadSchoolCrestImage(codeForPath, file);
      setLogoUrl(publicUrl);
      showToast('success', 'School crest uploaded to Supabase Storage.');
    } catch (err: any) {
      const msg = err?.message || 'Upload failed.';
      showToast(
        'error',
        msg.toLowerCase().includes('row-level security') || msg.toLowerCase().includes('unauthorized')
          ? 'Sign in with an Admin Email account (Email Account tab) to upload files to Supabase Storage, or paste an image URL.'
          : msg
      );
    } finally {
      setIsUploadingCrest(false);
    }
  };

  const syncSchools = () => {
    setSchools(getEnrolledSchools());
  };

  useEffect(() => {
    syncSchools();
    window.addEventListener('sms_schools_updated', syncSchools);
    window.addEventListener('sms_data_updated', syncSchools);
    return () => {
      window.removeEventListener('sms_schools_updated', syncSchools);
      window.removeEventListener('sms_data_updated', syncSchools);
    };
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  };

  const suggestSchoolCode = (name: string) => {
    const cleaned = name
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (cleaned.length === 0) return '';
    const prefix = cleaned
      .slice(0, 2)
      .map(w => w.slice(0, 4))
      .join('');
    return `${prefix}2026`.slice(0, 12);
  };

  const resetForm = () => {
    setEditingSchoolId(null);
    setSchoolName('');
    setSchoolCode('');
    setCodeManuallyEdited(false);
    setLocation('');
    setHeadteacherName('');
    setContactPhone('');
    setAdminPasscode('');
    setLogoUrl('');
    setApproveImmediately(true);
    setOpenImmediately(true);
    setClosedReason('');
  };

  const handleSubmitSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = schoolName.trim();
    const cleanedCode = schoolCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const trimmedPass = adminPasscode.trim();

    if (!trimmedName || !cleanedCode || !trimmedPass) {
      showToast('error', 'School Name, School Code, and Admin Passcode are required.');
      return;
    }

    if (cleanedCode.toLowerCase() === DEFAULT_SCHOOL_ID) {
      showToast('error', `"${cleanedCode}" is reserved for the primary school.`);
      return;
    }

    const existingConflict = schools.find(
      s => s.id === cleanedCode && s.id !== editingSchoolId
    );
    if (existingConflict) {
      showToast('error', `School Code "${cleanedCode}" is already assigned to ${existingConflict.name}.`);
      return;
    }

    const nowIso = new Date().toISOString();
    const existingRecord = editingSchoolId
      ? schools.find(s => s.id === editingSchoolId)
      : null;

    const payload: EnrolledSchool = {
      id: editingSchoolId || cleanedCode,
      schoolCode: cleanedCode,
      name: trimmedName,
      location: location.trim() || 'Ghana',
      contactPhone: contactPhone.trim(),
      headteacherName: headteacherName.trim(),
      adminPasscode: trimmedPass,
      logoUrl: logoUrl.trim(),
      status: approveImmediately ? 'approved' : 'pending',
      isPortalOpen: approveImmediately ? openImmediately : false,
      closedReason: !openImmediately ? closedReason.trim() : '',
      createdAt: existingRecord?.createdAt || nowIso,
      updatedAt: nowIso,
      approvedAt: approveImmediately
        ? existingRecord?.approvedAt || nowIso
        : null
    };

    await saveEnrolledSchool(payload);
    showToast(
      'success',
      editingSchoolId
        ? `Updated "${payload.name}" (${payload.schoolCode}).`
        : `Enrolled "${payload.name}" (${payload.schoolCode}).`
    );
    resetForm();
  };

  const handleEditSchool = (school: EnrolledSchool) => {
    setEditingSchoolId(school.id);
    setSchoolName(school.name);
    setSchoolCode(school.schoolCode);
    setCodeManuallyEdited(true);
    setLocation(school.location || '');
    setHeadteacherName(school.headteacherName || '');
    setContactPhone(school.contactPhone || '');
    setAdminPasscode(school.adminPasscode);
    setLogoUrl(school.logoUrl || '');
    setApproveImmediately(school.status === 'approved');
    setOpenImmediately(school.isPortalOpen);
    setClosedReason(school.closedReason || '');
  };

  const handleToggleApproval = async (school: EnrolledSchool) => {
    const nextApproved = school.status !== 'approved';
    const nowIso = new Date().toISOString();
    await saveEnrolledSchool({
      ...school,
      status: nextApproved ? 'approved' : 'pending',
      isPortalOpen: nextApproved ? true : false,
      approvedAt: nextApproved ? nowIso : null,
      updatedAt: nowIso
    });
    showToast(
      'success',
      nextApproved
        ? `Approved "${school.name}" and opened their portal.`
        : `Revoked approval for "${school.name}". Portal access is now paused.`
    );
  };

  const handleOpenPortal = async (school: EnrolledSchool) => {
    const nowIso = new Date().toISOString();
    await saveEnrolledSchool({
      ...school,
      status: 'approved',
      approvedAt: school.approvedAt || nowIso,
      isPortalOpen: true,
      closedReason: '',
      updatedAt: nowIso
    });
    showToast('success', `Opened portal for "${school.name}". Their staff, students, and admin can now access it.`);
  };

  const handleConfirmClosePortal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closingTarget) return;
    await saveEnrolledSchool({
      ...closingTarget,
      isPortalOpen: false,
      closedReason: closeReasonInput.trim() || 'Portal closed by system administrator.',
      updatedAt: new Date().toISOString()
    });
    showToast('success', `Closed portal for "${closingTarget.name}".`);
    setClosingTarget(null);
    setCloseReasonInput('');
  };

  const handleConfirmDeleteSchool = async () => {
    if (!deletingTarget) return;
    await deleteEnrolledSchool(deletingTarget.id);
    if (editingSchoolId === deletingTarget.id) {
      resetForm();
    }
    showToast('success', `Removed "${deletingTarget.name}" and cleared its isolated school records.`);
    setDeletingTarget(null);
  };

  const handleCopySchoolLink = (school: EnrolledSchool) => {
    const url = `${window.location.origin}${window.location.pathname}?school=${encodeURIComponent(school.schoolCode)}`;
    navigator.clipboard?.writeText(url).then(() => {
      showToast('success', `Copied direct link for ${school.name} (${school.schoolCode}).`);
    }).catch(() => {
      showToast('error', `Link: ${url}`);
    });
  };

  const metrics = useMemo(() => {
    const total = schools.length;
    const approved = schools.filter(s => s.status === 'approved').length;
    const open = schools.filter(s => s.status === 'approved' && s.isPortalOpen).length;
    const closedOrPending = schools.filter(s => s.status !== 'approved' || !s.isPortalOpen).length;
    return { total, approved, open, closedOrPending };
  }, [schools]);

  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return schools.filter(s => {
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.schoolCode.toLowerCase().includes(q) ||
        (s.location || '').toLowerCase().includes(q) ||
        (s.headteacherName || '').toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (statusFilter === 'open') return s.status === 'approved' && s.isPortalOpen;
      if (statusFilter === 'closed') return s.status === 'approved' && !s.isPortalOpen;
      if (statusFilter === 'pending') return s.status !== 'approved';
      return true;
    });
  }, [schools, searchQuery, statusFilter]);

  return (
    <div className="space-y-6 animate-fade-in" id="admin-school-enrollment-panel">
      {/* HEADER */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
            Multi-School Licensing &amp; Portal Access Control
          </p>
          <h3 className="font-display font-bold text-2xl text-slate-900 tracking-tight">
            Enroll Partner Schools &amp; Control Portals
          </h3>
          <p className="text-xs text-slate-600 max-w-2xl">
            Enroll other schools so they can run their own isolated school portal (students, staff, results, report cards, and BECE Mock Analyzer) once approved. Open or close any enrolled school&apos;s portal at any time.
          </p>
        </div>
      </div>

      {/* TOAST */}
      {toast && (
        <div
          className={`p-4 rounded-xl text-xs font-semibold border flex items-center gap-2.5 animate-fade-in ${
            toast.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-red-50 text-red-900 border-red-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* KPI STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Enrolled Schools</p>
          <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">{metrics.total}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Approved Schools</p>
          <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">{metrics.approved}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Portals Open</p>
          <p className="font-mono tabular-nums font-bold text-2xl text-emerald-700 mt-1">{metrics.open}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Closed / Pending</p>
          <p className="font-mono tabular-nums font-bold text-2xl text-amber-700 mt-1">{metrics.closedOrPending}</p>
        </div>
      </div>

      {/* GRID: ENROLL FORM + DIRECTORY / PORTAL CONTROL */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* ENROLL / EDIT FORM */}
        <form
          onSubmit={handleSubmitSchool}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-800" />
              <h4 className="font-display font-bold text-base text-slate-900">
                {editingSchoolId ? 'Update Enrolled School' : 'Enroll New School'}
              </h4>
            </div>
            {editingSchoolId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              School Full Name *
            </label>
            <input
              type="text"
              required
              value={schoolName}
              onChange={e => {
                const val = e.target.value;
                setSchoolName(val);
                if (!editingSchoolId && !codeManuallyEdited) {
                  setSchoolCode(suggestSchoolCode(val));
                }
              }}
              placeholder="e.g. Al-Huda Islamic Academy"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2 px-3 text-xs font-semibold text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                School Code *
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingSchoolId)}
                value={schoolCode}
                onChange={e => {
                  setCodeManuallyEdited(true);
                  setSchoolCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''));
                }}
                placeholder="e.g. ALHUDA2026"
                className="w-full bg-slate-50 border border-slate-300 disabled:opacity-60 rounded-xl py-2 px-3 text-xs font-mono font-bold text-slate-900 uppercase outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                School Admin Passcode *
              </label>
              <input
                type="text"
                required
                value={adminPasscode}
                onChange={e => setAdminPasscode(e.target.value)}
                placeholder="e.g. alhuda123"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2 px-3 text-xs font-mono font-bold text-slate-900 outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Location / Town
              </label>
              <input
                type="text"
                value={location}
                onChange={e => setLocation(e.target.value)}
                placeholder="e.g. Tafo, Kumasi"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2 px-3 text-xs font-semibold text-slate-900 outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Phone
              </label>
              <input
                type="text"
                value={contactPhone}
                onChange={e => setContactPhone(e.target.value)}
                placeholder="e.g. 024 000 0000"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2 px-3 text-xs font-semibold text-slate-900 outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Headteacher / Administrator Name
            </label>
            <input
              type="text"
              value={headteacherName}
              onChange={e => setHeadteacherName(e.target.value)}
              placeholder="e.g. Ustaz Ibrahim Musa"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2 px-3 text-xs font-semibold text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              School Crest / Logo URL or Upload (Optional)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={logoUrl}
                onChange={e => setLogoUrl(e.target.value)}
                placeholder="Paste image URL or upload PNG/JPG"
                className="flex-1 bg-slate-50 border border-slate-300 rounded-xl py-2 px-3 text-xs text-slate-900 outline-none focus:border-slate-900"
              />
              <label className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 px-3 rounded-xl text-xs cursor-pointer whitespace-nowrap shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>{isUploadingCrest ? 'Uploading...' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleCrestFileUpload}
                  disabled={isUploadingCrest}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <label className="flex items-center justify-between text-xs font-semibold text-slate-800 cursor-pointer">
              <span>Approve School for Use</span>
              <input
                type="checkbox"
                checked={approveImmediately}
                onChange={e => {
                  setApproveImmediately(e.target.checked);
                  if (!e.target.checked) setOpenImmediately(false);
                }}
                className="rounded border-slate-300"
              />
            </label>

            <label className="flex items-center justify-between text-xs font-semibold text-slate-800 cursor-pointer">
              <span>Open School Portal</span>
              <input
                type="checkbox"
                disabled={!approveImmediately}
                checked={approveImmediately && openImmediately}
                onChange={e => setOpenImmediately(e.target.checked)}
                className="rounded border-slate-300 disabled:opacity-50"
              />
            </label>

            {(!openImmediately || !approveImmediately) && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Portal Closed / Notice Message
                </label>
                <input
                  type="text"
                  value={closedReason}
                  onChange={e => setClosedReason(e.target.value)}
                  placeholder="e.g. Awaiting subscription confirmation"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2 px-3 text-xs text-slate-900 outline-none focus:border-slate-900"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-xl text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{editingSchoolId ? 'Save School Changes' : 'Enroll School'}</span>
          </button>
        </form>

        {/* DIRECTORY & PORTAL OPEN / CLOSE MANAGEMENT */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-display font-bold text-base text-slate-900">
                Enrolled Schools &amp; Portal Control ({filteredSchools.length})
              </h4>
              <p className="text-xs text-slate-500">
                Approve schools and open or close their portal anytime. Changes take effect immediately.
              </p>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search school or code..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-slate-900"
              />
            </div>
          </div>

          {/* Filter Bar */}
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Schools' },
              { id: 'open', label: 'Portal Open' },
              { id: 'closed', label: 'Portal Closed' },
              { id: 'pending', label: 'Pending Approval' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredSchools.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">No Enrolled Partner Schools Found</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Use the form on the left to enroll a different school, assign their School Code and Admin Passcode, and approve them to start using their own portal.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredSchools.map(school => {
                const isApproved = school.status === 'approved';
                const isOpen = isApproved && school.isPortalOpen;
                const crestSrc = school.logoUrl || generateSchoolCrestDataUrl(school.name);
                const passVisible = Boolean(visiblePasscodes[school.id]);

                return (
                  <div
                    key={school.id}
                    className="p-5 flex flex-col gap-4 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <img
                          src={crestSrc}
                          alt={school.name}
                          className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h5 className="font-display font-bold text-base text-slate-900">
                              {school.name}
                            </h5>
                            <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                              {school.schoolCode}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                            <span>{school.location || 'Ghana'}</span>
                            {school.headteacherName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Head: {school.headteacherName}</span>
                              </>
                            )}
                            {school.contactPhone && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">{school.contactPhone}</span>
                              </>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                            <span className="text-slate-500">Admin Passcode:</span>
                            <code className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                              {passVisible ? school.adminPasscode : '••••••••'}
                            </code>
                            <button
                              type="button"
                              onClick={() =>
                                setVisiblePasscodes(prev => ({
                                  ...prev,
                                  [school.id]: !prev[school.id]
                                }))
                              }
                              className="text-slate-500 hover:text-slate-900 cursor-pointer p-0.5"
                              title={passVisible ? 'Hide passcode' : 'Show passcode'}
                            >
                              {passVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* STATUS INDICATORS */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                            isApproved
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {isApproved ? (
                            <CheckCircle className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          {isApproved ? 'Approved' : 'Pending Approval'}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                            isOpen
                              ? 'bg-blue-50 text-blue-800 border-blue-200'
                              : 'bg-red-50 text-red-800 border-red-200'
                          }`}
                        >
                          {isOpen ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          {isOpen ? 'Portal Open' : 'Portal Closed'}
                        </span>
                      </div>
                    </div>

                    {!isOpen && school.closedReason && (
                      <p className="text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                        Notice shown to school: <strong>{school.closedReason}</strong>
                      </p>
                    )}

                    {/* ACTION CONTROLS */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleApproval(school)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 border ${
                            isApproved
                              ? 'bg-white hover:bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                          }`}
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>{isApproved ? 'Revoke Approval' : 'Approve School'}</span>
                        </button>

                        {isOpen ? (
                          <button
                            type="button"
                            onClick={() => {
                              setClosingTarget(school);
                              setCloseReasonInput(school.closedReason || '');
                            }}
                            className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Close Portal</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenPortal(school)}
                            className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Open Portal</span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopySchoolLink(school)}
                          className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Link</span>
                        </button>
                        <a
                          href={`${window.location.pathname}?school=${encodeURIComponent(school.schoolCode)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 no-underline whitespace-nowrap shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Visit</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleEditSchool(school)}
                          className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTarget(school)}
                          className="bg-white hover:bg-red-50 text-red-700 border border-red-200 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* CLOSE PORTAL REASON MODAL */}
      {closingTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-red-600" />
                <h4 className="font-display font-bold text-base text-slate-900">
                  Close School Portal
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setClosingTarget(null)}
                className="text-slate-500 hover:text-slate-800 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Closing the portal for <strong>{closingTarget.name}</strong> ({closingTarget.schoolCode}) will immediately prevent their school admin, staff, and students from signing in or viewing their workspace until you re-open it.
            </p>

            <form onSubmit={handleConfirmClosePortal} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason / Notice Displayed to School (Optional)
                </label>
                <input
                  type="text"
                  value={closeReasonInput}
                  onChange={e => setCloseReasonInput(e.target.value)}
                  placeholder="e.g. Portal temporarily closed pending renewal"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2.5 px-3 text-xs text-slate-900 outline-none focus:border-slate-900"
                  autoFocus
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setClosingTarget(null)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2 px-4 rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-4 rounded-xl text-xs cursor-pointer"
                >
                  Confirm Close Portal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE SCHOOL CONFIRMATION MODAL */}
      {deletingTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto border border-red-100">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="font-display font-bold text-lg text-slate-900">
                Remove Enrolled School?
              </h4>
              <p className="text-xs text-slate-600">
                This will delete <strong>{deletingTarget.name}</strong> ({deletingTarget.schoolCode}) and all of its stored students, staff, scores, and mock records.
              </p>
            </div>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingTarget(null)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2 px-4 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteSchool}
                className="bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-4 rounded-xl text-xs cursor-pointer"
              >
                Yes, Remove School
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
