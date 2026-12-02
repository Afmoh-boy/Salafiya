import React, { useState, useEffect, useRef } from 'react';
import { Check, 
  ChevronRight, 
  Users, 
  UserCheck, 
  MessageSquare, 
  Award, 
  ArrowRight,
  AlertCircle,
  RotateCcw,
  Lock,
  Save,
  CheckCircle2
} from 'lucide-react';
import { Staff, Student, Subject, ScoreRecord, AttendanceRecord, InterestRecord, CommentRecord, ReportCard, PublishedResults, getOrdinalSuffix } from '../types';
import { 
  getStudents, 
  getSubjects, 
  getScoreRecords, saveScoreRecords,
  getAttendanceRecords, saveAttendanceRecords,
  getInterestRecords, saveInterestRecords,
  getCommentRecords, saveCommentRecords,
  getPublishedResults, savePublishedResults,
  calculateGradeForScore,
  getCompletedCA, saveCompletedCA,
  getCompletedExam, saveCompletedExam,
  getSubjectsForClass,
  getStaffPortalDraft,
  saveStaffPortalDraft,
  getActiveSchoolBranding,
  getHeadteacherName,
  getAcademicYear,
  getAcademicTerm
} from '../lib/storage';

interface StaffPortalProps {
  currentStaff: Staff;
  onLogout: () => void;
}

const INTERESTS_LIST = [
  "Quran Memorization & Tajweed Recitation",
  "Scientific Enquiry & Experimentation",
  "Public Speaking & Creative Debating",
  "Mathematics & Analytical Logic",
  "Arabic Script Writing & Calligraphy",
  "Football & Team Athletic Leadership",
  "Visual Arts & Creative Designing",
  "Charitable Projects & Peer Support",
  "Agricultural Science & Gardening",
  "Reading, Creative Writing & Literature",
  "Information Technology & Computer Coding",
  "Islamic History & Civilization Studies",
  "Environmental Science & Climate Action",
  "Creative Drama & Performing Arts",
  "Peer Mentorship & Classroom Management"
];

const COMMENTS_LIST = [
  "An exceptional student of stellar performance and high moral character.",
  "Shows brilliant academic focus. Consistent high grader in all subjects.",
  "Extremely disciplined, cooperative, and attentive during school sessions.",
  "A promising talent. Hardworking and active in daily classroom dialogue.",
  "Satisfactory progress. Keep striving for higher grades next term.",
  "Exhibits great leadership traits. A respectful and proactive pupil.",
  "Shows great growth, especially in religious studies and literary fields.",
  "Very diligent student. With more focus, even greater heights can be achieved.",
  "Capable of excellent grades. Needs to review class materials more often.",
  "A polite and energetic child who takes positive directions gracefully.",
  "Very attentive and neat in all written assignments. Keep up the good work.",
  "Outstanding character and respect shown to both staff and peers alike.",
  "Active and enthusiastic participant. Shows a wonderful eager attitude to learn.",
  "Demonstrates brilliant critical problem-solving skills and intellectual curiosity.",
  "With consistent revision and attendance, greater performance is within reach."
];

export default function StaffPortal({ currentStaff, onLogout }: StaffPortalProps) {
  const schoolBranding = getActiveSchoolBranding();
  const [classStudents, setClassStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  
  // Persistent workflow step: 1 to 7
  // Step 1: View Students
  // Step 2: Enter Scores
  // Step 3: Attendance
  // Step 4: Interests
  // Step 5: Statistics & Conversion
  // Step 6: Teacher Comments
  // Step 7: Report Cards Generation & Publish
  const [workflowStep, setWorkflowStep] = useState<number>(1);
  const [viewStudentsClicked, setViewStudentsClicked] = useState(false);
  const [step1Confirmed, setStep1Confirmed] = useState(false);
  
  // Scoring storage
  const [scores, setScores] = useState<Record<string, Record<string, { classScore: string; examScore: string }>>>({});
  const [scoresSubmitted, setScoresSubmitted] = useState(false);
  const [completedCA, setCompletedCA] = useState<string[]>([]);
  const [completedExam, setCompletedExam] = useState<string[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  
  // Attendance storage
  const [attendance, setAttendance] = useState<Record<string, number>>({});
  const [currentAttendanceIndex, setCurrentAttendanceIndex] = useState<number>(0);
  const [attendanceDaysInput, setAttendanceDaysInput] = useState<string>('');
  const [attendanceFinishedShowPopup, setAttendanceFinishedShowPopup] = useState<boolean>(false);
  const [interestButtonShown, setInterestButtonShown] = useState<boolean>(false);
  
  // Interest storage
  const [interests, setInterests] = useState<Record<string, string>>({});
  const [currentInterestIndex, setCurrentInterestIndex] = useState<number>(0);
  const [interestsFinished, setInterestsFinished] = useState<boolean>(false);
 
  // Statistics calculation storage
  const [calculatedCards, setCalculatedCards] = useState<ReportCard[]>([]);
  const [satisfiedClicked, setSatisfiedClicked] = useState<boolean>(false);
  const [showCommentsPopup, setShowCommentsPopup] = useState<boolean>(false);

  // Comment storage
  const [comments, setComments] = useState<Record<string, string>>({});
  const [currentCommentIndex, setCurrentCommentIndex] = useState<number>(0);
  const [customCommentInput, setCustomCommentInput] = useState<string>('');

  useEffect(() => {
    if (calculatedCards[currentCommentIndex]) {
      const studentId = calculatedCards[currentCommentIndex].studentId;
      setCustomCommentInput(comments[studentId] || '');
    }
  }, [currentCommentIndex, calculatedCards, comments]);

  // Status message
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);

  const [draftLoaded, setDraftLoaded] = useState(false);

  // Persistence logic for staff working states from Supabase
  useEffect(() => {
    if (!currentStaff?.staffId) return;
    const loadDraft = async () => {
      const draft = await getStaffPortalDraft(currentStaff.staffId);
      if (draft && Object.keys(draft).length > 0) {
        if (draft.workflowStep !== undefined) setWorkflowStep(draft.workflowStep);
        if (draft.viewStudentsClicked !== undefined) setViewStudentsClicked(draft.viewStudentsClicked);
        if (draft.step1Confirmed !== undefined) setStep1Confirmed(draft.step1Confirmed);
        if (draft.selectedSubjectId !== undefined) setSelectedSubjectId(draft.selectedSubjectId);
        if (draft.currentAttendanceIndex !== undefined) setCurrentAttendanceIndex(draft.currentAttendanceIndex);
        if (draft.attendanceDaysInput !== undefined) setAttendanceDaysInput(draft.attendanceDaysInput);
        if (draft.attendanceFinishedShowPopup !== undefined) setAttendanceFinishedShowPopup(draft.attendanceFinishedShowPopup);
        if (draft.interestButtonShown !== undefined) setInterestButtonShown(draft.interestButtonShown);
        if (draft.currentInterestIndex !== undefined) setCurrentInterestIndex(draft.currentInterestIndex);
        if (draft.interestsFinished !== undefined) setInterestsFinished(draft.interestsFinished);
        if (draft.satisfiedClicked !== undefined) setSatisfiedClicked(draft.satisfiedClicked);
        if (draft.showCommentsPopup !== undefined) setShowCommentsPopup(draft.showCommentsPopup);
        if (draft.currentCommentIndex !== undefined) setCurrentCommentIndex(draft.currentCommentIndex);
        if (draft.scores !== undefined) setScores(draft.scores);
      }
      setDraftLoaded(true);
    };
    loadDraft();
  }, [currentStaff?.staffId]);

  // Debounced auto-save draft state to Supabase
  useEffect(() => {
    if (!currentStaff?.staffId || !draftLoaded) return;
    const draftData = {
      workflowStep,
      viewStudentsClicked,
      step1Confirmed,
      selectedSubjectId,
      currentAttendanceIndex,
      attendanceDaysInput,
      attendanceFinishedShowPopup,
      interestButtonShown,
      currentInterestIndex,
      interestsFinished,
      satisfiedClicked,
      showCommentsPopup,
      currentCommentIndex,
      scores
    };
    const timer = setTimeout(() => {
      saveStaffPortalDraft(currentStaff.staffId, draftData);
    }, 1000);
    return () => clearTimeout(timer);
  }, [
    currentStaff?.staffId,
    draftLoaded,
    workflowStep,
    viewStudentsClicked,
    step1Confirmed,
    selectedSubjectId,
    currentAttendanceIndex,
    attendanceDaysInput,
    attendanceFinishedShowPopup,
    interestButtonShown,
    currentInterestIndex,
    interestsFinished,
    satisfiedClicked,
    showCommentsPopup,
    currentCommentIndex,
    scores
  ]);

  const loadClassDataRef = useRef(loadClassData);
  useEffect(() => {
    loadClassDataRef.current = loadClassData;
  });

  useEffect(() => {
    const handleUpdate = () => {
      loadClassDataRef.current();
    };
    loadClassDataRef.current();
    window.addEventListener('sms_data_updated', handleUpdate);
    return () => window.removeEventListener('sms_data_updated', handleUpdate);
  }, [currentStaff]);

  function loadClassData() {
    // Get all students enrolled by admin
    const allStudents = getStudents();
    // Filter to the staff member's assigned class
    const filtered = allStudents.filter(s => s.className === currentStaff.className);
    
    // Sort students: Boys first, Girls second, alphabetically within each group
    const boys = filtered.filter(s => s.gender === 'Male').sort((a, b) => a.name.localeCompare(b.name));
    const girls = filtered.filter(s => s.gender === 'Female').sort((a, b) => a.name.localeCompare(b.name));
    const sorted = [...boys, ...girls];
    
    setClassStudents(sorted);

    // Get subjects
    const allSubjects = getSubjects();
    const classSubjects = getSubjectsForClass(allSubjects, currentStaff.className);
    setSubjects(classSubjects);

    // Load existing scores from localStorage
    const savedScores = getScoreRecords();
    const formattedScores: Record<string, Record<string, { classScore: string; examScore: string }>> = {};
    
    const draftStr = localStorage.getItem(`sms_staff_draft_scores_${currentStaff.staffId}`);
    let draftScores: any = {};
    if (draftStr) {
      try {
        draftScores = JSON.parse(draftStr);
      } catch (e) {}
    }

    sorted.forEach(stud => {
      formattedScores[stud.admissionNumber] = {};
      classSubjects.forEach(sub => {
        const record = savedScores.find(r => r.studentId === stud.admissionNumber && r.subjectId === sub.id);
        const currentDraftSource = draftLoaded ? scores : draftScores;
        const draftEntry = currentDraftSource[stud.admissionNumber]?.[sub.id];
        formattedScores[stud.admissionNumber][sub.id] = {
          classScore: draftEntry?.classScore !== undefined ? draftEntry.classScore : (record ? record.classScore.toString() : ''),
          examScore: draftEntry?.examScore !== undefined ? draftEntry.examScore : (record ? record.examScore.toString() : '')
        };
      });
    });
    setScores(formattedScores);

    // Load or auto-detect completed CA subjects
    let initialCA = getCompletedCA(currentStaff.className, currentStaff.staffId);
    if (initialCA.length === 0) {
      classSubjects.forEach(sub => {
        const isComplete = sorted.length > 0 && sorted.every(stud => {
          const entry = formattedScores[stud.admissionNumber]?.[sub.id];
          return entry && entry.classScore !== '';
        });
        if (isComplete) {
          initialCA.push(sub.id);
        }
      });
      if (initialCA.length > 0) {
        saveCompletedCA(currentStaff.className, currentStaff.staffId, initialCA);
      }
    }
    // Filter completedCA to only active class subjects
    initialCA = initialCA.filter(id => classSubjects.some(sub => sub.id === id));
    setCompletedCA(initialCA);

    // Load or auto-detect completed Exam subjects
    let initialExam = getCompletedExam(currentStaff.className, currentStaff.staffId);
    if (initialExam.length === 0) {
      classSubjects.forEach(sub => {
        const isComplete = sorted.length > 0 && sorted.every(stud => {
          const entry = formattedScores[stud.admissionNumber]?.[sub.id];
          return entry && entry.examScore !== '';
        });
        if (isComplete) {
          initialExam.push(sub.id);
        }
      });
      if (initialExam.length > 0) {
        saveCompletedExam(currentStaff.className, currentStaff.staffId, initialExam);
      }
    }
    // Filter completedExam to only active class subjects
    initialExam = initialExam.filter(id => classSubjects.some(sub => sub.id === id));
    setCompletedExam(initialExam);

    // Determine initial selected subject for editing
    if (classSubjects.length > 0) {
      const nextCASub = classSubjects.find(sub => !initialCA.includes(sub.id));
      if (nextCASub) {
        setSelectedSubjectId(nextCASub.id);
      } else {
        const nextExamSub = classSubjects.find(sub => !initialExam.includes(sub.id));
        if (nextExamSub) {
          setSelectedSubjectId(nextExamSub.id);
        } else {
          setSelectedSubjectId(classSubjects[0].id);
        }
      }
    }

    if (classSubjects.length > 0 && initialCA.length === classSubjects.length && initialExam.length === classSubjects.length) {
      setScoresSubmitted(true);
    } else {
      setScoresSubmitted(false);
    }

    // Load existing attendance
    const savedAttendance = getAttendanceRecords();
    const formattedAttendance: Record<string, number> = {};
    savedAttendance.forEach(a => {
      formattedAttendance[a.studentId] = a.daysPresent;
    });
    setAttendance(formattedAttendance);

    // Load existing interests
    const savedInterests = getInterestRecords();
    const formattedInterests: Record<string, string> = {};
    savedInterests.forEach(i => {
      formattedInterests[i.studentId] = i.interest;
    });
    setInterests(formattedInterests);

    // Load existing comments
    const savedComments = getCommentRecords();
    const formattedComments: Record<string, string> = {};
    savedComments.forEach(c => {
      formattedComments[c.studentId] = c.comment;
    });
    setComments(formattedComments);
  };

  const showTemporaryMessage = (msg: string) => {
    setErrorMsg(null);
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const showErrorMessage = (msg: string) => {
    setSuccessMsg(null);
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(null), 5000);
  };

  // Step 1: Confirmed Student list
  const handleStep1Confirm = () => {
    setStep1Confirmed(true);
    showTemporaryMessage("Roster confirmed! Please click 'Enter Scores' to begin grading.");
  };

  // Safe merging database helpers to prevent overwriting other classrooms' records
  const saveScoresSafely = (newScores: ScoreRecord[], subjectIdFilter?: string) => {
    const existingRecords = getScoreRecords();
    const currentStudentIds = new Set(classStudents.map(s => s.admissionNumber));
    
    const preservedRecords = existingRecords.filter(record => {
      const isOurStudent = currentStudentIds.has(record.studentId);
      if (isOurStudent) {
        if (subjectIdFilter) {
          return record.subjectId !== subjectIdFilter;
        }
        return false;
      }
      return true;
    });
    
    const finalRecords = [...preservedRecords, ...newScores];
    saveScoreRecords(finalRecords);
  };

  const saveAttendanceSafely = (newAttendance: AttendanceRecord[]) => {
    const existing = getAttendanceRecords();
    const currentStudentIds = new Set(classStudents.map(s => s.admissionNumber));
    const preserved = existing.filter(r => !currentStudentIds.has(r.studentId));
    saveAttendanceRecords([...preserved, ...newAttendance]);
  };

  const saveInterestsSafely = (newInterests: InterestRecord[]) => {
    const existing = getInterestRecords();
    const currentStudentIds = new Set(classStudents.map(s => s.admissionNumber));
    const preserved = existing.filter(r => !currentStudentIds.has(r.studentId));
    saveInterestRecords([...preserved, ...newInterests]);
  };

  const saveCommentsSafely = (newComments: CommentRecord[]) => {
    const existing = getCommentRecords();
    const currentStudentIds = new Set(classStudents.map(s => s.admissionNumber));
    const preserved = existing.filter(r => !currentStudentIds.has(r.studentId));
    saveCommentRecords([...preserved, ...newComments]);
  };

  // Step 2: Save entered scores
  const handleScoreChange = (studentId: string, subjectId: string, type: 'classScore' | 'examScore', value: string) => {
    setScores(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [subjectId]: {
          ...prev[studentId]?.[subjectId] || { classScore: '', examScore: '' },
          [type]: value
        }
      }
    }));
  };

  const handleSaveSubjectCADraft = (subjectId: string) => {
    const updatedRecords: ScoreRecord[] = [];
    classStudents.forEach(stud => {
      const entry = scores[stud.admissionNumber]?.[subjectId];
      const classScoreRaw = entry?.classScore || '';
      const examScoreRaw = entry?.examScore || '';
      
      updatedRecords.push({
        studentId: stud.admissionNumber,
        subjectId: subjectId,
        classScore: classScoreRaw !== '' ? parseFloat(classScoreRaw) : 0,
        examScore: examScoreRaw !== '' ? parseFloat(examScoreRaw) : 0
      });
    });
    
    saveScoresSafely(updatedRecords, subjectId);
    showTemporaryMessage(`Continuous Assessment progress saved for ${subjects.find(s => s.id === subjectId)?.name || 'subject'}!`);
  };

  const handleLockSubjectCA = (subjectId: string) => {
    let hasError = false;
    const updatedRecords: ScoreRecord[] = [];
    const subjectName = subjects.find(s => s.id === subjectId)?.name || 'Subject';

    for (const stud of classStudents) {
      const entry = scores[stud.admissionNumber]?.[subjectId];
      const classScoreRaw = entry?.classScore || '';
      const examScoreRaw = entry?.examScore || '';
      const classVal = parseFloat(classScoreRaw);

      if (classScoreRaw === '' || isNaN(classVal) || classVal < 0 || classVal > 60) {
        showErrorMessage(`Class Assessment score for ${stud.name} in ${subjectName} must be a number between 0 and 60.`);
        hasError = true;
        break;
      }

      updatedRecords.push({
        studentId: stud.admissionNumber,
        subjectId: subjectId,
        classScore: classVal,
        examScore: examScoreRaw !== '' ? parseFloat(examScoreRaw) : 0
      });
    }

    if (hasError) return;

    saveScoresSafely(updatedRecords, subjectId);
    
    const newCompleted = [...completedCA];
    if (!newCompleted.includes(subjectId)) {
      newCompleted.push(subjectId);
    }
    setCompletedCA(newCompleted);
    saveCompletedCA(currentStaff.className, currentStaff.staffId, newCompleted);
    
    showTemporaryMessage(`Continuous Assessment completed & locked for ${subjectName}!`);

    // Auto select next subject
    const nextSub = subjects.find(s => !newCompleted.includes(s.id));
    if (nextSub) {
      setSelectedSubjectId(nextSub.id);
    } else {
      if (subjects.length > 0) {
        setSelectedSubjectId(subjects[0].id);
      }
      showTemporaryMessage(`All Continuous Assessments completed! Proceeding to Phase 2: Examination Score Entry.`);
    }
  };

  const handleSaveSubjectExamDraft = (subjectId: string) => {
    const updatedRecords: ScoreRecord[] = [];
    classStudents.forEach(stud => {
      const entry = scores[stud.admissionNumber]?.[subjectId];
      const classScoreRaw = entry?.classScore || '';
      const examScoreRaw = entry?.examScore || '';
      
      updatedRecords.push({
        studentId: stud.admissionNumber,
        subjectId: subjectId,
        classScore: classScoreRaw !== '' ? parseFloat(classScoreRaw) : 0,
        examScore: examScoreRaw !== '' ? parseFloat(examScoreRaw) : 0
      });
    });
    
    saveScoresSafely(updatedRecords, subjectId);
    showTemporaryMessage(`Examination progress saved for ${subjects.find(s => s.id === subjectId)?.name || 'subject'}!`);
  };

  const handleLockSubjectExam = (subjectId: string) => {
    let hasError = false;
    const updatedRecords: ScoreRecord[] = [];
    const subjectName = subjects.find(s => s.id === subjectId)?.name || 'Subject';

    for (const stud of classStudents) {
      const entry = scores[stud.admissionNumber]?.[subjectId];
      const classScoreRaw = entry?.classScore || '';
      const examScoreRaw = entry?.examScore || '';
      const examVal = parseFloat(examScoreRaw);

      if (examScoreRaw === '' || isNaN(examVal) || examVal < 0 || examVal > 100) {
        showErrorMessage(`Examination score for ${stud.name} in ${subjectName} must be a number between 0 and 100.`);
        hasError = true;
        break;
      }

      updatedRecords.push({
        studentId: stud.admissionNumber,
        subjectId: subjectId,
        classScore: classScoreRaw !== '' ? parseFloat(classScoreRaw) : 0,
        examScore: examVal
      });
    }

    if (hasError) return;

    saveScoresSafely(updatedRecords, subjectId);
    
    const newCompleted = [...completedExam];
    if (!newCompleted.includes(subjectId)) {
      newCompleted.push(subjectId);
    }
    setCompletedExam(newCompleted);
    saveCompletedExam(currentStaff.className, currentStaff.staffId, newCompleted);
    
    showTemporaryMessage(`Examination completed & locked for ${subjectName}!`);

    // Auto select next subject
    const nextSub = subjects.find(s => !newCompleted.includes(s.id));
    if (nextSub) {
      setSelectedSubjectId(nextSub.id);
    } else {
      setScoresSubmitted(true);
      showTemporaryMessage(`All Terminal Examinations completed! Please click 'Enter Attendance Logs' to proceed.`);
    }
  };

  const handleGoToAttendance = () => {
    setWorkflowStep(3);
    setCurrentAttendanceIndex(0);
    setScoresSubmitted(false);
  };

  // Step 3: Attendance individual entries
  const handleAttendanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (classStudents.length === 0) return;

    const currentStudent = classStudents[currentAttendanceIndex];
    const days = parseInt(attendanceDaysInput) || 0;

    const updatedAttendance = {
      ...attendance,
      [currentStudent.admissionNumber]: days
    };
    setAttendance(updatedAttendance);

    // Persist list safely
    const list = Object.keys(updatedAttendance).map(key => ({
      studentId: key,
      daysPresent: updatedAttendance[key]
    }));
    saveAttendanceSafely(list);

    if (currentAttendanceIndex < classStudents.length - 1) {
      // Next student
      setCurrentAttendanceIndex(prev => prev + 1);
      setAttendanceDaysInput('');
    } else {
      // Completed last student
      setAttendanceFinishedShowPopup(true);
    }
  };

  const handleFinishAttendancePopup = () => {
    setAttendanceFinishedShowPopup(false);
    setInterestButtonShown(true);
  };

  const handleGoToInterests = () => {
    setWorkflowStep(4);
    setCurrentInterestIndex(0);
    setInterestButtonShown(false);
  };

  // Step 4: Interest individual entries
  const handleSelectInterest = (interest: string) => {
    if (classStudents.length === 0) return;

    const currentStudent = classStudents[currentInterestIndex];
    const updatedInterests = {
      ...interests,
      [currentStudent.admissionNumber]: interest
    };
    setInterests(updatedInterests);

    // Save to local storage safely
    const list = Object.keys(updatedInterests).map(key => ({
      studentId: key,
      interest: updatedInterests[key]
    }));
    saveInterestsSafely(list);

    if (currentInterestIndex < classStudents.length - 1) {
      setCurrentInterestIndex(prev => prev + 1);
    } else {
      // Finished all students' interests
      showTemporaryMessage("All pupil interests have been designated!");
      setInterestsFinished(true);
    }
  };

  const handleGoToStatistics = () => {
    setWorkflowStep(5);
    setInterestsFinished(false);
    // Auto-compute right after mounting Step 5
    setTimeout(() => {
      handleConvertAndCalculateStats();
    }, 50);
  };

  // Step 5: Calculate statistics and convert scores
  const handleConvertAndCalculateStats = () => {
    if (classStudents.length === 0 || subjects.length === 0) return;

    // Load direct scores
    const savedScores = getScoreRecords();

    // Build calculations for each student
    const studentReports: ReportCard[] = classStudents.map(stud => {
      const studentId = stud.admissionNumber;
      
      const subjectScoresList = subjects.map(sub => {
        const record = savedScores.find(r => r.studentId === studentId && r.subjectId === sub.id);
        const score60 = record ? record.classScore : 0;
        const score100 = record ? record.examScore : 0;

        // Auto convert
        const classScore50 = parseFloat(((score60 * 50) / 60).toFixed(2));
        const examScore50 = parseFloat(((score100 * 50) / 100).toFixed(2));
        const total100 = parseFloat((classScore50 + examScore50).toFixed(2));

        return {
          subjectName: sub.name,
          classScore60: score60,
          examScore100: score100,
          classScore50,
          examScore50,
          total100,
          subjectPosition: 1 // default placeholder, ranked later
        };
      });

      const overallTotal = parseFloat(subjectScoresList.reduce((acc, curr) => acc + curr.total100, 0).toFixed(2));

      return {
        studentId,
        studentName: stud.name,
        admissionNumber: stud.admissionNumber,
        className: stud.className,
        attendancePresent: attendance[studentId] || 0,
        interest: interests[studentId] || '',
        comment: comments[studentId] || '',
        overallTotal,
        overallPosition: 1, // default placeholder, ranked later
        totalStudentsInClass: classStudents.length,
        subjectScores: subjectScoresList
      };
    });

    // 1. Calculate Overall Class Position (rank by overallTotal descending)
    studentReports.sort((a, b) => b.overallTotal - a.overallTotal);
    const rankedReports = studentReports.map((report, index) => ({
      ...report,
      overallPosition: index + 1
    }));

    // 2. Calculate Subject Positions (rank for each subject independently)
    subjects.forEach(subject => {
      const studentSubjectScores = rankedReports.map(rep => {
        const subScore = rep.subjectScores.find(s => s.subjectName === subject.name);
        return {
          studentId: rep.studentId,
          total: subScore ? subScore.total100 : 0
        };
      });

      // Sort descending
      studentSubjectScores.sort((a, b) => b.total - a.total);

      // Assign position inside each report
      rankedReports.forEach(rep => {
        const subScore = rep.subjectScores.find(s => s.subjectName === subject.name);
        if (subScore) {
          const rankIndex = studentSubjectScores.findIndex(x => x.studentId === rep.studentId);
          subScore.subjectPosition = rankIndex + 1;
        }
      });
    });

    setCalculatedCards(rankedReports);
    showTemporaryMessage("Academic performance metrics, conversions, and ranking calculated successfully.");
  };

  const handleSatisfiedClick = () => {
    setSatisfiedClicked(true);
    setShowCommentsPopup(true);
    setCurrentCommentIndex(0);
  };

  // Step 6: Select predefined teacher comments
  const handleSelectComment = (comment: string) => {
    if (calculatedCards.length === 0) return;

    const student = calculatedCards[currentCommentIndex];
    const updatedComments = {
      ...comments,
      [student.studentId]: comment
    };
    setComments(updatedComments);

    // Persist safely
    const list = Object.keys(updatedComments).map(key => ({
      studentId: key,
      comment: updatedComments[key]
    }));
    saveCommentsSafely(list);

    // Update in-memory calculatedCards comments as well
    const updatedCards = calculatedCards.map(card => {
      if (card.studentId === student.studentId) {
        return { ...card, comment };
      }
      return card;
    });
    setCalculatedCards(updatedCards);

    if (currentCommentIndex < calculatedCards.length - 1) {
      setCurrentCommentIndex(prev => prev + 1);
    } else {
      // Completed comment assignment
      setShowCommentsPopup(false);
      setWorkflowStep(7); // Advance to Step 7: Final publishable report cards
      showTemporaryMessage("All teacher review remarks registered!");
    }
  };

  // Step 7: Push to Published Results under admin
  const handlePublishToAdmin = () => {
    if (calculatedCards.length === 0) return;

    const allPublished = getPublishedResults();
    // Filter out previous submissions of this class to prevent duplicate class portals
    const filtered = allPublished.filter(p => p.className !== currentStaff.className);

    const newPublication: PublishedResults = {
      className: currentStaff.className,
      reportCards: calculatedCards,
      isOnline: false // Starts as Draft, Admin reviews and sets isOnline=true
    };

    const updated = [...filtered, newPublication];
    savePublishedResults(updated);
    
    // Trigger standard browser window printing layout for report cards
    window.print();

    showTemporaryMessage(`Success! Published report cards for ${currentStaff.className} sent to Administrator Review.`);
  };

  // Reset helper
  const handleResetWorkflow = () => {
    setShowResetConfirm(true);
  };

  const executeResetWorkflow = () => {
    setShowResetConfirm(false);
    setWorkflowStep(1);
    setViewStudentsClicked(false);
    setStep1Confirmed(false);
    setScoresSubmitted(false);
    setAttendanceFinishedShowPopup(false);
    setInterestButtonShown(false);
    setInterestsFinished(false);
    setCalculatedCards([]);
    setSatisfiedClicked(false);
    setShowCommentsPopup(false);
    setCurrentAttendanceIndex(0);
    setCurrentInterestIndex(0);
    setCurrentCommentIndex(0);
    showTemporaryMessage('Workflow restarted cleanly. Your saved registry remains intact.');
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-4 md:p-6 space-y-6" id="staff-workspace">
      
      {/* FACULTY TEACHER HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between bg-slate-900 text-white rounded-3xl p-6 shadow-xl border border-slate-800 gap-4 relative overflow-hidden">
        <div className="absolute top-0 left-0 bottom-0 w-[4px] bg-emerald-500"></div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <img 
            src={schoolBranding.logoUrl} 
            alt={`${schoolBranding.name} Logo`} 
            className="w-14 h-14 object-contain rounded-xl bg-white p-1 shrink-0 shadow-md border border-slate-800"
            referrerPolicy="no-referrer"
          />
          <div>
            <div className="flex items-center gap-2 text-emerald-400 font-extrabold text-xs tracking-widest uppercase">
              <UserCheck className="w-4 h-4 shrink-0 text-emerald-400" /> {schoolBranding.name} · Faculty Portal
            </div>
            <h2 className="font-display font-black text-2xl mt-1 tracking-tight">{currentStaff.name}</h2>
            <p className="text-slate-400 text-xs mt-1 flex flex-wrap items-center gap-2">
              <span>Assigned Class: <strong className="text-white">{currentStaff.className}</strong></span>
              <span className="text-slate-700">|</span>
              <span>Staff ID: <code className="bg-slate-950 px-1.5 py-0.5 rounded font-bold text-emerald-300 font-mono text-[11px]">{currentStaff.staffId}</code></span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button 
            onClick={handleResetWorkflow}
            className="bg-slate-850 hover:bg-slate-800 text-slate-200 border border-slate-700/80 py-2.5 px-3.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-700"
            title="Restart grading workflow from Step 1"
          >
            <RotateCcw className="w-3.5 h-3.5 text-emerald-400" /> Restart Steps
          </button>
          <button 
            onClick={onLogout}
            className="bg-red-600 hover:bg-red-700 text-white py-2.5 px-4 rounded-xl text-xs font-extrabold transition-all active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-red-500/40"
          >
            Logout Portal
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-100 shadow-md flex items-center gap-2.5 animate-fade-in">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl text-xs font-bold bg-red-50 text-red-800 border border-red-200 shadow-md flex items-center gap-2.5 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {showResetConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 animate-fade-in print:hidden">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl text-center">
            <h3 className="font-display font-black text-lg text-slate-900">Restart Grading Workflow?</h3>
            <p className="text-xs text-slate-600">This returns you to Step 1 so you can re-verify students, scores, or attendance. Your saved scores remain safe.</p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={executeResetWorkflow}
                className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer"
              >
                Yes, Restart
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WORKFLOW TRACKER BAR */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/60 shadow-xs flex flex-nowrap lg:flex-wrap items-center justify-start lg:justify-between gap-3 text-xs overflow-x-auto whitespace-nowrap scrollbar-none print:hidden pb-3 lg:pb-4">
        {[
          { step: 1, label: 'View Student Roster' },
          { step: 2, label: 'Enter Scores' },
          { step: 3, label: 'Record Attendance' },
          { step: 4, label: 'Designate Interests' },
          { step: 5, label: 'Perform Conversion' },
          { step: 6, label: 'Review Comments' },
          { step: 7, label: 'Print & Publish' }
        ].map((item) => (
          <div key={item.step} className="flex items-center gap-2 shrink-0">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-[10px] transition-all duration-300 ${
              workflowStep >= item.step 
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/20' 
                : 'bg-slate-100 text-slate-400 border border-slate-200'
            }`}>
              {item.step}
            </span>
            <span className={`font-bold text-[11px] transition-all ${
              workflowStep === item.step ? 'text-slate-900 font-extrabold' : 'text-slate-400'
            }`}>
              {item.label}
            </span>
            {item.step < 7 && <ChevronRight className="w-3 h-3 text-slate-300 mx-0.5" />}
          </div>
        ))}
      </div>

      {/* WORKFLOW SCREENS */}
      {classStudents.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl border border-slate-200/60 text-center space-y-4 print:hidden">
          <Users className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="font-display font-bold text-lg text-slate-900">No Students Registered in {currentStaff.className}</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">Please contact the Administrator to enroll boys and girls into Class {currentStaff.className} before logging in to enter scores.</p>
        </div>
      ) : (
        <div className="space-y-6">
          
          {/* STEP 1: VIEW STUDENTS */}
          {workflowStep === 1 && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6 animate-fade-in print:hidden" id="step1-workspace">
              <div className="border-b border-slate-100 pb-3">
                <span className="text-xs font-extrabold text-amber-600 uppercase">STEP 1 OF 7</span>
                <h3 className="font-display font-black text-xl text-slate-950">Official Ghana Education Service Format Roster</h3>
                <p className="text-sm text-slate-600 mt-0.5">Below is the official classroom enrollment order (Boys grouped first, Girls grouped second, organized alphabetically in both hierarchies).</p>
              </div>

              {!viewStudentsClicked ? (
                /* STATE A: Only show View Students button */
                <div className="flex flex-col items-center justify-center py-12 space-y-4">
                  <button
                    onClick={() => setViewStudentsClicked(true)}
                    className="bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:via-teal-600 hover:to-emerald-700 text-white font-extrabold text-base py-4 px-8 rounded-2xl shadow-lg shadow-emerald-500/20 hover:shadow-emerald-550/35 transition-all active:scale-95 flex items-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-400/40"
                  >
                    View Students <ArrowRight className="w-5 h-5 text-emerald-150 animate-pulse" />
                  </button>
                  <p className="text-sm text-slate-500">Click the button above to load and verify the registered pupils list.</p>
                </div>
              ) : (
                /* STATE B & C: Show list */
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {classStudents.map((stud, idx) => (
                      <div 
                        key={stud.admissionNumber}
                        className={`p-4 rounded-2xl border flex items-center gap-3 transition-colors ${
                          stud.gender === 'Male' ? 'bg-indigo-50/40 border-indigo-100/60' : 'bg-rose-50/40 border-rose-100/60'
                        }`}
                      >
                        <span className="text-sm font-mono font-bold text-slate-500 bg-white shadow-xs w-7 h-7 rounded-full flex items-center justify-center border border-slate-100">
                          {idx + 1}
                        </span>
                        <div>
                          <p className="text-sm font-extrabold text-slate-900">{stud.name}</p>
                          <p className="text-xs text-slate-500 font-mono mt-0.5">Adm: {stud.admissionNumber}</p>
                          <span className={`inline-block text-[11px] font-extrabold px-2 py-0.5 rounded-md mt-1 ${
                            stud.gender === 'Male' ? 'bg-indigo-100 text-indigo-800' : 'bg-rose-100 text-rose-800'
                          }`}>
                            {stud.gender}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Buttons at the bottom */}
                  <div className="pt-6 border-t border-slate-100 flex flex-col items-center justify-center gap-4">
                    {!step1Confirmed ? (
                      /* STATE B: "Confirm" button (Glowy Orange/Amber Gradient) */
                      <button
                        onClick={handleStep1Confirm}
                        className="w-full max-w-sm bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold py-4 px-8 rounded-2xl transition-all active:scale-95 shadow-lg shadow-orange-500/15 flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-400/40"
                      >
                        Confirm Roster Verification
                      </button>
                    ) : (
                      /* STATE C: Remove Confirm, show "Enter Scores" button (Vibrant Blue/Indigo Gradient) */
                      <button
                        onClick={() => setWorkflowStep(2)}
                        className="w-full max-w-sm bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold py-4 px-8 rounded-2xl transition-all active:scale-95 shadow-lg shadow-blue-500/15 flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-400/40"
                      >
                        Proceed to Enter Scores <ArrowRight className="w-4 h-4 text-blue-100" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: ENTER SCORES */}
          {workflowStep === 2 && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6 animate-fade-in print:hidden" id="step2-workspace">
              <div className="border-b border-slate-100 pb-3 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-amber-500 uppercase">STEP 2 OF 7</span>
                  <h3 className="font-display font-black text-xl text-slate-950">Academic Terminal Score Registry</h3>
                  <p className="text-sm text-slate-500 mt-0.5">Log marks sequentially. Continuous assessment (Phase 1) is scored out of 60; Terminal examination (Phase 2) is scored out of 100.</p>
                </div>
                <div className="shrink-0 bg-slate-900 text-white font-black text-xs px-3.5 py-1.5 rounded-full border border-slate-950 shadow-xs">
                  Class: {currentStaff.className} (Assigned Class)
                </div>
              </div>

              {subjects.length === 0 ? (
                <div className="p-8 border border-dashed border-slate-200 rounded-2xl text-center">
                  <p className="text-sm text-slate-400">There are no academic subjects registered. Please log into the Admin Portal and register subjects first.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Phase Summary & Progress Trackers */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Phase 1 Progress */}
                    <div className="bg-slate-50 border border-slate-200/60 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-slate-850">Phase 1: Continuous Assessment (CA)</p>
                        <div className="flex items-center gap-2">
                          <div className="w-36 bg-slate-200 h-2 rounded-full overflow-hidden">
                            <div 
                              className="bg-emerald-500 h-full transition-all duration-300" 
                              style={{ width: `${(completedCA.length / subjects.length) * 100}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono font-bold text-emerald-600">
                            {completedCA.length}/{subjects.length} Completed
                          </span>
                        </div>
                      </div>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${completedCA.length === subjects.length ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800 animate-pulse'}`}>
                        {completedCA.length === subjects.length ? '✓ Completed' : '📝 In Progress'}
                      </span>
                    </div>

                    {/* Phase 2 Progress */}
                    <div className="bg-slate-50 border border-slate-200/60 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-slate-850">Phase 2: Terminal Examination</p>
                        <div className="flex items-center gap-2">
                          <div className="w-36 bg-slate-200 h-2 rounded-full overflow-hidden">
                            <div 
                              className="bg-purple-500 h-full transition-all duration-300" 
                              style={{ width: `${(completedExam.length / subjects.length) * 100}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono font-bold text-purple-600">
                            {completedExam.length}/{subjects.length} Completed
                          </span>
                        </div>
                      </div>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${completedExam.length === subjects.length ? 'bg-purple-100 text-purple-800' : completedCA.length === subjects.length ? 'bg-amber-100 text-amber-800 animate-pulse' : 'bg-slate-100 text-slate-400'}`}>
                        {completedExam.length === subjects.length ? '✓ Completed' : completedCA.length === subjects.length ? '📝 Active' : '🔒 Locked'}
                      </span>
                    </div>
                  </div>

                  {/* Main Work Area */}
                  {(() => {
                    const selectedSubject = subjects.find(s => s.id === selectedSubjectId) || subjects[0];
                    const isCACompleted = completedCA.length === subjects.length;
                    
                    return (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        {/* Sidebar: Subject Selection (span 4) */}
                        <div className="lg:col-span-4 space-y-3">
                          <h4 className="text-xs font-bold text-slate-450 uppercase tracking-wider">Select Subject</h4>
                          <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                            {subjects.map((sub) => {
                              const isSelected = sub.id === selectedSubject.id;
                              const caDone = completedCA.includes(sub.id);
                              const examDone = completedExam.includes(sub.id);
                              
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => setSelectedSubjectId(sub.id)}
                                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 focus:outline-none cursor-pointer ${
                                    isSelected 
                                      ? 'bg-slate-900 border-slate-950 text-white shadow-md' 
                                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-800'
                                  }`}
                                >
                                  <div className="space-y-1">
                                    <p className={`text-sm font-bold leading-snug ${isSelected ? 'text-white' : 'text-slate-900'}`}>{sub.name}</p>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${caDone ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                                        CA: {caDone ? 'Locked' : 'Draft'}
                                      </span>
                                      {isCACompleted && (
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${examDone ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-500'}`}>
                                          Exam: {examDone ? 'Locked' : 'Draft'}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <ChevronRight className={`w-4 h-4 shrink-0 transition-transform ${isSelected ? 'text-slate-100 translate-x-0.5' : 'text-slate-400'}`} />
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Workspace: Enter scores (span 8) */}
                        <div className="lg:col-span-8 space-y-4 bg-slate-50/75 p-5 rounded-3xl border border-slate-200/50">
                          <div className="border-b border-slate-200 pb-3 flex items-center justify-between flex-wrap gap-2">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase">ACTIVE SUBJECT ENTRY</span>
                              <h4 className="text-base font-bold text-slate-950">{selectedSubject.name}</h4>
                            </div>
                            <div className={`text-xs font-bold px-3 py-1 rounded-full ${!isCACompleted ? 'bg-emerald-100 text-emerald-800' : 'bg-purple-100 text-purple-800'}`}>
                              {!isCACompleted ? '📝 Continuous Assessment Mode' : '📝 Terminal Examination Mode'}
                            </div>
                          </div>

                          {/* Student scoring inputs list */}
                          <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                            {classStudents.map((stud, idx) => {
                              const entry = scores[stud.admissionNumber]?.[selectedSubject.id] || { classScore: '', examScore: '' };
                              return (
                                <div 
                                  key={stud.admissionNumber} 
                                  className="bg-white p-4 rounded-2xl border border-slate-150/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                                >
                                  <div className="flex items-center gap-3">
                                    <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 w-8 h-8 rounded-full flex items-center justify-center shrink-0 border border-slate-200/60">
                                      {idx + 1}
                                    </span>
                                    <div>
                                      <p className="text-sm font-bold text-slate-900 leading-tight">{stud.name}</p>
                                      <p className="text-xs text-slate-450 font-mono mt-0.5">Adm Number: {stud.admissionNumber}</p>
                                    </div>
                                  </div>

                                  <div className="w-full sm:w-auto shrink-0 flex items-center gap-3">
                                    {!isCACompleted ? (
                                      /* Phase 1: CA Entry only */
                                      <div className="w-full sm:w-48">
                                        <div className="flex justify-between items-center mb-1">
                                          <label className="text-[10px] font-bold text-slate-500">CA Score (0 - 60)</label>
                                          {entry.classScore !== '' && (
                                            <span className="text-[10px] font-extrabold text-emerald-600">Drafted</span>
                                          )}
                                        </div>
                                        <input
                                          type="number"
                                          min="0"
                                          max="60"
                                          step="0.1"
                                          value={entry.classScore}
                                          onChange={(e) => handleScoreChange(stud.admissionNumber, selectedSubject.id, 'classScore', e.target.value)}
                                          className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-400 focus:outline-none rounded-xl py-2 px-3 text-sm font-medium text-slate-800"
                                          placeholder="Enter score 0 to 60"
                                          required
                                        />
                                      </div>
                                    ) : (
                                      /* Phase 2: Exam Entry with read-only CA reference */
                                      <div className="w-full sm:w-64 flex items-center gap-3">
                                        <div className="bg-slate-100 border border-slate-200 rounded-xl p-2 text-center shrink-0 min-w-[75px]">
                                          <span className="block text-[8px] font-bold text-slate-400 uppercase tracking-tight">CA Mark</span>
                                          <span className="text-xs font-black text-slate-800">{entry.classScore || '0'}/60</span>
                                        </div>
                                        <div className="grow">
                                          <div className="flex justify-between items-center mb-1">
                                            <label className="text-[10px] font-bold text-slate-500">Exam Score (0 - 100)</label>
                                            {entry.examScore !== '' && (
                                              <span className="text-[10px] font-extrabold text-purple-600">Drafted</span>
                                            )}
                                          </div>
                                          <input
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="0.1"
                                            value={entry.examScore}
                                            onChange={(e) => handleScoreChange(stud.admissionNumber, selectedSubject.id, 'examScore', e.target.value)}
                                            className="w-full bg-slate-50 border border-slate-200 focus:border-purple-500 focus:ring-1 focus:ring-purple-400 focus:outline-none rounded-xl py-2 px-3 text-sm font-medium text-slate-800"
                                            placeholder="Enter score 0 to 100"
                                            required
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Action panel inside workspace */}
                          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-center gap-4">
                            {!isCACompleted ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleSaveSubjectCADraft(selectedSubject.id)}
                                  className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold py-2.5 px-5 rounded-xl transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
                                >
                                  <Save className="w-4 h-4 text-slate-500" /> Save Progress Draft
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleLockSubjectCA(selectedSubject.id)}
                                  className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold py-2.5 px-6 rounded-xl transition-all shadow-md shadow-emerald-500/15 hover:shadow-emerald-500/25 flex items-center justify-center gap-2 text-sm cursor-pointer"
                                >
                                  <Lock className="w-4 h-4 text-white" /> Save & Lock Subject CA
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleSaveSubjectExamDraft(selectedSubject.id)}
                                  className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold py-2.5 px-5 rounded-xl transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
                                >
                                  <Save className="w-4 h-4 text-slate-500" /> Save Progress Draft
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleLockSubjectExam(selectedSubject.id)}
                                  className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white font-extrabold py-2.5 px-6 rounded-xl transition-all shadow-md shadow-purple-500/15 hover:shadow-purple-500/25 flex items-center justify-center gap-2 text-sm cursor-pointer"
                                >
                                  <Lock className="w-4 h-4 text-white" /> Save & Lock Subject Exam
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Submission Flow (Attendance Link) */}
                  {scoresSubmitted && (
                    <div className="bg-emerald-50 border border-emerald-200 p-5 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-4 animate-fade-in">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className="w-8 h-8 text-emerald-500 shrink-0" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">All Continuous Assessments & Terminal Exams Completed!</p>
                          <p className="text-xs text-slate-500 mt-0.5">Every student's mark has been successfully validated and locked.</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleGoToAttendance}
                        className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold py-3.5 px-7 rounded-2xl shadow-lg shadow-orange-500/15 transition-all active:scale-95 flex items-center gap-2 cursor-pointer focus:outline-none"
                      >
                        Enter Attendance Logs <ArrowRight className="w-4 h-4 text-amber-100" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STEP 3: ATTENDANCE */}
          {workflowStep === 3 && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6 animate-fade-in print:hidden" id="step3-workspace">
              <div className="border-b border-slate-100 pb-3">
                <span className="text-xs font-extrabold text-amber-600 uppercase">STEP 3 OF 7</span>
                <h3 className="font-display font-black text-xl text-slate-950">Record Attendance Logs</h3>
                <p className="text-sm text-slate-600 mt-0.5">Specify the total number of school session days each student attended school during the academic term.</p>
              </div>

              {!interestButtonShown && classStudents[currentAttendanceIndex] && (
                <div className="max-w-md mx-auto p-6 bg-slate-50 border border-slate-100 rounded-2xl text-center space-y-4">
                  <p className="text-xs font-extrabold text-slate-500 uppercase tracking-widest font-mono">
                    STUDENT {currentAttendanceIndex + 1} OF {classStudents.length}
                  </p>
                  
                  <h4 className="font-display font-bold text-slate-900 text-lg">
                    {classStudents[currentAttendanceIndex].name}
                  </h4>
 
                  <form onSubmit={handleAttendanceSubmit} className="space-y-4">
                    <div className="flex items-center justify-center gap-3">
                      <input 
                        type="number"
                        min="0"
                        max="365"
                        placeholder="Days"
                        value={attendanceDaysInput}
                        onChange={(e) => setAttendanceDaysInput(e.target.value)}
                        className="w-24 bg-white border border-slate-200 focus:border-amber-400 text-center font-bold text-lg p-3 rounded-xl"
                        required
                        autoFocus
                      />
                      <span className="text-sm text-slate-600 font-bold">days present</span>
                    </div>
 
                    <button
                      type="submit"
                      className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-650 hover:to-teal-650 text-white font-extrabold py-3.5 px-6 rounded-xl text-sm transition-all shadow-md shadow-emerald-500/10 cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    >
                      Confirm & Next Pupil
                    </button>
                  </form>
                </div>
              )}

              {interestButtonShown && (
                <div className="flex flex-col items-center justify-center py-12 space-y-4">
                  <button
                    onClick={handleGoToInterests}
                    className="w-full max-w-sm bg-gradient-to-r from-indigo-650 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-extrabold py-4 px-8 rounded-2xl transition-all active:scale-95 shadow-lg shadow-indigo-500/15 flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  >
                    Specify Focus Interests <ArrowRight className="w-4 h-4 text-indigo-100" />
                  </button>
                  <p className="text-sm text-slate-500">Click the button above to proceed to Step 4 (Designate Interests).</p>
                </div>
              )}
 
              {/* POPUP ACCORDING TO USER FLOW */}
              {attendanceFinishedShowPopup && (
                <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 animate-fade-in">
                  <div className="bg-white p-6 rounded-2xl max-w-sm w-full text-center space-y-4 border border-slate-200 shadow-2xl">
                    <Check className="w-12 h-12 text-emerald-500 mx-auto" />
                    <h3 className="font-display font-black text-lg text-slate-900">Finished</h3>
                    <p className="text-sm text-slate-600">Attendance tracking completed for all enrolled pupils in this classroom.</p>
                    <button
                      onClick={handleFinishAttendancePopup}
                      className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-extrabold py-3 rounded-xl text-sm cursor-pointer shadow-md shadow-emerald-500/15 transition-all"
                    >
                      View Interests Terminal
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: STUDENT INTERESTS */}
          {workflowStep === 4 && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6 animate-fade-in print:hidden" id="step4-workspace">
              <div className="border-b border-slate-100 pb-3">
                <span className="text-xs font-extrabold text-amber-600 uppercase">STEP 4 OF 7</span>
                <h3 className="font-display font-black text-xl text-slate-950">Specify Student Focus Interests</h3>
                <p className="text-sm text-slate-600 mt-0.5">Designate a primary non-academic strength, character interest, or focus field for each student report card.</p>
              </div>

              {!interestsFinished && classStudents[currentInterestIndex] && (
                <div className="max-w-xl mx-auto p-6 bg-slate-50 border border-slate-100 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <p className="text-xs font-extrabold text-slate-500 uppercase tracking-widest font-mono">
                      PUPIL INTERESTS {currentInterestIndex + 1} OF {classStudents.length}
                    </p>
                    {currentInterestIndex > 0 && (
                      <button
                        onClick={() => setCurrentInterestIndex(prev => prev - 1)}
                        className="text-xs text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 transition-colors cursor-pointer focus:outline-none"
                      >
                        ← Back to Previous
                      </button>
                    )}
                  </div>
 
                  <h4 className="font-display font-bold text-slate-900 text-lg text-center">
                    {classStudents[currentInterestIndex].name}
                  </h4>
 
                  <p className="text-sm text-slate-600 text-center mb-4">Select the most fitting terminal hobby or spiritual concentration from the generated list below:</p>
 
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {INTERESTS_LIST.map((interest) => (
                      <button
                        key={interest}
                        onClick={() => handleSelectInterest(interest)}
                        className="p-3.5 bg-indigo-50/50 hover:bg-gradient-to-r hover:from-indigo-600 hover:to-purple-600 text-slate-850 hover:text-white border border-indigo-100 hover:border-indigo-600 text-left rounded-xl text-sm font-bold transition-all shadow-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400"
                      >
                        🎯 {interest}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {interestsFinished && (
                <div className="flex flex-col items-center justify-center py-12 space-y-4">
                  <button
                    onClick={handleGoToStatistics}
                    className="w-full max-w-sm bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-extrabold py-4 px-8 rounded-2xl transition-all active:scale-95 shadow-lg shadow-indigo-500/15 flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  >
                    Convert and View Statistics <ArrowRight className="w-4 h-4 text-violet-100" />
                  </button>
                  <p className="text-xs text-slate-400">Click the button above to calculate statistics and load report templates.</p>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: CALCULATE CONVERSION AND VIEW STATISTICS */}
          {workflowStep === 5 && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6 animate-fade-in print:hidden" id="step5-workspace">
              <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                  <span className="text-xs font-extrabold text-amber-600 uppercase">STEP 5 OF 7</span>
                  <h3 className="font-display font-black text-xl text-slate-950">Convert Scores & View Stats</h3>
                  <p className="text-sm text-slate-600 mt-0.5">Class Score is scaled from 60% down to 50%, Exam Score from 100% down to 50%, and student class standings are determined automatically.</p>
                </div>

                {calculatedCards.length === 0 && (
                  <button
                    onClick={handleConvertAndCalculateStats}
                    className="bg-gradient-to-r from-violet-500 to-indigo-500 hover:from-violet-600 hover:to-indigo-600 text-white font-extrabold py-2.5 px-5 rounded-xl text-sm shadow-md shadow-indigo-500/10 flex items-center gap-1.5 transition-all"
                  >
                    Convert and View Statistics
                  </button>
                )}
              </div>

              {calculatedCards.length > 0 && (
                <div className="space-y-6">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 font-extrabold text-slate-500 uppercase tracking-widest text-xs">
                          <th className="pb-3">Rank</th>
                          <th className="pb-3">Name</th>
                          {subjects.map(sub => (
                            <th key={sub.id} className="pb-3 text-center">{sub.name} (100)</th>
                          ))}
                          <th className="pb-3 text-right">Term Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {calculatedCards.map((card) => (
                          <tr key={card.studentId} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                            <td className="py-3 font-bold text-amber-600">
                              #{card.overallPosition}
                            </td>
                            <td className="py-3">
                              <p className="font-extrabold text-slate-900">{card.studentName}</p>
                              <span className="text-xs text-slate-500 font-medium">{card.admissionNumber}</span>
                            </td>
                            {subjects.map(sub => {
                              const scoreObj = card.subjectScores.find(s => s.subjectName === sub.name);
                              return (
                                <td key={sub.id} className="py-3 text-center">
                                  {scoreObj ? (
                                    <div className="inline-block bg-slate-50 p-1.5 rounded-lg border border-slate-100 text-center">
                                      <p className="font-extrabold text-slate-800">{scoreObj.total100}%</p>
                                      <p className="text-xs font-bold text-slate-500">{getOrdinalSuffix(scoreObj.subjectPosition)}</p>
                                    </div>
                                  ) : (
                                    <span className="text-slate-300">-</span>
                                  )}
                                </td>
                              );
                            })}
                            <td className="py-3 text-right font-mono font-bold text-slate-900 text-sm">
                              {card.overallTotal}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* IS SATISFIED BUTTON SPECIFIED BY USER */}
                  {!satisfiedClicked && (
                    <div className="pt-6 border-t border-slate-100 flex justify-center">
                      <button
                        onClick={handleSatisfiedClick}
                        className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-extrabold py-4 px-8 rounded-2xl text-sm transition-all active:scale-95 shadow-lg shadow-emerald-500/15 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-400"
                      >
                        I'm Satisfied (Lock Metrics)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* COMMENTS SELECTION POPUP SPECIFIED BY USER */}
              {showCommentsPopup && (
                <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
                  <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center space-y-4 border border-slate-200 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-[3px] bg-amber-500"></div>
                    <MessageSquare className="w-12 h-12 text-amber-500 mx-auto" />
                    <h3 className="font-display font-black text-xl text-slate-900">Add Academic Appraisals</h3>
                    <p className="text-xs text-slate-500">Review metrics confirmed. Please click the button below to add official terminal report remarks for each student.</p>
                    <button
                      onClick={() => {
                        setShowCommentsPopup(false);
                        setWorkflowStep(6);
                        setCurrentCommentIndex(0);
                      }}
                      className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold py-3.5 rounded-xl text-xs cursor-pointer shadow-md shadow-amber-500/10 transition-all focus:outline-none focus:ring-2 focus:ring-amber-400"
                    >
                      Begin Adding Remarks
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 6: TEACHER COMMENTS */}
          {workflowStep === 6 && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6 animate-fade-in print:hidden" id="step6-workspace">
              <div className="border-b border-slate-100 pb-3">
                <span className="text-xs font-extrabold text-amber-600 uppercase">STEP 6 OF 7</span>
                <h3 className="font-display font-black text-xl text-slate-950">Record Termly Teacher Comments</h3>
                <p className="text-sm text-slate-600 mt-0.5">Select an official academic appraisal comment from the Ghana Education Service list for each student's transcript.</p>
              </div>

              {calculatedCards[currentCommentIndex] && (
                <div className="max-w-xl mx-auto p-6 bg-slate-50 border border-slate-100 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <p className="text-xs font-extrabold text-slate-500 uppercase tracking-widest font-mono">
                      PUPIL {currentCommentIndex + 1} OF {calculatedCards.length}
                    </p>
                    {currentCommentIndex > 0 && (
                      <button
                        onClick={() => setCurrentCommentIndex(prev => prev - 1)}
                        className="text-xs text-amber-600 hover:text-amber-800 font-bold flex items-center gap-1 transition-colors cursor-pointer focus:outline-none"
                      >
                        ← Back to Previous
                      </button>
                    )}
                  </div>

                  <div className="text-center space-y-2">
                    <h4 className="font-display font-bold text-slate-900 text-lg">
                      {calculatedCards[currentCommentIndex].studentName}
                    </h4>
                    <p className="text-sm font-semibold text-slate-600">
                      Overall Position: <b className="text-amber-600">#{calculatedCards[currentCommentIndex].overallPosition}</b> out of {calculatedCards.length}
                    </p>
                  </div>

                  <p className="text-xs text-slate-500 text-center">Choose a predefined appraisal comment or type your own custom feedback below:</p>

                  <div className="max-w-md mx-auto space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-mono">Ghana Education Service Appraisals</label>
                      <select
                        onChange={(e) => {
                          if (e.target.value) {
                            handleSelectComment(e.target.value);
                            e.target.value = ''; // Reset select after choosing
                          }
                        }}
                        className="w-full bg-white border border-slate-200 focus:border-amber-400 text-sm p-3.5 rounded-xl font-semibold text-slate-800 shadow-sm cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-400"
                        defaultValue=""
                      >
                        <option value="" disabled>-- Click to open list of 15 comments --</option>
                        {COMMENTS_LIST.map((comment, index) => (
                          <option key={comment} value={comment}>
                            {index + 1}. {comment}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-3 my-2">
                      <div className="h-px bg-slate-200 flex-grow"></div>
                      <span className="text-xs font-bold text-slate-400 uppercase font-mono">OR</span>
                      <div className="h-px bg-slate-200 flex-grow"></div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-mono">Type Custom Appraisal</label>
                      <textarea
                        value={customCommentInput}
                        onChange={(e) => setCustomCommentInput(e.target.value)}
                        placeholder="Type standard or personalized feedback here..."
                        rows={3}
                        className="w-full bg-white border border-slate-200 focus:border-amber-400 text-sm p-3.5 rounded-xl font-semibold text-slate-800 shadow-sm focus:outline-none focus:ring-1 focus:ring-amber-400 resize-none"
                      />
                      
                      <div className="mt-3 flex justify-end">
                        <button
                          onClick={() => {
                            if (customCommentInput.trim()) {
                              handleSelectComment(customCommentInput.trim());
                            } else {
                              showTemporaryMessage("Please select or write a valid comment.");
                            }
                          }}
                          disabled={!customCommentInput.trim()}
                          className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-extrabold py-3 px-6 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-amber-500/10 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        >
                          Save Custom Comment & {currentCommentIndex < calculatedCards.length - 1 ? "Next Pupil" : "Finish Step 6"} →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 7: PRINT & SEND TO ADMIN */}
          {workflowStep === 7 && (
            <div className="space-y-6" id="step7-workspace">
              <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4 animate-fade-in print:hidden">
                <div className="border-b border-slate-100 pb-3">
                  <span className="text-xs font-extrabold text-emerald-700 uppercase">STEP 7 OF 7 COMPLETE</span>
                  <h3 className="font-display font-black text-xl text-slate-950">Publish Results & Print Cards</h3>
                  <p className="text-sm text-slate-600 mt-0.5">All student scores have been converted, standings calculated, and comments verified. Click the button below to publish the roster to the Administrator.</p>
                </div>

                <div className="p-8 border border-slate-100 bg-slate-50 rounded-2xl text-center space-y-4">
                  <Award className="w-12 h-12 text-amber-500 mx-auto" />
                  <p className="text-sm text-slate-600 max-w-md mx-auto">This compiles individual printed report cards for each pupil in Class {currentStaff.className}, and registers a duplicate under <b>Published Results</b> inside the Administrator Portal.</p>
                  
                  <div className="flex justify-center">
                    <button
                      onClick={handlePublishToAdmin}
                      className="bg-gradient-to-r from-teal-500 via-emerald-500 to-teal-600 hover:from-teal-600 hover:via-emerald-600 hover:to-teal-700 text-white font-extrabold py-4 px-8 rounded-2xl text-sm transition-all active:scale-95 shadow-lg shadow-emerald-500/20 inline-flex items-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-400"
                    >
                      Publish Results and Print PDF
                    </button>
                  </div>
                </div>
              </div>

              {/* REPORT CARD PRINT TEMPLATE */}
              <div className="space-y-8 bg-white p-6 md:p-8 rounded-3xl border border-slate-200/60 print:border-0 print:p-0 print:shadow-none shadow-md">
                <h3 className="font-display font-bold text-lg text-slate-900 border-b border-slate-100 pb-2 print:hidden">Generated Terminal Cards Review</h3>
                
                {calculatedCards.map((card) => (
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
                        <p className="text-sm font-bold uppercase text-slate-700 tracking-wider">{schoolBranding.location} · Terminal Student Assessment Report Card</p>
                        <p className="text-xs text-slate-500 font-mono font-bold">Academic Year: {getAcademicYear() || 'Not Set'} | Term: {getAcademicTerm() || 'Not Set'}</p>
                      </div>
                    </div>

                    {/* Metadata details */}
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 gap-x-6 text-sm text-slate-700">
                      <div>
                        <p className="font-extrabold text-slate-500 uppercase text-[11px] tracking-wider">Student Full Name</p>
                        <p className="font-extrabold text-slate-900 text-sm mt-0.5">{card.studentName}</p>
                      </div>
                      <div>
                        <p className="font-extrabold text-slate-500 uppercase text-[11px] tracking-wider">Admission Number</p>
                        <p className="font-bold font-mono text-slate-900 text-sm mt-0.5">{card.admissionNumber}</p>
                      </div>
                      <div>
                        <p className="font-extrabold text-slate-500 uppercase text-[11px] tracking-wider">Class Room</p>
                        <p className="font-extrabold text-slate-900 text-sm mt-0.5">{card.className}</p>
                      </div>
                      <div>
                        <p className="font-extrabold text-slate-500 uppercase text-[11px] tracking-wider">Class Attendance</p>
                        <p className="font-bold text-slate-950 text-sm mt-0.5">{card.attendancePresent} days present</p>
                      </div>
                      <div>
                        <p className="font-extrabold text-slate-500 uppercase text-[11px] tracking-wider">Class Standing Rank</p>
                        <p className="font-extrabold text-amber-700 text-sm mt-0.5">Position #{card.overallPosition} / {card.totalStudentsInClass}</p>
                      </div>
                      <div>
                        <p className="font-extrabold text-slate-500 uppercase text-[11px] tracking-wider">Student Interest Hobby</p>
                        <p className="font-semibold text-slate-800 text-sm mt-0.5">{card.interest || '—'}</p>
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
                      <p className="font-extrabold text-slate-500 uppercase text-[11px] tracking-wider">Class Teacher Review Comments</p>
                      <p className="text-sm italic text-slate-800 font-medium">{card.comment ? `"${card.comment}"` : '—'}</p>
                    </div>

                    {/* Signatures */}
                    <div className="grid grid-cols-2 pt-6 gap-6 text-center text-sm">
                      <div className="border-t border-dashed border-slate-900 pt-3">
                        <p className="font-bold text-slate-900">{currentStaff.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">Class Teacher Signature</p>
                      </div>
                      <div className="border-t border-dashed border-slate-900 pt-3">
                        <p className="font-bold text-slate-900">{getHeadteacherName() || 'Headteacher'}</p>
                        <p className="text-xs text-slate-500 mt-0.5">Headmaster Seal / Signature</p>
                      </div>
                    </div>

                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}
