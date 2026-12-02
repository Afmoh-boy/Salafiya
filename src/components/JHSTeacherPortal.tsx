import React, { useState, useEffect } from 'react';
import { UserCheck, 
  LogOut, 
  CheckCircle, 
  Award, 
  BookOpen, 
  Save, 
  Send, 
  Check, 
  AlertTriangle, 
  Printer
} from 'lucide-react';
import { Staff, Student, Subject, JhsSubmission, PublishedResults, ReportCard, getOrdinalSuffix } from '../types';
import { 
  getStudents, 
  getSubjects, 
  getJhsSubmissions, 
  saveJhsSubmissions, 
  getPublishedResults, 
  savePublishedResults,
  calculateGradeForScore,
  getStaffPortalDraft,
  saveStaffPortalDraft,
  getActiveSchoolBranding,
  getHeadteacherName,
  getAcademicYear,
  getAcademicTerm,
  getTotalAttendanceJHS
} from '../lib/storage';

interface JHSTeacherPortalProps {
  currentStaff: Staff;
  onLogout: () => void;
}

export default function JHSTeacherPortal({ currentStaff, onLogout }: JHSTeacherPortalProps) {
  const schoolBranding = getActiveSchoolBranding();
  // Database data
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [submissions, setSubmissions] = useState<JhsSubmission[]>([]);

  // Workspace View State
  const [activeTab, setActiveTab] = useState<'subject_teacher' | 'main_teacher'>('subject_teacher');

  // --- Subject Teacher States ---
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [viewStudentsClicked, setViewStudentsClicked] = useState(false);
  const [scoresInput, setScoresInput] = useState<{
    [admissionNumber: string]: { classScore60: string; examScore100: string };
  }>({});
  const [showConfirmSend, setShowConfirmSend] = useState(false);

  // --- Main Class Teacher States ---
  const [selectedMainClass, setSelectedMainClass] = useState<string>('');
  const [editingSubmission, setEditingSubmission] = useState<JhsSubmission | null>(null);
  const [isCombining, setIsCombining] = useState(false);
  
  // Student assessment inputs (for Combine Results)
  const [attendance, setAttendance] = useState<{ [admNum: string]: number }>({});
  const [interests, setInterests] = useState<{ [admNum: string]: string }>({});
  const [comments, setComments] = useState<{ [admNum: string]: string }>({});
  const [totalSchoolDays, setTotalSchoolDays] = useState<number>(() => getTotalAttendanceJHS());
  
  // Combined results outcome
  const [calculatedCards, setCalculatedCards] = useState<ReportCard[]>([]);
  const [hasCalculated, setHasCalculated] = useState(false);

  // Success notifications
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [draftLoaded, setDraftLoaded] = useState(false);

  // Load data and Supabase-backed draft initially
  useEffect(() => {
    const loadData = () => {
      setStudents(getStudents());
      setSubjects(getSubjects());
      setSubmissions(getJhsSubmissions());
    };
    loadData();
    window.addEventListener('sms_data_updated', loadData);

    const loadDraftAndInit = async () => {
      if (!currentStaff?.staffId) return;
      const draft = await getStaffPortalDraft(currentStaff.staffId);
      
      // Restore states from draft
      if (draft && Object.keys(draft).length > 0) {
        if (draft.viewStudentsClicked !== undefined) setViewStudentsClicked(draft.viewStudentsClicked);
        if (draft.isCombining !== undefined) setIsCombining(draft.isCombining);
        if (draft.totalSchoolDays !== undefined) setTotalSchoolDays(draft.totalSchoolDays);
        if (draft.attendance !== undefined) setAttendance(draft.attendance);
        if (draft.interests !== undefined) setInterests(draft.interests);
        if (draft.comments !== undefined) setComments(draft.comments);
        if (draft.hasCalculated !== undefined) setHasCalculated(draft.hasCalculated);

        if (draft.selectedClass !== undefined) {
          setSelectedClass(draft.selectedClass);
        } else if (currentStaff.assignedClasses && currentStaff.assignedClasses.length > 0) {
          setSelectedClass(currentStaff.assignedClasses[0]);
        }

        if (draft.selectedSubject !== undefined) {
          setSelectedSubject(draft.selectedSubject);
        } else if (currentStaff.assignedSubjects && currentStaff.assignedSubjects.length > 0) {
          setSelectedSubject(currentStaff.assignedSubjects[0]);
        }

        if (draft.selectedMainClass !== undefined) {
          setSelectedMainClass(draft.selectedMainClass);
        } else if (currentStaff.isMainClassTeacher && currentStaff.mainClasses && currentStaff.mainClasses.length > 0) {
          setSelectedMainClass(currentStaff.mainClasses[0]);
        }

        if (draft.activeTab !== undefined) {
          setActiveTab(draft.activeTab as 'subject_teacher' | 'main_teacher');
        } else if (currentStaff.isMainClassTeacher) {
          setActiveTab('main_teacher');
        } else {
          setActiveTab('subject_teacher');
        }
      } else {
        // Fallbacks for empty draft
        if (currentStaff.assignedClasses && currentStaff.assignedClasses.length > 0) {
          setSelectedClass(currentStaff.assignedClasses[0]);
        }
        if (currentStaff.assignedSubjects && currentStaff.assignedSubjects.length > 0) {
          setSelectedSubject(currentStaff.assignedSubjects[0]);
        }
        if (currentStaff.isMainClassTeacher && currentStaff.mainClasses && currentStaff.mainClasses.length > 0) {
          setSelectedMainClass(currentStaff.mainClasses[0]);
        }
        if (currentStaff.isMainClassTeacher) {
          setActiveTab('main_teacher');
        } else {
          setActiveTab('subject_teacher');
        }
      }

      setDraftLoaded(true);
    };

    loadDraftAndInit();

    return () => window.removeEventListener('sms_data_updated', loadData);
  }, [currentStaff]);

  // Debounced auto-save draft state to Supabase
  useEffect(() => {
    if (!currentStaff?.staffId || !draftLoaded) return;
    const draftData = {
      activeTab,
      selectedClass,
      selectedSubject,
      viewStudentsClicked,
      selectedMainClass,
      isCombining,
      totalSchoolDays,
      attendance,
      interests,
      comments,
      hasCalculated
    };
    const timer = setTimeout(() => {
      saveStaffPortalDraft(currentStaff.staffId, draftData);
    }, 1000);
    return () => clearTimeout(timer);
  }, [
    currentStaff?.staffId,
    draftLoaded,
    activeTab,
    selectedClass,
    selectedSubject,
    viewStudentsClicked,
    selectedMainClass,
    isCombining,
    totalSchoolDays,
    attendance,
    interests,
    comments,
    hasCalculated
  ]);

  // Temporary notification helper
  const showToast = (type: 'success' | 'error', msg: string) => {
    setNotification({ type, msg });
    setTimeout(() => setNotification(null), 5000);
  };

  // Filter students by selected JHS class
  const classStudents = students.filter(s => s.className === selectedClass);
  const mainClassStudents = students.filter(s => s.className === selectedMainClass);

  // Load existing submission if any
  useEffect(() => {
    if (selectedClass && selectedSubject && currentStaff?.staffId) {
      const existing = submissions.find(
        sub => sub.className === selectedClass && sub.subjectId === selectedSubject
      );
      
      const draftStr = localStorage.getItem(`sms_jhs_draft_scores_${currentStaff.staffId}_${selectedClass}_${selectedSubject}`);
      let draftMap: any = null;
      if (draftStr) {
        try {
          draftMap = JSON.parse(draftStr);
        } catch (e) {}
      }

      if (existing) {
        const inputMap: typeof scoresInput = {};
        existing.scores.forEach(s => {
          const draftEntry = draftMap?.[s.admissionNumber];
          inputMap[s.admissionNumber] = {
            classScore60: draftEntry?.classScore60 !== undefined ? draftEntry.classScore60 : s.classScore60.toString(),
            examScore100: draftEntry?.examScore100 !== undefined ? draftEntry.examScore100 : s.examScore100.toString()
          };
        });
        setScoresInput(inputMap);
      } else {
        // Initialize empty inputs for all students in that class
        const inputMap: typeof scoresInput = {};
        classStudents.forEach(s => {
          const draftEntry = draftMap?.[s.admissionNumber];
          inputMap[s.admissionNumber] = {
            classScore60: draftEntry?.classScore60 !== undefined ? draftEntry.classScore60 : '',
            examScore100: draftEntry?.examScore100 !== undefined ? draftEntry.examScore100 : ''
          };
        });
        setScoresInput(inputMap);
      }
    }
  }, [selectedClass, selectedSubject, submissions, viewStudentsClicked, currentStaff?.staffId]);

  // Handle score value changes & auto-calculate conversions
  const handleScoreChange = (admNum: string, field: 'classScore60' | 'examScore100', value: string) => {
    setScoresInput(prev => {
      const updated = {
        ...prev,
        [admNum]: {
          ...prev[admNum] || { classScore60: '', examScore100: '' },
          [field]: value
        }
      };
      if (selectedClass && selectedSubject && currentStaff?.staffId) {
        localStorage.setItem(
          `sms_jhs_draft_scores_${currentStaff.staffId}_${selectedClass}_${selectedSubject}`,
          JSON.stringify(updated)
        );
      }
      return updated;
    });
  };

  // Compute calculated values for display
  const getCalculatedScores = (admNum: string) => {
    const input = scoresInput[admNum] || { classScore60: '', examScore100: '' };
    const class60 = parseFloat(input.classScore60) || 0;
    const exam100 = parseFloat(input.examScore100) || 0;

    const class50 = parseFloat(((class60 * 50) / 60).toFixed(2));
    const exam50 = parseFloat(((exam100 * 50) / 100).toFixed(2));
    const total100 = parseFloat((class50 + exam50).toFixed(2));

    return { class50, exam50, total100 };
  };

  // Save Subject Teacher scores locally as draft or submit
  const handleSaveDraft = () => {
    if (!selectedClass || !selectedSubject) return;

    // Validate ranges
    for (const s of classStudents) {
      const input = scoresInput[s.admissionNumber] || { classScore60: '', examScore100: '' };
      const class60 = parseFloat(input.classScore60);
      const exam100 = parseFloat(input.examScore100);

      if (!isNaN(class60) && (class60 < 0 || class60 > 60)) {
        showToast('error', `Class score for ${s.name} must be between 0 and 60.`);
        return;
      }
      if (!isNaN(exam100) && (exam100 < 0 || exam100 > 100)) {
        showToast('error', `Exam score for ${s.name} must be between 0 and 100.`);
        return;
      }
    }

    const scoresList = classStudents.map(s => {
      const input = scoresInput[s.admissionNumber] || { classScore60: '', examScore100: '' };
      const class60 = parseFloat(input.classScore60) || 0;
      const exam100 = parseFloat(input.examScore100) || 0;
      const { class50, exam50, total100 } = getCalculatedScores(s.admissionNumber);

      return {
        admissionNumber: s.admissionNumber,
        classScore60: class60,
        examScore100: exam100,
        classScore50: class50,
        examScore50: exam50,
        total100: total100
      };
    });

    const existingIndex = submissions.findIndex(
      sub => sub.className === selectedClass && sub.subjectId === selectedSubject
    );

    const submissionObj: JhsSubmission = {
      className: selectedClass,
      subjectId: selectedSubject,
      teacherId: currentStaff.staffId,
      teacherName: currentStaff.name,
      submittedAt: new Date().toISOString(),
      scores: scoresList
    };

    let updated = [...submissions];
    if (existingIndex > -1) {
      updated[existingIndex] = submissionObj;
    } else {
      updated.push(submissionObj);
    }

    setSubmissions(updated);
    saveJhsSubmissions(updated);
    showToast('success', `Draft scores for ${selectedClass} - ${subjects.find(s => s.id === selectedSubject)?.name} saved successfully.`);
  };

  const handleSendToMainTeacher = () => {
    // Validate that all students have scores filled out before sending
    for (const s of classStudents) {
      const input = scoresInput[s.admissionNumber] || { classScore60: '', examScore100: '' };
      if (input.classScore60 === '' || input.examScore100 === '') {
        showToast('error', `Please fill out both Class and Exam scores for all students before submitting.`);
        return;
      }
    }
    // Show yellow confirmation overlay/button
    setShowConfirmSend(true);
  };

  const handleConfirmSendToMainTeacher = () => {
    const scoresList = classStudents.map(s => {
      const input = scoresInput[s.admissionNumber] || { classScore60: '', examScore100: '' };
      const class60 = parseFloat(input.classScore60) || 0;
      const exam100 = parseFloat(input.examScore100) || 0;
      const { class50, exam50, total100 } = getCalculatedScores(s.admissionNumber);

      return {
        admissionNumber: s.admissionNumber,
        classScore60: class60,
        examScore100: exam100,
        classScore50: class50,
        examScore50: exam50,
        total100: total100
      };
    });

    const submissionObj: JhsSubmission = {
      className: selectedClass,
      subjectId: selectedSubject,
      teacherId: currentStaff.staffId,
      teacherName: currentStaff.name,
      submittedAt: new Date().toISOString(),
      scores: scoresList
    };

    const updated = submissions.filter(
      sub => !(sub.className === selectedClass && sub.subjectId === selectedSubject)
    );
    updated.push(submissionObj);

    setSubmissions(updated);
    saveJhsSubmissions(updated);
    setShowConfirmSend(false);
    setViewStudentsClicked(false);
    showToast('success', `Scores officially submitted to the Main Class Teacher for Class ${selectedClass}!`);
  };

  // --- Main Class Teacher Operations ---
  const activeSubmissions = submissions.filter(sub => sub.className === selectedMainClass);

  // Check if all registered subjects have submissions for this main class
  const isAllSubjectsSubmitted = () => {
    if (subjects.length === 0) return false;
    return subjects.every(sub => 
      activeSubmissions.some(subm => subm.subjectId === sub.id)
    );
  };

  // Let Main Class Teacher view/edit any submission
  const handleOpenEditSubmission = (subm: JhsSubmission) => {
    setEditingSubmission(JSON.parse(JSON.stringify(subm)));
  };

  const handleSaveEditedSubmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubmission) return;

    // Save back to submissions
    const updated = submissions.map(sub => {
      if (sub.className === editingSubmission.className && sub.subjectId === editingSubmission.subjectId) {
        return editingSubmission;
      }
      return sub;
    });

    setSubmissions(updated);
    saveJhsSubmissions(updated);
    setEditingSubmission(null);
    showToast('success', 'Subject scores updated successfully!');
  };

  const handleEditScoreField = (admNum: string, field: 'classScore60' | 'examScore100', val: string) => {
    if (!editingSubmission) return;
    const numVal = parseFloat(val) || 0;

    const updatedScores = editingSubmission.scores.map(s => {
      if (s.admissionNumber === admNum) {
        const class60 = field === 'classScore60' ? numVal : s.classScore60;
        const exam100 = field === 'examScore100' ? numVal : s.examScore100;

        const class50 = parseFloat(((class60 * 50) / 60).toFixed(2));
        const exam50 = parseFloat(((exam100 * 50) / 100).toFixed(2));
        const total100 = parseFloat((class50 + exam50).toFixed(2));

        return {
          ...s,
          classScore60: class60,
          examScore100: exam100,
          classScore50: class50,
          examScore50: exam50,
          total100: total100
        };
      }
      return s;
    });

    setEditingSubmission({
      ...editingSubmission,
      scores: updatedScores
    });
  };

  // Open scores sheet directly to enter marks as Main Class Teacher for missing submissions
  const handleEnterMarksAsMainTeacher = (subjectId: string) => {
    const formatScores = mainClassStudents.map(s => ({
      admissionNumber: s.admissionNumber,
      classScore60: 0,
      examScore100: 0,
      classScore50: 0,
      examScore50: 0,
      total100: 0
    }));

    const emptySubmission: JhsSubmission = {
      className: selectedMainClass,
      subjectId: subjectId,
      teacherId: currentStaff.staffId,
      teacherName: `${currentStaff.name} (Main Teacher)`,
      submittedAt: new Date().toISOString(),
      scores: formatScores
    };

    setEditingSubmission(emptySubmission);
  };

  // Compile individual reports and compute standings/ranks
  const handleCombineResults = () => {
    if (mainClassStudents.length === 0) {
      showToast('error', 'No enrolled students in this JHS class room.');
      return;
    }

    const classResults: ReportCard[] = mainClassStudents.map(student => {
      const studentId = student.admissionNumber;

      // Collect scores for all registered subjects
      const subjectScoresList = subjects.map(subject => {
        const subSubmission = activeSubmissions.find(s => s.subjectId === subject.id);
        const scoreMatch = subSubmission?.scores.find(score => score.admissionNumber === studentId);

        return {
          subjectName: subject.name,
          classScore60: scoreMatch ? scoreMatch.classScore60 : 0,
          examScore100: scoreMatch ? scoreMatch.examScore100 : 0,
          classScore50: scoreMatch ? scoreMatch.classScore50 : 0,
          examScore50: scoreMatch ? scoreMatch.examScore50 : 0,
          total100: scoreMatch ? scoreMatch.total100 : 0,
          subjectPosition: 1 // Default, will recalculate
        };
      });

      const overallTotal = parseFloat(subjectScoresList.reduce((acc, curr) => acc + curr.total100, 0).toFixed(2));

      return {
        studentId: studentId,
        studentName: student.name,
        admissionNumber: student.admissionNumber,
        className: selectedMainClass,
        attendancePresent: attendance[studentId] ?? 0,
        interest: interests[studentId] || '',
        comment: comments[studentId] || '',
        overallTotal: overallTotal,
        overallPosition: 1, // Default, will recalculate
        totalStudentsInClass: mainClassStudents.length,
        subjectScores: subjectScoresList
      };
    });

    // Recalculate Class Standing Position Ranks (Descending order of overallTotal)
    classResults.sort((a, b) => b.overallTotal - a.overallTotal);
    const rankedResults = classResults.map((card, index) => ({
      ...card,
      overallPosition: index + 1
    }));

    // Recalculate Subject-specific Position Ranks
    subjects.forEach(subject => {
      const scoresForSubject = rankedResults.map(r => {
        const scoreObj = r.subjectScores.find(s => s.subjectName === subject.name);
        return {
          admNum: r.admissionNumber,
          total: scoreObj ? scoreObj.total100 : 0
        };
      });

      // Sort descending
      scoresForSubject.sort((a, b) => b.total - a.total);

      rankedResults.forEach(r => {
        const scoreObj = r.subjectScores.find(s => s.subjectName === subject.name);
        if (scoreObj) {
          const rankIndex = scoresForSubject.findIndex(x => x.admNum === r.admissionNumber);
          scoreObj.subjectPosition = rankIndex + 1;
        }
      });
    });

    setCalculatedCards(rankedResults);
    setHasCalculated(true);
    setIsCombining(true);
    showToast('success', `Class assessments combined! Please enter student interests, attendance and reviews below.`);
  };

  // Submit compiled cards to Admin for review
  const handlePublishResultsToAdmin = () => {
    // Save to published results collection
    const published = getPublishedResults();
    
    // Filter out old entry for this class
    const filtered = published.filter(p => p.className !== selectedMainClass);

    // Apply exact custom comments/attendance before saving
    const finalizedCards = calculatedCards.map(card => ({
      ...card,
      attendancePresent: attendance[card.studentId] ?? 0,
      interest: interests[card.studentId] || '',
      comment: comments[card.studentId] || ''
    }));

    const publication: PublishedResults = {
      className: selectedMainClass,
      reportCards: finalizedCards,
      isOnline: false // Offline initially, Admin reviews and publishes online
    };

    savePublishedResults([...filtered, publication]);
    showToast('success', `Report cards compiled and successfully sent to the Administrator for approval review!`);
    window.print();
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-4 md:p-6 space-y-6" id="jhs-staff-workspace">
      
      {/* FACULTY HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between bg-slate-900 text-white rounded-3xl p-6 shadow-xl border border-slate-800 gap-4 relative overflow-hidden">
        <div className="absolute top-0 left-0 bottom-0 w-[4px] bg-teal-500"></div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <img 
            src={schoolBranding.logoUrl} 
            alt={`${schoolBranding.name} Logo`} 
            className="w-14 h-14 object-contain rounded-xl bg-white p-1 shrink-0 shadow-md border border-slate-800"
            referrerPolicy="no-referrer"
          />
          <div>
            <div className="flex items-center gap-2 text-teal-400 font-extrabold text-xs tracking-widest uppercase">
              <UserCheck className="w-4 h-4 shrink-0 text-teal-400" /> {schoolBranding.name} · JHS Portal (B7 - B9)
            </div>
            <h2 className="font-display font-black text-2xl mt-1 tracking-tight">{currentStaff.name}</h2>
            <p className="text-slate-400 text-xs mt-1 flex flex-wrap items-center gap-2">
              <span>Faculty Member</span>
              <span className="text-slate-700">|</span>
              <span>Staff ID: <code className="bg-slate-950 px-1.5 py-0.5 rounded font-bold text-teal-300 font-mono text-[11px]">{currentStaff.staffId}</code></span>
              {currentStaff.isMainClassTeacher && (
                <>
                  <span className="text-slate-700">|</span>
                  <span className="inline-block bg-amber-400/20 text-amber-300 font-bold px-2 py-0.5 rounded-md text-[10px] border border-amber-400/30">
                    ★ Main Teacher: {currentStaff.mainClasses?.join(', ')}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button 
            onClick={onLogout}
            className="bg-slate-850 hover:bg-slate-800 text-slate-100 font-extrabold py-2.5 px-4 rounded-xl text-xs flex items-center gap-1.5 border border-slate-750 transition-all active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-700"
          >
            <LogOut className="w-3.5 h-3.5 text-teal-400" /> Logout Portal
          </button>
        </div>
      </div>

      {/* TOAST NOTIFICATION */}
      {notification && (
        <div className={`p-4 rounded-xl text-xs font-bold shadow-md border animate-fade-in flex items-center gap-2.5 ${
          notification.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-100' : 'bg-red-50 text-red-800 border-red-100'
        }`}>
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notification.msg}</span>
        </div>
      )}

      {/* ROLE SWITCHING TABS */}
      {currentStaff.isMainClassTeacher && (
        <div className="flex justify-center items-center gap-3 border-b border-slate-200 pb-4 overflow-x-auto whitespace-nowrap scrollbar-none">
          <button
            onClick={() => {
              setActiveTab('main_teacher');
              setIsCombining(false);
            }}
            className={`py-2.5 px-5 text-sm font-black transition-all rounded-full flex items-center gap-2 cursor-pointer border active:scale-95 ${
              activeTab === 'main_teacher' 
                ? 'bg-gradient-to-r from-emerald-600 to-emerald-700 text-white shadow-md shadow-emerald-500/15 border-transparent scale-105' 
                : 'border-slate-200 bg-white text-slate-500 hover:text-emerald-800 hover:bg-slate-50'
            }`}
          >
            <Award className="w-4 h-4 text-white" /> Main Class Teacher Workspace
          </button>
          <button
            onClick={() => {
              setActiveTab('subject_teacher');
              setIsCombining(false);
            }}
            className={`py-2.5 px-5 text-sm font-black transition-all rounded-full flex items-center gap-2 cursor-pointer border active:scale-95 ${
              activeTab === 'subject_teacher' 
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-md shadow-amber-500/15 border-transparent scale-105' 
                : 'border-slate-200 bg-white text-slate-500 hover:text-amber-800 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="w-4 h-4 text-white" /> Pure Subject Teacher Workspace
          </button>
        </div>
      )}

      {/* ---------------- SUBJECT TEACHER WORKSPACE ---------------- */}
      {activeTab === 'subject_teacher' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-4">
            <h3 className="font-display font-bold text-lg text-slate-950 flex items-center gap-2 border-b border-slate-100 pb-2">
              <BookOpen className="w-5 h-5 text-teal-500" /> Subject Grading Assessment Desk
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">1. Choose JHS Class Room</label>
                <select
                  value={selectedClass}
                  onChange={(e) => {
                    setSelectedClass(e.target.value);
                    setViewStudentsClicked(false);
                  }}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-teal-500 rounded-xl py-3 px-4 text-xs font-bold text-slate-800 outline-none transition-colors"
                >
                  <option value="">-- Choose Class --</option>
                  {currentStaff.assignedClasses?.map(cls => (
                    <option key={cls} value={cls}>{cls}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">2. Choose Subject Course</label>
                <select
                  value={selectedSubject}
                  onChange={(e) => {
                    setSelectedSubject(e.target.value);
                    setViewStudentsClicked(false);
                  }}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-teal-500 rounded-xl py-3 px-4 text-xs font-bold text-slate-800 outline-none transition-colors"
                >
                  <option value="">-- Choose Subject --</option>
                  {currentStaff.assignedSubjects?.map(sid => (
                    <option key={sid} value={sid}>
                      {subjects.find(sub => sub.id === sid)?.name || sid}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedClass && selectedSubject && !viewStudentsClicked && (
              <div className="pt-2 flex justify-center">
                <button
                  onClick={() => setViewStudentsClicked(true)}
                  className="bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 text-white font-extrabold text-xs py-3.5 px-8 rounded-xl transition-all shadow-md shadow-teal-500/10 hover:shadow-lg active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-400"
                >
                  View Class Student List
                </button>
              </div>
            )}
          </div>

          {/* Grading Spreadsheet Sheet */}
          {selectedClass && selectedSubject && viewStudentsClicked && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-md space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-100 pb-4 gap-3">
                <div>
                  <h4 className="font-display font-extrabold text-slate-900 text-base">
                    Spreadsheet Grade Sheet: Class {selectedClass} — {subjects.find(s => s.id === selectedSubject)?.name}
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">Enter direct scores. Converted values (50%) and total results compile in real-time.</p>
                </div>
                
                <div className="flex gap-2">
                  <button
                    onClick={handleSaveDraft}
                    className="bg-slate-150 hover:bg-slate-200 text-slate-800 font-extrabold py-2 px-4 rounded-xl text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-300"
                  >
                    <Save className="w-3.5 h-3.5 text-slate-600" /> Save Draft
                  </button>
                  <button
                    onClick={handleSendToMainTeacher}
                    className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold py-2 px-4 rounded-xl text-xs transition-all shadow-md shadow-emerald-500/10 inline-flex items-center gap-1.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-400"
                  >
                    <Send className="w-3.5 h-3.5 text-emerald-100" /> Send to Main Class Teacher
                  </button>
                </div>
              </div>

              {/* Confirm send dialog */}
              {showConfirmSend && (
                <div className="bg-amber-50 border border-amber-200 p-5 rounded-2xl space-y-3 animate-fade-in">
                  <div className="flex gap-2 text-amber-800">
                    <AlertTriangle className="w-5 h-5 shrink-0 animate-bounce" />
                    <div className="text-xs space-y-1">
                      <p className="font-bold">Are you absolutely ready to send results to the Main Class Teacher?</p>
                      <p className="text-slate-600">Once sent, the Main Class Teacher can review, edit, or combine this grading sheet into terminal reports.</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pl-7">
                    <button
                      onClick={handleConfirmSendToMainTeacher}
                      className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold py-2.5 px-5 rounded-xl text-xs transition-all shadow-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-400"
                    >
                      Confirm Submission
                    </button>
                    <button
                      onClick={() => setShowConfirmSend(false)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 px-3 py-2 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {classStudents.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-slate-100 rounded-2xl text-xs text-slate-400">
                  No students currently enrolled in class {selectedClass}.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse border border-slate-100 text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200/60 font-bold text-slate-600">
                        <th className="p-3">Admission ID</th>
                        <th className="p-3">Pupil Name</th>
                        <th className="p-3 text-center">Gender</th>
                        <th className="p-3 text-center bg-slate-100/50">Class Ass. (60)</th>
                        <th className="p-3 text-center bg-slate-100/50">Exam (100)</th>
                        <th className="p-3 text-center text-teal-700">Class Converted (50)</th>
                        <th className="p-3 text-center text-teal-700">Exam Converted (50)</th>
                        <th className="p-3 text-center font-extrabold text-slate-900 bg-teal-50">Total (100%)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {classStudents.map(student => {
                        const scoreData = scoresInput[student.admissionNumber] || { classScore60: '', examScore100: '' };
                        const { class50, exam50, total100 } = getCalculatedScores(student.admissionNumber);

                        return (
                          <tr key={student.admissionNumber} className="hover:bg-slate-50/40">
                            <td className="p-3 font-mono font-bold text-slate-600">{student.admissionNumber}</td>
                            <td className="p-3 font-semibold text-slate-900">{student.name}</td>
                            <td className="p-3 text-center text-slate-500">{student.gender}</td>
                            <td className="p-3 text-center bg-slate-50/40">
                              <input
                                type="number"
                                min="0"
                                max="60"
                                placeholder="0-60"
                                value={scoreData.classScore60}
                                onChange={(e) => handleScoreChange(student.admissionNumber, 'classScore60', e.target.value)}
                                className="w-16 bg-white border border-slate-200 text-center rounded-lg py-1 px-1 text-xs font-bold font-mono outline-none focus:border-teal-500"
                              />
                            </td>
                            <td className="p-3 text-center bg-slate-50/40">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                placeholder="0-100"
                                value={scoreData.examScore100}
                                onChange={(e) => handleScoreChange(student.admissionNumber, 'examScore100', e.target.value)}
                                className="w-20 bg-white border border-slate-200 text-center rounded-lg py-1 px-1 text-xs font-bold font-mono outline-none focus:border-teal-500"
                              />
                            </td>
                            <td className="p-3 text-center font-mono font-bold text-teal-700 bg-teal-50/10">
                              {classDataFilled(scoreData) ? class50 : '-'}
                            </td>
                            <td className="p-3 text-center font-mono font-bold text-teal-700 bg-teal-50/10">
                              {classDataFilled(scoreData) ? exam50 : '-'}
                            </td>
                            <td className="p-3 text-center font-mono font-black text-slate-950 bg-teal-50">
                              {classDataFilled(scoreData) ? `${total100}%` : '-'}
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

      {/* ---------------- MAIN CLASS TEACHER WORKSPACE ---------------- */}
      {activeTab === 'main_teacher' && (
        <div className="space-y-6">
          
          {/* Main class choice */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-3">
            <h3 className="font-display font-bold text-lg text-slate-950 flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" /> JHS Class Room Consolidation Desk
            </h3>
            <p className="text-xs text-slate-500 mt-1">Select your designated classroom to review curriculum submissions and combine report cards.</p>

            <div className="max-w-md">
              <select
                value={selectedMainClass}
                onChange={(e) => {
                  setSelectedMainClass(e.target.value);
                  setIsCombining(false);
                }}
                className="w-full bg-slate-50 border border-slate-200 focus:border-teal-500 rounded-xl py-3 px-4 text-xs font-bold text-slate-800 outline-none transition-colors"
              >
                <option value="">-- Select Main Class Room --</option>
                {currentStaff.mainClasses?.map(cls => (
                  <option key={cls} value={cls}>{cls}</option>
                ))}
              </select>
            </div>
          </div>

          {selectedMainClass && !isCombining && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Submission status board */}
              <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="font-display font-bold text-base text-slate-900">Curriculum Subjects Status Checklist</h4>
                  <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded-full uppercase">
                    Class Room {selectedMainClass}
                  </span>
                </div>

                <div className="space-y-3">
                  {subjects.map(sub => {
                    const subm = activeSubmissions.find(s => s.subjectId === sub.id);
                    return (
                      <div key={sub.id} className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <span className="text-xs font-bold text-slate-800 block">{sub.name}</span>
                          {subm ? (
                            <span className="text-[10px] text-slate-500 font-medium block">
                              Submitted by <b>{subm.teacherName}</b>
                            </span>
                          ) : (
                            <span className="text-[10px] text-red-500 font-bold block">
                              ★ Action Required (Pending)
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {subm ? (
                            <>
                              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100 flex items-center gap-1">
                                <Check className="w-3 h-3" /> Submitted
                              </span>
                              <button
                                onClick={() => handleOpenEditSubmission(subm)}
                                className="text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-2xs"
                              >
                                View / Correct
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-100">
                                Pending
                              </span>
                              <button
                                onClick={() => handleEnterMarksAsMainTeacher(sub.id)}
                                className="text-xs font-black text-teal-700 bg-teal-50 hover:bg-teal-100 px-3 py-1.5 rounded-lg"
                              >
                                Enter Scores Myself
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Board */}
              <div className="bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 shadow-md space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <h4 className="font-display font-black text-lg text-white tracking-tight">Combine Terminal Cards</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Once all subjects in the school curriculum have completed assessments, you can combine class data to calculate overall rankings, positions, averages, and publish student assessment sheets.
                  </p>
                  
                  <div className="pt-2">
                    <div className="flex items-center justify-between text-xs text-slate-400 font-medium py-1.5 border-b border-slate-800">
                      <span>Curriculum Subjects:</span>
                      <span className="font-bold text-white">{subjects.length}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-400 font-medium py-1.5 border-b border-slate-800">
                      <span>Submitted Progress:</span>
                      <span className={`font-bold ${isAllSubjectsSubmitted() ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {activeSubmissions.length} / {subjects.length} Subjects
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-400 font-medium py-1.5">
                      <span>Status:</span>
                      {isAllSubjectsSubmitted() ? (
                        <span className="text-emerald-400 font-black">READY TO CONSOLIDATE</span>
                      ) : (
                        <span className="text-amber-400 font-semibold">WAITING FOR TEACHERS</span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleCombineResults}
                  disabled={!isAllSubjectsSubmitted()}
                  className={`w-full py-4.5 rounded-xl text-xs font-black tracking-wider text-center transition-all ${
                    isAllSubjectsSubmitted()
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg cursor-pointer active:scale-95'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-800'
                  }`}
                >
                  Combine Results
                </button>
              </div>

            </div>
          )}

          {/* EDIT SUBMISSION OVERLAY MODAL */}
          {editingSubmission && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
              <div className="bg-white rounded-3xl max-w-4xl w-full p-6 md:p-8 border border-slate-200 shadow-2xl space-y-6 text-left relative max-h-[85vh] overflow-y-auto">
                <div className="flex justify-between items-start border-b border-slate-100 pb-4">
                  <div>
                    <span className="text-[10px] font-bold text-teal-600 bg-teal-50 px-2 py-0.5 rounded uppercase">Class {editingSubmission.className}</span>
                    <h3 className="font-display font-black text-xl text-slate-900 tracking-tight mt-1">
                      Direct Score Correction: {subjects.find(s => s.id === editingSubmission.subjectId)?.name}
                    </h3>
                  </div>
                  <button 
                    onClick={() => setEditingSubmission(null)}
                    className="text-slate-400 hover:text-slate-600 transition-colors font-bold text-xs"
                  >
                    Close
                  </button>
                </div>

                <form onSubmit={handleSaveEditedSubmission} className="space-y-6">
                  <div className="overflow-x-auto border border-slate-100 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 font-bold border-b border-slate-100 text-slate-600">
                          <th className="p-3">Admission ID</th>
                          <th className="p-3">Pupil Name</th>
                          <th className="p-3 text-center bg-slate-100/30">Class score (60)</th>
                          <th className="p-3 text-center bg-slate-100/30">Exam score (100)</th>
                          <th className="p-3 text-center text-teal-700">Class Converted (50)</th>
                          <th className="p-3 text-center text-teal-700">Exam Converted (50)</th>
                          <th className="p-3 text-center font-extrabold text-slate-900 bg-teal-50">Total (100%)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {editingSubmission.scores.map(s => (
                          <tr key={s.admissionNumber} className="hover:bg-slate-50/20">
                            <td className="p-3 font-mono font-bold text-slate-500">{s.admissionNumber}</td>
                            <td className="p-3 font-semibold text-slate-900">{
                              students.find(p => p.admissionNumber === s.admissionNumber)?.name || s.admissionNumber
                            }</td>
                            <td className="p-3 text-center">
                              <input 
                                type="number" 
                                min="0" 
                                max="60"
                                value={s.classScore60}
                                onChange={(e) => handleEditScoreField(s.admissionNumber, 'classScore60', e.target.value)}
                                className="w-16 bg-slate-50 border border-slate-200 rounded-lg py-1 px-1.5 text-center text-xs font-bold font-mono outline-none focus:border-teal-500 focus:bg-white"
                              />
                            </td>
                            <td className="p-3 text-center">
                              <input 
                                type="number" 
                                min="0" 
                                max="100"
                                value={s.examScore100}
                                onChange={(e) => handleEditScoreField(s.admissionNumber, 'examScore100', e.target.value)}
                                className="w-20 bg-slate-50 border border-slate-200 rounded-lg py-1 px-1.5 text-center text-xs font-bold font-mono outline-none focus:border-teal-500 focus:bg-white"
                              />
                            </td>
                            <td className="p-3 text-center font-mono font-bold text-teal-700 bg-teal-50/10">{s.classScore50}</td>
                            <td className="p-3 text-center font-mono font-bold text-teal-700 bg-teal-50/10">{s.examScore50}</td>
                            <td className="p-3 text-center font-mono font-black text-slate-950 bg-teal-50">{s.total100}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setEditingSubmission(null)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 px-5 rounded-xl text-xs transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="bg-teal-600 hover:bg-teal-700 text-white font-bold py-2.5 px-5 rounded-xl text-xs transition-colors shadow-md"
                    >
                      Save Changes
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* COMBINED / ASSESSMENT REVIEW PANEL */}
          {selectedMainClass && isCombining && (
            <div className="space-y-6">
              
              <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-100 pb-3 gap-3">
                  <div>
                    <h3 className="font-display font-black text-lg text-slate-950">
                      Step 2: Submit Terminal Assessments — Class {selectedMainClass}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">Record attendance, student interests, and class teacher reviews to finalize report cards.</p>
                  </div>

                  <button
                    onClick={handlePublishResultsToAdmin}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-black py-3 px-6 rounded-xl text-xs transition-colors shadow-lg flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4" /> Publish and Print PDF
                  </button>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl max-w-sm">
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Total School Days in Term</label>
                  <input 
                    type="number"
                    value={totalSchoolDays}
                    onChange={(e) => setTotalSchoolDays(parseInt(e.target.value) || 0)}
                    className="w-full bg-white border border-slate-200 rounded-lg py-2 px-3 text-xs font-bold font-mono outline-none"
                  />
                </div>

                <div className="overflow-x-auto border border-slate-100 rounded-xl mt-4">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 font-bold border-b border-slate-100 text-slate-600">
                        <th className="p-3">Pupil Name</th>
                        <th className="p-3 text-center">Class Total</th>
                        <th className="p-3 text-center">Class Rank</th>
                        <th className="p-3">Attendance (Days Present)</th>
                        <th className="p-3">Student Interest / Hobby</th>
                        <th className="p-3">Class Teacher Review / Comments</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {calculatedCards.map(card => (
                        <tr key={card.studentId} className="hover:bg-slate-50/20">
                          <td className="p-3 font-semibold text-slate-900">{card.studentName}</td>
                          <td className="p-3 text-center font-mono font-bold text-slate-700">{card.overallTotal}</td>
                          <td className="p-3 text-center font-bold text-amber-700">#{card.overallPosition}</td>
                          <td className="p-3">
                            <input 
                              type="number"
                              min="0"
                              max={totalSchoolDays > 0 ? totalSchoolDays : undefined}
                              placeholder="Days"
                              value={attendance[card.studentId] ?? ''}
                              onChange={(e) => setAttendance(prev => ({
                                ...prev,
                                [card.studentId]: e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0)
                              }))}
                              className="w-24 bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-2 text-center text-xs font-bold font-mono outline-none"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="text"
                              placeholder="Enter student interest..."
                              value={interests[card.studentId] || ''}
                              onChange={(e) => setInterests(prev => ({
                                ...prev,
                                [card.studentId]: e.target.value
                              }))}
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-3 text-xs outline-none"
                            />
                          </td>
                          <td className="p-3">
                            <input 
                              type="text"
                              placeholder="Enter teacher review comment..."
                              value={comments[card.studentId] || ''}
                              onChange={(e) => setComments(prev => ({
                                ...prev,
                                [card.studentId]: e.target.value
                              }))}
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-3 text-xs outline-none"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* PDF REPORT CARD RENDER VIEW */}
              <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200/60 shadow-md print:border-0 print:p-0 print:shadow-none space-y-8">
                <h3 className="font-display font-bold text-lg text-slate-900 border-b border-slate-100 pb-2 print:hidden">
                  Assessments Terminal Assessment Sheet Preview
                </h3>

                {calculatedCards.map(card => {
                  const presentDays = attendance[card.studentId] ?? 0;
                  const pupilInterest = interests[card.studentId] || '—';
                  const pupilComment = comments[card.studentId] || '—';

                  return (
                    <div key={card.studentId} className="border-4 border-double border-slate-900 p-6 md:p-8 rounded-3xl space-y-6 bg-white max-w-3xl mx-auto break-after-page page-break-after-always">
                      
                      {/* Header */}
                      <div className="text-center space-y-3 border-b-2 border-slate-900 pb-4 flex flex-col items-center">
                        <img 
                          src={schoolBranding.logoUrl} 
                          alt={`${schoolBranding.name} Logo`} 
                          className="w-20 h-20 object-contain print:w-16 print:h-16"
                          referrerPolicy="no-referrer"
                        />
                        <div>
                          <h2 className="font-display font-black text-2xl tracking-tight text-slate-900 uppercase">{schoolBranding.name}</h2>
                          <p className="text-xs font-semibold uppercase text-slate-700 tracking-wider">{schoolBranding.location} · Terminal Student Assessment Report Card</p>
                          <p className="text-[10px] text-slate-400 font-mono font-bold">Academic Year: {getAcademicYear() || 'Not Set'} | Term: {getAcademicTerm() || 'Not Set'}</p>
                        </div>
                      </div>

                      {/* Metadata details */}
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 gap-x-6 text-xs text-slate-700">
                        <div>
                          <p className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Student Full Name</p>
                          <p className="font-extrabold text-slate-900 text-sm mt-0.5">{card.studentName}</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Admission Number</p>
                          <p className="font-bold font-mono text-slate-900 text-sm mt-0.5">{card.admissionNumber}</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Class Room</p>
                          <p className="font-extrabold text-slate-900 text-sm mt-0.5">{card.className}</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Class Attendance</p>
                          <p className="font-bold text-slate-950 text-xs mt-0.5">{presentDays} / {totalSchoolDays} days present</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Class Standing Rank</p>
                          <p className="font-extrabold text-amber-700 text-xs mt-0.5">Position #{card.overallPosition} / {card.totalStudentsInClass}</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Student Interest Hobby</p>
                          <p className="font-semibold text-slate-800 text-xs mt-0.5">{pupilInterest}</p>
                        </div>
                      </div>

                      {/* Scores Assessment Table */}
                      <div className="overflow-x-visible relative z-10 w-full mt-3">
                        <table className="w-full text-left border-collapse border border-slate-900 text-[10px] sm:text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-900">
                              <th className="p-1 sm:p-2 border-r border-slate-900 font-bold">
                                <span className="hidden sm:inline">Subject Course</span>
                                <span className="inline sm:hidden">Subject</span>
                              </th>
                              <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">
                                <span className="hidden sm:inline">Class Assessment (60%)</span>
                                <span className="inline sm:hidden">Class (60)</span>
                              </th>
                              <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">
                                <span className="hidden sm:inline">Terminal Exam (100%)</span>
                                <span className="inline sm:hidden">Exam (100)</span>
                              </th>
                              <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">
                                <span className="hidden sm:inline">Class Scaled (50%)</span>
                                <span className="inline sm:hidden">Class (50)</span>
                              </th>
                              <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">
                                <span className="hidden sm:inline">Exam Scaled (50%)</span>
                                <span className="inline sm:hidden">Exam (50)</span>
                              </th>
                              <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Total (100%)</th>
                              <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Grade</th>
                              <th className="p-1 sm:p-2 text-center font-bold">Position</th>
                            </tr>
                          </thead>
                          <tbody>
                            {card.subjectScores.map((score, index) => {
                              const gradeInfo = calculateGradeForScore(card.className, score.total100);
                              return (
                                <tr key={index} className="border-b border-slate-900 hover:bg-slate-50/20">
                                  <td className="p-1 sm:p-2 border-r border-slate-900 font-bold text-slate-900">{score.subjectName}</td>
                                  <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono text-slate-700">{score.classScore60}</td>
                                  <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono text-slate-700">{score.examScore100}</td>
                                  <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold text-slate-800">{score.classScore50}</td>
                                  <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold text-slate-800">{score.examScore50}</td>
                                  <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold text-slate-700">{score.total100}%</td>
                                  <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold text-slate-950 bg-slate-50">
                                    {gradeInfo.grade} <span className="text-[8px] sm:text-[10px] text-slate-500 font-medium font-sans block sm:inline">({gradeInfo.remark})</span>
                                  </td>
                                  <td className="p-1 sm:p-2 text-center font-bold text-amber-700">{getOrdinalSuffix(score.subjectPosition)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Teacher Remarks */}
                      <div className="p-4 bg-slate-50 border border-slate-900 rounded-xl space-y-1">
                        <p className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Class Teacher Review Comments</p>
                        <p className="text-xs italic text-slate-800 font-medium">"{pupilComment}"</p>
                      </div>

                      {/* Signatures */}
                      <div className="grid grid-cols-2 pt-6 gap-6 text-center text-xs">
                        <div className="border-t border-dashed border-slate-900 pt-3">
                          <p className="font-bold text-slate-900">{currentStaff.name}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5 font-semibold">Class Teacher Signature</p>
                        </div>
                        <div className="border-t border-dashed border-slate-900 pt-3">
                          <p className="font-bold text-slate-900">{getHeadteacherName() || 'Headteacher'}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5 font-semibold">Headmaster Seal / Signature</p>
                        </div>
                      </div>

                    </div>
                  );
                })}
              </div>

            </div>
          )}

        </div>
      )}

    </div>
  );
}

// Utility checker
function classDataFilled(data: { classScore60: string; examScore100: string }) {
  return data.classScore60 !== '' && data.examScore100 !== '';
}
