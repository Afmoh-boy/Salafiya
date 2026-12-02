import React, { useState, useEffect } from 'react';
import { Plus, 	
  Trash2, 
  UserPlus, 
  BookOpen, 
  Users, 
  FileText, 
  CheckCircle, 
  Edit3, 
  AlertTriangle,
  UserCheck,
  Award,
  Globe,
  Settings,
  Printer,
  Eye,
  Activity,
  Copy,
  ClipboardList,
  X,
  IdCard,
  LogOut,
  Download,
  BarChart3,
  Building2
} from 'lucide-react';
import { Subject, Student, Staff, PublishedResults, ReportCard, GradeSetting, ScoreRecord, SchoolBranding, getOrdinalSuffix } from '../types';
import MockAnalyzerAdmin from './MockAnalyzerAdmin';
import SchoolEnrollmentAdmin from './SchoolEnrollmentAdmin';
import { getLogoBase64, generateSchoolCrestDataUrl } from '../lib/logoHelper';
import { exportElementToPdf } from '../lib/pdfExport';
import { 
  getSubjects, saveSubjects, deleteSubject,
  getStudents, saveStudents, deleteStudent,
  getStaff, saveStaff, deleteStaff, 
  getPublishedResults, savePublishedResults,
  clearSelectedData,
  getAcademicYear, saveAcademicYear,
  getAcademicTerm, saveAcademicTerm,
  getHeadteacherName, saveHeadteacherName,
  getTotalAttendanceKG, saveTotalAttendanceKG,
  getTotalAttendancePrimary, saveTotalAttendancePrimary,
  getTotalAttendanceJHS, saveTotalAttendanceJHS,
  getVacationDateKG, saveVacationDateKG,
  getVacationDatePrimary, saveVacationDatePrimary,
  getVacationDateJHS, saveVacationDateJHS,
  getReopeningDateKG, saveReopeningDateKG,
  getReopeningDatePrimary, saveReopeningDatePrimary,
  getReopeningDateJHS, saveReopeningDateJHS,
  getScoreRecords, saveScoreRecords,
  getAttendanceRecords, saveAttendanceRecords,
  getInterestRecords, saveInterestRecords,
  getCommentRecords, saveCommentRecords,
  getJhsSubmissions,
  calculateGradeForScore,
  getGradingSystem,
  saveGradingSystem,
  getClassLevel,
  getSubjectsForClass,
  getReportCardOptions,
  saveReportCardOptions,
  getClassTeacherName,
  getActiveSchoolBranding,
  verifyAdminPasscode
} from '../lib/storage';

const CLASSES = ['KG1', 'KG2', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9'];
const JHS_CLASSES = ['B7', 'B8', 'B9'];

export default function AdminPortal({
  isSuperAdmin = false,
  isSystemExpired = false,
  onSystemExpiredChange,
  onLogout
}: {
  isSuperAdmin?: boolean;
  isSystemExpired?: boolean;
  onSystemExpiredChange?: (val: boolean) => void;
  onLogout?: () => void;
}) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [publishedResults, setPublishedResults] = useState<PublishedResults[]>([]);
  const [schoolBranding, setSchoolBranding] = useState<SchoolBranding>(() => getActiveSchoolBranding());
  const [logoBase64, setLogoBase64] = useState<string>('');

  useEffect(() => {
    const syncBranding = () => {
      const b = getActiveSchoolBranding();
      setSchoolBranding(b);
      getLogoBase64(b.logoUrl, b.name).then(setLogoBase64).catch(() => {
        setLogoBase64(b.logoUrl || generateSchoolCrestDataUrl(b.name));
      });
    };
    syncBranding();
    window.addEventListener('sms_schools_updated', syncBranding);
    window.addEventListener('sms_school_changed', syncBranding);
    return () => {
      window.removeEventListener('sms_schools_updated', syncBranding);
      window.removeEventListener('sms_school_changed', syncBranding);
    };
  }, []);

  // Clear Database states
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [clearOptions, setClearOptions] = useState({
    students: false,
    staff: false,
    subjects: false,
    scores: false,
    attendance: false,
    grading: false,
    settings: false,
  });

  // Form states
  const [subjectName, setSubjectName] = useState('');
  const [subjectLevel, setSubjectLevel] = useState<'KG' | 'B1-B3' | 'B4-B6' | 'B7-B9' | 'All'>('All');
  const [filterLevel, setFilterLevel] = useState<'All' | 'KG' | 'B1-B3' | 'B4-B6' | 'B7-B9'>('All');
  
  const [staffId, setStaffId] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffClass, setStaffClass] = useState('B6');
  const [staffPhone, setStaffPhone] = useState('');

  // JHS staff states
  const [isJhs, setIsJhs] = useState(false);
  const [jhsSubjects, setJhsSubjects] = useState<string[]>([]);
  const [jhsClasses, setJhsClasses] = useState<string[]>([]);
  const [isMainTeacher, setIsMainTeacher] = useState(false);
  const [mainJhsClasses, setMainJhsClasses] = useState<string[]>([]);

  const [studentAdmission, setStudentAdmission] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentGender, setStudentGender] = useState<'Male' | 'Female'>('Male');
  const [studentClass, setStudentClass] = useState('B6');
  const [studentPhone, setStudentPhone] = useState('');

  // Active tab
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'subjects' | 'staff' | 'students' | 'results' | 'delete' | 'promotion' | 'settings' | 'print' | 'monitor' | 'expired' | 'grading' | 'progress' | 'report_config' | 'analyzer' | 'schools'>('overview');

  const [configUnlocked, setConfigUnlocked] = useState(false);
  const [configUnlockPassword, setConfigUnlockPassword] = useState('');
  const [configUnlockError, setConfigUnlockError] = useState<string | null>(null);

  // Auto-lock report card config when leaving the tab
  useEffect(() => {
    if (activeSubTab !== 'report_config') {
      setConfigUnlocked(false);
      setConfigUnlockPassword('');
      setConfigUnlockError(null);
    }
  }, [activeSubTab]);

  // Grading form state
  const [selectedGradingLevel, setSelectedGradingLevel] = useState<'KG' | 'B1-B6' | 'B7-B8'>('B1-B6');
  const [gradingSettings, setGradingSettings] = useState<GradeSetting[]>([]);
  const [newGradeName, setNewGradeName] = useState('');
  const [newMinScore, setNewMinScore] = useState('');
  const [newMaxScore, setNewMaxScore] = useState('');
  const [newRemark, setNewRemark] = useState('');

  // Print states
  const [printClassSelected, setPrintClassSelected] = useState('All');
  const [printStudentSelected, setPrintStudentSelected] = useState<ReportCard | null>(null);
  const [selectedIdCardStudent, setSelectedIdCardStudent] = useState<Student | null>(null);
  const [printIdCardStudent, setPrintIdCardStudent] = useState<Student | null>(null);

  const [reportCardOptions, setReportCardOptions] = useState(() => getReportCardOptions());

  // Monitor states
  const [monitorStaffId, setMonitorStaffId] = useState('');

  // Progress & Correction Dashboard states
  const [selectedProgressClass, setSelectedProgressClass] = useState('B6');
  const [searchProgressQuery, setSearchProgressQuery] = useState('');
  const [adminCorrectionStudent, setAdminCorrectionStudent] = useState<Student | null>(null);
  const [adminCorrectionScores, setAdminCorrectionScores] = useState<Record<string, { classScore60: string; examScore100: string }>>({});
  const [adminCorrectionAttendance, setAdminCorrectionAttendance] = useState<string>('');
  const [adminCorrectionInterests, setAdminCorrectionInterests] = useState<string>('');
  const [adminCorrectionComments, setAdminCorrectionComments] = useState<string>('');

  // Academic Settings states
  const [academicYearSetting, setAcademicYearSetting] = useState('');
  const [academicTermSetting, setAcademicTermSetting] = useState('');
  const [headteacherNameSetting, setHeadteacherNameSetting] = useState('');
  const [attendanceKG, setAttendanceKG] = useState(0);
  const [attendancePrimary, setAttendancePrimary] = useState(0);
  const [attendanceJHS, setAttendanceJHS] = useState(0);
  const [vacationKG, setVacationKG] = useState('');
  const [vacationPrimary, setVacationPrimary] = useState('');
  const [vacationJHS, setVacationJHS] = useState('');
  const [reopeningKG, setReopeningKG] = useState('');
  const [reopeningPrimary, setReopeningPrimary] = useState('');
  const [reopeningJHS, setReopeningJHS] = useState('');

  // Promotion states
  const [promotionType, setPromotionType] = useState<'promote' | 'demote'>('promote');
  const [selectedStudentForDemotion, setSelectedStudentForDemotion] = useState('');
  const [demotionClass, setDemotionClass] = useState('B1');
  const [demotionReasonText, setDemotionReasonText] = useState('');
  const [selectedClassesForBulk, setSelectedClassesForBulk] = useState<string[]>([]);

  // Delete states
  const [deleteFilterClass, setDeleteFilterClass] = useState('All');
  const [deletingStudentItem, setDeletingStudentItem] = useState<Student | null>(null);
  const [deletingStaffItem, setDeletingStaffItem] = useState<Staff | null>(null);

  // Status & UI confirmation dialog states
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  // Correction Mode
  const [selectedClassResults, setSelectedClassResults] = useState<PublishedResults | null>(null);
  const [editingReportCard, setEditingReportCard] = useState<ReportCard | null>(null);

  useEffect(() => {
    loadAllData();
    window.addEventListener('sms_data_updated', loadAllData);
    return () => window.removeEventListener('sms_data_updated', loadAllData);
  }, []);

  useEffect(() => {
    setGradingSettings(getGradingSystem(selectedGradingLevel));
  }, [selectedGradingLevel]);

  const loadAllData = () => {
    setSubjects(getSubjects());
    setStudents(getStudents());
    setStaff(getStaff());
    setPublishedResults(getPublishedResults());

    // Global academic settings
    setAcademicYearSetting(getAcademicYear());
    setAcademicTermSetting(getAcademicTerm());
    setHeadteacherNameSetting(getHeadteacherName());
    setAttendanceKG(getTotalAttendanceKG());
    setAttendancePrimary(getTotalAttendancePrimary());
    setAttendanceJHS(getTotalAttendanceJHS());
    setVacationKG(getVacationDateKG());
    setVacationPrimary(getVacationDatePrimary());
    setVacationJHS(getVacationDateJHS());
    setReopeningKG(getReopeningDateKG());
    setReopeningPrimary(getReopeningDatePrimary());
    setReopeningJHS(getReopeningDateJHS());
  };

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const downloadElementAsPDF = async (elementId: string, filename: string) => {
    setIsExportingPdf(true);
    try {
      await exportElementToPdf({
        elementId,
        filename,
        orientation: 'portrait',
        format: 'letter',
        margin: 0.25,
        widthOverride: elementId === 'student-id-card-preview-container' ? '7.5in' : '7.9in',
        schoolName: schoolBranding.name,
        schoolLogoUrl: schoolBranding.logoUrl,
        fallbackLogoSrc: logoBase64 || generateSchoolCrestDataUrl(schoolBranding.name)
      });
      showToast('success', 'PDF downloaded successfully.');
    } catch (err) {
      console.error('Admin PDF export failed:', err);
      showToast('error', 'Could not download PDF automatically. Please try Print and choose "Save as PDF".');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const copyStudentLoginLink = (admissionNumber: string) => {
    try {
      const schoolParam = schoolBranding.isDefaultSchool ? '' : `&school=${encodeURIComponent(schoolBranding.id)}`;
      const loginLink = `${window.location.origin}${window.location.pathname}?portal=student&id=${encodeURIComponent(admissionNumber)}${schoolParam}`;
      navigator.clipboard.writeText(loginLink);
      showToast('success', `Copied link! Student "${admissionNumber}" can use it to login directly on phone.`);
    } catch (err) {
      showToast('error', 'Failed to copy link.');
    }
  };

  const copyStaffLoginLink = (staffId: string) => {
    try {
      const schoolParam = schoolBranding.isDefaultSchool ? '' : `&school=${encodeURIComponent(schoolBranding.id)}`;
      const loginLink = `${window.location.origin}${window.location.pathname}?portal=staff&id=${encodeURIComponent(staffId)}${schoolParam}`;
      navigator.clipboard.writeText(loginLink);
      showToast('success', `Copied link! Staff "${staffId}" can use it to login directly on phone.`);
    } catch (err) {
      showToast('error', 'Failed to copy link.');
    }
  };

  // Grading system management
  const handleAddGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGradeName.trim()) {
      showToast('error', 'Please enter a Grade name (e.g. "1" or "A1")');
      return;
    }
    const min = parseInt(newMinScore);
    const max = parseInt(newMaxScore);
    if (isNaN(min) || min < 0 || min > 100) {
      showToast('error', 'Min Score must be a number between 0 and 100');
      return;
    }
    if (isNaN(max) || max < 0 || max > 100) {
      showToast('error', 'Max Score must be a number between 0 and 100');
      return;
    }
    if (min > max) {
      showToast('error', 'Min Score cannot be greater than Max Score');
      return;
    }

    const newGrade: GradeSetting = {
      id: Date.now().toString(),
      grade: newGradeName.trim().toUpperCase(),
      minScore: min,
      maxScore: max,
      remark: newRemark.trim() || 'PASS'
    };

    const updated = [...gradingSettings, newGrade];
    saveGradingSystem(selectedGradingLevel, updated);
    setGradingSettings(updated);

    // Clear form
    setNewGradeName('');
    setNewMinScore('');
    setNewMaxScore('');
    setNewRemark('');
    showToast('success', `Grade ${newGrade.grade} added to level ${selectedGradingLevel} system!`);
  };

  const handleRemoveGrade = (id: string) => {
    const updated = gradingSettings.filter(g => g.id !== id);
    saveGradingSystem(selectedGradingLevel, updated);
    setGradingSettings(updated);
    showToast('success', `Grade tier removed successfully!`);
  };

  const handleResetToDefaultBECE = () => {
    const defaultBece: GradeSetting[] = [
      { id: 'bece-1', grade: '1', minScore: 90, maxScore: 100, remark: 'HIGHEST' },
      { id: 'bece-2', grade: '2', minScore: 80, maxScore: 89, remark: 'HIGHER' },
      { id: 'bece-3', grade: '3', minScore: 70, maxScore: 79, remark: 'HIGH' },
      { id: 'bece-4', grade: '4', minScore: 60, maxScore: 69, remark: 'HIGH MEDIUM' },
      { id: 'bece-5', grade: '5', minScore: 55, maxScore: 59, remark: 'MEDIUM' },
      { id: 'bece-6', grade: '6', minScore: 50, maxScore: 54, remark: 'LOW MEDIUM' },
      { id: 'bece-7', grade: '7', minScore: 40, maxScore: 49, remark: 'LOW' },
      { id: 'bece-8', grade: '8', minScore: 35, maxScore: 39, remark: 'LOWER' },
      { id: 'bece-9', grade: '9', minScore: 0, maxScore: 34, remark: 'LOWEST' },
    ];
    saveGradingSystem(selectedGradingLevel, defaultBece);
    setGradingSettings(defaultBece);
    showToast('success', `Restored default BECE Grading system for level ${selectedGradingLevel}!`);
  };

  // Add Subject
  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) return;
    
    const lowercaseName = subjectName.trim().toLowerCase();
    if (subjects.some(sub => sub.name.toLowerCase() === lowercaseName && (sub.level || 'All') === subjectLevel)) {
      showToast('error', `Subject "${subjectName.trim()}" is already registered for level "${subjectLevel}".`);
      return;
    }

    const newSubject: Subject = {
      id: 'SUB-' + Date.now(),
      name: subjectName.trim(),
      level: subjectLevel
    };

    const updated = [...subjects, newSubject];
    setSubjects(updated);
    saveSubjects(updated);
    setSubjectName('');
    showToast('success', `Subject "${newSubject.name}" registered successfully.`);
  };

  // Delete Subject
  const handleDeleteSubject = (id: string, name: string) => {
    setConfirmDialog({
      title: 'Delete Curriculum Subject?',
      message: `Are you sure you want to delete subject "${name}"? All related grades entered by teachers may be affected.`,
      confirmLabel: 'Delete Subject',
      danger: true,
      onConfirm: async () => {
        const updated = subjects.filter(sub => sub.id !== id);
        setSubjects(updated);
        saveSubjects(updated);
        await deleteSubject(id);
        showToast('success', `Subject "${name}" deleted.`);
      }
    });
  };

  // Add Staff
  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffId.trim() || !staffName.trim()) return;

    const formattedStaffId = staffId.trim().toUpperCase();

    if (staff.some(s => s.staffId.toUpperCase() === formattedStaffId)) {
      showToast('error', `A staff member with ID "${staffId}" is already registered.`);
      return;
    }

    const finalizeNonJhsStaff = (reassignExisting: boolean) => {
      const baseList = reassignExisting
        ? staff.map(s => (!s.isB7ToB9 && s.className === staffClass) ? { ...s, className: '' } : s)
        : staff;
      const newStaff: Staff = {
        staffId: formattedStaffId,
        name: staffName.trim(),
        className: staffClass,
        phone: staffPhone.trim() || undefined
      };
      const updatedStaffList = [...baseList, newStaff];
      setStaff(updatedStaffList);
      saveStaff(updatedStaffList);

      setStaffId('');
      setStaffName('');
      setStaffPhone('');
      setJhsSubjects([]);
      setJhsClasses([]);
      setIsMainTeacher(false);
      setMainJhsClasses([]);
      setIsJhs(false);
      showToast('success', `Staff member "${newStaff.name}" registered successfully.`);
    };

    if (isJhs) {
      if (jhsClasses.length === 0) {
        showToast('error', 'Please assign at least one JHS class to the teacher.');
        return;
      }
      if (jhsSubjects.length === 0) {
        showToast('error', 'Please assign at least one curriculum subject to the teacher.');
        return;
      }
      if (isMainTeacher && mainJhsClasses.length === 0) {
        showToast('error', 'Please specify which class the teacher is the Main Class Teacher for.');
        return;
      }

      const newStaff: Staff = {
        staffId: formattedStaffId,
        name: staffName.trim(),
        className: isMainTeacher ? mainJhsClasses[0] : '', // first main class for simple displays
        isB7ToB9: true,
        assignedSubjects: jhsSubjects,
        assignedClasses: jhsClasses,
        isMainClassTeacher: isMainTeacher,
        mainClasses: mainJhsClasses,
        phone: staffPhone.trim() || undefined
      };
      const updatedStaffList = [...staff, newStaff];
      setStaff(updatedStaffList);
      saveStaff(updatedStaffList);

      setStaffId('');
      setStaffName('');
      setStaffPhone('');
      setJhsSubjects([]);
      setJhsClasses([]);
      setIsMainTeacher(false);
      setMainJhsClasses([]);
      setIsJhs(false);
      showToast('success', `Staff member "${newStaff.name}" registered successfully.`);
    } else {
      const existingTeacher = staff.find(s => !s.isB7ToB9 && s.className === staffClass);
      if (existingTeacher) {
        setConfirmDialog({
          title: `Reassign Class ${staffClass}?`,
          message: `Class ${staffClass} is already assigned to "${existingTeacher.name}". Do you want to reassign this class to "${staffName.trim()}"?`,
          confirmLabel: 'Reassign & Register',
          danger: false,
          onConfirm: () => finalizeNonJhsStaff(true)
        });
        return;
      }
      finalizeNonJhsStaff(false);
    }
  };

  // Delete Staff
  const handleDeleteStaff = (id: string, name: string) => {
    setConfirmDialog({
      title: 'Remove Staff Member?',
      message: `Are you sure you want to remove staff member "${name}" (${id})?`,
      confirmLabel: 'Remove Staff',
      danger: true,
      onConfirm: async () => {
        const updated = staff.filter(s => s.staffId !== id);
        setStaff(updated);
        saveStaff(updated);
        await deleteStaff(id);
        showToast('success', 'Staff member removed.');
      }
    });
  };

  // Add Student
  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentAdmission.trim() || !studentName.trim()) return;

    const formattedAdmission = studentAdmission.trim().toUpperCase();

    if (students.some(s => s.admissionNumber === formattedAdmission)) {
      showToast('error', `A student with Admission Number "${formattedAdmission}" is already registered.`);
      return;
    }

    const newStudent: Student = {
      admissionNumber: formattedAdmission,
      name: studentName.trim(),
      gender: studentGender,
      className: studentClass,
      phone: studentPhone.trim() || undefined
    };

    const updated = [...students, newStudent];
    setStudents(updated);
    saveStudents(updated);
    setStudentAdmission('');
    setStudentName('');
    setStudentPhone('');
    showToast('success', `Student "${newStudent.name}" enrolled successfully in ${newStudent.className}.`);
  };

  // Delete Student
  const handleDeleteStudent = (admissionNum: string, name: string) => {
    setConfirmDialog({
      title: 'Delete Enrolled Student?',
      message: `Are you sure you want to delete student "${name}" (${admissionNum})?`,
      confirmLabel: 'Delete Student',
      danger: true,
      onConfirm: async () => {
        const updated = students.filter(s => s.admissionNumber !== admissionNum);
        setStudents(updated);
        saveStudents(updated);
        await deleteStudent(admissionNum);
        showToast('success', `Student "${name}" deleted.`);
      }
    });
  };

  const executeDeleteStudentModal = async () => {
    if (!deletingStudentItem) return;
    const updated = students.filter(s => s.admissionNumber !== deletingStudentItem.admissionNumber);
    setStudents(updated);
    saveStudents(updated);
    await deleteStudent(deletingStudentItem.admissionNumber);
    setDeletingStudentItem(null);
    showToast('success', `Student "${deletingStudentItem.name}" deleted.`);
  };

  const executeDeleteStaffModal = async () => {
    if (!deletingStaffItem) return;
    const updated = staff.filter(s => s.staffId !== deletingStaffItem.staffId);
    setStaff(updated);
    saveStaff(updated);
    await deleteStaff(deletingStaffItem.staffId);
    setDeletingStaffItem(null);
    showToast('success', `Staff member "${deletingStaffItem.name}" deleted.`);
  };

  // Trigger Online Publication of report cards
  const handlePublishOnline = (className: string) => {
    const updated = publishedResults.map(p => {
      if (p.className === className) {
        return { ...p, isOnline: true };
      }
      return p;
    });
    setPublishedResults(updated);
    savePublishedResults(updated);
    showToast('success', `Results for ${className} are now published ONLINE! Students can access them.`);
  };

  // Retract publication
  const handleRetractOnline = (className: string) => {
    const updated = publishedResults.map(p => {
      if (p.className === className) {
        return { ...p, isOnline: false };
      }
      return p;
    });
    setPublishedResults(updated);
    savePublishedResults(updated);
    showToast('success', `Results for ${className} are taken offline.`);
  };

  // Promotion and Demotion Handlers
  const handleDemoteStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForDemotion || !demotionClass || !demotionReasonText.trim()) {
      showToast('error', 'Please fill in all demotion fields.');
      return;
    }
    const student = students.find(s => s.admissionNumber === selectedStudentForDemotion);
    if (!student) {
      showToast('error', 'Student not found.');
      return;
    }

    const originalClass = student.className;
    const updatedStudents = students.map(s => {
      if (s.admissionNumber === selectedStudentForDemotion) {
        return {
          ...s,
          className: demotionClass,
          demotionReason: demotionReasonText.trim(),
          demotedFromClass: originalClass
        };
      }
      return s;
    });

    setStudents(updatedStudents);
    saveStudents(updatedStudents);
    setSelectedStudentForDemotion('');
    setDemotionReasonText('');
    showToast('success', `Student "${student.name}" demoted to ${demotionClass}. Reason recorded.`);
  };

  const handleBulkPromotion = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedClassesForBulk.length === 0) {
      showToast('error', 'Please select at least one class for bulk promotion.');
      return;
    }

    const promotionMap: Record<string, string> = {
      'KG1': 'KG2',
      'KG2': 'B1',
      'B1': 'B2',
      'B2': 'B3',
      'B3': 'B4',
      'B4': 'B5',
      'B5': 'B6',
      'B6': 'B7',
      'B7': 'B8',
      'B8': 'B9',
      'B9': 'Graduated'
    };

    let count = 0;
    const updatedStudents = students.map(s => {
      if (selectedClassesForBulk.includes(s.className)) {
        const nextClass = promotionMap[s.className] || s.className;
        if (nextClass !== s.className) {
          count++;
          return {
            ...s,
            className: nextClass,
            demotionReason: undefined,
            demotedFromClass: undefined
          };
        }
      }
      return s;
    });

    setStudents(updatedStudents);
    saveStudents(updatedStudents);
    setSelectedClassesForBulk([]);
    showToast('success', `Bulk promotion complete! ${count} students successfully promoted.`);
  };

  const handleSaveTerms = (e: React.FormEvent) => {
    e.preventDefault();
    saveAcademicYear(academicYearSetting);
    saveAcademicTerm(academicTermSetting);
    saveHeadteacherName(headteacherNameSetting);
    showToast('success', 'Academic calendar year, term, and headteacher name saved successfully.');
  };

  const handleSaveAttendance = (e: React.FormEvent) => {
    e.preventDefault();
    saveTotalAttendanceKG(attendanceKG);
    saveTotalAttendancePrimary(attendancePrimary);
    saveTotalAttendanceJHS(attendanceJHS);
    showToast('success', 'Total attendance limits updated for all levels.');
  };

  const handleSaveVacation = (e: React.FormEvent) => {
    e.preventDefault();
    saveVacationDateKG(vacationKG);
    saveVacationDatePrimary(vacationPrimary);
    saveVacationDateJHS(vacationJHS);
    saveReopeningDateKG(reopeningKG);
    saveReopeningDatePrimary(reopeningPrimary);
    saveReopeningDateJHS(reopeningJHS);
    showToast('success', 'Academic dates updated successfully.');
  };

  // Open correction modal for a specific student report card
  const handleOpenCorrection = (card: ReportCard, classRes: PublishedResults) => {
    setSelectedClassResults(classRes);
    // Deep clone the report card to allow cancelable modifications
    setEditingReportCard(JSON.parse(JSON.stringify(card)));
  };

  // Handle saving of corrected score values
  const handleSaveCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReportCard || !selectedClassResults) return;

    // Recalculate converted scores & totals for the edited student
    const updatedSubjectScores = editingReportCard.subjectScores.map(sub => {
      const classScore50 = parseFloat(((sub.classScore60 * 50) / 60).toFixed(2));
      const examScore50 = parseFloat(((sub.examScore100 * 50) / 100).toFixed(2));
      const total100 = parseFloat((classScore50 + examScore50).toFixed(2));
      return {
        ...sub,
        classScore50,
        examScore50,
        total100
      };
    });

    const overallTotal = parseFloat(updatedSubjectScores.reduce((acc, curr) => acc + curr.total100, 0).toFixed(2));

    const updatedCard: ReportCard = {
      ...editingReportCard,
      subjectScores: updatedSubjectScores,
      overallTotal
    };

    // We must now re-rank all student report cards in this class based on their corrected totals
    const otherCards = selectedClassResults.reportCards.filter(c => c.admissionNumber !== updatedCard.admissionNumber);
    const allCardsMerged = [...otherCards, updatedCard];

    // Rank class report cards by overallTotal descending
    allCardsMerged.sort((a, b) => b.overallTotal - a.overallTotal);
    const rankedCards = allCardsMerged.map((card, index) => ({
      ...card,
      overallPosition: index + 1
    }));

    // For each subject, we must also recalculate subject positions
    subjects.forEach(subject => {
      const subjectScoresList = rankedCards.map(c => {
        const score = c.subjectScores.find(s => s.subjectName === subject.name);
        return {
          admissionNumber: c.admissionNumber,
          total: score ? score.total100 : 0
        };
      });

      // Sort descending
      subjectScoresList.sort((a, b) => b.total - a.total);

      // Assign ranking positions
      rankedCards.forEach(c => {
        const subScore = c.subjectScores.find(s => s.subjectName === subject.name);
        if (subScore) {
          const rankIndex = subjectScoresList.findIndex(x => x.admissionNumber === c.admissionNumber);
          subScore.subjectPosition = rankIndex + 1;
        }
      });
    });

    // Update state and localStorage
    const updatedPublished = publishedResults.map(p => {
      if (p.className === selectedClassResults.className) {
        return {
          ...p,
          reportCards: rankedCards
        };
      }
      return p;
    });

    setPublishedResults(updatedPublished);
    savePublishedResults(updatedPublished);
    
    setEditingReportCard(null);
    setSelectedClassResults(null);
    showToast('success', `Correction completed. All positions and averages have been auto-recalculated.`);
  };

  // Load and open admin correction modal for a specific student's draft or active details
  const handleOpenAdminCorrection = (student: Student) => {
    setAdminCorrectionStudent(student);

    // 1. Get raw scores
    const rawScores = getScoreRecords().filter(r => r.studentId === student.admissionNumber);
    const scoresMap: Record<string, { classScore60: string; examScore100: string }> = {};
    const allSubjects = getSubjects();
    allSubjects.forEach(sub => {
      const matched = rawScores.find(r => r.subjectId === sub.id);
      scoresMap[sub.id] = {
        classScore60: matched ? matched.classScore.toString() : '',
        examScore100: matched ? matched.examScore.toString() : ''
      };
    });
    setAdminCorrectionScores(scoresMap);

    // 2. Get attendance
    const attRec = getAttendanceRecords().find(r => r.studentId === student.admissionNumber);
    setAdminCorrectionAttendance(attRec ? attRec.daysPresent.toString() : '');

    // 3. Get interests
    const intRec = getInterestRecords().find(r => r.studentId === student.admissionNumber);
    setAdminCorrectionInterests(intRec ? intRec.interest : '');

    // 4. Get comments
    const comRec = getCommentRecords().find(r => r.studentId === student.admissionNumber);
    setAdminCorrectionComments(comRec ? comRec.comment : '');
  };

  // Save admin correction back to raw storage AND to published_results (if published)
  const handleSaveAdminCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminCorrectionStudent) return;

    const studentId = adminCorrectionStudent.admissionNumber;
    const className = adminCorrectionStudent.className;
    const allSubjects = getSubjects();

    // Validate score ranges
    for (const sub of allSubjects) {
      const entry = adminCorrectionScores[sub.id] || { classScore60: '', examScore100: '' };
      const classVal = entry.classScore60 === '' ? NaN : parseFloat(entry.classScore60);
      const examVal = entry.examScore100 === '' ? NaN : parseFloat(entry.examScore100);

      if (!isNaN(classVal) && (classVal < 0 || classVal > 60)) {
        showToast('error', `Class Score for ${sub.name} must be between 0 and 60.`);
        return;
      }
      if (!isNaN(examVal) && (examVal < 0 || examVal > 100)) {
        showToast('error', `Exam Score for ${sub.name} must be between 0 and 100.`);
        return;
      }
    }

    // 1. Save Raw Score records
    const existingScores = [...getScoreRecords()];
    // Filter out previous scores of this student for assigned subjects
    const otherScores = existingScores.filter(r => r.studentId !== studentId);
    const newScores: ScoreRecord[] = [];

    allSubjects.forEach(sub => {
      const entry = adminCorrectionScores[sub.id] || { classScore60: '', examScore100: '' };
      if (entry.classScore60 !== '' || entry.examScore100 !== '') {
        newScores.push({
          studentId,
          subjectId: sub.id,
          classScore: entry.classScore60 !== '' ? parseFloat(entry.classScore60) : 0,
          examScore: entry.examScore100 !== '' ? parseFloat(entry.examScore100) : 0
        });
      }
    });

    saveScoreRecords([...otherScores, ...newScores]);

    // 2. Save Attendance
    if (adminCorrectionAttendance !== '') {
      const existingAtt = [...getAttendanceRecords()];
      const otherAtt = existingAtt.filter(r => r.studentId !== studentId);
      saveAttendanceRecords([
        ...otherAtt,
        { studentId, daysPresent: parseInt(adminCorrectionAttendance) || 0 }
      ]);
    }

    // 3. Save Interests
    if (adminCorrectionInterests !== '') {
      const existingInt = [...getInterestRecords()];
      const otherInt = existingInt.filter(r => r.studentId !== studentId);
      saveInterestRecords([
        ...otherInt,
        { studentId, interest: adminCorrectionInterests }
      ]);
    }

    // 4. Save Comments/Remarks
    if (adminCorrectionComments !== '') {
      const existingCom = [...getCommentRecords()];
      const otherCom = existingCom.filter(r => r.studentId !== studentId);
      saveCommentRecords([
        ...otherCom,
        { studentId, comment: adminCorrectionComments }
      ]);
    }

    // 5. Update Published Results (if this student's class has already been published)
    const existingPublished = [...getPublishedResults()];
    const classPublishDoc = existingPublished.find(p => p.className === className);

    if (classPublishDoc) {
      // Re-calculate this student's report card from corrected fields
      const updatedReportCards = classPublishDoc.reportCards.map(card => {
        if (card.admissionNumber === studentId) {
          // Rebuild subject scores
          const updatedSubjectScores = allSubjects.map(sub => {
            const entry = adminCorrectionScores[sub.id] || { classScore60: '0', examScore100: '0' };
            const c60 = parseFloat(entry.classScore60) || 0;
            const e100 = parseFloat(entry.examScore100) || 0;
            const classScore50 = parseFloat(((c60 * 50) / 60).toFixed(2));
            const examScore50 = parseFloat(((e100 * 50) / 100).toFixed(2));
            const total100 = parseFloat((classScore50 + examScore50).toFixed(2));
            
            const level = getClassLevel(className);
            const grades = getGradingSystem(level);
            const matchedGrade = grades.find(g => total100 >= g.minScore && total100 <= g.maxScore);
            const grade = matchedGrade ? matchedGrade.grade : '-';
            const remark = matchedGrade ? matchedGrade.remark : '-';

            return {
              subjectName: sub.name,
              classScore60: c60,
              examScore100: e100,
              classScore50,
              examScore50,
              total100,
              grade,
              remark,
              subjectPosition: 1 // Will be re-ranked
            };
          });

          const overallTotal = parseFloat(updatedSubjectScores.reduce((acc, curr) => acc + curr.total100, 0).toFixed(2));

          return {
            ...card,
            subjectScores: updatedSubjectScores,
            overallTotal,
            attendancePresent: parseInt(adminCorrectionAttendance) || card.attendancePresent,
            interest: adminCorrectionInterests || card.interest,
            comment: adminCorrectionComments || card.comment
          };
        }
        return card;
      });

      // Rank cards
      updatedReportCards.sort((a, b) => b.overallTotal - a.overallTotal);
      const rankedCards = updatedReportCards.map((card, index) => ({
        ...card,
        overallPosition: index + 1
      }));

      // Re-rank subject positions
      allSubjects.forEach(subject => {
        const subjectScoresList = rankedCards.map(c => {
          const score = c.subjectScores.find(s => s.subjectName === subject.name);
          return {
            admissionNumber: c.admissionNumber,
            total: score ? score.total100 : 0
          };
        });

        subjectScoresList.sort((a, b) => b.total - a.total);

        rankedCards.forEach(c => {
          const subScore = c.subjectScores.find(s => s.subjectName === subject.name);
          if (subScore) {
            const rankIndex = subjectScoresList.findIndex(x => x.admissionNumber === c.admissionNumber);
            subScore.subjectPosition = rankIndex + 1;
          }
        });
      });

      // Update in collection
      const newPublished = existingPublished.map(p => {
        if (p.className === className) {
          return {
            ...p,
            reportCards: rankedCards
          };
        }
        return p;
      });

      setPublishedResults(newPublished);
      savePublishedResults(newPublished);
    }

    setAdminCorrectionStudent(null);
    showToast('success', `All corrections for ${adminCorrectionStudent.name} have been successfully saved and synchronized in real-time!`);
  };

  const handleFullReset = () => {
    setIsClearModalOpen(true);
  };

  const executeClearSelected = async () => {
    const noneSelected = !Object.values(clearOptions).some(val => val);
    if (noneSelected) {
      showToast('error', 'Please select at least one database category to clear.');
      return;
    }

    setConfirmDialog({
      title: 'Confirm Permanent Database Clear',
      message: 'Are you sure you want to delete the selected database records? This action is permanent and cannot be undone.',
      confirmLabel: 'Yes, Clear Selected',
      danger: true,
      onConfirm: async () => {
        await clearSelectedData(clearOptions);
        loadAllData();
        setIsClearModalOpen(false);
        setClearOptions({
          students: false,
          staff: false,
          subjects: false,
          scores: false,
          attendance: false,
          grading: false,
          settings: false,
        });
        showToast('success', 'Selected database records have been successfully cleared.');
      }
    });
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-4 md:p-6 space-y-6" id="admin-workspace">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between bg-slate-900 text-white rounded-3xl p-6 md:p-8 shadow-xl border border-slate-800 gap-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <img 
            src={logoBase64 || schoolBranding.logoUrl} 
            alt={schoolBranding.name} 
            className="w-16 h-16 object-contain rounded-2xl bg-white p-1 shrink-0"
            referrerPolicy="no-referrer"
          />
          <div>
            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs tracking-wider uppercase">
              <Settings className="w-4 h-4 animate-spin-slow" /> Administrator Core Control Panel
            </div>
            <h2 className="font-display font-black text-3xl mt-1 tracking-tight">{schoolBranding.name} Admin</h2>
            <p className="text-slate-400 text-xs mt-1">Enroll pupils, manage school staff, register academic subjects, and review/publish terminal report cards.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button 
            onClick={handleFullReset}
            className="bg-slate-800 hover:bg-red-950 hover:text-red-300 py-2.5 px-4 rounded-xl text-xs font-semibold border border-slate-700 hover:border-red-900 transition-all active:scale-95"
          >
            Clear Database
          </button>
          {onLogout && (
            <button 
              onClick={onLogout}
              className="bg-red-600 hover:bg-red-700 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-white" /> Logout Admin
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className={`p-4 rounded-xl text-xs font-bold shadow-md border animate-fade-in flex items-center gap-2.5 ${
          toast.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-100' : 'bg-red-50 text-red-800 border-red-100'
        }`}>
          {toast.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* BACK TO DIRECTORY BUTTON (Shown only when a specific module page is opened) */}
      {activeSubTab !== 'overview' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-4 mb-2 gap-3">
          <button
            onClick={() => setActiveSubTab('overview')}
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-850 text-white font-black py-3 px-6 rounded-2xl shadow-md transition-all hover:scale-101 active:scale-98 text-xs uppercase tracking-wider cursor-pointer border-0"
            id="back-to-admin-directory"
          >
            <span>← Back to Admin Directory Menu</span>
          </button>
          <div className="text-xs font-black text-slate-600 uppercase tracking-wider bg-slate-900/5 border border-slate-200/60 py-1.5 px-3 rounded-xl w-fit">
            Viewing Panel: <strong className="text-slate-900">{activeSubTab.toUpperCase()}</strong>
          </div>
        </div>
      )}

      {/* TAB CONTENT SPACES */}
      
      {/* 1. OVERVIEW TAB / CORE ADMINISTRATIVE DIRECTORY */}
      {activeSubTab === 'overview' && (
        <div className="space-y-8 animate-fade-in" id="admin-directory-dashboard">
          
          {/* STATS ROW */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200/60 shadow-xs text-center">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Enrolled Students</p>
              <h3 className="text-3xl font-display font-black text-slate-900 mt-1">{students.length}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Pupils in KG1 to B9</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200/60 shadow-xs text-center">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Registered Staff</p>
              <h3 className="text-3xl font-display font-black text-slate-900 mt-1">{staff.length}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Assigned School Faculty</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200/60 shadow-xs text-center">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Active Subjects</p>
              <h3 className="text-3xl font-display font-black text-slate-900 mt-1">{subjects.length}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Academic courses</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200/60 shadow-xs text-center">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Published Classes</p>
              <h3 className="text-3xl font-display font-black text-slate-900 mt-1">
                {publishedResults.filter(p => p.isOnline).length} / {publishedResults.length}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Live results online</p>
            </div>
          </div>

          {/* SPACIOUS DIRECTORY HEADER */}
          <div className="border-t border-slate-200 pt-6">
            <h3 className="font-display font-black text-xl text-slate-900 uppercase tracking-tight">
              Administrative Core Modules Directory
            </h3>
            <p className="text-xs text-slate-500 mt-1">Select an administrative task from the portal sections below to open its dedicated configuration panel.</p>
          </div>

          {/* STACKED DIRECTORY CARDS (GRID OF LARGE SPACIOUS CARD BLOCKS) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5" id="admin-directory-cards">
            {[
              { id: 'students', label: 'Enroll New Pupils', icon: UserPlus, desc: 'Register new students, update gender profiles, assign classrooms, and copy direct parent/student portal links.', accent: 'emerald', iconBg: 'bg-emerald-50 text-emerald-600', btnBg: 'bg-emerald-600 hover:bg-emerald-700' },
              { id: 'subjects', label: 'Register Subjects', icon: BookOpen, desc: 'Define school-wide academic courses and curriculum subjects so teachers can calculate continuous assessment grades.', accent: 'teal', iconBg: 'bg-teal-50 text-teal-600', btnBg: 'bg-teal-600 hover:bg-teal-700' },
              { id: 'staff', label: 'Register Faculty Staff', icon: UserCheck, desc: 'Register class teachers and JHS subject teachers. Set their designated classroom roles and copy login links.', accent: 'blue', iconBg: 'bg-blue-50 text-blue-600', btnBg: 'bg-blue-600 hover:bg-blue-700' },
              { id: 'results', label: 'Published Results Desk', icon: FileText, desc: 'Verify terminal assessment reports submitted by teachers. Publish live student grading results online or retract them.', accent: 'rose', iconBg: 'bg-rose-50 text-rose-600', btnBg: 'bg-rose-600 hover:bg-rose-700' },
              { id: 'analyzer', label: 'Analyzer', icon: BarChart3, desc: 'Assign Basic 9 teachers for BECE Mock, review submitted mark sheets, generate 4 Core + Best 2 Electives summary, and print or export PDF.', accent: 'teal', iconBg: 'bg-teal-50 text-teal-600', btnBg: 'bg-teal-600 hover:bg-teal-700' },
              { id: 'progress', label: 'Report Card Progress Desk', icon: ClipboardList, desc: 'Real-time dashboard tracking score completions. Open student draft reports and perform administrative overrides.', accent: 'indigo', iconBg: 'bg-indigo-50 text-indigo-600', btnBg: 'bg-indigo-600 hover:bg-indigo-700' },
              { id: 'print', label: 'Print Reports & ID Cards', icon: Printer, desc: 'Preview and bulk-print premium student terminal report cards with watermarks and generate official Student ID cards.', accent: 'orange', iconBg: 'bg-orange-50 text-orange-600', btnBg: 'bg-orange-600 hover:bg-orange-700' },
              { id: 'report_config', label: 'Configure Report Card', icon: Settings, desc: 'Configure school letterhead, logo watermark, rankings, teacher comments, and digital validation keys on the terminal report card.', accent: 'indigo', iconBg: 'bg-indigo-50 text-indigo-600', btnBg: 'bg-indigo-600 hover:bg-indigo-700' },
              { id: 'promotion', label: 'Student Promotion & Demotion', icon: Award, desc: 'Bulk promote classes to the next academic grade at end of term, or record administrative pupil demotions with reasons.', accent: 'purple', iconBg: 'bg-purple-50 text-purple-600', btnBg: 'bg-purple-600 hover:bg-purple-700' },
              { id: 'grading', label: 'Grading System Tiers', icon: Award, desc: 'Configure minimum and maximum grading range thresholds (A1, B2, 1-9) and qualitative remarks for KG, Primary, and JHS levels.', accent: 'amber', iconBg: 'bg-amber-50 text-amber-600', btnBg: 'bg-amber-600 hover:bg-amber-700' },
              { id: 'settings', label: 'Academic Calendar Settings', icon: Settings, desc: 'Update academic terms, active years, vacation deadlines, reopening dates, and total required attendance benchmarks.', accent: 'fuchsia', iconBg: 'bg-fuchsia-50 text-fuchsia-600', btnBg: 'bg-fuchsia-600 hover:bg-fuchsia-700' },
              { id: 'monitor', label: 'Monitor Teacher Fillings', icon: Activity, desc: 'Real-time trace logs of teacher activities. Audit login sessions, saved draft scores, and terminal student reports.', accent: 'pink', iconBg: 'bg-pink-50 text-pink-600', btnBg: 'bg-pink-600 hover:bg-pink-700' },
              { id: 'delete', label: 'Clear Database Operations', icon: Trash2, desc: 'Surgically purge specific tables or fully reset the system database to start a fresh term or clear test records.', accent: 'red', iconBg: 'bg-red-50 text-red-600', btnBg: 'bg-red-600 hover:bg-red-700' },
              ...(schoolBranding.isDefaultSchool ? [{ id: 'schools', label: 'Enroll Schools & Portals', icon: Building2, desc: 'Enroll other partner schools, approve access for their own isolated school workspace, and open or close their portals anytime.', accent: 'emerald', iconBg: 'bg-emerald-50 text-emerald-700', btnBg: 'bg-emerald-600 hover:bg-emerald-700' }] : []),
              ...(isSuperAdmin ? [{ id: 'expired', label: 'License Expired Status', icon: AlertTriangle, desc: 'Simulate system lock or expired subscription status to audit parental and student gatekeeper features.', accent: 'slate', iconBg: 'bg-slate-100 text-slate-800', btnBg: 'bg-slate-800 hover:bg-slate-900' }] : [])
            ].map(card => {
              const Icon = card.icon;
              return (
                <div 
                  key={card.id}
                  onClick={() => setActiveSubTab(card.id as any)}
                  className="bg-white border border-slate-200/80 rounded-3xl p-6 flex flex-col justify-between hover:shadow-lg hover:border-slate-300 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer space-y-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-3">
                        <div className={`p-3 rounded-2xl ${card.iconBg} flex items-center justify-center shrink-0 shadow-xs`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <h4 className="font-display font-black text-lg text-slate-900 tracking-tight leading-none">
                          {card.label}
                        </h4>
                      </div>
                      <p className="text-xs text-slate-500 leading-relaxed font-medium pt-1">
                        {card.desc}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveSubTab(card.id as any);
                    }}
                    className={`w-full py-3 px-5 rounded-2xl text-xs font-black text-white tracking-wider uppercase transition-all flex items-center justify-center gap-2 cursor-pointer border-0 active:scale-97 ${card.btnBg}`}
                  >
                    <span>Open {card.label} Panel</span>
                    <span className="text-xs font-bold leading-none">➔</span>
                  </button>
                </div>
              );
            })}
          </div>

        </div>
      )}

      {/* 2. SUBJECTS TAB */}
      {activeSubTab === 'subjects' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in">
          {/* Add Form */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm h-fit">
            <h3 className="font-display font-bold text-base text-slate-950 mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-500" /> New Curriculum Subject
            </h3>
            <form onSubmit={handleAddSubject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject Name</label>
                <input 
                  type="text"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="e.g. Islamic Studies & History"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-slate-800 outline-none transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject Level / Class Level Choice</label>
                <select
                  value={subjectLevel}
                  onChange={(e) => setSubjectLevel(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-slate-850 outline-none transition-colors font-bold"
                >
                  <option value="All">All Levels (Appears everywhere)</option>
                  <option value="KG">KG Level (KG1 - KG2)</option>
                  <option value="B1-B3">Lower Primary (B1 - B3)</option>
                  <option value="B4-B6">Upper Primary (B4 - B6)</option>
                  <option value="B7-B9">JHS / Basic 7 - 9 (B7 - B9)</option>
                </select>
                <p className="text-[10px] text-slate-400 leading-normal mt-1.5 font-semibold">
                  Select the level to restrict this subject only to specific report cards and teacher portals.
                </p>
              </div>

              <button
                type="submit"
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all shadow-sm"
              >
                Register Subject
              </button>
            </form>
          </div>

          {/* List Display */}
          <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100">
              <h3 className="font-display font-bold text-base text-slate-950">
                Active Registered Subjects ({subjects.length})
              </h3>
              
              {/* Level Filter Tabs */}
              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1 text-xs font-bold text-slate-600 self-start sm:self-auto overflow-x-auto whitespace-nowrap scrollbar-none">
                {['All', 'KG', 'B1-B3', 'B4-B6', 'B7-B9'].map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setFilterLevel(lvl as any)}
                    className={`px-2.5 py-1 rounded-lg transition-all text-[11px] font-black ${
                      filterLevel === lvl 
                        ? 'bg-slate-900 text-white shadow-xs' 
                        : 'hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const filteredList = subjects.filter(sub => {
                if (filterLevel === 'All') return true;
                return (sub.level || 'All') === filterLevel;
              });

              if (filteredList.length === 0) {
                return (
                  <p className="text-xs text-slate-450 py-6 text-center">
                    No subjects registered for level "{filterLevel}". Create subjects or change the filter level.
                  </p>
                );
              }

              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredList.map(sub => (
                    <div key={sub.id} className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-slate-800">{sub.name}</span>
                        <span className={`block text-[9px] font-black tracking-wider uppercase ${
                          (sub.level || 'All') === 'KG' ? 'text-teal-600' :
                          (sub.level || 'All') === 'B1-B3' ? 'text-blue-600' :
                          (sub.level || 'All') === 'B4-B6' ? 'text-amber-600' :
                          (sub.level || 'All') === 'B7-B9' ? 'text-indigo-600' : 'text-slate-400'
                        }`}>
                          Level: {sub.level || 'All'}
                        </span>
                      </div>
                      <button 
                        onClick={() => handleDeleteSubject(sub.id, sub.name)}
                        className="text-slate-400 hover:text-red-500 p-1 rounded-lg transition-colors"
                        title="Delete Subject"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 3. STAFF TAB */}
      {activeSubTab === 'staff' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in">
          {/* Add Form */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm h-fit">
            <h3 className="font-display font-bold text-base text-slate-950 mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-500" /> New Staff Member
            </h3>
            <form onSubmit={handleAddStaff} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Staff ID</label>
                <input 
                  type="text"
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  placeholder="e.g. T01"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-slate-800 outline-none transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Teacher Name</label>
                <input 
                  type="text"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g. Ustadh Ibrahim Mahama"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-slate-800 outline-none transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number (Optional - for Login)</label>
                <input 
                  type="tel"
                  value={staffPhone}
                  onChange={(e) => setStaffPhone(e.target.value)}
                  placeholder="e.g. 0244123456"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-slate-800 outline-none transition-colors"
                />
              </div>

              {/* JHS Toggle */}
              <div className="flex items-center gap-2 py-2 border-t border-b border-slate-100 my-2">
                <input 
                  type="checkbox"
                  id="is-jhs-checkbox"
                  checked={isJhs}
                  onChange={(e) => setIsJhs(e.target.checked)}
                  className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                />
                <label htmlFor="is-jhs-checkbox" className="text-xs font-bold text-slate-800 cursor-pointer">
                  Is JHS (B7–B9) Teacher?
                </label>
              </div>

              {!isJhs ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Assigned Class Teacher Role</label>
                  <select
                    value={staffClass}
                    onChange={(e) => setStaffClass(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-slate-800 outline-none transition-colors"
                  >
                    {CLASSES.filter(cls => !['B7', 'B8', 'B9'].includes(cls)).map(cls => (
                      <option key={cls} value={cls}>{cls}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">Class teachers automatically gain academic management permissions for their class.</p>
                </div>
              ) : (
                <div className="space-y-4 pt-1 bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">Assigned JHS Classes</label>
                    <div className="flex gap-4">
                      {JHS_CLASSES.map(cls => (
                        <label key={cls} className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold cursor-pointer">
                          <input 
                            type="checkbox"
                            checked={jhsClasses.includes(cls)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setJhsClasses([...jhsClasses, cls]);
                              } else {
                                setJhsClasses(jhsClasses.filter(c => c !== cls));
                              }
                            }}
                            className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                          />
                          {cls}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Assigned Subjects</label>
                    {subjects.length === 0 ? (
                      <p className="text-[10px] text-red-500 font-bold">Please register subjects first!</p>
                    ) : (
                      <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-lg p-2 bg-white space-y-1.5">
                        {subjects.map(sub => (
                          <label key={sub.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input 
                              type="checkbox"
                              checked={jhsSubjects.includes(sub.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setJhsSubjects([...jhsSubjects, sub.id]);
                                } else {
                                  setJhsSubjects(jhsSubjects.filter(id => id !== sub.id));
                                }
                              }}
                              className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                            />
                            {sub.name}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-200 pt-2 space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                      <input 
                        type="checkbox"
                        checked={isMainTeacher}
                        onChange={(e) => setIsMainTeacher(e.target.checked)}
                        className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                      />
                      Is Main Class Teacher?
                    </label>

                    {isMainTeacher && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Select Main Class</label>
                        <div className="flex gap-4 bg-white p-2 rounded-lg border border-slate-200">
                          {JHS_CLASSES.map(cls => (
                            <label key={cls} className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold cursor-pointer">
                              <input 
                                type="checkbox"
                                checked={mainJhsClasses.includes(cls)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setMainJhsClasses([...mainJhsClasses, cls]);
                                  } else {
                                    setMainJhsClasses(mainJhsClasses.filter(c => c !== cls));
                                  }
                                }}
                                className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                              />
                              {cls}
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all shadow-sm cursor-pointer"
              >
                Register Staff
              </button>
            </form>
          </div>

          {/* List Display */}
          <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm">
            <h3 className="font-display font-bold text-base text-slate-950 mb-4">
              Registered Faculty Staff ({staff.length})
            </h3>
            {staff.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No staff members registered. Create staff to let class teachers log in.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      <th className="pb-3">Staff ID</th>
                      <th className="pb-3">Teacher Name</th>
                      <th className="pb-3 text-center">Assigned Class / Scope</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff.map(s => (
                      <tr key={s.staffId} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                        <td className="py-3 font-mono text-xs font-bold text-slate-700">{s.staffId}</td>
                        <td className="py-3 text-xs font-semibold text-slate-800">{s.name}</td>
                        <td className="py-3 text-center">
                          {s.isB7ToB9 ? (
                            <div className="space-y-1 text-center">
                              <span className="inline-block bg-teal-50 text-teal-800 border border-teal-100 text-[10px] font-bold py-0.5 px-2 rounded-md">
                                JHS Teacher
                              </span>
                              <div className="text-[10px] text-slate-500">
                                <div><b>Classes:</b> {s.assignedClasses?.join(', ')}</div>
                                <div><b>Subjects:</b> {s.assignedSubjects?.map(sid => subjects.find(sub => sub.id === sid)?.name).filter(Boolean).join(', ')}</div>
                                {s.isMainClassTeacher && (
                                  <div className="text-amber-700 font-bold">★ Main: {s.mainClasses?.join(', ')}</div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="inline-block bg-amber-50 text-amber-800 border border-amber-100 text-[10px] font-bold py-0.5 px-2.5 rounded-md">
                              {s.className || 'None'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <button 
                              onClick={() => copyStaffLoginLink(s.staffId)}
                              className="text-slate-400 hover:text-amber-600 p-1 transition-colors cursor-pointer"
                              title="Copy Direct Login Link"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => handleDeleteStaff(s.staffId, s.name)}
                              className="text-slate-400 hover:text-red-500 p-1 transition-colors cursor-pointer"
                              title="Delete Staff"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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

      {/* 4. STUDENTS TAB */}
      {activeSubTab === 'students' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in">
          {/* Add Form */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm h-fit">
            <h3 className="font-display font-bold text-base text-slate-950 mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-500" /> Enroll New Student
            </h3>
            <form onSubmit={handleAddStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Admission Number</label>
                <input 
                  type="text"
                  value={studentAdmission}
                  onChange={(e) => setStudentAdmission(e.target.value)}
                  placeholder="e.g. SIS-2026-001"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-slate-800 outline-none transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Student Full Name</label>
                <input 
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Mubarak Ahmed"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-slate-800 outline-none transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number (Optional - for Login)</label>
                <input 
                  type="tel"
                  value={studentPhone}
                  onChange={(e) => setStudentPhone(e.target.value)}
                  placeholder="e.g. 0244123456"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-slate-800 outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Gender</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input 
                      type="radio" 
                      name="gender" 
                      checked={studentGender === 'Male'}
                      onChange={() => setStudentGender('Male')}
                      className="accent-slate-900"
                    />
                    Male
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input 
                      type="radio" 
                      name="gender" 
                      checked={studentGender === 'Female'}
                      onChange={() => setStudentGender('Female')}
                      className="accent-slate-900"
                    />
                    Female
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Assigned Class</label>
                <select
                  value={studentClass}
                  onChange={(e) => setStudentClass(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl py-2.5 px-3 text-xs text-slate-800 outline-none transition-colors"
                >
                  {CLASSES.map(cls => (
                    <option key={cls} value={cls}>{cls}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all shadow-sm"
              >
                Enroll Student
              </button>
            </form>
          </div>

          {/* List Display */}
          <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm">
            <h3 className="font-display font-bold text-base text-slate-950 mb-4">
              Enrolled Pupils Directory ({students.length})
            </h3>
            {students.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No students registered yet. Enroll pupils using the form to get started.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      <th className="pb-3">Adm Number</th>
                      <th className="pb-3">Full Name</th>
                      <th className="pb-3">Gender</th>
                      <th className="pb-3 text-center">Class</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map(stud => (
                      <tr key={stud.admissionNumber} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                        <td className="py-3 font-mono text-xs font-bold text-slate-700">{stud.admissionNumber}</td>
                        <td className="py-3 text-xs font-semibold text-slate-800">{stud.name}</td>
                        <td className="py-3 text-xs text-slate-500">{stud.gender}</td>
                        <td className="py-3 text-center">
                          <span className="inline-block bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold py-0.5 px-2 rounded">
                            {stud.className}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <button 
                              onClick={() => copyStudentLoginLink(stud.admissionNumber)}
                              className="text-slate-400 hover:text-amber-600 p-1 transition-colors cursor-pointer"
                              title="Copy Direct Login Link"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => setSelectedIdCardStudent(stud)}
                              className="text-slate-400 hover:text-emerald-600 p-1 transition-colors cursor-pointer"
                              title="Generate ID Card"
                            >
                              <IdCard className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => handleDeleteStudent(stud.admissionNumber, stud.name)}
                              className="text-slate-400 hover:text-red-500 p-1 transition-colors cursor-pointer"
                              title="Delete Student"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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

      {/* 5. PUBLISHED RESULTS REVIEW */}
      {activeSubTab === 'results' && (
        <div className="space-y-6 animate-fade-in" id="published-results-panel">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4">
            <h3 className="font-display font-bold text-lg text-slate-950">Report Cards Published by Faculty</h3>
            <p className="text-xs text-slate-500">Teachers submit calculated terminal report cards. Review student listings, perform corrections, and publish them online so students can access their scores securely using their Admission Numbers.</p>

            {publishedResults.length === 0 ? (
              <div className="border border-dashed border-slate-200 p-8 rounded-2xl text-center space-y-2">
                <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs text-slate-400">No report cards have been published by class teachers yet. Teachers must complete the 7-step grading workflow to send cards here.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {publishedResults.map((classRes) => (
                  <div key={classRes.className} className="border border-slate-100 rounded-2xl p-5 bg-slate-50/50 space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-slate-100 pb-3">
                      <div>
                        <span className="text-xs font-bold text-amber-500">CLASS REPORT CARD REGISTRY</span>
                        <h4 className="font-display font-black text-xl text-slate-900">{classRes.className} Portal Results</h4>
                        <p className="text-[11px] text-slate-500">{classRes.reportCards.length} students graded</p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`text-xs font-bold py-1 px-3 rounded-lg border ${
                          classRes.isOnline 
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-100' 
                            : 'bg-amber-50 text-amber-800 border-amber-100'
                        }`}>
                          {classRes.isOnline ? '● Live Online' : 'Review Draft'}
                        </span>

                        {classRes.isOnline ? (
                          <button
                            onClick={() => handleRetractOnline(classRes.className)}
                            className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 px-3 rounded-lg text-xs transition-colors"
                          >
                            Take Offline
                          </button>
                        ) : (
                          <button
                            onClick={() => handlePublishOnline(classRes.className)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded-lg text-xs transition-colors flex items-center gap-1.5"
                          >
                            <Globe className="w-3.5 h-3.5" /> Publish Online
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Students cards list */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {classRes.reportCards.map((card) => (
                        <div key={card.admissionNumber} className="bg-white p-4 rounded-xl border border-slate-100 flex flex-col justify-between shadow-xs hover:border-yellow-200 transition-all space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-bold text-sm text-slate-900">{card.studentName}</p>
                              <p className="text-[11px] text-slate-500">Adm Number: {card.admissionNumber}</p>
                              <p className="text-[11px] text-slate-500">Class Position: <b className="text-slate-800">{card.overallPosition} / {card.totalStudentsInClass}</b></p>
                            </div>
                            <div className="text-right">
                              <span className="text-xs bg-slate-100 border border-slate-200 text-slate-700 py-0.5 px-2 rounded-md font-mono font-bold">
                                Avg: {(card.overallTotal / (card.subjectScores.length || 1)).toFixed(1)}%
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1 bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-[10px] text-slate-600">
                            <p className="font-semibold text-slate-700">Subject Scores (Converted 100%):</p>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-1">
                              {card.subjectScores.map(sub => (
                                <div key={sub.subjectName} className="flex justify-between">
                                  <span>{sub.subjectName}:</span>
                                  <span className="font-mono font-bold text-slate-900">{sub.total100}%</span>
                                </div>
                              ))}
                            </div>
                            <p className="mt-2 text-[10px] italic border-t border-slate-100 pt-1">
                              <b>Comment:</b> "{card.comment || 'None entered'}"
                            </p>
                          </div>

                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => handleOpenCorrection(card, classRes)}
                              className="text-xs font-bold text-slate-800 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 py-1.5 px-3 rounded-lg border border-amber-200 transition-colors flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Correction
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DELETE OPERATIONS PANEL */}
      {activeSubTab === 'delete' && (
        <div className="space-y-6 animate-fade-in" id="delete-operations-panel">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6">
            <div>
              <h3 className="font-display font-bold text-lg text-slate-950">Delete Operations Desk</h3>
              <p className="text-xs text-slate-500">Safely remove enrolled students or teachers from the school database. When clicked, you will review pupil or staff credentials before confirming permanent erasure.</p>
            </div>

            {/* Selection Buttons or List Grouping */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Students Deletion Card */}
              <div className="p-5 border border-slate-100 rounded-2xl bg-slate-50/50 space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                  <h4 className="font-bold text-sm text-slate-900">Enrolled Student Registry</h4>
                  <span className="text-[10px] font-bold bg-slate-200 text-slate-700 py-0.5 px-2 rounded">{students.length} Pupils</span>
                </div>

                <div className="flex gap-2">
                  <label className="text-xs font-semibold text-slate-600 shrink-0 self-center">Filter Class:</label>
                  <select 
                    value={deleteFilterClass}
                    onChange={(e) => setDeleteFilterClass(e.target.value)}
                    className="bg-white border border-slate-200 rounded-lg p-1.5 text-xs flex-1"
                  >
                    <option value="All">All Classes</option>
                    {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div className="max-h-[350px] overflow-y-auto space-y-2 pr-1">
                  {students
                    .filter(s => deleteFilterClass === 'All' || s.className === deleteFilterClass)
                    .map(student => (
                      <div key={student.admissionNumber} className="bg-white p-3 rounded-xl border border-slate-100 flex justify-between items-center">
                        <div>
                          <p className="font-bold text-xs text-slate-900">{student.name}</p>
                          <p className="text-[10px] text-slate-400 font-mono font-bold">ID: {student.admissionNumber} | Class: {student.className}</p>
                        </div>
                        <button 
                          onClick={() => setDeletingStudentItem(student)}
                          className="bg-red-50 text-red-600 hover:bg-red-100 p-2 rounded-lg transition-colors border border-red-100"
                          title="Erase Pupil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  {students.filter(s => deleteFilterClass === 'All' || s.className === deleteFilterClass).length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-8">No students found.</p>
                  )}
                </div>
              </div>

              {/* Staff Deletion Card */}
              <div className="p-5 border border-slate-100 rounded-2xl bg-slate-50/50 space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                  <h4 className="font-bold text-sm text-slate-900">Registered Staff Registry</h4>
                  <span className="text-[10px] font-bold bg-slate-200 text-slate-700 py-0.5 px-2 rounded">{staff.length} Teachers</span>
                </div>

                <div className="max-h-[400px] overflow-y-auto space-y-2 pr-1">
                  {staff.map(teacher => (
                    <div key={teacher.staffId} className="bg-white p-3 rounded-xl border border-slate-100 flex justify-between items-center">
                      <div>
                        <p className="font-bold text-xs text-slate-900">{teacher.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono font-bold">
                          ID: {teacher.staffId} | {teacher.isB7ToB9 ? 'JHS Subject Teacher' : `Class Teacher: ${teacher.className}`}
                        </p>
                      </div>
                      <button 
                        onClick={() => setDeletingStaffItem(teacher)}
                        className="bg-red-50 text-red-600 hover:bg-red-100 p-2 rounded-lg transition-colors border border-red-100"
                        title="Erase Teacher"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {staff.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-8">No teachers registered.</p>
                  )}
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* PROMOTION / DEMOTION PANEL */}
      {activeSubTab === 'promotion' && (
        <div className="space-y-6 animate-fade-in" id="promotion-desk-panel">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-950">Promotion and Demotion Control</h3>
                <p className="text-xs text-slate-500">Promote pupils in bulk to the next grade or demote a specific pupil with an academic reason shown on report cards.</p>
              </div>

              {/* Toggle Buttons */}
              <div className="flex bg-slate-100 p-1 rounded-xl shrink-0 self-start">
                <button
                  onClick={() => setPromotionType('promote')}
                  className={`py-1.5 px-4 rounded-lg text-xs font-bold transition-all ${
                    promotionType === 'promote' 
                      ? 'bg-white text-slate-950 shadow-xs' 
                      : 'text-slate-500 hover:text-slate-950'
                  }`}
                >
                  Bulk Promotion
                </button>
                <button
                  onClick={() => setPromotionType('demote')}
                  className={`py-1.5 px-4 rounded-lg text-xs font-bold transition-all ${
                    promotionType === 'demote' 
                      ? 'bg-white text-slate-950 shadow-xs' 
                      : 'text-slate-500 hover:text-slate-950'
                  }`}
                >
                  Student Demotion
                </button>
              </div>
            </div>

            {promotionType === 'promote' ? (
              <form onSubmit={handleBulkPromotion} className="space-y-6">
                <div className="space-y-2">
                  <span className="text-xs font-bold text-slate-800">Select Classes to Promote</span>
                  <p className="text-xs text-slate-500">All students currently enrolled in the checked classes will be advanced to the next level (e.g. KG1 ➔ KG2, B1 ➔ B2, B6 ➔ B7, B9 ➔ Graduate) upon confirmation.</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {CLASSES.map(cls => {
                    const count = students.filter(s => s.className === cls).length;
                    return (
                      <label 
                        key={cls} 
                        className={`p-3 rounded-xl border flex flex-col items-center justify-center cursor-pointer transition-all ${
                          selectedClassesForBulk.includes(cls)
                            ? 'border-slate-950 bg-slate-50 text-slate-950'
                            : 'border-slate-100 hover:border-slate-300 text-slate-600 bg-white'
                        }`}
                      >
                        <input 
                          type="checkbox"
                          checked={selectedClassesForBulk.includes(cls)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedClassesForBulk([...selectedClassesForBulk, cls]);
                            } else {
                              setSelectedClassesForBulk(selectedClassesForBulk.filter(x => x !== cls));
                            }
                          }}
                          className="sr-only"
                        />
                        <span className="font-extrabold text-sm">{cls}</span>
                        <span className="text-[10px] text-slate-400 mt-1 font-mono font-bold">{count} Students</span>
                      </label>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-4 border-t border-slate-100">
                  <button
                    type="submit"
                    className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold py-2.5 px-6 rounded-xl text-xs transition-colors shadow-md flex items-center gap-2"
                  >
                    <Award className="w-4 h-4 text-amber-400" /> Execute Bulk Promotion
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleDemoteStudent} className="space-y-4 max-w-xl">
                <div className="space-y-2">
                  <h4 className="font-bold text-sm text-slate-900">Demote Student</h4>
                  <p className="text-xs text-slate-500">Demote a student to a lower grade level. The reason for the demotion will be permanently logged and displayed under the Student Terminal Report Card.</p>
                </div>

                <div className="space-y-4 bg-slate-50 p-5 rounded-2xl border border-slate-100">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Select Enrolled Student</label>
                    <select
                      value={selectedStudentForDemotion}
                      onChange={(e) => setSelectedStudentForDemotion(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                      required
                    >
                      <option value="">-- Click to choose student --</option>
                      {students.map(s => (
                        <option key={s.admissionNumber} value={s.admissionNumber}>
                          {s.name} ({s.admissionNumber}) - Current: {s.className}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Demote To Class</label>
                      <select
                        value={demotionClass}
                        onChange={(e) => setDemotionClass(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                        required
                      >
                        {CLASSES.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Reason for Demotion (Shown on Terminal Report)</label>
                    <textarea
                      placeholder="e.g. Needs academic reinforcement in foundational classes before moving forward."
                      value={demotionReasonText}
                      onChange={(e) => setDemotionReasonText(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 min-h-[80px]"
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="bg-red-600 hover:bg-red-700 text-white font-extrabold py-2.5 px-6 rounded-xl text-xs transition-colors shadow-md flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" /> Execute Student Demotion
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      )}

      {/* GRADING SYSTEM PANEL */}
      {activeSubTab === 'grading' && (
        <div className="space-y-6 animate-fade-in" id="grading-system-panel">
          {/* Header & Level Selector */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="bg-amber-50 p-2 rounded-xl border border-amber-100 text-amber-600">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-slate-950">Grading System Configuration</h3>
                  <p className="text-xs text-slate-500">Configure score ranges, grade designations, and remarks. Changes affect all students in the level instantly.</p>
                </div>
              </div>

              {/* Level Segment Selector */}
              <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
                {(['KG', 'B1-B6', 'B7-B8'] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setSelectedGradingLevel(level)}
                    className={`py-1.5 px-4 rounded-lg text-xs font-bold transition-all ${
                      selectedGradingLevel === level
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {level === 'KG' && 'KG Level (KG1-KG2)'}
                    {level === 'B1-B6' && 'Primary Level (B1-B6)'}
                    {level === 'B7-B8' && 'JHS Level (B7-B9)'}
                  </button>
                ))}
              </div>
            </div>

            {/* Warning / Info Callout */}
            <div className="bg-amber-50/50 border border-amber-200/50 rounded-2xl p-4 text-xs text-amber-800 space-y-1">
              <p className="font-bold uppercase tracking-wider text-[10px] text-amber-700">Dynamic Live Recalculation Active</p>
              <p className="leading-relaxed">
                When you add, edit, or remove grade tiers, the changes will reflect **immediately** in the "Grade" column of all report cards and terminal sheets generated for classes in the selected level. Standard report cards will show these grades as "Grade".
              </p>
            </div>

            {/* Config workspace split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
              
              {/* Left Column: Form to Add Grade */}
              <div className="lg:col-span-4 bg-slate-50/50 border border-slate-100 p-5 rounded-2xl space-y-4">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Add Grade Tier</h4>
                <form onSubmit={handleAddGrade} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-500">Grade Name / Designation</label>
                    <input
                      type="text"
                      required
                      value={newGradeName}
                      onChange={(e) => setNewGradeName(e.target.value)}
                      placeholder="e.g. 1, 2, A1, B2, F"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none font-bold placeholder:font-normal"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-500">Min Score (0-100)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        required
                        value={newMinScore}
                        onChange={(e) => setNewMinScore(e.target.value)}
                        placeholder="e.g. 90"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-500">Max Score (0-100)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        required
                        value={newMaxScore}
                        onChange={(e) => setNewMaxScore(e.target.value)}
                        placeholder="e.g. 100"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-500">Remark / Descriptor</label>
                    <input
                      type="text"
                      value={newRemark}
                      onChange={(e) => setNewRemark(e.target.value)}
                      placeholder="e.g. EXCELLENT, VERY GOOD, PASS"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-900 focus:outline-none font-medium"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-extrabold py-2 px-4 rounded-xl text-xs transition-colors flex items-center justify-center gap-2 active:scale-95 shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Add Grade Tier
                  </button>
                </form>
              </div>

              {/* Right Column: List of grades */}
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-50">
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                    {selectedGradingLevel === 'KG' && 'KG Level'}
                    {selectedGradingLevel === 'B1-B6' && 'Primary Level'}
                    {selectedGradingLevel === 'B7-B8' && 'JHS Level'}{' '}
                    Active Grade Schema
                  </h4>
                  <button
                    type="button"
                    onClick={handleResetToDefaultBECE}
                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 transition-colors flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100/60 px-3 py-1 rounded-lg"
                  >
                    Restore Standard BECE
                  </button>
                </div>

                <div className="overflow-x-auto max-h-[350px] overflow-y-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100">
                        <th className="p-3">Grade Designation</th>
                        <th className="p-3">Score Range</th>
                        <th className="p-3">Remark</th>
                        <th className="p-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {gradingSettings.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-8 text-center text-slate-400">
                            No grade designations custom configured for this level.
                            <br />
                            <button
                              type="button"
                              onClick={handleResetToDefaultBECE}
                              className="mt-3 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-1.5 rounded-lg border border-slate-200 transition-all"
                            >
                              Load BECE Defaults
                            </button>
                          </td>
                        </tr>
                      ) : (
                        [...gradingSettings]
                          .sort((a, b) => b.minScore - a.minScore)
                          .map((g) => (
                            <tr key={g.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="p-3 font-extrabold text-slate-900 text-sm">
                                {g.grade}
                              </td>
                              <td className="p-3 font-mono text-slate-700 font-semibold">
                                {g.minScore}% - {g.maxScore}%
                              </td>
                              <td className="p-3 text-slate-600 font-medium">
                                {g.remark}
                              </td>
                              <td className="p-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveGrade(g.id)}
                                  className="p-1.5 text-red-500 hover:bg-red-50 hover:text-red-700 rounded-lg transition-all"
                                  title="Delete grade tier"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* ACADEMIC SETTINGS PANEL */}
      {activeSubTab === 'settings' && (
        <div className="space-y-6 animate-fade-in" id="academic-settings-panel">
          
          {/* Calendar settings */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Globe className="w-5 h-5 text-indigo-500" />
              <div>
                <h3 className="font-display font-bold text-base text-slate-950">Academic Calendar Configuration</h3>
                <p className="text-xs text-slate-500">Configure the active academic year and active term. This will reflect on all generated report cards.</p>
              </div>
            </div>

             <form onSubmit={handleSaveTerms} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end bg-slate-50/50 p-4 rounded-2xl border border-slate-100/50">
               <div>
                 <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">Academic Calendar Year</label>
                 <input 
                   type="text"
                   placeholder="e.g. 2026/2027"
                   value={academicYearSetting}
                   onChange={(e) => setAcademicYearSetting(e.target.value)}
                   className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                   required
                 />
               </div>

               <div>
                 <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">Current Academic Term</label>
                 <select
                   value={academicTermSetting}
                   onChange={(e) => setAcademicTermSetting(e.target.value)}
                   className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                   required
                 >
                   <option value="">-- Select Term --</option>
                   <option value="First Term">First Term</option>
                   <option value="Second Term">Second Term</option>
                   <option value="Third Term">Third Term</option>
                 </select>
               </div>

               <div>
                 <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">Name of Headteacher</label>
                 <div className="relative flex items-center">
                   <input 
                     type="text"
                     placeholder="e.g. Ustadh M. Ibrahim"
                     value={headteacherNameSetting}
                     onChange={(e) => setHeadteacherNameSetting(e.target.value)}
                     className="w-full bg-white border border-slate-200 rounded-lg p-2 pr-8 text-xs text-slate-800 font-bold"
                   />
                   {headteacherNameSetting && (
                     <button
                       type="button"
                       onClick={() => setHeadteacherNameSetting('')}
                       className="absolute right-2 text-slate-400 hover:text-red-500 font-bold text-xs"
                       title="Delete/Clear name"
                     >
                       ✕
                     </button>
                   )}
                 </div>
               </div>

               <button
                 type="submit"
                 className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold py-2 px-5 rounded-lg text-xs transition-colors h-[34px] flex items-center justify-center gap-1 w-full"
               >
                 Save Calendar
               </button>
             </form>
          </div>

          {/* Attendance limit settings */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <CheckCircle className="w-5 h-5 text-emerald-500" />
              <div>
                <h3 className="font-display font-bold text-base text-slate-950">Total Attendance Limits</h3>
                <p className="text-xs text-slate-500">Enter the total school attendance count (denominator) for each department. It will automatically reflect on all terminal reports.</p>
              </div>
            </div>

            <form onSubmit={handleSaveAttendance} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50/50 p-4 rounded-2xl border border-slate-100/50">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">KG Classes (KG1 to KG2)</label>
                  <input 
                    type="number"
                    min="1"
                    placeholder="e.g. 120"
                    value={attendanceKG || ''}
                    onChange={(e) => setAttendanceKG(parseInt(e.target.value, 10) || 0)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">Primary Classes (B1 to B6)</label>
                  <input 
                    type="number"
                    min="1"
                    placeholder="e.g. 120"
                    value={attendancePrimary || ''}
                    onChange={(e) => setAttendancePrimary(parseInt(e.target.value, 10) || 0)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">JHS Classes (B7 to B9)</label>
                  <input 
                    type="number"
                    min="1"
                    placeholder="e.g. 120"
                    value={attendanceJHS || ''}
                    onChange={(e) => setAttendanceJHS(parseInt(e.target.value, 10) || 0)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold py-2 px-5 rounded-lg text-xs transition-colors flex items-center justify-center gap-1"
                >
                  Save Attendance Limits
                </button>
              </div>
            </form>
          </div>

          {/* Vacation & Reopening dates */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4" id="academic-dates-card">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Settings className="w-5 h-5 text-amber-500" />
              <div>
                <h3 className="font-display font-bold text-base text-slate-950">Academic Vacation & Reopening Dates</h3>
                <p className="text-xs text-slate-500">Enter vacation and next term reopening dates for each grade band. These reflect dynamically on the generated student terminal report sheets.</p>
              </div>
            </div>

            <form onSubmit={handleSaveVacation} className="space-y-4">
              <div className="space-y-3">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Vacation Dates</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50/50 p-4 rounded-2xl border border-slate-100/50">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">KG Vacation Date</label>
                    <input 
                      type="date"
                      value={vacationKG}
                      onChange={(e) => setVacationKG(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">Primary Vacation Date</label>
                    <input 
                      type="date"
                      value={vacationPrimary}
                      onChange={(e) => setVacationPrimary(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">JHS Vacation Date</label>
                    <input 
                      type="date"
                      value={vacationJHS}
                      onChange={(e) => setVacationJHS(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Reopening Dates</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50/50 p-4 rounded-2xl border border-slate-100/50">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">KG Reopening Date</label>
                    <input 
                      type="date"
                      value={reopeningKG}
                      onChange={(e) => setReopeningKG(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">Primary Reopening Date</label>
                    <input 
                      type="date"
                      value={reopeningPrimary}
                      onChange={(e) => setReopeningPrimary(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">JHS Reopening Date</label>
                    <input 
                      type="date"
                      value={reopeningJHS}
                      onChange={(e) => setReopeningJHS(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold py-2.5 px-5 rounded-lg text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
                >
                  Save Academic Dates
                </button>
              </div>
            </form>
          </div>

        </div>
      )}

      {/* 10. CONFIGURE REPORT CARD PANEL (SECURE PASSWORD-PROTECTED) */}
      {activeSubTab === 'report_config' && (
        <div className="space-y-6 animate-fade-in" id="report-card-config-secure-panel">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Settings className="w-5 h-5 text-amber-500" />
              <div>
                <h3 className="font-display font-bold text-base text-slate-950">Secure Report Card Configuration</h3>
                <p className="text-xs text-slate-500">Toggle display properties for the student terminal report cards. Settings are secured and synchronized persistently.</p>
              </div>
            </div>

            {!configUnlocked ? (
              <div className="max-w-md mx-auto p-6 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-4 mt-4">
                <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
                  <span className="text-lg">🔒</span>
                </div>
                <div>
                  <h4 className="font-display font-black text-slate-900 text-sm">Administrator Access Only</h4>
                  <p className="text-[11px] text-slate-500 mt-1">This section is password-protected. Please enter the administrator password to unlock report card styling options.</p>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const entered = configUnlockPassword.trim();
                    if (!entered) return;
                    const validForCurrent = await verifyAdminPasscode(entered, schoolBranding.id);
                    const validAsSuper = isSuperAdmin && (await verifyAdminPasscode(entered, 'salafiya'));
                    if (validForCurrent || validAsSuper) {
                      setConfigUnlocked(true);
                      setConfigUnlockError(null);
                    } else {
                      setConfigUnlockError('Incorrect administrator password.');
                    }
                  }}
                  className="space-y-3"
                >
                  <input
                    type="password"
                    placeholder="Enter Admin Password"
                    value={configUnlockPassword}
                    onChange={(e) => setConfigUnlockPassword(e.target.value)}
                    className="w-full text-center bg-white border border-slate-200 focus:border-amber-400 rounded-xl py-2 px-3 text-xs text-slate-850 font-bold outline-none transition-colors"
                    required
                  />
                  {configUnlockError && (
                    <p className="text-[10px] text-red-650 font-bold">{configUnlockError}</p>
                  )}
                  <button
                    type="submit"
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black py-2.5 px-4 rounded-xl text-xs transition-all shadow-sm cursor-pointer"
                  >
                    Verify & Unlock Panel
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-6 animate-fade-in">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                  <span className="text-[10px] font-bold text-emerald-800">✓ Secure session unlocked. Changes are persistently saved to the school database in real time.</span>
                  <button
                    onClick={() => setConfigUnlocked(false)}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-1 px-2.5 rounded-lg text-[9px] uppercase tracking-wider cursor-pointer border-0"
                  >
                    Lock Settings
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {[
                    { key: 'showHeader', label: 'School Letterhead', desc: `Display official ${schoolBranding.name} header and address info.` },
                    { key: 'showWatermark', label: 'Logo Watermark', desc: 'Render transparent background logo in the center of page.' },
                    { key: 'showPupilData', label: 'Pupil Data Block', desc: 'Show basic info such as name, age, and house.' },
                    { key: 'showPosition', label: 'Class Standing', desc: 'Render student position and overall rank in class.' },
                    { key: 'showAttendance', label: 'Attendance Record', desc: 'Show total presence and school days counts.' },
                    { key: 'showInterest', label: 'Student Interest', desc: 'Display specific extracurricular interest remarks.' },
                    { key: 'showDates', label: 'Academic Dates', desc: 'Show term vacation date and reopening date.' },
                    { key: 'showSubjectRank', label: 'Subject Rankings', desc: 'Show specific position list for each subject row.' },
                    { key: 'showComments', label: 'Teacher Comments', desc: 'Display specific feedback text fields.' },
                    { key: 'showVerification', label: 'Verification Key', desc: 'Display secure terminal key and barcode lines.' },
                  ].map((opt) => (
                    <div 
                      key={opt.key} 
                      className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-350 transition-all"
                    >
                      <div className="space-y-1.5">
                        <h4 className="text-xs font-bold text-slate-900">{opt.label}</h4>
                        <p className="text-[10px] text-slate-500 leading-normal font-semibold">{opt.desc}</p>
                      </div>
                      <div className="flex items-center justify-end mt-3">
                        <label className="relative inline-flex items-center cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={(reportCardOptions as any)[opt.key]}
                            onChange={(e) => {
                              const updated = { ...reportCardOptions, [opt.key]: e.target.checked };
                              setReportCardOptions(updated);
                              saveReportCardOptions(updated);
                            }}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-slate-300 rounded-full peer peer-focus:ring-2 peer-focus:ring-amber-300 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRINT REPORTS PANEL */}
      {activeSubTab === 'print' && (
        <div className="space-y-6 animate-fade-in" id="print-reports-panel">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4">
            <h3 className="font-display font-bold text-lg text-slate-950">Bulk Print Desk</h3>
            <p className="text-xs text-slate-500">Classes with published reports automatically appear here. Select a class to print all student terminal reports on single pages, or print individual report cards with transparent logo watermarks.</p>

            <div className="flex flex-col sm:flex-row gap-3">
              <label className="text-xs font-bold text-slate-600 self-center shrink-0">Choose Published Class:</label>
              <select
                value={printClassSelected}
                onChange={(e) => {
                  setPrintClassSelected(e.target.value);
                  setPrintStudentSelected(null);
                }}
                className="bg-white border border-slate-200 rounded-lg p-2 text-xs flex-1"
              >
                <option value="All">-- Select a published class --</option>
                {publishedResults.map(p => (
                  <option key={p.className} value={p.className}>{p.className} ({p.reportCards.length} Pupils)</option>
                ))}
              </select>
            </div>

            {printClassSelected === 'All' ? (
              <div className="border border-dashed border-slate-200 p-8 rounded-2xl text-center">
                <Printer className="w-8 h-8 text-slate-300 mx-auto mb-2 animate-pulse" />
                <p className="text-xs text-slate-400">Please select a published class from the dropdown above to manage report cards print actions.</p>
              </div>
            ) : (() => {
              const selectedResult = publishedResults.find(p => p.className === printClassSelected);
              if (!selectedResult) return null;

              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-3 items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">Class {printClassSelected} Printable List</h4>
                      <p className="text-[10px] text-slate-400">{selectedResult.reportCards.length} report cards ready for print execution</p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setPrintStudentSelected(null);
                          setTimeout(() => window.print(), 200);
                        }}
                        className="bg-slate-955 hover:bg-slate-800 text-white text-xs font-bold py-2 px-4 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Printer className="w-4 h-4 text-amber-400" /> Print All (Class Bulk)
                      </button>
                      <button
                        disabled={isExportingPdf}
                        onClick={() => {
                          setPrintStudentSelected(null);
                          setTimeout(() => downloadElementAsPDF('print-workspace-area', `${schoolBranding.id.toUpperCase()}-Bulk-Reports-${printClassSelected}.pdf`), 200);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold py-2 px-4 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" /> {isExportingPdf ? 'Generating PDF...' : 'Download Bulk PDF'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {selectedResult.reportCards.map(card => (
                      <div key={card.admissionNumber} className="border border-slate-100 rounded-xl p-3 bg-white hover:border-slate-300 transition-all flex justify-between items-center">
                        <div>
                          <p className="font-extrabold text-xs text-slate-900">{card.studentName}</p>
                          <p className="text-[10px] text-slate-400 font-mono">ID: {card.admissionNumber} | Pos #{card.overallPosition}</p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setPrintStudentSelected(card)}
                            className="bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold py-1 px-2.5 rounded-lg border border-slate-100 transition-all flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> View
                          </button>
                          <button
                            onClick={() => {
                              setPrintStudentSelected(card);
                              setTimeout(() => window.print(), 200);
                            }}
                            className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-1 px-2.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3 text-amber-400" /> Print
                          </button>
                          <button
                            disabled={isExportingPdf}
                            onClick={() => {
                              setPrintStudentSelected(card);
                              setTimeout(() => downloadElementAsPDF('print-workspace-area', `${schoolBranding.id.toUpperCase()}-Report-${card.studentName.replace(/\s+/g, '_')}.pdf`), 200);
                            }}
                            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold py-1 px-2.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3 h-3" /> PDF
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Individual Report card modal preview */}
                  {printStudentSelected && (
                    <div className="border border-slate-200 rounded-2xl p-6 bg-slate-50/50 space-y-4">
                      <div className="flex flex-wrap justify-between items-center pb-2 border-b border-slate-200 gap-3 print:hidden">
                        <span className="text-[10px] font-extrabold text-slate-400 uppercase">Interactive Report Card Layout preview</span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              window.print();
                            }}
                            className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-1.5 px-3 rounded-xl flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5 text-amber-400" /> Print
                          </button>
                          <button
                            disabled={isExportingPdf}
                            onClick={() => downloadElementAsPDF('admin-individual-print-sheet', `${schoolBranding.id.toUpperCase()}-Report-${printStudentSelected.studentName.replace(/\s+/g, '_')}.pdf`)}
                            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold py-1.5 px-3 rounded-xl flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" /> {isExportingPdf ? 'Generating PDF...' : 'Download PDF'}
                          </button>
                          <button 
                            onClick={() => setPrintStudentSelected(null)}
                            className="text-xs text-slate-500 hover:text-slate-900 font-bold bg-slate-100 hover:bg-slate-200 py-1.5 px-3 rounded-xl transition-all cursor-pointer"
                          >
                            ✕ Close Preview
                          </button>
                        </div>
                      </div>

                      {/* ADMINISTRATOR PRINT CONFIGURATION LINK */}
                      <div className="bg-amber-50/80 border border-amber-200 p-4 rounded-2xl text-center text-xs font-semibold text-amber-900 max-w-2xl mx-auto print:hidden flex items-center justify-center gap-2">
                        <span>⚙️</span>
                        <span>
                          Report card display fields can be configured in the secure{' '}
                          <button 
                            onClick={() => { 
                              setPrintStudentSelected(null); 
                              setActiveSubTab('report_config'); 
                            }} 
                            className="underline font-bold text-slate-950 hover:text-amber-800 bg-transparent border-0 cursor-pointer p-0"
                          >
                            Configure Report Card
                          </button>{' '}
                          control panel.
                        </span>
                      </div>

                      {/* RENDER THE HIGH-FIDELITY WATERMARKED REPORT CARD */}
                      {(() => {
                        const card = printStudentSelected;
                        const clsName = (card.className || '').toUpperCase();
                        let attendanceLimit = 0;
                        let vacDate = '';
                        let reopenDate = '';
                        if (clsName.startsWith('KG')) {
                          attendanceLimit = getTotalAttendanceKG();
                          vacDate = getVacationDateKG();
                          reopenDate = getReopeningDateKG();
                        } else if (clsName === 'B7' || clsName === 'B8' || clsName === 'B9') {
                          attendanceLimit = getTotalAttendanceJHS();
                          vacDate = getVacationDateJHS();
                          reopenDate = getReopeningDateJHS();
                        } else {
                          attendanceLimit = getTotalAttendancePrimary();
                          vacDate = getVacationDatePrimary();
                          reopenDate = getReopeningDatePrimary();
                        }
                        const year = getAcademicYear();
                        const term = getAcademicTerm();

                        // Find the student record to check for demotion
                        const stuRecord = students.find(s => s.admissionNumber === card.admissionNumber);

                        return (
                          <div className="border-4 border-double border-slate-900 p-6 md:p-8 rounded-3xl bg-white shadow-sm max-w-2xl mx-auto relative overflow-hidden" id="admin-individual-print-sheet">
                            
                            {/* Watermark Logo */}
                            {reportCardOptions.showWatermark && (
                              <div className="absolute inset-0 flex items-center justify-center opacity-[0.18] pointer-events-none select-none z-0">
                                <img 
                                  src={logoBase64 || schoolBranding.logoUrl} 
                                  alt="Watermark" 
                                  className="w-80 h-80 object-contain"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                            )}

                            {/* Letterhead */}
                            {reportCardOptions.showHeader && (
                              <div className="text-center space-y-2 border-b-2 border-slate-900 pb-3 flex flex-col items-center relative z-10">
                                <img 
                                  src={logoBase64 || schoolBranding.logoUrl} 
                                  alt="Logo" 
                                  className="w-16 h-16 object-contain"
                                  referrerPolicy="no-referrer"
                                />
                                <div>
                                  <h1 className="font-display font-black text-xl tracking-tight text-slate-900 uppercase">{schoolBranding.name}</h1>
                                  <p className="text-[10px] font-semibold uppercase text-slate-700">Official Student Terminal Report Card</p>
                                  <p className="text-[9px] text-slate-400 font-mono font-bold">Academic Term: {term || 'Not Set'} | Year: {year || 'Not Set'}</p>
                                </div>
                              </div>
                            )}

                            {/* Pupil Details */}
                            {reportCardOptions.showPupilData && (
                              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-[11px] text-slate-700 pt-2 relative z-10">
                                <div>
                                  <span className="text-slate-400 uppercase text-[8px] font-bold">Student Full Name</span>
                                  <p className="font-extrabold text-slate-900">{card.studentName}</p>
                                </div>
                                <div>
                                  <span className="text-slate-400 uppercase text-[8px] font-bold">Admission Number</span>
                                  <p className="font-bold font-mono text-slate-900">{card.admissionNumber}</p>
                                </div>
                                <div>
                                  <span className="text-slate-400 uppercase text-[8px] font-bold">Enrolled Class</span>
                                  <p className="font-extrabold text-slate-900">{card.className}</p>
                                </div>
                                <div>
                                  <span className="text-slate-400 uppercase text-[8px] font-bold">Class Teacher</span>
                                  <p className="font-extrabold text-slate-900">{getClassTeacherName(card.className) || "Not Assigned"}</p>
                                </div>
                                {reportCardOptions.showAttendance && (
                                  <div>
                                    <span className="text-slate-400 uppercase text-[8px] font-bold">Attendance</span>
                                    <p className="font-bold text-slate-950">{attendanceLimit > 0 ? `${card.attendancePresent} / ${attendanceLimit} days` : `${card.attendancePresent} days`}</p>
                                  </div>
                                )}
                                {reportCardOptions.showPosition && (
                                  <div>
                                    <span className="text-slate-400 uppercase text-[8px] font-bold">Class Standing</span>
                                    <p className="font-extrabold text-amber-700">Position #{card.overallPosition} of {card.totalStudentsInClass}</p>
                                  </div>
                                )}
                                {reportCardOptions.showInterest && (
                                  <div>
                                    <span className="text-slate-400 uppercase text-[8px] font-bold">Pupil Strength / Interest</span>
                                    <p className="font-semibold text-slate-800">{card.interest || "—"}</p>
                                  </div>
                                )}
                                {reportCardOptions.showDates && (
                                  <>
                                    <div>
                                      <span className="text-slate-400 uppercase text-[8px] font-bold">Vacation Date</span>
                                      <p className="font-bold text-slate-950">{vacDate || 'TBD'}</p>
                                    </div>
                                    <div>
                                      <span className="text-slate-400 uppercase text-[8px] font-bold">Reopening Date</span>
                                      <p className="font-bold text-slate-950">{reopenDate || 'TBD'}</p>
                                    </div>
                                  </>
                                )}

                                {stuRecord?.demotionReason && (
                                  <div className="col-span-2 md:col-span-3 bg-red-50 border border-red-200 text-red-950 rounded-xl p-2 text-[10px] mt-1">
                                    <span className="font-extrabold uppercase text-[8px] text-red-700 block">DEMOTION RECORDED</span>
                                    <p>Demoted from class <b>{stuRecord.demotedFromClass || 'Previous'}</b>. <b>Reason:</b> "{stuRecord.demotionReason}"</p>
                                  </div>
                                )}
                              </div>
                            )}

                             {/* Scores Breakdown */}
                             <div className="overflow-x-visible relative z-10 w-full mt-3">
                               <table className="w-full text-left border-collapse border border-slate-900 text-[10px]">
                                 <thead>
                                   <tr className="bg-slate-50 border-b border-slate-900">
                                     <th className="p-1 border-r border-slate-900 font-bold">
                                       <span className="hidden sm:inline">Subject Course</span>
                                       <span className="inline sm:hidden">Subject</span>
                                     </th>
                                     <th className="p-1 border-r border-slate-900 text-center font-bold">
                                       <span className="hidden sm:inline">Assessment (60)</span>
                                       <span className="inline sm:hidden">Class (60)</span>
                                     </th>
                                     <th className="p-1 border-r border-slate-900 text-center font-bold">Exam (100)</th>
                                     <th className="p-1 border-r border-slate-900 text-center font-bold">Class (50%)</th>
                                     <th className="p-1 border-r border-slate-900 text-center font-bold">Exam (50%)</th>
                                     <th className="p-1 border-r border-slate-900 text-center font-bold">Total</th>
                                     <th className="p-1 border-r border-slate-900 text-center font-bold">Grade</th>
                                     {reportCardOptions.showSubjectRank && <th className="p-1 text-center font-bold">Position</th>}
                                   </tr>
                                 </thead>
                                 <tbody>
                                   {card.subjectScores.map((score, index) => {
                                     const gradeInfo = calculateGradeForScore(card.className, score.total100);
                                     return (
                                       <tr key={index} className="border-b border-slate-900">
                                         <td className="p-1 border-r border-slate-900 font-bold text-slate-900">{score.subjectName}</td>
                                         <td className="p-1 border-r border-slate-900 text-center font-mono">{score.classScore60}</td>
                                         <td className="p-1 border-r border-slate-900 text-center font-mono">{score.examScore100}</td>
                                         <td className="p-1 border-r border-slate-900 text-center font-mono font-bold">{score.classScore50}</td>
                                         <td className="p-1 border-r border-slate-900 text-center font-mono font-bold">{score.examScore50}</td>
                                         <td className="p-1 border-r border-slate-900 text-center font-mono font-bold">{score.total100}%</td>
                                         <td className="p-1 border-r border-slate-900 text-center font-bold bg-slate-50">
                                           {gradeInfo.grade} <span className="text-[8px] text-slate-500 font-medium font-sans block sm:inline">({gradeInfo.remark})</span>
                                         </td>
                                         {reportCardOptions.showSubjectRank && (
                                           <td className="p-1 text-center font-bold text-amber-700">
                                             {getOrdinalSuffix(score.subjectPosition)}
                                           </td>
                                         )}
                                       </tr>
                                     );
                                   })}
                                 </tbody>
                               </table>
                             </div>

                            {/* Comment */}
                            {reportCardOptions.showComments && (
                              <div className="p-2.5 bg-slate-50 border border-slate-900 rounded-lg text-[10px] mt-3 relative z-10">
                                <span className="font-bold text-slate-400 uppercase text-[8px] block">Class Teacher End-Term Remarks</span>
                                <p className="italic text-slate-800 font-medium">{card.comment ? `"${card.comment}"` : '—'}</p>
                              </div>
                            )}

                            {/* Verification */}
                            {reportCardOptions.showVerification && (
                              <div className="flex justify-between items-center border-t border-dashed border-slate-300 pt-3 text-[8px] text-slate-400 mt-3 relative z-10">
                                <p>Certified by Class Teacher and Principal Faculty: <b>{term || 'Term'}, {year || 'Year'}</b></p>
                                <p className="font-mono">Key: {schoolBranding.id.toUpperCase()}-PR-{card.admissionNumber}</p>
                              </div>
                            )}

                          </div>
                        );
                      })()}
                    </div>
                  )}

                </div>
              );
            })()}

          </div>
        </div>
      )}

      {/* MONITOR FILLINGS PANEL */}
      {activeSubTab === 'monitor' && (
        <div className="space-y-6 animate-fade-in" id="monitor-fillings-panel">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4">
            <div>
              <h3 className="font-display font-bold text-lg text-slate-950">Staff Progress Monitor</h3>
              <p className="text-xs text-slate-500">Track and view real-time fillings progress stages of school staff members. Enter their Staff ID to verify which stages they have successfully registered.</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
              <div className="flex-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Enter Teacher/Staff ID</label>
                <input
                  type="text"
                  placeholder="e.g. T01, T02"
                  value={monitorStaffId}
                  onChange={(e) => setMonitorStaffId(e.target.value.trim().toUpperCase())}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-bold uppercase font-mono"
                />
              </div>
            </div>

            {!monitorStaffId ? (
              <div className="border border-dashed border-slate-200 p-8 rounded-2xl text-center">
                <Activity className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-400">Please enter a registered Staff ID to monitor their term fillings progress.</p>
              </div>
            ) : (() => {
              const res = (() => {
                const staffList = getStaff();
                const staffMember = staffList.find(s => s.staffId === monitorStaffId);
                if (!staffMember) {
                  return { status: 'error', message: 'Staff Member not found with this ID.' };
                }

                // Check if they are a JHS teacher
                if (staffMember.isB7ToB9) {
                  // A JHS teacher submits scores per JHS class and subject
                  const JhsSubs = getJhsSubmissions().filter(sub => sub.teacherId === staffMember.staffId);
                  if (JhsSubs.length === 0) {
                    return { 
                      status: 'info', 
                      message: `Registered as JHS Teacher (${staffMember.name}).`, 
                      stage: 'Stage 1: Awaiting Subject Score Submissions', 
                      details: 'No subjects or classes have had marks submitted yet.' 
                    };
                  } else {
                    const classesSubmitted = JhsSubs.map(s => `${s.className} (${s.subjectId})`).join(', ');
                    return { 
                      status: 'success', 
                      message: `JHS Teacher (${staffMember.name}) has submitted scores.`, 
                      stage: 'Stage 2: Scores Submitted', 
                      details: `Submissions received for: ${classesSubmitted}` 
                    };
                  }
                } else {
                  // Primary/KG teacher. They have an assigned class (staffMember.className)
                  const clsName = staffMember.className || 'None';
                  if (clsName === 'None') {
                    return { 
                      status: 'warning', 
                      message: `Teacher ${staffMember.name} has no assigned class.`, 
                      stage: 'No Class Assigned', 
                      details: 'Please assign a class to this teacher.' 
                    };
                  }

                  // Check if students exist for this class
                  const studentsInClass = getStudents().filter(s => s.className === clsName);
                  if (studentsInClass.length === 0) {
                    return { 
                      status: 'warning', 
                      message: `No students enrolled in Class ${clsName}.`, 
                      stage: 'Stage 1: Awaiting Class Enrollment', 
                      details: `The teacher's assigned class (${clsName}) has 0 students enrolled.` 
                    };
                  }

                  const admNumbers = studentsInClass.map(s => s.admissionNumber);

                  // Count score records for these students
                  const scores = getScoreRecords().filter(r => admNumbers.includes(r.studentId));
                  // Count attendance records
                  const attendance = getAttendanceRecords().filter(r => admNumbers.includes(r.studentId));
                  // Count interests
                  const interests = getInterestRecords().filter(r => admNumbers.includes(r.studentId));
                  // Count comments
                  const comments = getCommentRecords().filter(r => admNumbers.includes(r.studentId));
                  // Check publication status of this class
                  const published = getPublishedResults().find(p => p.className === clsName);

                  if (scores.length === 0) {
                    return {
                      status: 'progress',
                      message: `Teacher ${staffMember.name} (Class ${clsName})`,
                      stage: 'Stage 1: Entering Class and Exam Scores',
                      details: 'Working on registering class and exam scores for pupils.'
                    };
                  }

                  if (attendance.length === 0) {
                    return {
                      status: 'progress',
                      message: `Teacher ${staffMember.name} (Class ${clsName})`,
                      stage: 'Stage 2: Entering Student Attendance Logs',
                      details: 'Scores entered, working on student attendance.'
                    };
                  }

                  if (interests.length === 0) {
                    return {
                      status: 'progress',
                      message: `Teacher ${staffMember.name} (Class ${clsName})`,
                      stage: 'Stage 3: Registering Dynamic Talents / Interests',
                      details: 'Scores and attendance entered. Talents and interests registration pending.'
                    };
                  }

                  if (comments.length === 0) {
                    return {
                      status: 'progress',
                      message: `Teacher ${staffMember.name} (Class ${clsName})`,
                      stage: 'Stage 4: Inputting Custom End-Term Remarks',
                      details: 'Remarks are pending for end-term student report cards.'
                    };
                  }

                  if (!published) {
                    return {
                      status: 'progress',
                      message: `Teacher ${staffMember.name} (Class ${clsName})`,
                      stage: 'Stage 5: Reviewing Terminal Report Drafts',
                      details: 'Remarks entered. Reviewing raw draft report cards before final publish submission.'
                    };
                  }

                  if (!published.isOnline) {
                    return {
                      status: 'review',
                      message: `Teacher ${staffMember.name} (Class ${clsName})`,
                      stage: 'Stage 6: Awaiting Administrator Review',
                      details: 'Submissions successfully dispatched. Waiting for administrator to review and publish online.'
                    };
                  }

                  return {
                    status: 'published',
                    message: `Teacher ${staffMember.name} (Class ${clsName})`,
                    stage: 'Stage 7: Published Live Online!',
                    details: 'All report cards for this class are online and accessible by students!'
                  };
                }
              })();

              if (res.status === 'error') {
                return (
                  <div className="bg-red-50 border border-red-100 text-red-800 p-4 rounded-xl text-xs font-semibold">
                    ✕ {res.message}
                  </div>
                );
              }

              return (
                <div className="p-5 border border-slate-100 bg-slate-50/30 rounded-2xl space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4 border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{res.message}</h4>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">STAFF ID: {monitorStaffId}</p>
                    </div>

                    <span className={`text-[10px] font-bold py-1 px-3 rounded-lg border uppercase ${
                      res.status === 'published' 
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
                        : res.status === 'progress'
                        ? 'bg-blue-50 text-blue-800 border-blue-100'
                        : 'bg-amber-50 text-amber-800 border-amber-100'
                    }`}>
                      {res.stage}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wide block">Current Progress Stage Description</span>
                      <p className="text-xs font-medium text-slate-800 mt-1">{res.details}</p>
                    </div>

                    {/* Progress Step Visual Indicators */}
                    <div className="pt-4 border-t border-slate-100/50">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wide block mb-3">Workflow Fillings Stage Audit Trail</span>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-2 text-center text-[10px] font-bold">
                        {[
                          { step: 1, label: 'Scores Entry' },
                          { step: 2, label: 'Attendance' },
                          { step: 3, label: 'Interests' },
                          { step: 4, label: 'Remarks' },
                          { step: 5, label: 'Draft Review' },
                          { step: 6, label: 'Admin Review' },
                          { step: 7, label: 'Live Online' }
                        ].map(st => {
                          let isDone = false;
                          let isActive = false;
                          const currentStepNum = parseInt(res.stage?.match(/Stage (\d)/)?.[1] || '1');
                          if (currentStepNum > st.step) {
                            isDone = true;
                          } else if (currentStepNum === st.step) {
                            isActive = true;
                          }

                          return (
                            <div 
                              key={st.step}
                              className={`p-2.5 rounded-lg border ${
                                isDone 
                                  ? 'bg-emerald-50 border-emerald-100 text-emerald-800' 
                                  : isActive 
                                  ? 'bg-blue-50 border-blue-200 text-blue-900 shadow-xs animate-pulse'
                                  : 'bg-white border-slate-100 text-slate-400'
                              }`}
                            >
                              <div className="font-mono text-xs mb-0.5">Step {st.step}</div>
                              <div className="truncate text-[8px]">{st.label}</div>
                              <div className="mt-1 font-bold">
                                {isDone ? '✓ Done' : isActive ? '● Active' : '○ Pending'}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                </div>
              );
            })()}

          </div>
        </div>
      )}

      {/* REPORT CARD PROGRESS & CORRECTION SUBTAB */}
      {activeSubTab === 'progress' && (
        <div className="space-y-6 animate-fade-in" id="report-card-progress-panel">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h3 className="font-display font-black text-2xl text-slate-950 flex items-center gap-2">
                  <ClipboardList className="w-7 h-7 text-violet-600" />
                  Report Card Progress & Corrections
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Monitor the real-time completion status of students' report cards and easily make any necessary corrections.
                </p>
              </div>

              {/* Class Selector Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Select Class:</span>
                <select
                  value={selectedProgressClass}
                  onChange={(e) => setSelectedProgressClass(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl py-2 px-4 text-sm font-bold text-slate-800 outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10 transition-all cursor-pointer"
                >
                  {CLASSES.map((cls) => (
                    <option key={cls} value={cls}>Class {cls}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {(() => {
                const totalStudents = getStudents().filter(s => s.className === selectedProgressClass).length;
                const totalSubs = getSubjects().length;
                const publishedRecord = getPublishedResults().find(p => p.className === selectedProgressClass);
                const isPublished = publishedRecord ? publishedRecord.isOnline : false;

                const allRawScores = getScoreRecords();
                let filledScoresCount = 0;
                getStudents().filter(s => s.className === selectedProgressClass).forEach(s => {
                  const sScores = allRawScores.filter(r => r.studentId === s.admissionNumber);
                  filledScoresCount += sScores.length;
                });

                const totalExpectedEntries = totalStudents * totalSubs;
                const completionPercentage = totalExpectedEntries > 0 
                  ? Math.min(100, Math.round((filledScoresCount / totalExpectedEntries) * 100)) 
                  : 0;

                return (
                  <>
                    <div className="bg-slate-50 border border-slate-100 p-5 rounded-2xl flex flex-col justify-between">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Pupils</span>
                      <span className="text-2xl font-black text-slate-900 mt-2">{totalStudents} Enrolled</span>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 p-5 rounded-2xl flex flex-col justify-between">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Subjects Offered</span>
                      <span className="text-2xl font-black text-slate-900 mt-2">{totalSubs} Subjects</span>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 p-5 rounded-2xl flex flex-col justify-between">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Score Fill Rate</span>
                      <div className="mt-2 space-y-1">
                        <span className="text-2xl font-black text-slate-900">{completionPercentage}%</span>
                        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                          <div className="bg-violet-600 h-full rounded-full" style={{ width: `${completionPercentage}%` }}></div>
                        </div>
                      </div>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 p-5 rounded-2xl flex flex-col justify-between">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Registry Status</span>
                      <span className={`text-xs font-black py-1 px-3 rounded-xl border mt-2 w-fit ${
                        isPublished 
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-150 animate-pulse' 
                          : 'bg-amber-50 text-amber-800 border-amber-150'
                      }`}>
                        {isPublished ? '● Published Live' : '○ Faculty Draft / Pending'}
                      </span>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Search Input Bar */}
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Search pupil by name or admission number..."
                value={searchProgressQuery}
                onChange={(e) => setSearchProgressQuery(e.target.value)}
                className="flex-grow bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium outline-none text-slate-800 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10 transition-all"
              />
            </div>

            {/* Students Progress Table */}
            {(() => {
              const studentsInProgressClass = getStudents().filter(s => s.className === selectedProgressClass);
              const filteredProgressStudents = studentsInProgressClass.filter(s => 
                s.name.toLowerCase().includes(searchProgressQuery.toLowerCase()) ||
                s.admissionNumber.toLowerCase().includes(searchProgressQuery.toLowerCase())
              );

              if (filteredProgressStudents.length === 0) {
                return (
                  <div className="border border-dashed border-slate-200 p-12 rounded-3xl text-center space-y-2">
                    <Users className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-500">No pupils found matching your search.</p>
                    <p className="text-xs text-slate-400">Verify admission number or try clearing the filter.</p>
                  </div>
                );
              }

              const allRawScores = getScoreRecords();
              const allRawAttendance = getAttendanceRecords();
              const allRawInterests = getInterestRecords();
              const allRawComments = getCommentRecords();
              const allSubs = getSubjects();

              return (
                <div className="overflow-x-auto border border-slate-100 rounded-3xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                        <th className="p-4">Pupil Info</th>
                        <th className="p-4">Scores Filled</th>
                        <th className="p-4 text-center">Attendance</th>
                        <th className="p-4 text-center">Talents/Interests</th>
                        <th className="p-4 text-center">Conduct/Remarks</th>
                        <th className="p-4 text-right">Corrective Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {filteredProgressStudents.map((stud) => {
                        const studScores = allRawScores.filter(r => r.studentId === stud.admissionNumber);
                        const hasAtt = allRawAttendance.some(r => r.studentId === stud.admissionNumber);
                        const attVal = allRawAttendance.find(r => r.studentId === stud.admissionNumber)?.daysPresent;
                        const hasInt = allRawInterests.some(r => r.studentId === stud.admissionNumber && r.interest !== '');
                        const hasCom = allRawComments.some(r => r.studentId === stud.admissionNumber && r.comment !== '');
                        
                        const subjectsFilledCount = allSubs.filter(sub => {
                          const scoreRec = studScores.find(r => r.subjectId === sub.id);
                          return scoreRec && scoreRec.classScore !== undefined && scoreRec.examScore !== undefined;
                        }).length;

                        const isScoresCompleted = subjectsFilledCount === allSubs.length && allSubs.length > 0;

                        return (
                          <tr key={stud.admissionNumber} className="hover:bg-slate-50/50 transition-all">
                            <td className="p-4">
                              <p className="font-extrabold text-slate-900 text-base">{stud.name}</p>
                              <p className="text-xs font-mono font-bold text-slate-500 mt-0.5">{stud.admissionNumber} • {stud.gender}</p>
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-2">
                                <span className={`text-xs font-black px-2.5 py-1 rounded-lg ${
                                  isScoresCompleted 
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' 
                                    : 'bg-amber-50 text-amber-800 border border-amber-100'
                                }`}>
                                  {subjectsFilledCount} / {allSubs.length} Subjects
                                </span>
                              </div>
                            </td>
                            <td className="p-4 text-center">
                              {hasAtt ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-lg">
                                  ✓ {attVal} Days
                                </span>
                              ) : (
                                <span className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-100 px-2.5 py-1 rounded-lg">
                                  ❌ Missing
                                </span>
                              )}
                            </td>
                            <td className="p-4 text-center">
                              {hasInt ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-lg">
                                  ✓ Filled
                                </span>
                              ) : (
                                <span className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-100 px-2.5 py-1 rounded-lg">
                                  ❌ Missing
                                </span>
                              )}
                            </td>
                            <td className="p-4 text-center">
                              {hasCom ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-lg">
                                  ✓ Filled
                                </span>
                              ) : (
                                <span className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-100 px-2.5 py-1 rounded-lg">
                                  ❌ Missing
                                </span>
                              )}
                            </td>
                            <td className="p-4 text-right">
                              <button
                                onClick={() => handleOpenAdminCorrection(stud)}
                                className="bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-sm py-2 px-4 rounded-xl shadow-xs hover:shadow-sm border border-amber-500/20 flex items-center gap-1.5 ml-auto transition-all cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4 shrink-0" />
                                Correct Data
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ANALYZER TAB (BECE MOCK ANALYZER) */}
      {activeSubTab === 'analyzer' && (
        <MockAnalyzerAdmin
          onOpenStudentsTab={() => setActiveSubTab('students')}
          onOpenStaffTab={() => setActiveSubTab('staff')}
        />
      )}

      {/* ENROLL SCHOOLS & PORTAL CONTROL TAB */}
      {activeSubTab === 'schools' && schoolBranding.isDefaultSchool && (
        <SchoolEnrollmentAdmin />
      )}

      {/* EXPIRED STATUS TAB */}
      {activeSubTab === 'expired' && isSuperAdmin && (
        <div className="space-y-6 animate-fade-in" id="expired-status-panel">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <AlertTriangle className="w-6 h-6 text-red-500" />
              <div>
                <h3 className="font-display font-bold text-lg text-slate-950">System License & Activation</h3>
                <p className="text-xs text-slate-500">Toggle system license activation. When the system is Expired, users logging into Student, Staff, or Admin portals will be locked out and see an Expired status message on the login action buttons.</p>
              </div>
            </div>

            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">Active System License Status</span>
                <p className={`font-display font-black text-2xl mt-1 ${isSystemExpired ? 'text-red-600' : 'text-emerald-600'}`}>
                  {isSystemExpired ? 'SYSTEM EXPIRED (LOCKED)' : 'ACTIVE (RENEWED)'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {isSystemExpired 
                    ? 'All portal login functions are currently locked. Users will see "Ms sys" on the entry buttons.' 
                    : 'All systems are operating normally. Student and Staff portals are active.'}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {isSystemExpired ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSystemExpiredChange?.(false);
                      showToast('success', 'System license renewed successfully! All portal buttons are active.');
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3 px-6 rounded-xl text-xs transition-all shadow-md active:scale-95"
                  >
                    ✓ Renew & Activate System
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSystemExpiredChange?.(true);
                      showToast('error', 'System locked successfully. Expiration enforced across portals.');
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white font-extrabold py-3 px-6 rounded-xl text-xs transition-all shadow-md active:scale-95"
                  >
                    ✕ Expire System (Lock Portals)
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION POPUPS */}
      {deletingStudentItem && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 p-6 space-y-6 text-center">
            <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto border border-red-100">
              <Trash2 className="w-8 h-8" />
            </div>
            
            <div className="space-y-2">
              <h3 className="font-display font-black text-xl text-slate-950">Erase Enrolled Student?</h3>
              <p className="text-xs text-slate-500">You are about to delete the student from the school registry. All associated information will be permanently purged.</p>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-left space-y-1.5 text-xs text-slate-700">
              <p><b>Pupil Full Name:</b> {deletingStudentItem.name}</p>
              <p><b>Admission Number:</b> <span className="font-mono">{deletingStudentItem.admissionNumber}</span></p>
              <p><b>Assigned Class:</b> {deletingStudentItem.className}</p>
              <p><b>Gender:</b> {deletingStudentItem.gender}</p>
            </div>

            <p className="text-xs font-bold text-red-600">WARNING: This action is permanent and cannot be undone.</p>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={executeDeleteStudentModal}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded-xl text-xs transition-colors"
              >
                Yes, Delete Student
              </button>
              <button
                type="button"
                onClick={() => setDeletingStudentItem(null)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingStaffItem && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 p-6 space-y-6 text-center">
            <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto border border-red-100">
              <Users className="w-8 h-8" />
            </div>
            
            <div className="space-y-2">
              <h3 className="font-display font-black text-xl text-slate-950">Erase Faculty Teacher?</h3>
              <p className="text-xs text-slate-500">You are about to delete the teacher from the staff directory. This will invalidate their credentials.</p>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-left space-y-1.5 text-xs text-slate-700">
              <p><b>Teacher Name:</b> {deletingStaffItem.name}</p>
              <p><b>Staff ID:</b> <span className="font-mono">{deletingStaffItem.staffId}</span></p>
              <p><b>Type:</b> {deletingStaffItem.isB7ToB9 ? 'JHS Subject Teacher' : `Primary Class Teacher (${deletingStaffItem.className})`}</p>
            </div>

            <p className="text-xs font-bold text-red-600">WARNING: This action is permanent and cannot be undone.</p>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={executeDeleteStaffModal}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded-xl text-xs transition-colors"
              >
                Yes, Delete Teacher
              </button>
              <button
                type="button"
                onClick={() => setDeletingStaffItem(null)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL HIDDEN PRINT WORKSPACE AREA FOR PRINT MEDIA */}
      <div id="print-workspace-area" className="hidden print:block">
        {printStudentSelected ? (() => {
          const card = printStudentSelected;
          const clsName = (card.className || '').toUpperCase();
          let attendanceLimit = 0;
          let vacDate = '';
          let reopenDate = '';
          if (clsName.startsWith('KG')) {
            attendanceLimit = getTotalAttendanceKG();
            vacDate = getVacationDateKG();
            reopenDate = getReopeningDateKG();
          } else if (clsName === 'B7' || clsName === 'B8' || clsName === 'B9') {
            attendanceLimit = getTotalAttendanceJHS();
            vacDate = getVacationDateJHS();
            reopenDate = getReopeningDateJHS();
          } else {
            attendanceLimit = getTotalAttendancePrimary();
            vacDate = getVacationDatePrimary();
            reopenDate = getReopeningDatePrimary();
          }
          const year = getAcademicYear();
          const term = getAcademicTerm();

          const stuRecord = students.find(s => s.admissionNumber === card.admissionNumber);

          return (
            <div className="print-page border-4 border-double border-slate-900 p-8 space-y-6 bg-white relative overflow-hidden">
              <div className="absolute inset-0 flex items-center justify-center opacity-[0.06] pointer-events-none select-none z-0">
                <img 
                  src={logoBase64 || schoolBranding.logoUrl} 
                  alt="Watermark" 
                  className="w-96 h-96 object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>

              {/* Letterhead */}
              <div className="text-center space-y-3 border-b-2 border-slate-900 pb-4 flex flex-col items-center relative z-10">
                <img src={logoBase64 || schoolBranding.logoUrl} className="w-20 h-20 object-contain" alt="Logo" referrerPolicy="no-referrer" />
                <div>
                  <h1 className="font-display font-black text-2xl tracking-tight text-slate-900 uppercase">{schoolBranding.name}</h1>
                  <p className="text-xs font-semibold uppercase text-slate-700 tracking-wider">Official Student Terminal Report Card</p>
                  <p className="text-[10px] text-slate-400 font-mono font-bold">Academic Term: {term || 'Not Set'} | Year: {year || 'Not Set'}</p>
                </div>
              </div>

              {/* Pupil info */}
              <div className="grid grid-cols-3 gap-4 text-xs text-slate-700 relative z-10">
                <div>
                  <span className="font-bold text-slate-400 uppercase text-[9px]">Student Name</span>
                  <p className="font-extrabold text-slate-900">{card.studentName}</p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase text-[9px]">Admission Number</span>
                  <p className="font-bold font-mono text-slate-900">{card.admissionNumber}</p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase text-[9px]">Class</span>
                  <p className="font-extrabold text-slate-900">{card.className}</p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase text-[9px]">Attendance</span>
                  <p className="font-bold text-slate-950">{attendanceLimit > 0 ? `${card.attendancePresent} / ${attendanceLimit} days` : `${card.attendancePresent} days`}</p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase text-[9px]">Class Standing</span>
                  <p className="font-extrabold text-amber-700">Position #{card.overallPosition} of {card.totalStudentsInClass}</p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase text-[9px]">Vacation Date</span>
                  <p className="font-bold text-slate-950">{vacDate || 'TBD'}</p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase text-[9px]">Reopening Date</span>
                  <p className="font-bold text-slate-950">{reopenDate || 'TBD'}</p>
                </div>
                {stuRecord?.demotionReason && (
                  <div className="col-span-3 bg-red-50 border border-red-200 text-red-955 rounded-xl p-3 text-xs mt-1">
                    <span className="font-extrabold uppercase text-[9px] text-red-700 block">DEMOTION RECORDED</span>
                    <p>Demoted from <b>{stuRecord.demotedFromClass}</b>. <b>Reason:</b> "{stuRecord.demotionReason}"</p>
                  </div>
                )}
              </div>

              {/* Scores */}
              <div className="overflow-x-visible relative z-10 w-full mt-4">
                <table className="w-full text-left border-collapse border border-slate-900 text-[10px] sm:text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-900">
                      <th className="p-1 sm:p-2 border-r border-slate-900 font-bold">Subject</th>
                      <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Class Score (60)</th>
                      <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Exam Score (100)</th>
                      <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Class (50%)</th>
                      <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Exam (50%)</th>
                      <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Total (100%)</th>
                      <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Grade</th>
                      <th className="p-1 sm:p-2 text-center font-bold">Position</th>
                    </tr>
                  </thead>
                  <tbody>
                    {card.subjectScores.map((score, idx) => {
                      const gradeInfo = calculateGradeForScore(card.className, score.total100);
                      return (
                        <tr key={idx} className="border-b border-slate-900">
                          <td className="p-1 sm:p-2 border-r border-slate-900 font-bold text-slate-900">{score.subjectName}</td>
                          <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono">{score.classScore60}</td>
                          <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono">{score.examScore100}</td>
                          <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold">{score.classScore50}</td>
                          <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold">{score.examScore50}</td>
                          <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold">{score.total100}%</td>
                          <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold bg-slate-50">
                            {gradeInfo.grade} <span className="text-[8px] sm:text-[10px] text-slate-500 font-medium font-sans block sm:inline">({gradeInfo.remark})</span>
                          </td>
                          <td className="p-1 sm:p-2 text-center font-bold text-amber-700">{getOrdinalSuffix(score.subjectPosition)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Remarks */}
              <div className="p-4 bg-slate-50 border border-slate-900 rounded-xl text-xs mt-4 relative z-10">
                <span className="font-bold text-slate-400 uppercase text-[9px] block">Class Teacher End-Term Remarks</span>
                <p className="italic text-slate-800 font-medium">{card.comment ? `"${card.comment}"` : '—'}</p>
              </div>

              {/* Verification */}
              <div className="flex justify-between items-center border-t border-dashed border-slate-300 pt-4 text-[10px] text-slate-500 mt-4 relative z-10">
                <div>
                  <p>Certified by Class Teacher and Principal Faculty: <b>{term || 'Term'}, {year || 'Year'}</b></p>
                  {getHeadteacherName() && (
                    <p className="mt-0.5 text-[10px] font-bold text-slate-700">Headteacher: <span className="font-serif italic text-indigo-950 font-black">{getHeadteacherName()}</span></p>
                  )}
                </div>
                <p className="font-mono">Verification Key: {schoolBranding.id.toUpperCase()}-VAL-{card.admissionNumber}</p>
              </div>
            </div>
          );
        })() : (() => {
          const selectedResult = publishedResults.find(p => p.className === printClassSelected);
          if (!selectedResult) return null;

          return selectedResult.reportCards.map(card => {
            const clsName = (card.className || '').toUpperCase();
            let attendanceLimit = 0;
            let vacDate = '';
            let reopenDate = '';
            if (clsName.startsWith('KG')) {
              attendanceLimit = getTotalAttendanceKG();
              vacDate = getVacationDateKG();
              reopenDate = getReopeningDateKG();
            } else if (clsName === 'B7' || clsName === 'B8' || clsName === 'B9') {
              attendanceLimit = getTotalAttendanceJHS();
              vacDate = getVacationDateJHS();
              reopenDate = getReopeningDateJHS();
            } else {
              attendanceLimit = getTotalAttendancePrimary();
              vacDate = getVacationDatePrimary();
              reopenDate = getReopeningDatePrimary();
            }
            const year = getAcademicYear();
            const term = getAcademicTerm();

            const stuRecord = students.find(s => s.admissionNumber === card.admissionNumber);

            return (
              <div key={card.admissionNumber} className="print-page border-4 border-double border-slate-900 p-8 space-y-6 bg-white relative overflow-hidden mb-8">
                <div className="absolute inset-0 flex items-center justify-center opacity-[0.06] pointer-events-none select-none z-0">
                  <img 
                    src={logoBase64 || schoolBranding.logoUrl} 
                    alt="Watermark" 
                    className="w-96 h-96 object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>

                {/* Letterhead */}
                <div className="text-center space-y-3 border-b-2 border-slate-900 pb-4 flex flex-col items-center relative z-10">
                  <img src={logoBase64 || schoolBranding.logoUrl} className="w-20 h-20 object-contain" alt="Logo" referrerPolicy="no-referrer" />
                  <div>
                    <h1 className="font-display font-black text-2xl tracking-tight text-slate-900 uppercase">{schoolBranding.name}</h1>
                    <p className="text-xs font-semibold uppercase text-slate-700 tracking-wider">Official Student Terminal Report Card</p>
                    <p className="text-[10px] text-slate-400 font-mono font-bold">Academic Term: {term || 'Not Set'} | Year: {year || 'Not Set'}</p>
                  </div>
                </div>

                {/* Pupil info */}
                <div className="grid grid-cols-3 gap-4 text-xs text-slate-700 relative z-10">
                  <div>
                    <span className="font-bold text-slate-400 uppercase text-[9px]">Student Name</span>
                    <p className="font-extrabold text-slate-900">{card.studentName}</p>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400 uppercase text-[9px]">Admission Number</span>
                    <p className="font-bold font-mono text-slate-900">{card.admissionNumber}</p>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400 uppercase text-[9px]">Class</span>
                    <p className="font-extrabold text-slate-900">{card.className}</p>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400 uppercase text-[9px]">Attendance</span>
                    <p className="font-bold text-slate-950">{attendanceLimit > 0 ? `${card.attendancePresent} / ${attendanceLimit} days` : `${card.attendancePresent} days`}</p>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400 uppercase text-[9px]">Class Standing</span>
                    <p className="font-extrabold text-amber-700">Position #{card.overallPosition} of {card.totalStudentsInClass}</p>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400 uppercase text-[9px]">Vacation Date</span>
                    <p className="font-bold text-slate-950">{vacDate || 'TBD'}</p>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400 uppercase text-[9px]">Reopening Date</span>
                    <p className="font-bold text-slate-950">{reopenDate || 'TBD'}</p>
                  </div>
                  {stuRecord?.demotionReason && (
                    <div className="col-span-3 bg-red-50 border border-red-200 text-red-955 rounded-xl p-3 text-xs mt-1">
                      <span className="font-extrabold uppercase text-[9px] text-red-700 block">DEMOTION RECORDED</span>
                      <p>Demoted from <b>{stuRecord.demotedFromClass}</b>. <b>Reason:</b> "{stuRecord.demotionReason}"</p>
                    </div>
                  )}
                </div>

                {/* Scores */}
                <div className="overflow-x-visible relative z-10 w-full mt-4">
                  <table className="w-full text-left border-collapse border border-slate-900 text-[10px] sm:text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-900">
                        <th className="p-1 sm:p-2 border-r border-slate-900 font-bold">Subject</th>
                        <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Class Score (60)</th>
                        <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Exam Score (100)</th>
                        <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Class (50%)</th>
                        <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Exam (50%)</th>
                        <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Total (100%)</th>
                        <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Grade</th>
                        <th className="p-1 sm:p-2 text-center font-bold">Position</th>
                      </tr>
                    </thead>
                    <tbody>
                      {card.subjectScores.map((score, idx) => {
                        const gradeInfo = calculateGradeForScore(card.className, score.total100);
                        return (
                          <tr key={idx} className="border-b border-slate-900">
                            <td className="p-1 sm:p-2 border-r border-slate-900 font-bold text-slate-900">{score.subjectName}</td>
                            <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono">{score.classScore60}</td>
                            <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono">{score.examScore100}</td>
                            <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold">{score.classScore50}</td>
                            <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold">{score.examScore50}</td>
                            <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold">{score.total100}%</td>
                            <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold bg-slate-50">
                              {gradeInfo.grade} <span className="text-[8px] sm:text-[10px] text-slate-500 font-medium font-sans block sm:inline">({gradeInfo.remark})</span>
                            </td>
                            <td className="p-1 sm:p-2 text-center font-bold text-amber-700">{getOrdinalSuffix(score.subjectPosition)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Remarks */}
                <div className="p-4 bg-slate-50 border border-slate-900 rounded-xl text-xs mt-4 relative z-10">
                  <span className="font-bold text-slate-400 uppercase text-[9px] block">Class Teacher End-Term Remarks</span>
                  <p className="italic text-slate-800 font-medium">{card.comment ? `"${card.comment}"` : '—'}</p>
                </div>

                {/* Verification */}
                <div className="flex justify-between items-center border-t border-dashed border-slate-300 pt-4 text-[10px] text-slate-500 mt-4 relative z-10">
                  <div>
                    <p>Certified by Class Teacher and Principal Faculty: <b>{term || 'Term'}, {year || 'Year'}</b></p>
                    {getHeadteacherName() && (
                      <p className="mt-0.5 text-[10px] font-bold text-slate-700">Headteacher: <span className="font-serif italic text-indigo-950 font-black">{getHeadteacherName()}</span></p>
                    )}
                  </div>
                  <p className="font-mono">Verification Key: {schoolBranding.id.toUpperCase()}-VAL-{card.admissionNumber}</p>
                </div>
              </div>
            );
          });
        })()}

        {printIdCardStudent && (() => {
          const stu = printIdCardStudent;
          const year = getAcademicYear();
          const term = getAcademicTerm();
          return (
            <div className="print-page flex flex-col items-center justify-center min-h-[95vh] bg-white p-8">
              <div className="flex flex-col gap-6 items-center justify-center">
                
                {/* ID CARD HEADER / PRINTING LABEL */}
                <div className="text-center mb-2">
                  <h3 className="font-display font-black text-slate-900 uppercase tracking-tight text-lg">Official Student Identity Card</h3>
                  <p className="text-xs text-slate-500 uppercase tracking-wider font-bold">Standard CR80 Printable Format (85.6mm × 53.98mm)</p>
                </div>

                {/* FRONT OF ID CARD */}
                <div className="w-[3.375in] h-[2.125in] border-[3px] border-emerald-800 rounded-2xl bg-white relative overflow-hidden flex flex-col justify-between p-3 select-none text-slate-900 shadow-xl shrink-0">
                  {/* Decorative Accents */}
                  <div className="absolute top-0 left-0 right-0 h-1.5 bg-emerald-600" />
                  <div className="absolute top-1.5 left-0 right-0 h-0.5 bg-amber-400" />
                  <div className="absolute -right-16 -bottom-16 w-36 h-36 bg-emerald-50 rounded-full opacity-30 -z-10" />

                  {/* Header */}
                  <div className="flex items-center gap-2 pb-1.5 border-b border-emerald-100/50">
                    <img 
                      src={logoBase64 || schoolBranding.logoUrl} 
                      alt="Logo" 
                      className="w-8 h-8 object-contain shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="leading-none">
                      <h4 className="text-[10px] font-black tracking-tight text-emerald-950 uppercase">{schoolBranding.name}</h4>
                      <p className="text-[7px] font-extrabold text-amber-600 uppercase tracking-widest mt-0.5">{schoolBranding.location}</p>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="flex gap-3 my-auto items-center">
                    {/* Student Photo */}
                    <div className="w-14 h-16 bg-slate-50 border-2 border-emerald-100 rounded-lg overflow-hidden flex items-center justify-center shrink-0 relative shadow-sm">
                      <span className="text-[6px] font-black text-emerald-700 uppercase bg-emerald-50 w-full text-center py-0.5 absolute top-0 block leading-none">PUPIL</span>
                      {stu.gender === 'Female' ? (
                        <span className="text-2xl mt-3">🧕</span>
                      ) : (
                        <span className="text-2xl mt-3">👦</span>
                      )}
                    </div>

                    {/* Student Info */}
                    <div className="text-[9px] space-y-0.5 flex-1 min-w-0">
                      <div>
                        <span className="text-[6px] font-black text-slate-400 uppercase tracking-wider block leading-none">Pupil Name</span>
                        <p className="font-extrabold text-slate-955 truncate leading-tight uppercase text-[9px]">{stu.name}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-1 mt-1">
                        <div>
                          <span className="text-[6px] font-black text-slate-400 uppercase tracking-wider block leading-none">Admission No</span>
                          <p className="font-mono font-bold text-slate-900 leading-tight">{stu.admissionNumber}</p>
                        </div>
                        <div>
                          <span className="text-[6px] font-black text-slate-400 uppercase tracking-wider block leading-none">Class Level</span>
                          <p className="font-bold text-slate-900 leading-tight">{stu.className}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <div>
                          <span className="text-[6px] font-black text-slate-400 uppercase tracking-wider block leading-none">Gender</span>
                          <p className="font-bold text-slate-900 leading-tight">{stu.gender}</p>
                        </div>
                        <div>
                          <span className="text-[6px] font-black text-slate-400 uppercase tracking-wider block leading-none">Status</span>
                          <span className="text-[7px] text-emerald-800 font-extrabold leading-none uppercase">★ Active</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="flex justify-between items-center bg-emerald-900 text-white p-1 rounded-lg select-none">
                    <span className="text-[7px] font-black tracking-widest uppercase ml-1">STUDENT ID CARD</span>
                    <span className="text-[6px] font-mono text-emerald-200 mr-1">{stu.admissionNumber}</span>
                  </div>
                </div>

                {/* BACK OF ID CARD */}
                <div className="w-[3.375in] h-[2.125in] border-[3px] border-slate-800 rounded-2xl bg-slate-950 relative overflow-hidden flex flex-col justify-between p-3 select-none text-white shadow-xl shrink-0">
                  {/* Ghana Ghana Flag bottom strip */}
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-red-600 via-yellow-500 to-green-600" />

                  {/* Terms & Conditions */}
                  <div className="text-[7px] leading-relaxed text-slate-300 space-y-1">
                    <h5 className="font-black text-white text-[8px] uppercase tracking-wider border-b border-slate-800 pb-0.5 mb-1 text-center">Rules & Conditions</h5>
                    <p className="flex gap-1">
                      <span className="text-amber-400 font-bold">1.</span>
                      <span>This card remains the property of {schoolBranding.name} and must be returned if membership ceases.</span>
                    </p>
                    <p className="flex gap-1">
                      <span className="text-amber-400 font-bold">2.</span>
                      <span>Replacement of a lost or stolen card requires a fee at the admin desk.</span>
                    </p>
                    <p className="flex gap-1">
                      <span className="text-amber-400 font-bold">3.</span>
                      <span>If found, please return immediately to the head office in {schoolBranding.location}.</span>
                    </p>
                  </div>

                  {/* Signature and Year */}
                  <div className="flex justify-between items-end border-t border-slate-800 pt-1 mt-1 text-[7px]">
                    <div className="space-y-0.5">
                      <p className="text-slate-400 leading-none">Year: <strong className="text-white">{year || 'Not Set'}</strong></p>
                      <p className="text-slate-400 leading-none">Term: <strong className="text-white">{term || 'Not Set'}</strong></p>
                    </div>
                    <div className="text-right flex flex-col items-end">
                      <span className="font-serif italic text-amber-400 text-[9px] leading-none mb-0.5 font-bold">{getHeadteacherName() || 'Headteacher'}</span>
                      <div className="h-0.5 w-16 bg-slate-700 mb-0.5" />
                      <p className="text-[6px] uppercase font-bold text-slate-400 leading-none">Headmaster Signature</p>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          );
        })()}
      </div>

      {/* 6. CORRECTION MODAL */}
      {editingReportCard && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-amber-500 uppercase">Administrator Correction Desk</span>
                <h3 className="font-display font-black text-xl text-slate-900">{editingReportCard.studentName}</h3>
                <p className="text-xs text-slate-500">ID: {editingReportCard.admissionNumber} | Class: {editingReportCard.className}</p>
              </div>
              <button 
                onClick={() => {
                  setEditingReportCard(null);
                  setSelectedClassResults(null);
                }}
                className="text-slate-400 hover:text-slate-900 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCorrection} className="space-y-4">
              <p className="text-xs text-slate-500">Review and modify the raw scores entered by the class teacher. The system will automatically convert scores to 50% benchmarks and re-calculate the final student ranks instantly upon save.</p>
              
              <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-1">
                {editingReportCard.subjectScores.map((sub, index) => (
                  <div key={index} className="p-3 bg-slate-50 rounded-xl border border-slate-200/50 space-y-2.5">
                    <p className="text-xs font-bold text-slate-900">{sub.subjectName}</p>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Class Score (out of 60)</label>
                        <input 
                          type="number"
                          min="0"
                          max="60"
                          step="0.1"
                          value={sub.classScore60}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            const updated = [...editingReportCard.subjectScores];
                            updated[index].classScore60 = val;
                            setEditingReportCard({ ...editingReportCard, subjectScores: updated });
                          }}
                          className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Exam Score (out of 100)</label>
                        <input 
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          value={sub.examScore100}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            const updated = [...editingReportCard.subjectScores];
                            updated[index].examScore100 = val;
                            setEditingReportCard({ ...editingReportCard, subjectScores: updated });
                          }}
                          className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                          required
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-100 flex gap-3">
                <button
                  type="submit"
                  className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 rounded-xl text-xs transition-colors"
                >
                  Save and Recalculate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingReportCard(null);
                    setSelectedClassResults(null);
                  }}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REAL-TIME DRAFT & LIVE ADMIN CORRECTION OVERLAY */}
      {adminCorrectionStudent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-fade-in" id="admin-correction-overlay">
          <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl border border-slate-100 max-h-[92vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-amber-400 rounded-t-3xl text-slate-950">
              <div>
                <span className="text-[10px] font-black tracking-widest bg-slate-950 text-white py-1 px-2.5 rounded-md uppercase">
                  System Administrative Override
                </span>
                <h3 className="font-display font-black text-2xl mt-2">{adminCorrectionStudent.name}</h3>
                <p className="text-sm font-semibold opacity-90 mt-0.5">
                  ID: {adminCorrectionStudent.admissionNumber} | Class: {adminCorrectionStudent.className} | Gender: {adminCorrectionStudent.gender}
                </p>
              </div>
              <button 
                onClick={() => setAdminCorrectionStudent(null)}
                className="bg-slate-950/10 hover:bg-slate-950/20 text-slate-950 p-2 rounded-full transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body (Scrollable) */}
            <form onSubmit={handleSaveAdminCorrection} className="flex-1 overflow-y-auto p-6 space-y-6">
              
              {/* Alert Note */}
              <div className="bg-amber-50 border border-amber-200/60 p-4 rounded-2xl flex gap-3 text-amber-900">
                <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                <div className="text-sm">
                  <p className="font-black">Direct Corrective Override</p>
                  <p className="text-xs mt-0.5 font-medium text-amber-800 leading-relaxed">
                    Saving these corrections will update the core records in Supabase PostgreSQL. If this class has already been published, the report card positionings and grade rankings will be recalculated and updated in real-time.
                  </p>
                </div>
              </div>

              {/* 1. Subjects and Scores Grid */}
              <div className="space-y-4">
                <h4 className="font-display font-black text-lg text-slate-900 border-b border-slate-100 pb-2">
                  📚 Core Subjects & Term Performance
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {getSubjectsForClass(getSubjects(), adminCorrectionStudent.className).map((sub) => {
                    const val = adminCorrectionScores[sub.id] || { classScore60: '', examScore100: '' };
                    return (
                      <div key={sub.id} className="bg-slate-50 border border-slate-100 p-4 rounded-2xl space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="font-extrabold text-slate-950 text-sm md:text-base truncate max-w-[200px]">
                            {sub.name}
                          </span>
                          <span className="text-[10px] font-black text-slate-400 uppercase">
                            ID: {sub.id}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wide mb-1">
                              Class Score (60%)
                            </label>
                            <input
                              type="number"
                              min="0"
                              max="60"
                              step="0.1"
                              placeholder="0-60"
                              value={val.classScore60}
                              onChange={(e) => {
                                setAdminCorrectionScores({
                                  ...adminCorrectionScores,
                                  [sub.id]: {
                                    ...val,
                                    classScore60: e.target.value
                                  }
                                });
                              }}
                              className="w-full bg-white text-sm font-bold border border-slate-200 rounded-xl p-2.5"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wide mb-1">
                              Exam Score (100%)
                            </label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              placeholder="0-100"
                              value={val.examScore100}
                              onChange={(e) => {
                                setAdminCorrectionScores({
                                  ...adminCorrectionScores,
                                  [sub.id]: {
                                    ...val,
                                    examScore100: e.target.value
                                  }
                                });
                              }}
                              className="w-full bg-white text-sm font-bold border border-slate-200 rounded-xl p-2.5"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. Attendance & Physical Attributes Section */}
              <div className="space-y-4 pt-2">
                <h4 className="font-display font-black text-lg text-slate-900 border-b border-slate-100 pb-2">
                  🗓️ Attendance, Talents & General Comments
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Attendance days present */}
                  <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                    <label className="block text-xs font-black text-slate-600 uppercase tracking-wide mb-2">
                      Days Present
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="120"
                      placeholder="e.g. 115"
                      value={adminCorrectionAttendance}
                      onChange={(e) => setAdminCorrectionAttendance(e.target.value)}
                      className="w-full bg-white text-sm font-bold border border-slate-200 rounded-xl p-3"
                    />
                    <span className="text-[10px] text-slate-400 mt-1.5 block leading-tight">
                      Total term attendance. Max is typically 120 days.
                    </span>
                  </div>

                  {/* Interests */}
                  <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl col-span-2">
                    <label className="block text-xs font-black text-slate-600 uppercase tracking-wide mb-2">
                      Interests, Talents & Sports
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Arabic Calligraphy, Football, Debate"
                      value={adminCorrectionInterests}
                      onChange={(e) => setAdminCorrectionInterests(e.target.value)}
                      className="w-full bg-white text-sm font-bold border border-slate-200 rounded-xl p-3"
                    />
                    <span className="text-[10px] text-slate-400 mt-1.5 block leading-tight">
                      Displays in the "Pupil's Talents and Interests" report section.
                    </span>
                  </div>
                </div>

                {/* Comment Textarea */}
                <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                  <label className="block text-xs font-black text-slate-600 uppercase tracking-wide mb-2">
                    Teacher's Final Remarks & Advice
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Provide professional comments on academic progress and conduct..."
                    value={adminCorrectionComments}
                    onChange={(e) => setAdminCorrectionComments(e.target.value)}
                    className="w-full bg-white text-sm font-bold border border-slate-200 rounded-xl p-3 resize-none"
                  />
                  <span className="text-[10px] text-slate-400 mt-1.5 block leading-tight">
                    This forms the baseline remark for the primary report card comments area.
                  </span>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  className="flex-1 bg-slate-950 hover:bg-slate-900 text-white font-black text-sm py-3.5 rounded-2xl transition-all cursor-pointer shadow-md shadow-slate-950/15"
                >
                  Save & Publish Corrections
                </button>
                <button
                  type="button"
                  onClick={() => setAdminCorrectionStudent(null)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm py-3.5 rounded-2xl transition-all cursor-pointer"
                >
                  Cancel & Close
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {selectedIdCardStudent && (() => {
        const stu = selectedIdCardStudent;
        const year = getAcademicYear();
        const term = getAcademicTerm();
        return (
          <div className="fixed inset-0 bg-slate-900/70 flex items-center justify-center p-4 z-50 animate-fade-in overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 p-6 space-y-6 relative">
              
              {/* Modal Close */}
              <button 
                onClick={() => setSelectedIdCardStudent(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 p-2 rounded-full transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Modal Header */}
              <div>
                <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">ID Card Center</span>
                <h3 className="font-display font-black text-xl text-slate-900">Pupil Identity Card Preview</h3>
                <p className="text-xs text-slate-500 mt-1">Generated printable student profile ID card with standard CR80 dimensions (85.6mm × 53.98mm).</p>
              </div>

              {/* ID Cards Layout (Front & Back Side-by-Side) */}
              <div id="student-id-card-preview-container" className="flex flex-col sm:flex-row gap-6 justify-center items-center py-4 bg-slate-50/50 rounded-2xl border border-slate-100">
                
                {/* ID Card Front */}
                <div className="w-[338px] h-[213px] border-[3px] border-emerald-800 rounded-2xl bg-white relative overflow-hidden flex flex-col justify-between p-3 select-none text-slate-900 shadow-xl transition-all hover:scale-[1.02] shrink-0">
                  {/* Decorative Accents */}
                  <div className="absolute top-0 left-0 right-0 h-1.5 bg-emerald-600" />
                  <div className="absolute top-1.5 left-0 right-0 h-0.5 bg-amber-400" />
                  <div className="absolute -right-16 -bottom-16 w-36 h-36 bg-emerald-50 rounded-full opacity-30 -z-10" />

                  {/* Header */}
                  <div className="flex items-center gap-2 pb-1.5 border-b border-emerald-100/50">
                    <img 
                      src={logoBase64 || schoolBranding.logoUrl} 
                      alt="Logo" 
                      className="w-8 h-8 object-contain shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="leading-none">
                      <h4 className="text-[10px] font-black tracking-tight text-emerald-950 uppercase">{schoolBranding.name}</h4>
                      <p className="text-[7px] font-extrabold text-amber-600 uppercase tracking-widest mt-0.5">{schoolBranding.location}</p>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="flex gap-3 my-auto items-center">
                    {/* Student Photo Placeholder */}
                    <div className="w-14 h-16 bg-slate-100 border-2 border-emerald-100 rounded-lg overflow-hidden flex items-center justify-center shrink-0 relative shadow-inner">
                      <span className="text-[6px] font-black text-emerald-700 uppercase bg-emerald-50 w-full text-center py-0.5 absolute top-0 block leading-none">PUPIL</span>
                      {stu.gender === 'Female' ? (
                        <span className="text-2xl mt-3">🧕</span>
                      ) : (
                        <span className="text-2xl mt-3">👦</span>
                      )}
                    </div>

                    {/* Student Info */}
                    <div className="text-[10px] space-y-1 flex-1 min-w-0">
                      <div>
                        <span className="text-[6px] font-black text-slate-400 uppercase tracking-wider block leading-none">Pupil Name</span>
                        <p className="font-extrabold text-slate-955 truncate leading-tight uppercase text-[10px]">{stu.name}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-1 mt-1">
                        <div>
                          <span className="text-[6px] font-black text-slate-400 uppercase tracking-wider block leading-none">Admission No</span>
                          <p className="font-mono font-bold text-slate-900 leading-tight">{stu.admissionNumber}</p>
                        </div>
                        <div>
                          <span className="text-[6px] font-black text-slate-400 uppercase tracking-wider block leading-none">Class Level</span>
                          <p className="font-bold text-slate-900 leading-tight">{stu.className}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <div>
                          <span className="text-[6px] font-black text-slate-400 uppercase tracking-wider block leading-none">Gender</span>
                          <p className="font-bold text-slate-900 leading-tight">{stu.gender}</p>
                        </div>
                        <div>
                          <span className="text-[6px] font-black text-slate-400 uppercase tracking-wider block leading-none">Status</span>
                          <span className="text-[7px] text-emerald-800 font-extrabold leading-none uppercase">★ Active</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="flex justify-between items-center bg-emerald-900 text-white p-1 rounded-lg select-none">
                    <span className="text-[7px] font-black tracking-widest uppercase ml-1">STUDENT ID CARD</span>
                    <span className="text-[6px] font-mono text-emerald-200 mr-1">{stu.admissionNumber}</span>
                  </div>
                </div>

                {/* ID Card Back */}
                <div className="w-[338px] h-[213px] border-[3px] border-slate-800 rounded-2xl bg-slate-950 relative overflow-hidden flex flex-col justify-between p-3 select-none text-white shadow-xl transition-all hover:scale-[1.02] shrink-0">
                  {/* Ghana Flag bottom strip */}
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-red-600 via-yellow-500 to-green-600" />

                  {/* Ghana Ghana Flag bottom strip */}
                  {/* Terms & Conditions */}
                  <div className="text-[7px] leading-relaxed text-slate-300 space-y-1">
                    <h5 className="font-black text-white text-[8px] uppercase tracking-wider border-b border-slate-800 pb-0.5 mb-1 text-center">Rules & Conditions</h5>
                    <p className="flex gap-1">
                      <span className="text-amber-400 font-bold">1.</span>
                      <span>This card remains the property of {schoolBranding.name} and must be returned if membership ceases.</span>
                    </p>
                    <p className="flex gap-1">
                      <span className="text-amber-400 font-bold">2.</span>
                      <span>Replacement of a lost or stolen card requires a fee at the admin desk.</span>
                    </p>
                    <p className="flex gap-1">
                      <span className="text-amber-400 font-bold">3.</span>
                      <span>If found, please return immediately to the head office in {schoolBranding.location}.</span>
                    </p>
                  </div>

                  {/* Signature and Year */}
                  <div className="flex justify-between items-end border-t border-slate-800 pt-1 mt-1 text-[7px]">
                    <div className="space-y-0.5">
                      <p className="text-slate-400 leading-none">Year: <strong className="text-white">{year || 'Not Set'}</strong></p>
                      <p className="text-slate-400 leading-none">Term: <strong className="text-white">{term || 'Not Set'}</strong></p>
                    </div>
                    <div className="text-right flex flex-col items-end">
                      <span className="font-serif italic text-amber-400 text-[9px] leading-none mb-0.5 font-bold">{getHeadteacherName() || 'Headteacher'}</span>
                      <div className="h-0.5 w-16 bg-slate-700 mb-0.5" />
                      <p className="text-[6px] uppercase font-bold text-slate-400 leading-none">Headmaster Signature</p>
                    </div>
                  </div>
                </div>

              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPrintIdCardStudent(stu);
                    setTimeout(() => {
                      window.print();
                      setPrintIdCardStudent(null);
                    }, 200);
                  }}
                  className="flex-1 bg-slate-955 hover:bg-slate-900 text-white font-black text-sm py-3.5 rounded-2xl transition-all cursor-pointer shadow-md shadow-slate-900/10 flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4 text-amber-400" /> Print Identity Card
                </button>
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={() => downloadElementAsPDF('student-id-card-preview-container', `${schoolBranding.id.toUpperCase()}-IDCard-${stu.name.replace(/\s+/g, '_')}.pdf`)}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-sm py-3.5 rounded-2xl transition-all cursor-pointer shadow-md shadow-emerald-600/10 flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" /> {isExportingPdf ? 'Generating PDF...' : 'Download PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIdCardStudent(null)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm py-3.5 rounded-2xl transition-all cursor-pointer"
                >
                  Close Preview
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* SELECTIVE CLEAR DATABASE MODAL */}
      {isClearModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 md:p-8 border border-slate-200/85 shadow-2xl space-y-6 relative text-slate-900">
            <button 
              onClick={() => setIsClearModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 transition-all p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            
            <div className="space-y-2 text-left">
              <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider block">Database Maintenance</span>
              <h3 className="font-display font-black text-2xl text-slate-900">Selective Clear Database</h3>
              <p className="text-xs text-slate-500">Choose the specific database collections you want to wipe. This action is permanent.</p>
            </div>

            <div className="space-y-4 py-2 border-y border-slate-100 max-h-[350px] overflow-y-auto text-left">
              {/* Option: Students */}
              <label className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all cursor-pointer">
                <input 
                  type="checkbox"
                  checked={clearOptions.students}
                  onChange={(e) => setClearOptions(prev => ({ ...prev, students: e.target.checked }))}
                  className="mt-1 w-4 h-4 text-red-600 border-slate-300 rounded-sm focus:ring-red-500"
                />
                <div>
                  <span className="text-xs font-black text-slate-900 block">Pupils / Students Profiles</span>
                  <span className="text-[11px] text-slate-500 block leading-tight mt-0.5">Wipes all registered pupil profiles, names, and gender records.</span>
                </div>
              </label>

              {/* Option: Scores */}
              <label className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all cursor-pointer">
                <input 
                  type="checkbox"
                  checked={clearOptions.scores}
                  onChange={(e) => setClearOptions(prev => ({ ...prev, scores: e.target.checked }))}
                  className="mt-1 w-4 h-4 text-red-600 border-slate-300 rounded-sm focus:ring-red-500"
                />
                <div>
                  <span className="text-xs font-black text-slate-900 block">Exam Scores & CA Marks</span>
                  <span className="text-[11px] text-slate-500 block leading-tight mt-0.5">Wipes all recorded student terminal exam marks, class assessments, and published results.</span>
                </div>
              </label>

              {/* Option: Attendance/Conduct */}
              <label className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all cursor-pointer">
                <input 
                  type="checkbox"
                  checked={clearOptions.attendance}
                  onChange={(e) => setClearOptions(prev => ({ ...prev, attendance: e.target.checked }))}
                  className="mt-1 w-4 h-4 text-red-600 border-slate-300 rounded-sm focus:ring-red-500"
                />
                <div>
                  <span className="text-xs font-black text-slate-900 block">Attendance, Conduct & Interests</span>
                  <span className="text-[11px] text-slate-500 block leading-tight mt-0.5">Wipes pupil attendance counts, interest records, and headmaster conduct comments.</span>
                </div>
              </label>

              {/* Option: Staff */}
              <label className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all cursor-pointer">
                <input 
                  type="checkbox"
                  checked={clearOptions.staff}
                  onChange={(e) => setClearOptions(prev => ({ ...prev, staff: e.target.checked }))}
                  className="mt-1 w-4 h-4 text-red-600 border-slate-300 rounded-sm focus:ring-red-500"
                />
                <div>
                  <span className="text-xs font-black text-slate-900 block">Staff / Teachers Profiles</span>
                  <span className="text-[11px] text-slate-500 block leading-tight mt-0.5">Wipes all registered class teachers, JHS subject teachers, and login permissions.</span>
                </div>
              </label>

              {/* Option: Subjects */}
              <label className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all cursor-pointer">
                <input 
                  type="checkbox"
                  checked={clearOptions.subjects}
                  onChange={(e) => setClearOptions(prev => ({ ...prev, subjects: e.target.checked }))}
                  className="mt-1 w-4 h-4 text-red-600 border-slate-300 rounded-sm focus:ring-red-500"
                />
                <div>
                  <span className="text-xs font-black text-slate-900 block">Curriculum Subjects</span>
                  <span className="text-[11px] text-slate-500 block leading-tight mt-0.5">Wipes all registered curriculum subjects and their ID configurations.</span>
                </div>
              </label>

              {/* Option: Grading */}
              <label className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all cursor-pointer">
                <input 
                  type="checkbox"
                  checked={clearOptions.grading}
                  onChange={(e) => setClearOptions(prev => ({ ...prev, grading: e.target.checked }))}
                  className="mt-1 w-4 h-4 text-red-600 border-slate-300 rounded-sm focus:ring-red-500"
                />
                <div>
                  <span className="text-xs font-black text-slate-900 block">Custom Grading Systems</span>
                  <span className="text-[11px] text-slate-500 block leading-tight mt-0.5">Wipes customized grading scales, boundaries, and remark settings (KG, Primary, JHS).</span>
                </div>
              </label>

              {/* Option: Settings */}
              <label className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all cursor-pointer">
                <input 
                  type="checkbox"
                  checked={clearOptions.settings}
                  onChange={(e) => setClearOptions(prev => ({ ...prev, settings: e.target.checked }))}
                  className="mt-1 w-4 h-4 text-red-600 border-slate-300 rounded-sm focus:ring-red-500"
                />
                <div>
                  <span className="text-xs font-black text-slate-900 block">Global School Settings</span>
                  <span className="text-[11px] text-slate-500 block leading-tight mt-0.5">Resets the academic year, current term, vacation/reopening dates, and licensing flags.</span>
                </div>
              </label>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={executeClearSelected}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm py-3.5 rounded-2xl transition-all cursor-pointer shadow-md shadow-red-600/10 active:scale-95"
              >
                Clear Selected
              </button>
              <button
                type="button"
                onClick={() => setIsClearModalOpen(false)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm py-3.5 rounded-2xl transition-all cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SHARED IN-UI CONFIRMATION DIALOG */}
      {confirmDialog && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-[70] animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-5 text-center">
            <div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto border ${
              confirmDialog.danger ? 'bg-red-50 text-red-600 border-red-100' : 'bg-amber-50 text-amber-600 border-amber-100'
            }`}>
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display font-black text-lg text-slate-900">{confirmDialog.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{confirmDialog.message}</p>
            </div>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={async () => {
                  const action = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  await action();
                }}
                className={`flex-1 font-extrabold py-2.5 px-4 rounded-xl text-xs text-white transition-colors cursor-pointer ${
                  confirmDialog.danger ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {confirmDialog.confirmLabel}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 px-4 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
