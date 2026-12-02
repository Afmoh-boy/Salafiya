import React, { useState, useEffect, useMemo } from 'react';
import {
  LogOut,
  Save,
  Send,
  CheckCircle,
  AlertTriangle,
  BookOpen,
  Users,
  Award,
  BarChart3,
  Search
} from 'lucide-react';
import {
  Staff,
  Student,
  MockAssignment,
  MockSubmission,
  MockScoreEntry
} from '../types';
import {
  getMockAssignments,
  getMockSubmissions,
  saveMockSubmission,
  getBasic9Students,
  getActiveMockExam,
  calculateBeceGrade,
  getActiveSchoolBranding
} from '../lib/storage';
import { getLogoBase64 } from '../lib/logoHelper';

interface MockAnalyzerPortalProps {
  currentStaff: Staff;
  onLogout: () => void;
}

export default function MockAnalyzerPortal({ currentStaff, onLogout }: MockAnalyzerPortalProps) {
  const [logoBase64, setLogoBase64] = useState<string>('');
  const [assignments, setAssignments] = useState<MockAssignment[]>([]);
  const [b9Students, setB9Students] = useState<Student[]>([]);
  const [submissions, setSubmissions] = useState<MockSubmission[]>([]);
  const [activeMock, setActiveMock] = useState<{ id: string; name: string }>({ id: 'mock_1', name: 'BECE Mock 1' });

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const schoolBranding = getActiveSchoolBranding();

  useEffect(() => {
    getLogoBase64(schoolBranding.logoUrl, schoolBranding.name)
      .then(setLogoBase64)
      .catch(() => setLogoBase64(schoolBranding.logoUrl));
  }, [schoolBranding.logoUrl, schoolBranding.name]);

  const syncFromStore = () => {
    setAssignments(getMockAssignments());
    setB9Students(getBasic9Students());
    setSubmissions(getMockSubmissions());
    setActiveMock(getActiveMockExam());
  };

  useEffect(() => {
    syncFromStore();
    window.addEventListener('sms_data_updated', syncFromStore);
    return () => window.removeEventListener('sms_data_updated', syncFromStore);
  }, []);

  const staffIdNorm = (currentStaff.staffId || '').trim().toUpperCase();

  const myAssignments = useMemo(() => {
    return assignments.filter(a =>
      (a.assignedStaffIds || []).some(id => id.trim().toUpperCase() === staffIdNorm)
    );
  }, [assignments, staffIdNorm]);

  // Auto-select first assigned subject
  useEffect(() => {
    if (myAssignments.length > 0) {
      if (!selectedSubjectId || !myAssignments.some(a => a.subjectId === selectedSubjectId)) {
        setSelectedSubjectId(myAssignments[0].subjectId);
      }
    } else {
      setSelectedSubjectId('');
    }
  }, [myAssignments, selectedSubjectId]);

  const currentAssignment = myAssignments.find(a => a.subjectId === selectedSubjectId) || null;
  const currentSubmissionId = selectedSubjectId ? `${activeMock.id}_${selectedSubjectId}` : '';
  const currentSubmission = submissions.find(s => s.id === currentSubmissionId) || null;

  // Hydrate score inputs when subject or submission changes
  useEffect(() => {
    if (!selectedSubjectId) {
      setScoreInputs({});
      return;
    }
    const nextInputs: Record<string, string> = {};
    b9Students.forEach(student => {
      const admNorm = student.admissionNumber.trim().toUpperCase();
      const matchedScore = currentSubmission?.scores.find(
        sc => sc.admissionNumber.trim().toUpperCase() === admNorm
      );
      nextInputs[student.admissionNumber] =
        matchedScore && matchedScore.score !== null && matchedScore.score !== undefined
          ? String(matchedScore.score)
          : '';
    });
    setScoreInputs(nextInputs);
    setShowConfirmSubmit(false);
  }, [selectedSubjectId, activeMock.id, b9Students.length, currentSubmission?.updatedAt]);

  const showToastMessage = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  const handleScoreChange = (admissionNumber: string, rawVal: string) => {
    if (rawVal === '') {
      setScoreInputs(prev => ({ ...prev, [admissionNumber]: '' }));
      return;
    }
    // Allow valid numeric input between 0 and 100
    const num = Number(rawVal);
    if (isNaN(num)) return;
    setScoreInputs(prev => ({ ...prev, [admissionNumber]: rawVal }));
  };

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return b9Students;
    return b9Students.filter(
      s =>
        s.name.toLowerCase().includes(q) ||
        s.admissionNumber.toLowerCase().includes(q)
    );
  }, [b9Students, searchQuery]);

  // Live subject stats
  const subjectStats = useMemo(() => {
    let scoredCount = 0;
    let sum = 0;
    let highest = 0;
    let passCount = 0; // Grades 1 - 6

    b9Students.forEach(student => {
      const valStr = scoreInputs[student.admissionNumber];
      if (valStr !== undefined && valStr !== '') {
        const num = parseFloat(valStr);
        if (!isNaN(num) && num >= 0 && num <= 100) {
          scoredCount += 1;
          sum += num;
          if (num > highest) highest = num;
          const g = calculateBeceGrade(num);
          if (g.gradeNum <= 6) passCount += 1;
        }
      }
    });

    const mean = scoredCount > 0 ? (sum / scoredCount).toFixed(1) : '0.0';
    const passRate = scoredCount > 0 ? Math.round((passCount / scoredCount) * 100) : 0;

    return {
      scoredCount,
      total: b9Students.length,
      mean,
      highest: scoredCount > 0 ? highest : 0,
      passRate
    };
  }, [b9Students, scoreInputs]);

  const validateAndBuildScores = (): MockScoreEntry[] | null => {
    const entries: MockScoreEntry[] = [];

    for (const student of b9Students) {
      const valStr = (scoreInputs[student.admissionNumber] ?? '').trim();
      if (valStr === '') {
        entries.push({
          admissionNumber: student.admissionNumber,
          studentName: student.name,
          score: null,
          grade: '-',
          gradeNum: 9,
          remark: 'Not Entered'
        });
        continue;
      }

      const num = parseFloat(valStr);
      if (isNaN(num) || num < 0 || num > 100) {
        showToastMessage('error', `Score for ${student.name} (${student.admissionNumber}) must be between 0 and 100.`);
        return null;
      }

      const roundedScore = parseFloat(num.toFixed(1));
      const bece = calculateBeceGrade(roundedScore);
      entries.push({
        admissionNumber: student.admissionNumber,
        studentName: student.name,
        score: roundedScore,
        grade: bece.grade,
        gradeNum: bece.gradeNum,
        remark: bece.remark
      });
    }

    return entries;
  };

  const handleSave = async (targetStatus: 'draft' | 'submitted') => {
    if (!currentAssignment) return;
    if (b9Students.length === 0) {
      showToastMessage('error', 'No Basic 9 (B9) students enrolled yet.');
      return;
    }

    const entries = validateAndBuildScores();
    if (!entries) return;

    const scoredCount = entries.filter(e => e.score !== null).length;
    if (targetStatus === 'submitted' && scoredCount === 0) {
      showToastMessage('error', 'Please enter at least one learner score before submitting to Admin.');
      return;
    }

    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const payload: MockSubmission = {
        id: `${activeMock.id}_${currentAssignment.subjectId}`,
        mockExamId: activeMock.id,
        mockExamName: activeMock.name,
        subjectId: currentAssignment.subjectId,
        subjectName: currentAssignment.subjectName,
        category: currentAssignment.category,
        teacherId: currentStaff.staffId,
        teacherName: currentStaff.name,
        status: targetStatus,
        updatedAt: nowIso,
        submittedAt: targetStatus === 'submitted' ? nowIso : (currentSubmission?.submittedAt || null),
        scores: entries
      };

      await saveMockSubmission(payload);
      setShowConfirmSubmit(false);
      showToastMessage(
        'success',
        targetStatus === 'submitted'
          ? `${currentAssignment.subjectName} mock scores (${scoredCount}/${b9Students.length} learners) officially submitted to Admin.`
          : `Draft saved for ${currentAssignment.subjectName}.`
      );
    } catch (err) {
      console.error('Error saving mock submission:', err);
      showToastMessage('error', 'Failed to save mock scores. Please check your connection and try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const getGradeColorClasses = (gradeNum: number, hasScore: boolean) => {
    if (!hasScore) return 'text-slate-400 bg-slate-50 border-slate-200';
    if (gradeNum <= 3) return 'text-emerald-800 bg-emerald-50 border-emerald-200';
    if (gradeNum <= 6) return 'text-blue-800 bg-blue-50 border-blue-200';
    if (gradeNum <= 8) return 'text-amber-800 bg-amber-50 border-amber-200';
    return 'text-red-800 bg-red-50 border-red-200';
  };

  const blankCount = b9Students.length - subjectStats.scoredCount;

  return (
    <div className="w-full max-w-6xl mx-auto p-4 md:p-6 space-y-6" id="mock-analyzer-teacher-portal">
      {/* WORKSPACE HEADER */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4">
          <img
            src={logoBase64 || schoolBranding.logoUrl}
            alt={`${schoolBranding.name} Logo`}
            className="w-14 h-14 object-contain rounded-xl bg-white p-1 shrink-0 border border-slate-800"
            referrerPolicy="no-referrer"
          />
          <div className="space-y-1">
            <p className="text-xs font-bold text-amber-400 tracking-wide uppercase">
              {schoolBranding.name} · BECE Mock Analyzer · Basic 9 (Final Year)
            </p>
            <h2 className="font-display font-bold text-2xl tracking-tight text-white">
              {currentStaff.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span>Staff ID: <strong className="font-mono text-white">{currentStaff.staffId}</strong></span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Active Exam: <strong className="text-emerald-300">{activeMock.name}</strong></span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Grading: BECE Scale (1–9)</span>
            </div>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="bg-slate-800 hover:bg-slate-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs inline-flex items-center gap-2 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <LogOut className="w-4 h-4 text-amber-400" />
          <span>Logout Mock Analyzer</span>
        </button>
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

      {/* EMPTY STATE IF ADMIN HAS NOT ASSIGNED SUBJECTS */}
      {myAssignments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="font-display font-bold text-lg text-slate-900">
              No Mock Subjects Assigned Yet
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              The Administrator has not assigned any Basic 9 BECE Mock subjects to Staff ID{' '}
              <strong className="font-mono text-slate-900">{currentStaff.staffId}</strong>. Please contact the Admin to assign your subject in the Admin <strong>Analyzer</strong> dashboard.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* SUBJECT SELECTOR BAR */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  Assigned Basic 9 Mock Subjects ({myAssignments.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Select a subject below to enter scores out of 100. BECE grades (1–9) are calculated automatically.
                </p>
              </div>
              {currentSubmission && (
                <span
                  className={`text-xs font-bold px-3 py-1 rounded-lg border whitespace-nowrap shrink-0 self-start sm:self-auto ${
                    currentSubmission.status === 'submitted'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {currentSubmission.status === 'submitted'
                    ? `Submitted to Admin · ${new Date(currentSubmission.submittedAt || currentSubmission.updatedAt).toLocaleDateString()}`
                    : 'Draft Saved (Not Submitted)'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {myAssignments.map(assign => {
                const subRecord = submissions.find(
                  s => s.id === `${activeMock.id}_${assign.subjectId}`
                );
                const isSelected = assign.subjectId === selectedSubjectId;
                const statusLabel =
                  subRecord?.status === 'submitted'
                    ? 'Submitted'
                    : subRecord?.status === 'draft'
                    ? 'Draft'
                    : 'Pending';

                return (
                  <button
                    key={assign.subjectId}
                    onClick={() => setSelectedSubjectId(assign.subjectId)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{assign.subjectName}</span>
                    <span className={isSelected ? 'text-slate-400' : 'text-slate-400'}>·</span>
                    <span className={isSelected ? 'text-amber-300' : 'text-slate-500'}>
                      {assign.category === 'core' ? 'Core' : 'Elective'}
                    </span>
                    <span className={isSelected ? 'text-slate-400' : 'text-slate-400'}>·</span>
                    <span
                      className={
                        isSelected
                          ? subRecord?.status === 'submitted'
                            ? 'text-emerald-300'
                            : 'text-slate-200'
                          : subRecord?.status === 'submitted'
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                      }
                    >
                      {statusLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* KPI STRIP */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Learners Scored</span>
                <Users className="w-4 h-4 text-slate-400" />
              </div>
              <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">
                {subjectStats.scoredCount} / {subjectStats.total}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Subject Mean</span>
                <BarChart3 className="w-4 h-4 text-slate-400" />
              </div>
              <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">
                {subjectStats.mean}%
              </p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Highest Score</span>
                <Award className="w-4 h-4 text-slate-400" />
              </div>
              <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">
                {subjectStats.highest}%
              </p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Pass Rate (Grade 1–6)</span>
                <CheckCircle className="w-4 h-4 text-slate-400" />
              </div>
              <p className="font-mono tabular-nums font-bold text-2xl text-slate-900 mt-1">
                {subjectStats.passRate}%
              </p>
            </div>
          </div>

          {/* SCORE ENTRY WORKSHEET */}
          {currentAssignment && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-bold text-lg text-slate-900">
                    Basic 9 (B9) Mark Sheet — {currentAssignment.subjectName}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Category: {currentAssignment.category === 'core' ? 'Core Subject' : 'Elective Subject'} · Enter raw mock marks (0–100) for automatic BECE grading.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Filter learner..."
                      className="pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl w-44 outline-none focus:border-slate-900"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isSaving || b9Students.length === 0}
                    onClick={() => handleSave('draft')}
                    className="bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 font-semibold py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Draft</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSaving || b9Students.length === 0}
                    onClick={() => setShowConfirmSubmit(true)}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Submit to Admin</span>
                  </button>
                </div>
              </div>

              {showConfirmSubmit && (
                <div className="p-5 bg-amber-50 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-slate-800 space-y-0.5">
                      <p className="font-bold">
                        Confirm submission of {currentAssignment.subjectName} marks to Administrator?
                      </p>
                      <p className="text-slate-600">
                        {blankCount > 0
                          ? `${subjectStats.scoredCount} learners scored (${blankCount} blank). Blank entries will be recorded as not entered.`
                          : `All ${b9Students.length} Basic 9 learners have been scored and graded.`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSave('submitted')}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 px-4 rounded-xl text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {isSaving ? 'Submitting...' : 'Confirm & Submit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowConfirmSubmit(false)}
                      className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold py-2 px-3 rounded-xl text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {b9Students.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-800">No Basic 9 (B9) Learners Enrolled</p>
                  <p className="text-xs text-slate-500">
                    Ask the Administrator to enroll final year pupils into class <strong>B9</strong> under Enroll New Pupils.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                        <th className="py-3 px-4 w-12">#</th>
                        <th className="py-3 px-4">Admission ID</th>
                        <th className="py-3 px-4">Student Name</th>
                        <th className="py-3 px-4 text-center">Gender</th>
                        <th className="py-3 px-4 text-center">Mock Score (0–100)</th>
                        <th className="py-3 px-4 text-center">BECE Grade</th>
                        <th className="py-3 px-4">BECE Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredStudents.map((student, idx) => {
                        const rawVal = scoreInputs[student.admissionNumber] ?? '';
                        const parsed = parseFloat(rawVal);
                        const hasValidScore = rawVal !== '' && !isNaN(parsed) && parsed >= 0 && parsed <= 100;
                        const isOutOfRange = rawVal !== '' && (!isNaN(parsed) && (parsed < 0 || parsed > 100));
                        const bece = hasValidScore ? calculateBeceGrade(parsed) : null;

                        return (
                          <tr key={student.admissionNumber} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-semibold text-slate-700">
                              {student.admissionNumber}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-slate-900">
                              {student.name}
                            </td>
                            <td className="py-2.5 px-4 text-center text-xs text-slate-600">
                              {student.gender}
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                step="0.5"
                                placeholder="0–100"
                                value={rawVal}
                                onChange={e => handleScoreChange(student.admissionNumber, e.target.value)}
                                className={`w-24 text-center font-mono tabular-nums font-bold text-sm py-1.5 px-2 rounded-lg border outline-none ${
                                  isOutOfRange
                                    ? 'border-red-500 bg-red-50 text-red-900'
                                    : 'border-slate-300 bg-white text-slate-900 focus:border-slate-900'
                                }`}
                              />
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              <span
                                className={`inline-block font-mono tabular-nums font-bold text-xs px-2.5 py-1 rounded-md border ${
                                  bece
                                    ? getGradeColorClasses(bece.gradeNum, true)
                                    : 'text-slate-400 bg-slate-50 border-slate-200'
                                }`}
                              >
                                {bece ? `Grade ${bece.grade}` : '—'}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-xs font-medium text-slate-700">
                              {isOutOfRange ? (
                                <span className="text-red-600 font-semibold">Invalid (0–100)</span>
                              ) : bece ? (
                                bece.remark
                              ) : (
                                <span className="text-slate-400">Awaiting score</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
