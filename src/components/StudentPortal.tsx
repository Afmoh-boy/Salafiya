import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Printer, 
  BarChart2, 
  TrendingUp,
  TrendingDown,
  Download
} from 'lucide-react';
import { Student, PublishedResults, ReportCard, getOrdinalSuffix } from '../types';
import { getLogoBase64, generateSchoolCrestDataUrl } from '../lib/logoHelper';
import { exportElementToPdf } from '../lib/pdfExport';
import { 
  getStudents, 
  getPublishedResults,
  getAcademicYear,
  getAcademicTerm,
  getTotalAttendanceKG,
  getTotalAttendancePrimary,
  getTotalAttendanceJHS,
  getVacationDateKG,
  getVacationDatePrimary,
  getVacationDateJHS,
  getReopeningDateKG,
  getReopeningDatePrimary,
  getReopeningDateJHS,
  calculateGradeForScore,
  getHeadteacherName,
  getClassTeacherName,
  getReportCardOptions,
  findStudentByAdmission,
  getActiveSchoolBranding
} from '../lib/storage';

interface StudentPortalProps {
  preAuthenticatedStudent?: Student | null;
  onLogout?: () => void;
}

export default function StudentPortal({ preAuthenticatedStudent, onLogout }: StudentPortalProps = {}) {
  const [admissionInput, setAdmissionInput] = useState('');
  const [currentStudent, setCurrentStudent] = useState<Student | null>(null);
  const [publishedClassResults, setPublishedClassResults] = useState<PublishedResults | null>(null);
  const [studentCard, setStudentCard] = useState<ReportCard | null>(null);

  const [activePortalTab, setActivePortalTab] = useState<'report' | 'stats'>('report');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [logoBase64, setLogoBase64] = useState<string>('');
  const schoolBranding = getActiveSchoolBranding();

  useEffect(() => {
    getLogoBase64(schoolBranding.logoUrl, schoolBranding.name)
      .then(setLogoBase64)
      .catch((err) => {
        console.warn("Failed to load logoBase64:", err);
        setLogoBase64(schoolBranding.logoUrl);
      });
  }, [schoolBranding.logoUrl, schoolBranding.name]);

  const reportCardOptions = getReportCardOptions();

  // Sync with preAuthenticatedStudent passed from parent
  useEffect(() => {
    if (preAuthenticatedStudent) {
      setCurrentStudent(preAuthenticatedStudent);
      const publishedList = getPublishedResults();
      const classResult = publishedList.find(p => p.className === preAuthenticatedStudent.className);
      if (classResult && classResult.isOnline) {
        setPublishedClassResults(classResult);
        const card = classResult.reportCards.find(c => c.admissionNumber.trim().toUpperCase() === preAuthenticatedStudent.admissionNumber.trim().toUpperCase());
        if (card) {
          setStudentCard(card);
        } else {
          setStudentCard(null);
        }
      } else {
        setPublishedClassResults(null);
        setStudentCard(null);
      }
    } else {
      setCurrentStudent(null);
      setPublishedClassResults(null);
      setStudentCard(null);
    }
  }, [preAuthenticatedStudent]);

  // Listen for real-time Supabase updates
  useEffect(() => {
    const handleUpdate = () => {
      if (currentStudent) {
        const freshStudent = getStudents().find(s => s.admissionNumber.trim().toUpperCase() === currentStudent.admissionNumber.trim().toUpperCase());
        if (freshStudent) {
          setCurrentStudent(freshStudent);
        }
        const publishedList = getPublishedResults();
        const classResult = publishedList.find(p => p.className === (freshStudent || currentStudent).className);
        if (classResult && classResult.isOnline) {
          setPublishedClassResults(classResult);
          const card = classResult.reportCards.find(c => c.admissionNumber.trim().toUpperCase() === (freshStudent || currentStudent).admissionNumber.trim().toUpperCase());
          setStudentCard(card || null);
        } else {
          setPublishedClassResults(null);
          setStudentCard(null);
        }
      }
    };
    window.addEventListener('sms_data_updated', handleUpdate);
    return () => window.removeEventListener('sms_data_updated', handleUpdate);
  }, [currentStudent]);

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const formatInput = admissionInput.trim().toUpperCase();
    if (!formatInput) return;

    // Look up student enrollment in active school workspace
    const student = await findStudentByAdmission(formatInput);

    if (!student) {
      setErrorMsg(`Admission Number "${formatInput}" not found for ${schoolBranding.name}. Please contact the administrator to verify enrollment.`);
      return;
    }

    // Login successful - let them access the portal dashboard even if results are not finalized yet!
    setCurrentStudent(student);

    // Look up published online results for student's class
    const publishedList = getPublishedResults();
    const classResult = publishedList.find(p => p.className === student.className);

    if (classResult && classResult.isOnline) {
      setPublishedClassResults(classResult);
      const card = classResult.reportCards.find(c => c.admissionNumber.trim().toUpperCase() === formatInput);
      setStudentCard(card || null);
    } else {
      setPublishedClassResults(null);
      setStudentCard(null);
    }

    setAdmissionInput('');
  };

  const handleLogout = () => {
    setCurrentStudent(null);
    setPublishedClassResults(null);
    setStudentCard(null);
    if (onLogout) {
      onLogout();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    setPdfError(null);
    setIsDownloadingPdf(true);
    try {
      await exportElementToPdf({
        elementId: 'terminal-report-sheet',
        filename: `${schoolBranding.id.toUpperCase()}-Report-${(currentStudent?.name || 'Student').replace(/\s+/g, '_')}.pdf`,
        orientation: 'portrait',
        format: 'letter',
        margin: 0.25,
        widthOverride: '7.9in',
        schoolName: schoolBranding.name,
        schoolLogoUrl: schoolBranding.logoUrl,
        fallbackLogoSrc: logoBase64 || generateSchoolCrestDataUrl(schoolBranding.name)
      });
    } catch (err) {
      console.error('Student report PDF export failed:', err);
      setPdfError('Could not download PDF automatically. Please use Print Report Card and choose "Save as PDF".');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Compute class statistics for B6/KG1 etc.
  const computeClassStatistics = () => {
    if (!publishedClassResults || !publishedClassResults.reportCards.length) return [];

    const totalStudents = publishedClassResults.reportCards.length;
    const cards = publishedClassResults.reportCards;

    // Collect all unique subject names
    const subjectsSet = new Set<string>();
    cards.forEach(c => c.subjectScores.forEach(s => subjectsSet.add(s.subjectName)));
    const uniqueSubjects = Array.from(subjectsSet);

    // Compute average, high, and low score for each subject
    return uniqueSubjects.map(subjectName => {
      const allTotals = cards.map(c => {
        const match = c.subjectScores.find(s => s.subjectName === subjectName);
        return match ? match.total100 : 0;
      });

      const maxScore = Math.max(...allTotals);
      const minScore = Math.min(...allTotals);
      const sum = allTotals.reduce((acc, val) => acc + val, 0);
      const average = parseFloat((sum / totalStudents).toFixed(1));

      return {
        subjectName,
        maxScore,
        minScore,
        average
      };
    });
  };

  const statsList = computeClassStatistics();

  return (
    <div className="w-full max-w-4xl mx-auto p-4 md:p-6" id="student-portal-workspace">
      
      {!currentStudent ? (
        /* LOGIN POPUP FORM */
        <div className="max-w-md mx-auto bg-slate-900 text-white rounded-3xl p-8 border border-slate-800 shadow-2xl text-left space-y-6 my-12 relative overflow-hidden" id="student-login-form">
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-amber-500 via-amber-400 to-amber-300"></div>
          <div className="text-center space-y-3">
            <div className="flex justify-center mb-1">
              <img 
                src={logoBase64 || schoolBranding.logoUrl} 
                alt={`${schoolBranding.name} Logo`} 
                className="w-16 h-16 object-contain rounded-2xl bg-white p-1.5 shadow-md border border-slate-800 transition-transform duration-300 hover:scale-105"
                referrerPolicy="no-referrer"
              />
            </div>
            <h3 className="font-display font-extrabold text-2xl uppercase tracking-tight text-white">Access Student Portal</h3>
            <p className="text-xs text-slate-400 leading-relaxed max-w-xs mx-auto">Enter your official {schoolBranding.name} admission credential to access terminal reports.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">Admission Number</label>
              <div className="relative group">
                <input 
                  type="text"
                  value={admissionInput}
                  onChange={(e) => setAdmissionInput(e.target.value)}
                  placeholder="e.g. SIS-2026-001"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 focus:ring-4 focus:ring-amber-400/10 rounded-xl py-3.5 px-4 text-xs font-bold font-mono tracking-wider text-white uppercase outline-none transition-all duration-200"
                  required
                />
              </div>
              <p className="text-[10px] text-slate-500 italic">Note: Admission IDs must exactly match your official enrollment number.</p>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-950/40 border border-red-900 rounded-xl text-xs text-red-300 flex items-center gap-2 animate-fade-in">
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold py-3.5 rounded-xl text-xs transition-all shadow-lg shadow-amber-500/5 hover:shadow-amber-400/10 active:scale-98 focus:outline-none focus:ring-2 focus:ring-amber-400/40 cursor-pointer"
            >
              Unlock Terminal Report Card
            </button>
          </form>
        </div>
      ) : (
        /* STUDENT PORTAL DASHBOARD (A NEW DEDICATED SCREEN) */
        <div className="space-y-6 animate-fade-in" id="student-terminal-dashboard">
          
          {/* Dashboard Header Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between bg-slate-900 text-white rounded-3xl p-6 shadow-xl border border-slate-800 gap-4 relative overflow-hidden print:hidden">
            <div className="absolute top-0 left-0 bottom-0 w-[4px] bg-amber-400"></div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <img 
                src={logoBase64 || schoolBranding.logoUrl} 
                alt={`${schoolBranding.name} Logo`} 
                className="w-14 h-14 object-contain rounded-xl bg-white p-1 shrink-0 shadow-md border border-slate-800"
                referrerPolicy="no-referrer"
              />
              <div>
                <span className="text-[10px] font-extrabold text-amber-400 uppercase tracking-widest">Pupil Academic Portal</span>
                <h2 className="font-display font-black text-2xl tracking-tight mt-1">{currentStudent.name}</h2>
                <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                  <span>Class Room: <strong className="text-white">{currentStudent.className}</strong></span>
                  <span className="text-slate-600">|</span>
                  <span>Admission: <code className="bg-slate-950 px-1.5 py-0.5 rounded font-mono font-bold text-amber-300">{currentStudent.admissionNumber}</code></span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handlePrint}
                className="bg-amber-400 hover:bg-amber-300 text-slate-950 py-2.5 px-4 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/40"
              >
                <Printer className="w-3.5 h-3.5" /> Print Report Card
              </button>
              <button
                onClick={handleDownloadPDF}
                disabled={isDownloadingPdf || !studentCard}
                className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white py-2.5 px-4 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                <Download className="w-3.5 h-3.5" /> {isDownloadingPdf ? 'Generating PDF...' : 'Download PDF'}
              </button>
              <button
                onClick={handleLogout}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 py-2.5 px-4 rounded-xl text-xs font-extrabold transition-all active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-700"
              >
                Exit Portal
              </button>
            </div>
          </div>

          {pdfError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold print:hidden">
              {pdfError}
            </div>
          )}

          {/* DUAL ACTION TABS: REPORT CARD vs CLASS STATISTICS */}
          <div className="flex justify-center items-center gap-3 border-b border-slate-200 pb-4 overflow-x-auto whitespace-nowrap scrollbar-none print:hidden">
            <button
              onClick={() => setActivePortalTab('report')}
              className={`flex items-center gap-2 py-2.5 px-5 text-sm font-black transition-all rounded-full cursor-pointer border active:scale-95 ${
                activePortalTab === 'report' 
                  ? 'bg-gradient-to-r from-emerald-600 to-emerald-700 text-white shadow-md shadow-emerald-500/15 border-transparent scale-105' 
                  : 'border-slate-200 bg-white text-slate-500 hover:text-emerald-800 hover:bg-slate-50'
              }`}
            >
              <FileText className={`w-4 h-4 ${activePortalTab === 'report' ? 'text-white' : 'text-slate-400'}`} />
              My Terminal Report Card
            </button>
            <button
              onClick={() => setActivePortalTab('stats')}
              className={`flex items-center gap-2 py-2.5 px-5 text-sm font-black transition-all rounded-full cursor-pointer border active:scale-95 ${
                activePortalTab === 'stats' 
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-md shadow-amber-500/15 border-transparent scale-105' 
                  : 'border-slate-200 bg-white text-slate-500 hover:text-amber-900 hover:bg-slate-50'
              }`}
            >
              <BarChart2 className={`w-4 h-4 ${activePortalTab === 'stats' ? 'text-white' : 'text-slate-400'}`} />
              Classmate Performance Stats
            </button>
          </div>

          {/* PORTAL VIEW SPACE */}
          {activePortalTab === 'report' && studentCard && (() => {
            const cls = (studentCard.className || '').toUpperCase();
            let totalAttendance = 0;
            let vacationDate = '';
            let reopenDate = '';
            if (cls.startsWith('KG')) {
              totalAttendance = getTotalAttendanceKG();
              vacationDate = getVacationDateKG();
              reopenDate = getReopeningDateKG();
            } else if (cls === 'B7' || cls === 'B8' || cls === 'B9') {
              totalAttendance = getTotalAttendanceJHS();
              vacationDate = getVacationDateJHS();
              reopenDate = getReopeningDateJHS();
            } else {
              totalAttendance = getTotalAttendancePrimary();
              vacationDate = getVacationDatePrimary();
              reopenDate = getReopeningDatePrimary();
            }
            const academicYear = getAcademicYear();
            const academicTerm = getAcademicTerm();

            return (
              <div className="space-y-6" id="report-card-container">

                {/* INTERACTIVE REPORT CARD PREVIEW */}
                <div className="border-4 border-double border-slate-900 p-6 md:p-8 rounded-3xl space-y-6 bg-white shadow-sm max-w-3xl mx-auto relative overflow-hidden" id="terminal-report-sheet">
                  
                  {/* Logo Watermark */}
                  {reportCardOptions.showWatermark && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-[0.18] pointer-events-none select-none z-0">
                      <img 
                        src={logoBase64 || schoolBranding.logoUrl} 
                        alt={`${schoolBranding.name} Watermark`} 
                        className="w-96 h-96 object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  )}

                  {/* School Letterhead */}
                  {reportCardOptions.showHeader && (
                    <div className="text-center space-y-3 border-b-2 border-slate-900 pb-4 flex flex-col items-center relative z-10">
                      <img 
                        src={logoBase64 || schoolBranding.logoUrl} 
                        alt={`${schoolBranding.name} Logo`} 
                        className="w-20 h-20 object-contain print:w-16 print:h-16"
                        referrerPolicy="no-referrer"
                      />
                      <div>
                        <h1 className="font-display font-black text-2xl tracking-tight text-slate-900 uppercase">{schoolBranding.name}</h1>
                        <p className="text-xs font-semibold uppercase text-slate-700 tracking-wider">{schoolBranding.location} · Official Student Terminal Report Card</p>
                        <p className="text-[10px] text-slate-400 font-mono font-bold">Academic Term: {academicTerm || 'Not Set'} | Year: {academicYear || 'Not Set'}</p>
                      </div>
                    </div>
                  )}

                  {/* Pupil Data */}
                  {reportCardOptions.showPupilData && (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 gap-x-6 text-xs text-slate-700 relative z-10">
                      <div>
                        <span className="font-bold text-slate-400 uppercase text-[9px]">Student Full Name</span>
                        <p className="font-extrabold text-slate-900 text-sm mt-0.5">{studentCard.studentName}</p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-400 uppercase text-[9px]">Admission Number</span>
                        <p className="font-bold font-mono text-slate-900 text-sm mt-0.5">{studentCard.admissionNumber}</p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-400 uppercase text-[9px]">Enrolled Class</span>
                        <p className="font-extrabold text-slate-900 text-sm mt-0.5">{studentCard.className}</p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-400 uppercase text-[9px]">Class Teacher</span>
                        <p className="font-extrabold text-slate-900 text-sm mt-0.5">{getClassTeacherName(studentCard.className) || "Not Assigned"}</p>
                      </div>
                      {reportCardOptions.showAttendance && (
                        <div>
                          <span className="font-bold text-slate-400 uppercase text-[9px]">Attendance</span>
                          <p className="font-bold text-slate-950 text-xs mt-0.5">{totalAttendance > 0 ? `${studentCard.attendancePresent} / ${totalAttendance} days` : `${studentCard.attendancePresent} days`}</p>
                        </div>
                      )}
                      {reportCardOptions.showPosition && (
                        <div>
                          <span className="font-bold text-slate-400 uppercase text-[9px]">Class Standing</span>
                          <p className="font-extrabold text-amber-700 text-xs mt-0.5">Position #{studentCard.overallPosition} of {studentCard.totalStudentsInClass}</p>
                        </div>
                      )}
                      {reportCardOptions.showInterest && (
                        <div>
                          <span className="font-bold text-slate-400 uppercase text-[9px]">Designated Strength / Interest</span>
                          <p className="font-semibold text-slate-800 text-xs mt-0.5">{studentCard.interest || "—"}</p>
                        </div>
                      )}
                      {reportCardOptions.showDates && (
                        <>
                          <div>
                            <span className="font-bold text-slate-400 uppercase text-[9px]">Vacation Date</span>
                            <p className="font-bold text-slate-950 text-xs mt-0.5">{vacationDate || 'TBD'}</p>
                          </div>
                          <div>
                            <span className="font-bold text-slate-400 uppercase text-[9px]">Reopening Date</span>
                            <p className="font-bold text-slate-950 text-xs mt-0.5">{reopenDate || 'TBD'}</p>
                          </div>
                        </>
                      )}

                      {/* Demotion Warning Display */}
                      {currentStudent?.demotionReason && (
                        <div className="col-span-2 md:col-span-3 bg-red-50 border border-red-200 text-red-950 rounded-xl p-3 text-xs mt-1">
                          <span className="font-extrabold uppercase text-[9px] text-red-700 block">DEMOTION / RECOMMENDATION RECORDED</span>
                          <p className="mt-0.5">Demoted from class <b>{currentStudent.demotedFromClass || 'Previous Class'}</b>.</p>
                          <p className="mt-0.5 font-medium"><b>Reason:</b> "{currentStudent.demotionReason}"</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Score breakdown table */}
                  <div className="overflow-x-visible relative z-10 w-full mt-3">
                    <table className="w-full text-left border-collapse border border-slate-900 text-[10px] sm:text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-900">
                          <th className="p-1 sm:p-2 border-r border-slate-900 font-bold">
                            <span className="hidden sm:inline">Registered Subject Course</span>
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
                            <span className="hidden sm:inline">Scaled Class (50%)</span>
                            <span className="inline sm:hidden">Class (50)</span>
                          </th>
                          <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">
                            <span className="hidden sm:inline">Scaled Exam (50%)</span>
                            <span className="inline sm:hidden">Exam (50)</span>
                          </th>
                          <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">
                            <span className="hidden sm:inline">Total (100%)</span>
                            <span className="inline sm:hidden">Total</span>
                          </th>
                          <th className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold">Grade</th>
                          {reportCardOptions.showSubjectRank && (
                            <th className="p-1 sm:p-2 text-center font-bold">
                              <span className="hidden sm:inline">Subject Standing</span>
                              <span className="inline sm:hidden">Position</span>
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {studentCard.subjectScores.map((score, index) => {
                          const gradeInfo = calculateGradeForScore(studentCard.className, score.total100);
                          return (
                            <tr key={index} className="border-b border-slate-900 hover:bg-slate-50/25">
                              <td className="p-1 sm:p-2 border-r border-slate-900 font-bold text-slate-900">{score.subjectName}</td>
                              <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono text-slate-700">{score.classScore60}</td>
                              <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono text-slate-700">{score.examScore100}</td>
                              <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold text-slate-800">{score.classScore50}</td>
                              <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold text-slate-800">{score.examScore50}</td>
                              <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-mono font-bold text-slate-700">{score.total100}%</td>
                              <td className="p-1 sm:p-2 border-r border-slate-900 text-center font-bold text-slate-950 bg-slate-50">
                                {gradeInfo.grade} <span className="text-[8px] sm:text-[10px] text-slate-500 font-medium font-sans block sm:inline">({gradeInfo.remark})</span>
                              </td>
                              {reportCardOptions.showSubjectRank && (
                                <td className="p-1 sm:p-2 text-center font-bold text-amber-700">
                                  {getOrdinalSuffix(score.subjectPosition)}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Predefined Remarks block */}
                  {reportCardOptions.showComments && (
                    <div className="p-4 bg-slate-50 border border-slate-900 rounded-xl space-y-1 relative z-10">
                      <span className="font-bold text-slate-400 uppercase text-[9px]">Class Teacher End-Term Remarks</span>
                      <p className="text-xs italic text-slate-800 font-medium">{studentCard.comment ? `"${studentCard.comment}"` : '—'}</p>
                    </div>
                  )}

                  {/* Verification */}
                  {reportCardOptions.showVerification && (
                    <div className="flex flex-col sm:flex-row justify-between pt-6 gap-4 border-t border-dashed border-slate-300 text-center sm:text-left text-[10px] text-slate-500 relative z-10">
                      <div>
                        <p>Certified by Class Teacher and Principal Faculty on: <b>{academicTerm || 'Term'}, {academicYear || 'Year'}</b></p>
                        {getHeadteacherName() && (
                          <p className="mt-0.5 text-[10px] font-bold text-slate-700">Headteacher: <span className="font-serif italic text-indigo-950 font-black">{getHeadteacherName()}</span></p>
                        )}
                      </div>
                      <p className="font-mono font-bold">Verification Key: {schoolBranding.id.toUpperCase()}-{(academicTerm || 'TERM').replace(/\s+/g, '')}-{academicYear || 'YEAR'}-VAL-{studentCard.admissionNumber}</p>
                    </div>
                  )}

                </div>
              </div>
            );
          })()}

          {activePortalTab === 'report' && !studentCard && (
            <div className="bg-white p-8 rounded-3xl border border-slate-200/60 shadow-sm text-center space-y-4 max-w-xl mx-auto my-6 animate-fade-in">
              <div className="inline-flex bg-amber-50 p-3 rounded-2xl text-amber-600 border border-amber-100">
                <FileText className="w-6 h-6 animate-pulse" />
              </div>
              <h4 className="font-display font-black text-slate-900 text-lg">Report Card Pending Finalization</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Your terminal report card details for class <b>{currentStudent.className}</b> have not been finalized or published online by the administrator yet. Please check back later or contact your class teacher.
              </p>
            </div>
          )}
          {activePortalTab === 'stats' && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6" id="class-statistics-workspace">
              <div>
                <h3 className="font-display font-black text-lg text-slate-950">Classroom Performance Analytics</h3>
                <p className="text-xs text-slate-500">Review classmates performance metrics for each subject course. Compare high and low grading limits to analyze standard achievements.</p>
              </div>

              {statsList.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">No performance statistics available for your class.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {statsList.map((stat) => {
                    // Find current student's performance score in this subject
                    const myScore = studentCard?.subjectScores.find(s => s.subjectName === stat.subjectName)?.total100 || 0;
                    const diffToAverage = myScore - stat.average;

                    return (
                      <div key={stat.subjectName} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3 shadow-xs">
                        <div className="flex justify-between items-center">
                          <p className="text-xs font-black text-slate-900">{stat.subjectName}</p>
                          <span className="text-[10px] bg-slate-200 text-slate-800 font-bold py-0.5 px-2 rounded">
                            Class Avg: {stat.average}%
                          </span>
                        </div>

                        {/* Interactive Bar Chart layout showing min, avg, max and personal scores */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                            <span>Lowest: {stat.minScore}%</span>
                            <span>Highest: {stat.maxScore}%</span>
                          </div>
                          
                          {/* visual timeline bar */}
                          <div className="w-full h-2 bg-slate-200 rounded-full relative overflow-hidden">
                            <div 
                              className="absolute top-0 bottom-0 bg-slate-400 opacity-60 rounded-full"
                              style={{ left: `${stat.minScore}%`, right: `${100 - stat.maxScore}%` }}
                            ></div>
                            <div 
                              className="absolute top-0 bottom-0 bg-amber-500 rounded-full"
                              style={{ left: `${myScore - 1}%`, width: '3%' }}
                            ></div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] border-t border-slate-200/50 pt-2">
                          <span className="text-slate-500">Your final score: <b className="text-slate-900 font-mono font-extrabold">{myScore}%</b></span>
                          <span className={`font-bold flex items-center gap-1 ${
                            diffToAverage >= 0 ? 'text-emerald-600' : 'text-amber-600'
                          }`}>
                            {diffToAverage >= 0 ? (
                              <>
                                <TrendingUp className="w-3.5 h-3.5" /> +{diffToAverage.toFixed(1)}% above avg
                              </>
                            ) : (
                              <>
                                <TrendingDown className="w-3.5 h-3.5" /> {diffToAverage.toFixed(1)}% below avg
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>
      )}

    </div>
  );
}
