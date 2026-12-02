import React, { useState, useEffect, useMemo } from 'react';
import {
  UserCheck,
  CheckCircle,
  Clock,
  AlertTriangle,
  BarChart3,
  Printer,
  Download,
  RefreshCw,
  Edit3,
  Eye,
  X,
  Search,
  FileSpreadsheet
} from 'lucide-react';
// Shared reliable PDF exporter
import { exportElementToPdf } from '../lib/pdfExport';
import {
  Staff,
  Student,
  BECE_MOCK_SUBJECTS,
  MockAssignment,
  MockSubmission,
  MockExamSummary,
  MockStudentSummary,
  MockScoreEntry,
  getOrdinalSuffix
} from '../types';
import {
  getStaff,
  getBasic9Students,
  getMockAssignments,
  saveMockAssignment,
  getMockSubmissions,
  saveMockSubmission,
  getMockSummaries,
  saveMockSummary,
  getActiveMockExam,
  saveActiveMockExam,
  generateMockExamSummary,
  calculateBeceGrade,
  getAcademicYear,
  getHeadteacherName,
  getActiveSchoolBranding
} from '../lib/storage';
import { getLogoBase64, generateSchoolCrestDataUrl } from '../lib/logoHelper';

interface MockAnalyzerAdminProps {
  onOpenStudentsTab?: () => void;
  onOpenStaffTab?: () => void;
}

export default function MockAnalyzerAdmin({
  onOpenStudentsTab,
  onOpenStaffTab
}: MockAnalyzerAdminProps) {
  const [logoBase64, setLogoBase64] = useState<string>('');
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [b9Students, setB9Students] = useState<Student[]>([]);
  const [assignments, setAssignments] = useState<MockAssignment[]>([]);
  const [submissions, setSubmissions] = useState<MockSubmission[]>([]);
  const [summaries, setSummaries] = useState<MockExamSummary[]>([]);
  const [activeMock, setActiveMock] = useState<{ id: string; name: string }>({
    id: 'mock_1',
    name: 'BECE Mock 1'
  });
  const [mockNameInput, setMockNameInput] = useState('BECE Mock 1');

  const [activeSection, setActiveSection] = useState<'assign' | 'submissions' | 'summary'>('assign');
  const [includeDraftsInSummary, setIncludeDraftsInSummary] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [remarkFilter, setRemarkFilter] = useState<'all' | 'top' | 'pass' | 'support'>('all');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Quick assign state
  const [bulkTeacherId, setBulkTeacherId] = useState('');
  const [bulkSubjectIds, setBulkSubjectIds] = useState<string[]>([]);

  // Admin modal states
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editScoresMap, setEditScoresMap] = useState<Record<string, string>>({});
  const [selectedSlipStudent, setSelectedSlipStudent] = useState<MockStudentSummary | null>(null);
  const [printMode, setPrintMode] = useState<'broadsheet' | 'slips'>('broadsheet');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const schoolBranding = getActiveSchoolBranding();

  useEffect(() => {
    getLogoBase64(schoolBranding.logoUrl, schoolBranding.name)
      .then(setLogoBase64)
      .catch(() => setLogoBase64(schoolBranding.logoUrl));
  }, [schoolBranding.logoUrl, schoolBranding.name]);

  const syncData = () => {
    setStaffList(getStaff());
    setB9Students(getBasic9Students());
    setAssignments(getMockAssignments());
    setSubmissions(getMockSubmissions());
    setSummaries(getMockSummaries());
    const currentMock = getActiveMockExam();
    setActiveMock(currentMock);
    setMockNameInput(currentMock.name);
  };

  useEffect(() => {
    syncData();
    window.addEventListener('sms_data_updated', syncData);
    return () => window.removeEventListener('sms_data_updated', syncData);
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  };

  const currentSummary = useMemo(() => {
    return summaries.find(s => s.mockExamId === activeMock.id) || null;
  }, [summaries, activeMock.id]);

  const coreSubjects = useMemo(() => BECE_MOCK_SUBJECTS.filter(s => s.category === 'core'), []);
  const electiveSubjects = useMemo(() => BECE_MOCK_SUBJECTS.filter(s => s.category === 'elective'), []);

  const liveSubmissionSummary = useMemo(() => {
    if (b9Students.length === 0) return null;
    return generateMockExamSummary(activeMock.id, activeMock.name, includeDraftsInSummary);
  }, [activeMock.id, activeMock.name, includeDraftsInSummary, submissions, b9Students]);

  const assignedSubjectsCount = useMemo(() => {
    return BECE_MOCK_SUBJECTS.filter(sub => {
      const a = assignments.find(item => item.subjectId === sub.id);
      return a && a.assignedStaffIds && a.assignedStaffIds.length > 0;
    }).length;
  }, [assignments]);

  const activeSubmissions = useMemo(() => {
    return submissions.filter(s => s.mockExamId === activeMock.id);
  }, [submissions, activeMock.id]);

  const submittedCount = useMemo(() => {
    return activeSubmissions.filter(s => s.status === 'submitted').length;
  }, [activeSubmissions]);

  const handleSaveMockSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = mockNameInput.trim();
    if (!cleaned) return;
    await saveActiveMockExam(activeMock.id, cleaned);
    showToast('success', `Active mock exam updated to "${cleaned}".`);
  };

  const handleAssignTeacherToSubject = async (subjectId: string, staffIdValue: string) => {
    const subjectDef = BECE_MOCK_SUBJECTS.find(s => s.id === subjectId);
    if (!subjectDef) return;

    if (!staffIdValue) {
      await saveMockAssignment({
        subjectId: subjectDef.id,
        subjectName: subjectDef.name,
        category: subjectDef.category,
        assignedStaffIds: [],
        assignedStaffNames: [],
        updatedAt: new Date().toISOString()
      });
      showToast('success', `Cleared teacher assignment for ${subjectDef.name}.`);
      return;
    }

    const staffMember = staffList.find(st => st.staffId === staffIdValue);
    if (!staffMember) return;

    const existing = assignments.find(a => a.subjectId === subjectId);
    const currentIds = existing?.assignedStaffIds || [];
    if (currentIds.includes(staffMember.staffId)) {
      showToast('error', `${staffMember.name} is already assigned to ${subjectDef.name}.`);
      return;
    }

    const nextIds = [...currentIds, staffMember.staffId];
    const nextNames = nextIds.map(
      id => staffList.find(st => st.staffId === id)?.name || id
    );

    await saveMockAssignment({
      subjectId: subjectDef.id,
      subjectName: subjectDef.name,
      category: subjectDef.category,
      assignedStaffIds: nextIds,
      assignedStaffNames: nextNames,
      updatedAt: new Date().toISOString()
    });
    showToast('success', `Assigned ${staffMember.name} (${staffMember.staffId}) to ${subjectDef.name}.`);
  };

  const handleRemoveTeacherFromSubject = async (subjectId: string, staffIdToRemove: string) => {
    const subjectDef = BECE_MOCK_SUBJECTS.find(s => s.id === subjectId);
    const existing = assignments.find(a => a.subjectId === subjectId);
    if (!subjectDef || !existing) return;

    const nextIds = existing.assignedStaffIds.filter(id => id !== staffIdToRemove);
    const nextNames = nextIds.map(
      id => staffList.find(st => st.staffId === id)?.name || id
    );

    await saveMockAssignment({
      subjectId: subjectDef.id,
      subjectName: subjectDef.name,
      category: subjectDef.category,
      assignedStaffIds: nextIds,
      assignedStaffNames: nextNames,
      updatedAt: new Date().toISOString()
    });
    showToast('success', `Updated teacher assignment for ${subjectDef.name}.`);
  };

  const handleBulkAssignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkTeacherId || bulkSubjectIds.length === 0) {
      showToast('error', 'Select a teacher and at least one mock subject.');
      return;
    }
    const staffMember = staffList.find(st => st.staffId === bulkTeacherId);
    if (!staffMember) return;

    for (const subId of bulkSubjectIds) {
      const subjectDef = BECE_MOCK_SUBJECTS.find(s => s.id === subId);
      if (!subjectDef) continue;
      const existing = assignments.find(a => a.subjectId === subId);
      const currentIds = existing?.assignedStaffIds || [];
      if (!currentIds.includes(staffMember.staffId)) {
        const nextIds = [...currentIds, staffMember.staffId];
        const nextNames = nextIds.map(
          id => staffList.find(st => st.staffId === id)?.name || id
        );
        await saveMockAssignment({
          subjectId: subjectDef.id,
          subjectName: subjectDef.name,
          category: subjectDef.category,
          assignedStaffIds: nextIds,
          assignedStaffNames: nextNames,
          updatedAt: new Date().toISOString()
        });
      }
    }

    showToast('success', `Assigned ${staffMember.name} to ${bulkSubjectIds.length} Basic 9 Mock subject(s).`);
    setBulkSubjectIds([]);
    setBulkTeacherId('');
  };

  const handleOpenAdminScoreEditor = (subjectId: string) => {
    const subRecord = activeSubmissions.find(s => s.subjectId === subjectId);
    const map: Record<string, string> = {};
    b9Students.forEach(stu => {
      const admNorm = stu.admissionNumber.trim().toUpperCase();
      const matched = subRecord?.scores.find(
        sc => sc.admissionNumber.trim().toUpperCase() === admNorm
      );
      map[stu.admissionNumber] =
        matched && matched.score !== null && matched.score !== undefined
          ? String(matched.score)
          : '';
    });
    setEditScoresMap(map);
    setEditingSubjectId(subjectId);
  };

  const handleSaveAdminEditedScores = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubjectId) return;
    const subjectDef = BECE_MOCK_SUBJECTS.find(s => s.id === editingSubjectId);
    if (!subjectDef) return;

    const entries: MockScoreEntry[] = [];
    for (const stu of b9Students) {
      const raw = (editScoresMap[stu.admissionNumber] ?? '').trim();
      if (raw === '') {
        entries.push({
          admissionNumber: stu.admissionNumber,
          studentName: stu.name,
          score: null,
          grade: '-',
          gradeNum: 9,
          remark: 'Not Entered'
        });
        continue;
      }
      const num = parseFloat(raw);
      if (isNaN(num) || num < 0 || num > 100) {
        showToast('error', `Score for ${stu.name} must be between 0 and 100.`);
        return;
      }
      const rounded = parseFloat(num.toFixed(1));
      const bece = calculateBeceGrade(rounded);
      entries.push({
        admissionNumber: stu.admissionNumber,
        studentName: stu.name,
        score: rounded,
        grade: bece.grade,
        gradeNum: bece.gradeNum,
        remark: bece.remark
      });
    }

    const existing = activeSubmissions.find(s => s.subjectId === editingSubjectId);
    const nowIso = new Date().toISOString();
    await saveMockSubmission({
      id: `${activeMock.id}_${subjectDef.id}`,
      mockExamId: activeMock.id,
      mockExamName: activeMock.name,
      subjectId: subjectDef.id,
      subjectName: subjectDef.name,
      category: subjectDef.category,
      teacherId: existing?.teacherId || 'ADMIN',
      teacherName: existing?.teacherName || 'Administrator',
      status: 'submitted',
      updatedAt: nowIso,
      submittedAt: nowIso,
      scores: entries
    });

    setEditingSubjectId(null);
    showToast('success', `Saved & submitted ${subjectDef.name} mock scores.`);
  };

  const handleGenerateSummary = async () => {
    if (b9Students.length === 0) {
      showToast('error', 'No Basic 9 (B9) students enrolled. Please enroll B9 students first.');
      return;
    }

    const eligibleSubs = activeSubmissions.filter(
      s => includeDraftsInSummary || s.status === 'submitted'
    );
    if (eligibleSubs.length === 0) {
      showToast('error', 'No teacher mock scores have been entered or submitted yet.');
      return;
    }

    const summary = generateMockExamSummary(
      activeMock.id,
      activeMock.name,
      includeDraftsInSummary
    );
    await saveMockSummary(summary);
    setActiveSection('summary');
    showToast(
      'success',
      `BECE Mock Summary generated for ${summary.totalStudents} Basic 9 learners across ${summary.submittedSubjectsCount} subject(s)!`
    );
  };

  // Filtered student summaries for display
  const filteredStudentSummaries = useMemo(() => {
    if (!currentSummary) return [];
    const q = searchQuery.trim().toLowerCase();
    return currentSummary.studentSummaries.filter(item => {
      const matchesSearch =
        !q ||
        item.studentName.toLowerCase().includes(q) ||
        item.admissionNumber.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (remarkFilter === 'top') return item.aggregate <= 15;
      if (remarkFilter === 'pass') return item.aggregate > 15 && item.aggregate <= 30;
      if (remarkFilter === 'support') return item.aggregate > 30;
      return true;
    });
  }, [currentSummary, searchQuery, remarkFilter]);

  const summaryKpis = useMemo(() => {
    if (!currentSummary || currentSummary.studentSummaries.length === 0) {
      return { bestAgg: '-', meanAgg: '-', passRate: '0%', completeCount: 0 };
    }
    const list = currentSummary.studentSummaries;
    const bestAgg = Math.min(...list.map(s => s.aggregate));
    const meanAgg = (list.reduce((sum, s) => sum + s.aggregate, 0) / list.length).toFixed(1);
    const passes = list.filter(s => s.aggregate <= 30).length;
    const passRate = `${Math.round((passes / list.length) * 100)}%`;
    const completeCount = list.filter(s => s.isComplete).length;
    return { bestAgg, meanAgg, passRate, completeCount };
  }, [currentSummary]);

  const exportMockElementAsPdf = async (
    elementId: string,
    filename: string,
    orientation: 'landscape' | 'portrait'
  ) => {
    setIsExportingPdf(true);
    try {
      await exportElementToPdf({
        elementId,
        filename,
        orientation,
        format: 'a4',
        margin: 0.25,
        widthOverride: orientation === 'landscape' ? '10.6in' : '7.9in',
        schoolName: schoolBranding.name,
        schoolLogoUrl: schoolBranding.logoUrl,
        fallbackLogoSrc: logoBase64 || generateSchoolCrestDataUrl(schoolBranding.name)
      });
      showToast('success', 'PDF downloaded successfully.');
    } catch (err) {
      console.error('PDF generation failed:', err);
      showToast('error', 'Could not generate PDF automatically. Use Print and choose "Save as PDF".');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = (mode: 'broadsheet' | 'slips') => {
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleDownloadPdf = async (mode: 'broadsheet' | 'slips') => {
    setPrintMode(mode);
    setTimeout(() => {
      const safeExam = activeMock.name.replace(/\s+/g, '_');
      const schoolPrefix = schoolBranding.id.toUpperCase();
      if (mode === 'broadsheet') {
        exportMockElementAsPdf(
          'mock-print-workspace-area',
          `${schoolPrefix}-${safeExam}-Broadsheet-Summary.pdf`,
          'landscape'
        );
      } else {
        exportMockElementAsPdf(
          'mock-print-workspace-area',
          `${schoolPrefix}-${safeExam}-Student-Result-Slips.pdf`,
          'portrait'
        );
      }
    }, 150);
  };

  const academicYear = getAcademicYear() || 'Not Set';
  const headteacher = getHeadteacherName() || 'Headteacher';

  return (
    <div className="space-y-6 animate-fade-in" id="admin-mock-analyzer-dashboard">
      {/* TOP CONTROL HEADER */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div className="space-y-1">
          <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
            Basic 9 · BECE Mock Examination Analyzer
          </p>
          <h3 className="font-display font-bold text-2xl text-slate-900 tracking-tight">
            Admin Mock Analyzer Desk
          </h3>
          <p className="text-xs text-slate-600">
            Assign teachers to the 4 Core and 6 Elective subjects, track Basic 9 mark submissions, generate BECE Aggregates (4 Core + Best 2 Electives), and print or download PDF reports.
          </p>
        </div>

        <form onSubmit={handleSaveMockSettings} className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="text"
            value={mockNameInput}
            onChange={e => setMockNameInput(e.target.value)}
            placeholder="e.g. BECE Mock 1"
            className="bg-slate-50 border border-slate-300 rounded-xl py-2 px-3 text-xs font-semibold text-slate-900 w-44 outline-none focus:border-slate-900"
          />
          <button
            type="submit"
            className="bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 px-4 rounded-xl text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            Update Exam Title
          </button>
        </form>
      </div>

      {/* TOAST */}
      {toast && (
        <div
          className={`p-4 rounded-xl text-xs font-semibold border flex items-center gap-2.5 animate-fade-in print:hidden ${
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

      {/* B9 / STAFF PREREQUISITE BANNER IF NEEDED */}
      {(b9Students.length === 0 || staffList.length === 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <div className="flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Setup Notice for Basic 9 Mock Analyzer</p>
              <p className="text-amber-900">
                {b9Students.length === 0 && 'No pupils are currently enrolled in Basic 9 (B9). '}
                {staffList.length === 0 && 'No staff members are registered yet. '}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {b9Students.length === 0 && onOpenStudentsTab && (
              <button
                type="button"
                onClick={onOpenStudentsTab}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2 px-3.5 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
              >
                Enroll B9 Students
              </button>
            )}
            {staffList.length === 0 && onOpenStaffTab && (
              <button
                type="button"
                onClick={onOpenStaffTab}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2 px-3.5 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
              >
                Register Staff
              </button>
            )}
          </div>
        </div>
      )}

      {/* STATUS METRICS ROW */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Basic 9 Candidates</p>
          <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">
            {b9Students.length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Enrolled in B9</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Teachers Assigned</p>
          <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">
            {assignedSubjectsCount} / 10
          </p>
          <p className="text-xs text-slate-500 mt-0.5">4 Core · 6 Electives</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Submitted Mark Sheets</p>
          <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">
            {submittedCount} / 10
          </p>
          <p className="text-xs text-slate-500 mt-0.5">{activeMock.name}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Summary Report</p>
          <p className="font-display font-bold text-lg text-slate-900 mt-1.5">
            {currentSummary ? 'Generated' : 'Not Generated'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {currentSummary
              ? new Date(currentSummary.generatedAt).toLocaleDateString()
              : 'Click Generate Summary'}
          </p>
        </div>
      </div>

      {/* SEGMENTED NAVIGATION TABS */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveSection('assign')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
              activeSection === 'assign'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>1. Assign Teachers</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('submissions')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
              activeSection === 'submissions'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>2. Submissions & Generate ({submittedCount}/10)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('summary')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
              activeSection === 'summary'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>3. Summary & Print / PDF</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleGenerateSummary}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 px-5 rounded-xl text-xs inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Generate Mock Summary</span>
        </button>
      </div>

      {/* SECTION 1: ASSIGN TEACHERS */}
      {activeSection === 'assign' && (
        <div className="space-y-6 print:hidden">
          {/* Quick Multi-Subject Assign Bar */}
          <form
            onSubmit={handleBulkAssignTeacher}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <h4 className="font-display font-bold text-base text-slate-900">
                  Quick Assign Teacher to Basic 9 Mock Subjects
                </h4>
                <p className="text-xs text-slate-500">
                  Select a registered staff member and check one or more subjects they will grade in Mock Analyzer.
                </p>
              </div>
              <button
                type="submit"
                disabled={staffList.length === 0}
                className="bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold py-2 px-4 rounded-xl text-xs cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
              >
                Assign Selected Subjects
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Registered Teacher
                </label>
                <select
                  value={bulkTeacherId}
                  onChange={e => setBulkTeacherId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl py-2.5 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-slate-900"
                >
                  <option value="">-- Choose Staff Member --</option>
                  {staffList.map(st => (
                    <option key={st.staffId} value={st.staffId}>
                      {st.name} ({st.staffId})
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Check Mock Subjects to Assign
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {BECE_MOCK_SUBJECTS.map(sub => {
                    const checked = bulkSubjectIds.includes(sub.id);
                    return (
                      <label
                        key={sub.id}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={e => {
                            if (e.target.checked) {
                              setBulkSubjectIds(prev => [...prev, sub.id]);
                            } else {
                              setBulkSubjectIds(prev => prev.filter(id => id !== sub.id));
                            }
                          }}
                          className="rounded border-slate-300"
                        />
                        <span className="truncate font-medium">{sub.shortName}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </form>

          {/* Subject-by-Subject Assignment Tables (Core & Elective) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[
              { title: 'Core Subjects (4 Mandatory)', list: coreSubjects, note: 'All 4 core subjects count toward the BECE Aggregate.' },
              { title: 'Elective Subjects (Best 2 Counted)', list: electiveSubjects, note: 'The system automatically selects the best 2 elective grades per student.' }
            ].map(group => (
              <div key={group.title} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="p-5 border-b border-slate-200">
                  <h4 className="font-display font-bold text-base text-slate-900">{group.title}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">{group.note}</p>
                </div>
                <div className="divide-y divide-slate-100">
                  {group.list.map(sub => {
                    const assignment = assignments.find(a => a.subjectId === sub.id);
                    const assignedIds = assignment?.assignedStaffIds || [];
                    return (
                      <div key={sub.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-900">{sub.name}</p>
                          {assignedIds.length === 0 ? (
                            <p className="text-xs text-amber-700 font-medium">Unassigned</p>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {assignedIds.map(sid => {
                                const st = staffList.find(item => item.staffId === sid);
                                const label = st ? `${st.name} (${st.staffId})` : sid;
                                return (
                                  <span
                                    key={sid}
                                    className="inline-flex items-center gap-1.5 text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded-md px-2 py-0.5"
                                  >
                                    <span>{label}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveTeacherFromSubject(sub.id, sid)}
                                      className="text-slate-500 hover:text-red-600 p-0 text-xs leading-none cursor-pointer"
                                      title="Remove teacher"
                                    >
                                      ×
                                    </button>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <select
                          value=""
                          onChange={e => {
                            if (e.target.value) {
                              handleAssignTeacherToSubject(sub.id, e.target.value);
                            }
                          }}
                          className="bg-slate-50 border border-slate-300 rounded-xl py-2 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-slate-900 sm:w-48 shrink-0"
                        >
                          <option value="">+ Assign Teacher...</option>
                          {staffList.map(st => (
                            <option key={st.staffId} value={st.staffId}>
                              {st.name} ({st.staffId})
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 2: SUBMISSIONS & GENERATE SUMMARY */}
      {activeSection === 'submissions' && (
        <div className="space-y-6 print:hidden">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="font-display font-bold text-base text-slate-900">
                Subject Score Submissions — {activeMock.name}
              </h4>
              <p className="text-xs text-slate-600">
                Review individual teacher mark sheets for Basic 9. Click <strong>Generate Mock Summary</strong> to compute BECE Aggregates (4 Core + Best 2 Electives) and rankings.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDraftsInSummary}
                  onChange={e => setIncludeDraftsInSummary(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Include saved drafts</span>
              </label>
              <button
                type="button"
                onClick={handleGenerateSummary}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 px-5 rounded-xl text-xs inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Generate Mock Summary</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Assigned Teacher(s)</th>
                    <th className="py-3 px-4 text-center">Learners Scored</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {BECE_MOCK_SUBJECTS.map(sub => {
                    const assignment = assignments.find(a => a.subjectId === sub.id);
                    const subRecord = activeSubmissions.find(s => s.subjectId === sub.id);
                    const scoredLen = subRecord
                      ? subRecord.scores.filter(sc => sc.score !== null && sc.score !== undefined).length
                      : 0;
                    const teacherDisplay =
                      assignment && assignment.assignedStaffNames.length > 0
                        ? assignment.assignedStaffNames.join(', ')
                        : subRecord?.teacherName || 'Not Assigned';

                    return (
                      <tr key={sub.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-slate-900">{sub.name}</td>
                        <td className="py-3 px-4 text-xs text-slate-600 font-medium">
                          {sub.category === 'core' ? 'Core' : 'Elective'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">{teacherDisplay}</td>
                        <td className="py-3 px-4 text-center font-mono tabular-nums text-xs font-semibold text-slate-800">
                          {scoredLen} / {b9Students.length}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {subRecord?.status === 'submitted' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                              <CheckCircle className="w-3.5 h-3.5" />
                              Submitted
                            </span>
                          ) : subRecord?.status === 'draft' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
                              <Clock className="w-3.5 h-3.5" />
                              Draft
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-md">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenAdminScoreEditor(sub.id)}
                            className="bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold py-1.5 px-3 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{subRecord ? 'View / Edit Marks' : 'Enter Marks'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* LIVE LEARNER SUBMISSION TABLE: NAME, EACH SUBJECT (MARK & GRADE), AGGREGATE */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden" id="submission-learner-matrix">
            <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h4 className="font-display font-bold text-base text-slate-900">
                  Learner Mock Marks &amp; Aggregate Preview — {activeMock.name}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Shows each learner&apos;s Name, Mark &amp; BECE Grade per subject, and live Aggregate (4 Core + Best 2 Electives marked with <strong className="text-emerald-700">*</strong>).
                </p>
              </div>
              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Filter learner name..."
                  className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-slate-900"
                />
              </div>
            </div>

            {!liveSubmissionSummary || liveSubmissionSummary.studentSummaries.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Enroll Basic 9 (B9) students to view individual learner marks, subject grades, and aggregates.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100/80 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                      <th rowSpan={2} className="py-2.5 px-3 border-r border-slate-200 sticky left-0 bg-slate-100 z-10 min-w-[170px]">
                        Name
                      </th>
                      <th colSpan={coreSubjects.length} className="py-2 px-2 text-center border-b border-r border-slate-200 bg-slate-50 text-slate-800">
                        Core Subjects (All 4 Counted)
                      </th>
                      <th colSpan={electiveSubjects.length} className="py-2 px-2 text-center border-b border-r border-slate-200 bg-emerald-50/50 text-emerald-900">
                        Elective Subjects (Best 2 Counted *)
                      </th>
                      <th rowSpan={2} className="py-2.5 px-3 text-center bg-slate-100 min-w-[96px]">
                        Aggregate
                        <span className="block text-[10px] font-normal text-slate-500">
                          4 Core + Best 2
                        </span>
                      </th>
                    </tr>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                      {coreSubjects.map(sub => (
                        <th key={sub.id} className="py-2 px-2 text-center border-r border-slate-200 min-w-[76px]">
                          {sub.shortName}
                          <span className="block text-[9px] font-normal text-slate-500">Mark · Gr</span>
                        </th>
                      ))}
                      {electiveSubjects.map(sub => (
                        <th key={sub.id} className="py-2 px-2 text-center border-r border-slate-200 min-w-[78px] bg-emerald-50/30">
                          {sub.shortName}
                          <span className="block text-[9px] font-normal text-slate-500">Mark · Gr</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {liveSubmissionSummary.studentSummaries
                      .filter(stu => {
                        const q = searchQuery.trim().toLowerCase();
                        return !q || stu.studentName.toLowerCase().includes(q) || stu.admissionNumber.toLowerCase().includes(q);
                      })
                      .map(stu => (
                        <tr key={stu.admissionNumber} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3 border-r border-slate-100 sticky left-0 bg-white z-10">
                            <p className="font-semibold text-slate-900 leading-tight">{stu.studentName}</p>
                            <p className="font-mono text-[10px] text-slate-500 mt-0.5">{stu.admissionNumber}</p>
                          </td>
                          {stu.coreResults.map(core => (
                            <td key={core.subjectId} className="py-2.5 px-2 text-center border-r border-slate-100 font-mono tabular-nums">
                              {core.score !== null ? (
                                <div>
                                  <span className="font-bold text-slate-900">{core.score}</span>
                                  <span className="block text-[10px] font-semibold text-slate-600">Gr {core.grade}</span>
                                </div>
                              ) : (
                                <span className="text-slate-400">— (9)</span>
                              )}
                            </td>
                          ))}
                          {stu.electiveResults.map(elec => (
                            <td
                              key={elec.subjectId}
                              className={`py-2.5 px-2 text-center border-r border-slate-100 font-mono tabular-nums ${
                                elec.usedInAggregate ? 'bg-emerald-50/70' : ''
                              }`}
                            >
                              {elec.score !== null ? (
                                <div>
                                  <span className="font-bold text-slate-900">
                                    {elec.score}
                                    {elec.usedInAggregate && (
                                      <span className="text-emerald-700 font-sans font-bold ml-0.5" title="Selected among Best 2 Electives">*</span>
                                    )}
                                  </span>
                                  <span className={`block text-[10px] font-semibold ${elec.usedInAggregate ? 'text-emerald-800' : 'text-slate-600'}`}>
                                    Gr {elec.grade}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          ))}
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`inline-block font-mono tabular-nums font-bold text-sm px-2.5 py-1 rounded-lg border ${
                                stu.aggregate <= 15
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : stu.aggregate <= 30
                                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                                  : 'bg-red-50 text-red-800 border-red-200'
                              }`}
                            >
                              {String(stu.aggregate).padStart(2, '0')}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: SUMMARY & PRINT / PDF */}
      {activeSection === 'summary' && (
        <div className="space-y-6">
          {!currentSummary ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4 print:hidden">
              <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
                <BarChart3 className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h4 className="font-display font-bold text-lg text-slate-900">
                  No Mock Summary Generated Yet
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Click <strong>Generate Mock Summary</strong> once teachers have entered or submitted their Basic 9 mock scores. The system will compute BECE grades (1–9), add all 4 Core subjects plus the Best 2 Electives, and rank candidates.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateSummary}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 px-6 rounded-xl text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Generate Mock Summary Now</span>
              </button>
            </div>
          ) : (
            <>
              {/* PRINT & PDF TOOLBAR */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
                <div>
                  <h4 className="font-display font-bold text-base text-slate-900">
                    {currentSummary.mockExamName} — Generated Summary & Export
                  </h4>
                  <p className="text-xs text-slate-500">
                    Generated {new Date(currentSummary.generatedAt).toLocaleString()} · Formula: 4 Core Subjects + Best 2 Electives
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handlePrint('broadsheet')}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5 text-amber-400" />
                    <span>Print Summary</span>
                  </button>
                  <button
                    type="button"
                    disabled={isExportingPdf}
                    onClick={() => handleDownloadPdf('broadsheet')}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isExportingPdf && printMode === 'broadsheet' ? 'Generating PDF...' : 'Download Summary PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrint('slips')}
                    className="bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Student Slips</span>
                  </button>
                  <button
                    type="button"
                    disabled={isExportingPdf}
                    onClick={() => handleDownloadPdf('slips')}
                    className="bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-800 border border-slate-300 font-semibold py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isExportingPdf && printMode === 'slips' ? 'Generating PDF...' : 'Download Student Slips PDF'}</span>
                  </button>
                </div>
              </div>

              {/* SUMMARY KPI STRIP */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500 font-medium">Candidates Analyzed</p>
                  <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">
                    {currentSummary.totalStudents}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{summaryKpis.completeCount} complete profiles</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500 font-medium">Best Aggregate</p>
                  <p className="font-mono tabular-nums font-bold text-2xl text-emerald-700 mt-1">
                    {summaryKpis.bestAgg}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Best possible: 6</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500 font-medium">Mean Aggregate</p>
                  <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">
                    {summaryKpis.meanAgg}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Class average</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500 font-medium">Pass Rate (Agg 6–30)</p>
                  <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">
                    {summaryKpis.passRate}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Qualifying tier</p>
                </div>
              </div>

              {/* FILTER & SEARCH BAR */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search student name or admission ID..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-slate-900"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
                  {[
                    { key: 'all', label: 'All Candidates' },
                    { key: 'top', label: 'Agg 6–15' },
                    { key: 'pass', label: 'Agg 16–30' },
                    { key: 'support', label: 'Agg 31+' }
                  ].map(tab => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setRemarkFilter(tab.key as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        remarkFilter === tab.key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ON-SCREEN BROADSHEET SUMMARY TABLE */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden print:hidden">
                <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  <span>
                    Columns display each learner&apos;s <strong>Mark</strong> and <strong>BECE Grade (1–9)</strong> per subject.
                  </span>
                  <span>
                    <strong className="text-emerald-700">*</strong> Marks the <strong>Best 2 Electives</strong> added to the <strong>4 Core Subjects</strong> for Aggregate.
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100/80 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                        <th rowSpan={2} className="py-2.5 px-3 border-r border-slate-200 text-center">Pos</th>
                        <th rowSpan={2} className="py-2.5 px-3 border-r border-slate-200 sticky left-0 bg-slate-100 z-10 min-w-[170px]">
                          Name
                        </th>
                        <th colSpan={coreSubjects.length} className="py-2 px-2 text-center border-b border-r border-slate-200 bg-slate-50 text-slate-800">
                          Core Subjects (All 4 Counted)
                        </th>
                        <th colSpan={electiveSubjects.length} className="py-2 px-2 text-center border-b border-r border-slate-200 bg-emerald-50/50 text-emerald-900">
                          Elective Subjects (Best 2 Counted *)
                        </th>
                        <th rowSpan={2} className="py-2.5 px-3 text-center border-r border-slate-200 min-w-[90px]">
                          Aggregate
                          <span className="block text-[10px] font-normal text-slate-500">4 Core + Best 2</span>
                        </th>
                        <th rowSpan={2} className="py-2.5 px-3 border-r border-slate-200 min-w-[120px]">Performance</th>
                        <th rowSpan={2} className="py-2.5 px-3 text-right">Slip</th>
                      </tr>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                        {coreSubjects.map(c => (
                          <th key={c.id} className="py-2 px-2 text-center border-r border-slate-200 min-w-[74px]">
                            {c.shortName}
                            <span className="block text-[9px] font-normal text-slate-500">Mark · Gr</span>
                          </th>
                        ))}
                        {electiveSubjects.map(el => (
                          <th key={el.id} className="py-2 px-2 text-center border-r border-slate-200 min-w-[76px] bg-emerald-50/30">
                            {el.shortName}
                            <span className="block text-[9px] font-normal text-slate-500">Mark · Gr</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredStudentSummaries.map(stu => (
                        <tr key={stu.admissionNumber} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3 border-r border-slate-100 text-center font-mono tabular-nums font-bold text-slate-900">
                            {getOrdinalSuffix(stu.position)}
                          </td>
                          <td className="py-3 px-3 border-r border-slate-100 sticky left-0 bg-white z-10">
                            <p className="font-semibold text-slate-900 leading-tight">{stu.studentName}</p>
                            <p className="font-mono text-[10px] text-slate-500 mt-0.5">
                              {stu.admissionNumber} · {stu.gender}
                            </p>
                          </td>
                          {stu.coreResults.map(core => (
                            <td key={core.subjectId} className="py-3 px-2 text-center border-r border-slate-100 font-mono tabular-nums">
                              {core.score !== null ? (
                                <div>
                                  <span className="font-bold text-slate-900">{core.score}</span>
                                  <span className="block text-[10px] font-bold text-slate-600">
                                    Gr {core.grade}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-400">— (9)</span>
                              )}
                            </td>
                          ))}
                          {stu.electiveResults.map(elec => (
                            <td
                              key={elec.subjectId}
                              className={`py-3 px-2 text-center border-r border-slate-100 font-mono tabular-nums ${
                                elec.usedInAggregate ? 'bg-emerald-50/70' : ''
                              }`}
                            >
                              {elec.score !== null ? (
                                <div>
                                  <span className="font-bold text-slate-900">
                                    {elec.score}
                                    {elec.usedInAggregate && (
                                      <span className="text-emerald-700 font-sans font-bold ml-0.5" title="Best 2 Elective counted in Aggregate">*</span>
                                    )}
                                  </span>
                                  <span className={`block text-[10px] font-bold ${elec.usedInAggregate ? 'text-emerald-800' : 'text-slate-600'}`}>
                                    Gr {elec.grade}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          ))}
                          <td className="py-3 px-3 border-r border-slate-100 text-center">
                            <span
                              className={`inline-block font-mono tabular-nums font-bold text-sm px-2.5 py-1 rounded-lg border ${
                                stu.aggregate <= 15
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : stu.aggregate <= 30
                                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                                  : 'bg-red-50 text-red-800 border-red-200'
                              }`}
                            >
                              {String(stu.aggregate).padStart(2, '0')}
                            </span>
                          </td>
                          <td className="py-3 px-3 border-r border-slate-100">
                            <p className="font-semibold text-slate-900">{stu.aggregateRemark}</p>
                            {!stu.isComplete && (
                              <p className="text-[10px] text-amber-700">
                                Missing: {stu.missingSubjects.join(', ')}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedSlipStudent(stu)}
                              className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-1.5 px-2.5 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Slip</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* DEDICATED PRINT & PDF WORKSPACE CONTAINER */}
              <div id="mock-print-workspace-area" className="hidden print:block bg-white text-slate-900">
                {printMode === 'broadsheet' ? (
                  <div className="p-4 space-y-4">
                    {/* School Letterhead */}
                    <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={logoBase64 || schoolBranding.logoUrl}
                          alt={`${schoolBranding.name} Logo`}
                          className="w-14 h-14 object-contain"
                          referrerPolicy="no-referrer"
                        />
                        <div>
                          <h1 className="font-display font-bold text-lg uppercase tracking-wide text-slate-900">
                            {schoolBranding.name}
                          </h1>
                          <p className="text-xs font-semibold text-slate-600">
                            {schoolBranding.location} · Basic 9 (Final Year) BECE Mock Analysis Broadsheet
                          </p>
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <p className="font-bold text-slate-900">{currentSummary.mockExamName}</p>
                        <p className="text-slate-600">Academic Year: {academicYear}</p>
                        <p className="text-slate-500">
                          Generated: {new Date(currentSummary.generatedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    {/* Broadsheet Summary Metrics */}
                    <div className="grid grid-cols-4 gap-3 text-xs border border-slate-300 rounded-lg p-2.5 bg-slate-50">
                      <div>
                        <span className="text-slate-500 block">Total Candidates</span>
                        <strong className="font-mono text-sm">{currentSummary.totalStudents}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Best Aggregate</span>
                        <strong className="font-mono text-sm">{summaryKpis.bestAgg}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Mean Aggregate</span>
                        <strong className="font-mono text-sm">{summaryKpis.meanAgg}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Pass Rate (Agg 6–30)</span>
                        <strong className="font-mono text-sm">{summaryKpis.passRate}</strong>
                      </div>
                    </div>

                    {/* Full Printable Broadsheet Table */}
                    <table className="w-full border-collapse border border-slate-900 text-[10px]">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-900">
                          <th rowSpan={2} className="border border-slate-900 p-1 text-center">Pos</th>
                          <th rowSpan={2} className="border border-slate-900 p-1 text-left">Name</th>
                          <th colSpan={coreSubjects.length} className="border border-slate-900 p-1 text-center bg-slate-100">
                            Core Subjects (4)
                          </th>
                          <th colSpan={electiveSubjects.length} className="border border-slate-900 p-1 text-center bg-emerald-50">
                            Elective Subjects (Best 2 Used *)
                          </th>
                          <th rowSpan={2} className="border border-slate-900 p-1 text-center">
                            Aggregate
                            <span className="block text-[8px] font-normal">4 Core + Best 2</span>
                          </th>
                          <th rowSpan={2} className="border border-slate-900 p-1 text-left">Remark</th>
                        </tr>
                        <tr className="bg-slate-50 border-b border-slate-900">
                          {BECE_MOCK_SUBJECTS.map(sub => (
                            <th key={sub.id} className="border border-slate-900 p-1 text-center">
                              {sub.shortName}
                              <span className="block text-[8px] font-normal text-slate-600">Mark / Gr</span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {currentSummary.studentSummaries.map(stu => {
                          const allMap = new Map<string, typeof stu.coreResults[0]>();
                          stu.coreResults.forEach(r => allMap.set(r.subjectId, r));
                          stu.electiveResults.forEach(r => allMap.set(r.subjectId, r));

                          return (
                            <tr key={stu.admissionNumber} className="border-b border-slate-900">
                              <td className="border border-slate-900 p-1 text-center font-mono font-bold">
                                {getOrdinalSuffix(stu.position)}
                              </td>
                              <td className="border border-slate-900 p-1">
                                <span className="font-semibold block">{stu.studentName}</span>
                                <span className="font-mono text-[8px] text-slate-600">{stu.admissionNumber}</span>
                              </td>
                              {BECE_MOCK_SUBJECTS.map(sub => {
                                const res = allMap.get(sub.id);
                                const isBestTwo = Boolean(res?.usedInAggregate && sub.category === 'elective');
                                return (
                                  <td
                                    key={sub.id}
                                    className={`border border-slate-900 p-1 text-center font-mono ${
                                      isBestTwo ? 'bg-emerald-50 font-bold' : ''
                                    }`}
                                  >
                                    {res && res.score !== null ? (
                                      <>
                                        <span>
                                          {res.score}
                                          {isBestTwo ? '*' : ''}
                                        </span>
                                        <span className="block text-[8px] text-slate-700">Gr {res.grade}</span>
                                      </>
                                    ) : (
                                      '—'
                                    )}
                                  </td>
                                );
                              })}
                              <td className="border border-slate-900 p-1 text-center font-mono font-bold text-xs">
                                {String(stu.aggregate).padStart(2, '0')}
                              </td>
                              <td className="border border-slate-900 p-1 font-semibold">
                                {stu.aggregateRemark}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    <div className="flex justify-between items-end pt-4 text-xs text-slate-700">
                      <p>Formula: 4 Core Subjects (Maths, Science, English, Social Studies) + Best 2 Electives (* = Best 2 Electives used in Aggregate)</p>
                      <div className="text-right">
                        <div className="border-t border-slate-900 w-44 pt-1 font-semibold">
                          Headteacher: {headteacher}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* INDIVIDUAL STUDENT MOCK RESULT SLIPS (1 PER PAGE) */
                  <div>
                    {currentSummary.studentSummaries.map(stu => (
                      <div
                        key={stu.admissionNumber}
                        className="print-page p-6 border border-slate-300 bg-white space-y-4 text-slate-900"
                      >
                        <div className="text-center border-b-2 border-slate-900 pb-3 space-y-1">
                          <img
                            src={logoBase64 || schoolBranding.logoUrl}
                            alt={`${schoolBranding.name} Logo`}
                            className="w-16 h-16 object-contain mx-auto"
                            referrerPolicy="no-referrer"
                          />
                          <h1 className="font-display font-bold text-xl uppercase tracking-wide">
                            {schoolBranding.name}
                          </h1>
                          <p className="text-xs text-slate-600">{schoolBranding.location} · Official BECE Mock Result Slip</p>
                          <p className="text-xs font-bold uppercase text-slate-800">
                            {currentSummary.mockExamName} · Academic Year {academicYear}
                          </p>
                        </div>

                        <div className="grid grid-cols-3 gap-3 text-xs border border-slate-300 rounded-lg p-3 bg-slate-50">
                          <div>
                            <span className="text-slate-500 block">Candidate Name</span>
                            <strong className="text-sm">{stu.studentName}</strong>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Admission Number</span>
                            <strong className="font-mono">{stu.admissionNumber}</strong>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Class & Position</span>
                            <strong>
                              Basic 9 (B9) · {getOrdinalSuffix(stu.position)} of {currentSummary.totalStudents}
                            </strong>
                          </div>
                        </div>

                        <table className="w-full border-collapse border border-slate-900 text-xs">
                          <thead>
                            <tr className="bg-slate-100 border-b border-slate-900">
                              <th className="border border-slate-900 p-2 text-left">Subject</th>
                              <th className="border border-slate-900 p-2 text-center">Category</th>
                              <th className="border border-slate-900 p-2 text-center">Score (%)</th>
                              <th className="border border-slate-900 p-2 text-center">BECE Grade</th>
                              <th className="border border-slate-900 p-2 text-left">Remark</th>
                              <th className="border border-slate-900 p-2 text-center">Aggregate Role</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[...stu.coreResults, ...stu.electiveResults].map(sub => (
                              <tr key={sub.subjectId} className="border-b border-slate-900">
                                <td className="border border-slate-900 p-2 font-semibold">{sub.subjectName}</td>
                                <td className="border border-slate-900 p-2 text-center">
                                  {sub.category === 'core' ? 'Core' : 'Elective'}
                                </td>
                                <td className="border border-slate-900 p-2 text-center font-mono">
                                  {sub.score !== null ? sub.score : '—'}
                                </td>
                                <td className="border border-slate-900 p-2 text-center font-mono font-bold">
                                  {sub.score !== null ? sub.grade : sub.category === 'core' ? '9' : '—'}
                                </td>
                                <td className="border border-slate-900 p-2">{sub.remark}</td>
                                <td className="border border-slate-900 p-2 text-center font-semibold">
                                  {sub.category === 'core'
                                    ? 'Required Core'
                                    : sub.usedInAggregate
                                    ? 'Selected (Best 2)'
                                    : 'Other Elective'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <div className="grid grid-cols-3 gap-4 border-2 border-slate-900 rounded-lg p-3 text-xs bg-slate-50">
                          <div>
                            <span className="text-slate-600 block">BECE Aggregate (Best 6)</span>
                            <strong className="font-mono text-lg text-slate-900">
                              {String(stu.aggregate).padStart(2, '0')}
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-600 block">Best 6 Total Marks</span>
                            <strong className="font-mono text-lg text-slate-900">
                              {stu.bestSixTotal} / 600
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-600 block">Overall Standing</span>
                            <strong className="text-sm text-slate-900">{stu.aggregateRemark}</strong>
                          </div>
                        </div>

                        <div className="flex justify-between items-end pt-6 text-xs text-slate-700">
                          <p>Printed: {new Date().toLocaleDateString()}</p>
                          <div className="text-right">
                            <div className="border-t border-slate-900 w-48 pt-1 font-semibold">
                              Headteacher ({headteacher})
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ADMIN EDIT SUBJECT SCORES MODAL */}
      {editingSubjectId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in print:hidden">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 border border-slate-200 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h4 className="font-display font-bold text-lg text-slate-900">
                  Admin Marks Entry — {BECE_MOCK_SUBJECTS.find(s => s.id === editingSubjectId)?.name}
                </h4>
                <p className="text-xs text-slate-500">{activeMock.name} · Basic 9 (B9)</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSubjectId(null)}
                className="text-slate-500 hover:text-slate-800 p-1.5 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdminEditedScores} className="space-y-4">
              {b9Students.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No Basic 9 students enrolled.</p>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                        <th className="py-2.5 px-3">Adm. ID</th>
                        <th className="py-2.5 px-3">Student Name</th>
                        <th className="py-2.5 px-3 text-center">Score (0–100)</th>
                        <th className="py-2.5 px-3 text-center">BECE Grade</th>
                        <th className="py-2.5 px-3">Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {b9Students.map(stu => {
                        const val = editScoresMap[stu.admissionNumber] ?? '';
                        const num = parseFloat(val);
                        const valid = val !== '' && !isNaN(num) && num >= 0 && num <= 100;
                        const bece = valid ? calculateBeceGrade(num) : null;
                        return (
                          <tr key={stu.admissionNumber}>
                            <td className="py-2 px-3 font-mono text-slate-600">{stu.admissionNumber}</td>
                            <td className="py-2 px-3 font-medium text-slate-900">{stu.name}</td>
                            <td className="py-2 px-3 text-center">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                step="0.5"
                                value={val}
                                onChange={e =>
                                  setEditScoresMap(prev => ({
                                    ...prev,
                                    [stu.admissionNumber]: e.target.value
                                  }))
                                }
                                className="w-20 text-center font-mono font-bold py-1 px-2 border border-slate-300 rounded-lg"
                              />
                            </td>
                            <td className="py-2 px-3 text-center font-mono font-bold">
                              {bece ? `Grade ${bece.grade}` : '—'}
                            </td>
                            <td className="py-2 px-3 text-slate-700">{bece ? bece.remark : '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSubjectId(null)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2 px-4 rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 px-5 rounded-xl text-xs cursor-pointer"
                >
                  Save & Mark Submitted
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INDIVIDUAL STUDENT MOCK RESULT SLIP PREVIEW MODAL */}
      {selectedSlipStudent && currentSummary && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in print:hidden">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 border border-slate-200 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="font-display font-bold text-lg text-slate-900">
                BECE Mock Result Slip — {selectedSlipStudent.studentName}
              </h4>
              <button
                type="button"
                onClick={() => setSelectedSlipStudent(null)}
                className="text-slate-500 hover:text-slate-800 p-1.5 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div id="single-student-mock-slip" className="p-5 border border-slate-300 rounded-xl bg-white space-y-4 text-slate-900">
              <div className="text-center border-b-2 border-slate-900 pb-3 space-y-1">
                <img
                  src={logoBase64 || schoolBranding.logoUrl}
                  alt={`${schoolBranding.name} Logo`}
                  className="w-14 h-14 object-contain mx-auto"
                  referrerPolicy="no-referrer"
                />
                <h2 className="font-display font-bold text-lg uppercase">{schoolBranding.name}</h2>
                <p className="text-xs text-slate-600">
                  {currentSummary.mockExamName} · Basic 9 BECE Mock Result Slip ({academicYear})
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div>
                  <span className="text-slate-500 block">Student Name</span>
                  <strong className="text-slate-900">{selectedSlipStudent.studentName}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Admission No.</span>
                  <strong className="font-mono text-slate-900">{selectedSlipStudent.admissionNumber}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Rank in Basic 9</span>
                  <strong className="text-slate-900">
                    {getOrdinalSuffix(selectedSlipStudent.position)} of {currentSummary.totalStudents}
                  </strong>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-900 text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-900">
                    <th className="border border-slate-900 p-2 text-left">Subject</th>
                    <th className="border border-slate-900 p-2 text-center">Type</th>
                    <th className="border border-slate-900 p-2 text-center">Score</th>
                    <th className="border border-slate-900 p-2 text-center">BECE Grade</th>
                    <th className="border border-slate-900 p-2 text-left">Remark</th>
                    <th className="border border-slate-900 p-2 text-center">Aggregate</th>
                  </tr>
                </thead>
                <tbody>
                  {[...selectedSlipStudent.coreResults, ...selectedSlipStudent.electiveResults].map(sub => (
                    <tr key={sub.subjectId} className="border-b border-slate-900">
                      <td className="border border-slate-900 p-2 font-semibold">{sub.subjectName}</td>
                      <td className="border border-slate-900 p-2 text-center">
                        {sub.category === 'core' ? 'Core' : 'Elective'}
                      </td>
                      <td className="border border-slate-900 p-2 text-center font-mono tabular-nums">
                        {sub.score !== null ? sub.score : '—'}
                      </td>
                      <td className="border border-slate-900 p-2 text-center font-mono tabular-nums font-bold">
                        {sub.score !== null ? sub.grade : sub.category === 'core' ? '9' : '—'}
                      </td>
                      <td className="border border-slate-900 p-2">{sub.remark}</td>
                      <td className="border border-slate-900 p-2 text-center font-semibold">
                        {sub.category === 'core'
                          ? 'Core (Used)'
                          : sub.usedInAggregate
                          ? 'Best 2 (Used)'
                          : 'Not Selected'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="grid grid-cols-3 gap-3 border-2 border-slate-900 rounded-lg p-3 bg-slate-50 text-xs">
                <div>
                  <span className="text-slate-600 block">BECE Aggregate</span>
                  <strong className="font-mono text-lg">{String(selectedSlipStudent.aggregate).padStart(2, '0')}</strong>
                </div>
                <div>
                  <span className="text-slate-600 block">Best 6 Total</span>
                  <strong className="font-mono text-lg">{selectedSlipStudent.bestSixTotal} / 600</strong>
                </div>
                <div>
                  <span className="text-slate-600 block">Performance</span>
                  <strong className="text-sm">{selectedSlipStudent.aggregateRemark}</strong>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  exportMockElementAsPdf(
                    'single-student-mock-slip',
                    `BECE-Mock-Slip-${selectedSlipStudent.studentName.replace(/\s+/g, '_')}.pdf`,
                    'portrait'
                  )
                }
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Slip PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedSlipStudent(null)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2 px-4 rounded-xl text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
