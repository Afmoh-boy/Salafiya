export interface Subject {
  id: string;
  name: string;
  level?: 'KG' | 'B1-B3' | 'B4-B6' | 'B7-B9' | 'All';
}

export interface Student {
  admissionNumber: string;
  name: string;
  gender: 'Male' | 'Female';
  className: string; // KG1, KG2, B1, B2, B3, B4, B5, B6
  phone?: string;
  demotionReason?: string;
  demotedFromClass?: string;
}

export interface Staff {
  staffId: string;
  name: string;
  className: string; // KG1, KG2, B1, B2, B3, B4, B5, B6
  phone?: string;
  isB7ToB9?: boolean;
  assignedSubjects?: string[]; // Subject IDs
  assignedClasses?: string[];  // ['B7', 'B8', 'B9']
  isMainClassTeacher?: boolean;
  mainClasses?: string[];      // The classes they are Main Class Teacher of
}

export interface ScoreRecord {
  studentId: string;
  subjectId: string;
  classScore: number; // out of 60
  examScore: number;  // out of 100
}

export interface AttendanceRecord {
  studentId: string;
  daysPresent: number;
}

export interface InterestRecord {
  studentId: string;
  interest: string;
}

export interface CommentRecord {
  studentId: string;
  comment: string;
}

export interface ConvertedScores {
  studentId: string;
  subjectId: string;
  classScore50: number; // classScore * 50 / 60
  examScore50: number;  // examScore * 50 / 100
  total100: number;
  subjectPosition: number;
}

export interface StudentStats {
  studentId: string;
  overallTotal: number;
  overallPosition: number;
  classAverage: number;
  convertedSubjects: ConvertedScores[];
}

export interface ReportCard {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  attendancePresent: number;
  interest: string;
  comment: string;
  overallTotal: number;
  overallPosition: number;
  totalStudentsInClass: number;
  subjectScores: {
    subjectName: string;
    classScore60: number;
    examScore100: number;
    classScore50: number;
    examScore50: number;
    total100: number;
    subjectPosition: number;
  }[];
}

export interface PublishedResults {
  className: string;
  reportCards: ReportCard[];
  isOnline: boolean; // if published online by Admin
}

export interface JhsSubmission {
  className: string;
  subjectId: string;
  teacherId: string;
  teacherName: string;
  submittedAt: string;
  scores: {
    admissionNumber: string;
    classScore60: number;
    examScore100: number;
    classScore50: number;
    examScore50: number;
    total100: number;
  }[];
}

export interface GradeSetting {
  id: string;
  grade: string;       // e.g. "1" or "A1"
  minScore: number;    // e.g. 90
  maxScore: number;    // e.g. 100
  remark: string;      // e.g. "Excellent"
}

export interface LevelGradingSystem {
  level: 'KG' | 'B1-B6' | 'B7-B8'; // Level identifier
  grades: GradeSetting[];
}

export const SALAFIYA_LOGO_URL = "https://i.imgur.com/Hv76Tr7.png";

export function getOrdinalSuffix(num: number): string {
  const j = num % 10;
  const k = num % 100;
  if (j === 1 && k !== 11) {
    return num + "st";
  }
  if (j === 2 && k !== 12) {
    return num + "nd";
  }
  if (j === 3 && k !== 13) {
    return num + "rd";
  }
  return num + "th";
}

export type MockSubjectCategory = 'core' | 'elective';

export interface MockSubjectDefinition {
  id: string;
  name: string;
  shortName: string;
  category: MockSubjectCategory;
}

export const BECE_MOCK_SUBJECTS: MockSubjectDefinition[] = [
  // 4 Core Subjects
  { id: 'mock_maths', name: 'Mathematics', shortName: 'Maths', category: 'core' },
  { id: 'mock_science', name: 'Science', shortName: 'Science', category: 'core' },
  { id: 'mock_english', name: 'English Language', shortName: 'English', category: 'core' },
  { id: 'mock_social', name: 'Social Studies', shortName: 'Soc. St.', category: 'core' },
  // 6 Elective Subjects (Best 2 selected for aggregate)
  { id: 'mock_career_tech', name: 'Career Technology', shortName: 'Career Tech', category: 'elective' },
  { id: 'mock_cad', name: 'Creative Arts and Design', shortName: 'CAD', category: 'elective' },
  { id: 'mock_computing', name: 'Computing', shortName: 'Computing', category: 'elective' },
  { id: 'mock_arabic', name: 'Arabic', shortName: 'Arabic', category: 'elective' },
  { id: 'mock_french', name: 'French', shortName: 'French', category: 'elective' },
  { id: 'mock_ghanaian_lang', name: 'Ghanaian Language', shortName: 'Gh. Lang', category: 'elective' },
];

export interface MockAssignment {
  subjectId: string;
  subjectName: string;
  category: MockSubjectCategory;
  assignedStaffIds: string[];
  assignedStaffNames: string[];
  updatedAt: string;
}

export interface MockScoreEntry {
  admissionNumber: string;
  studentName: string;
  score: number | null;
  grade: string;
  gradeNum: number;
  remark: string;
}

export interface MockSubmission {
  id: string; // `${mockExamId}_${subjectId}`
  mockExamId: string;
  mockExamName: string;
  subjectId: string;
  subjectName: string;
  category: MockSubjectCategory;
  teacherId: string;
  teacherName: string;
  status: 'draft' | 'submitted';
  updatedAt: string;
  submittedAt: string | null;
  scores: MockScoreEntry[];
}

export interface MockStudentSubjectResult {
  subjectId: string;
  subjectName: string;
  shortName: string;
  category: MockSubjectCategory;
  score: number | null;
  grade: string;
  gradeNum: number;
  remark: string;
  usedInAggregate: boolean;
}

export interface MockStudentSummary {
  admissionNumber: string;
  studentName: string;
  gender: 'Male' | 'Female';
  coreResults: MockStudentSubjectResult[];
  electiveResults: MockStudentSubjectResult[];
  bestTwoElectives: MockStudentSubjectResult[];
  aggregate: number; // Sum of 4 core grades + best 2 elective grades (6 - 54)
  bestSixTotal: number; // Sum of 4 core scores + best 2 elective scores (0 - 600)
  overallTotal: number; // Sum of all entered subject scores
  averageScore: number;
  position: number;
  aggregateRemark: string;
  isComplete: boolean;
  missingSubjects: string[];
}

export interface MockExamSummary {
  id: string; // mockExamId
  mockExamId: string;
  mockExamName: string;
  generatedAt: string;
  generatedBy: string;
  totalStudents: number;
  submittedSubjectsCount: number;
  studentSummaries: MockStudentSummary[];
}

export type EnrolledSchoolStatus = 'pending' | 'approved';

export interface EnrolledSchool {
  id: string; // Uppercase safe school code e.g. SCH001 or ALHUDA
  schoolCode: string;
  name: string;
  location: string;
  contactPhone: string;
  headteacherName: string;
  adminPasscode: string;
  logoUrl?: string;
  status: EnrolledSchoolStatus;
  isPortalOpen: boolean;
  closedReason?: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string | null;
}

export interface SchoolBranding {
  id: string;
  name: string;
  location: string;
  logoUrl: string;
  isDefaultSchool: boolean;
}
