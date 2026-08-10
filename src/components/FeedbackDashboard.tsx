import React, { useState } from "react";
import * as XLSX from "xlsx";
import { Student, Essay, Meeting, StudentClass } from "../types";
import { translations, Language } from "../translations";
import { parseGradeFromClass, isPrimarySchool, getSchoolLevel } from "../utils/gradeUtils";
import { ValidationReminderModal } from "./ValidationReminderModal";
import {
  UserPlus,
  TrendingDown,
  TrendingUp,
  FileText,
  Calendar,
  Sparkles,
  ChevronRight,
  GraduationCap,
  Plus,
  Trash2,
  Bell,
  Clock,
  Pencil,
  Mail,
  Users,
  ArrowLeft,
  Search,
  SlidersHorizontal,
  Upload,
  Download,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Square,
  LayoutGrid,
  List,
  Check
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";

interface FeedbackDashboardProps {
  students: Student[];
  essays: Essay[];
  meetings: Meeting[];
  classes?: StudentClass[];
  onSelectStudent: (student: Student) => void;
  onAddStudent: (name: string, grade: string, notes: string, studentClass?: string, studentEmail?: string, parentEmail?: string, classId?: string, studentCode?: string) => Promise<void>;
  onBulkAddStudents?: (studentsToImport: any[]) => Promise<any>;
  onUpdateStudent?: (id: string, name: string, grade: string, notes: string, studentClass?: string, studentEmail?: string, parentEmail?: string, classId?: string, studentCode?: string) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onBulkDeleteStudents?: (studentIds: string[]) => Promise<void>;
  onAddClass?: (name: string, gradeLevel?: string, academicYear?: string, description?: string) => Promise<void>;
  onUpdateClass?: (id: string, name: string, gradeLevel?: string, academicYear?: string, description?: string) => Promise<void>;
  onDeleteClass?: (id: string) => Promise<void>;
  onAddMeeting: (studentId: string, dateTime: string, notes: string) => Promise<void>;
  onDeleteMeeting: (id: string) => Promise<void>;
  lang?: Language;
  theme?: "green" | "purple" | "orange" | "blue";
}

export default function FeedbackDashboard({
  students,
  essays,
  meetings,
  classes = [],
  onSelectStudent,
  onAddStudent,
  onBulkAddStudents,
  onUpdateStudent,
  onDeleteStudent,
  onBulkDeleteStudents,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
  onAddMeeting,
  onDeleteMeeting,
  lang = "en",
  theme = "green"
}: FeedbackDashboardProps) {
  const t = translations[lang];

  // Map theme name to dynamic styles
  const themeColors = {
    green: {
      primary: "emerald",
      bgBtn: "bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500",
      text: "text-emerald-600",
      bgPill: "bg-emerald-100 text-emerald-800",
      activeText: "text-emerald-700",
      border: "border-emerald-500",
      chartStroke: "#059669",
      bgStatsIcon: "bg-emerald-50 text-emerald-600"
    },
    purple: {
      primary: "violet",
      bgBtn: "bg-violet-600 hover:bg-violet-700 focus:ring-violet-500",
      text: "text-violet-600",
      bgPill: "bg-violet-100 text-violet-800",
      activeText: "text-violet-700",
      border: "border-violet-500",
      chartStroke: "#7c3aed",
      bgStatsIcon: "bg-violet-50 text-violet-600"
    },
    orange: {
      primary: "orange",
      bgBtn: "bg-orange-600 hover:bg-orange-700 focus:ring-orange-500",
      text: "text-orange-600",
      bgPill: "bg-orange-100 text-orange-800",
      activeText: "text-orange-700",
      border: "border-orange-500",
      chartStroke: "#ea580c",
      bgStatsIcon: "bg-orange-50 text-orange-600"
    },
    blue: {
      primary: "blue",
      bgBtn: "bg-blue-600 hover:bg-blue-700 focus:ring-blue-500",
      text: "text-blue-600",
      bgPill: "bg-blue-100 text-blue-800",
      activeText: "text-blue-700",
      border: "border-blue-500",
      chartStroke: "#2563eb",
      bgStatsIcon: "bg-blue-50 text-blue-600"
    }
  }[theme];

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [studentCode, setStudentCode] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentGrade, setStudentGrade] = useState("4th Grade");
  const [studentNotes, setStudentNotes] = useState("");
  const [studentClass, setStudentClass] = useState("");
  const [studentClassId, setStudentClassId] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [validationError, setValidationError] = useState("");
  const [validationModal, setValidationModal] = useState<{
    isOpen: boolean;
    title?: string;
    message?: string;
    missingFields?: string[];
  }>({ isOpen: false });

  // Class Management States
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<{
    type: "student" | "class" | "bulk_students";
    item: any;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<"students" | "classes">("students");
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [showClassModal, setShowClassModal] = useState(false);
  const [editingClass, setEditingClass] = useState<StudentClass | null>(null);
  const [newClassName, setNewClassName] = useState("");
  const [newClassGradeLevel, setNewClassGradeLevel] = useState("10th Grade");
  const [newClassAcademicYear, setNewClassAcademicYear] = useState("2025-2026");
  const [newClassDescription, setNewClassDescription] = useState("");

  const [showMeetingModal, setShowMeetingModal] = useState(false);
  const [meetingStudentId, setMeetingStudentId] = useState("");
  const [meetingDateTime, setMeetingDateTime] = useState("");
  const [meetingNotes, setMeetingNotes] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Bulk CSV/Excel Import States
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [fileHeaders, setFileHeaders] = useState<string[]>([]);
  const [columnMapping, setColumnMapping] = useState<{
    studentCode: string;
    studentName: string;
    studentEmail: string;
    parentEmail: string;
    studentClass: string;
    studentNotes: string;
    academicYear: string;
    schoolLevel: string;
  }>({
    studentCode: "",
    studentName: "",
    studentEmail: "",
    parentEmail: "",
    studentClass: "",
    studentNotes: "",
    academicYear: "",
    schoolLevel: "",
  });
  const [importErrors, setImportErrors] = useState<{ row: number; name: string; issue: string }[]>([]);
  const [validImportCount, setValidImportCount] = useState(0);
  const [isImporting, setIsImporting] = useState(false);
  const [importSuccessMsg, setImportSuccessMsg] = useState("");

  const handleDownloadTemplate = () => {
    const templateData = [
      {
        "Student ID": "HS00125",
        "Full Name": "Nguyen Van A",
        "Class": "10A1",
        "Student Email": "nguyenvana@school.edu.vn",
        "Parent Email": "parent.a@gmail.com",
        "Student Characteristics": "Strong in grammar foundation"
      },
      {
        "Student ID": "HS00126",
        "Full Name": "Tran Thi B",
        "Class": "4A1",
        "Student Email": "",
        "Parent Email": "parent.b@gmail.com",
        "Student Characteristics": "Needs guidance in paragraph cohesion"
      },
      {
        "Student ID": "FPT-8A2-003",
        "Full Name": "Le Van C",
        "Class": "8A2",
        "Student Email": "levanc@school.edu.vn",
        "Parent Email": "",
        "Student Characteristics": "Active participant, good vocabulary"
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Students Import Template");
    XLSX.writeFile(workbook, "FWrite_Student_Import_Template.xlsx");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportFile(file);
    setImportSuccessMsg("");
    setImportErrors([]);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];

        const rawData = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
        if (rawData.length < 2) {
          alert(lang === "vi" ? "File Excel/CSV không chứa dữ liệu!" : "Excel/CSV file has no data rows!");
          return;
        }

        const headers = rawData[0].map((h: any) => String(h || "").trim());
        const dataRows = rawData.slice(1).filter((r: any[]) => r && r.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== ""));

        setFileHeaders(headers);
        setParsedRows(dataRows);

        const mapping = {
          studentCode: headers.find((h) => /student.*id|mã.*hs|mã.*học.*sinh|mã.*số|code|id/i.test(h)) || headers[0] || "",
          studentName: headers.find((h) => /full.*name|student.*name|họ.*tên|tên/i.test(h)) || headers[1] || "",
          studentClass: headers.find((h) => /class|lớp/i.test(h)) || "",
          studentEmail: headers.find((h) => /student.*email|email.*học.*sinh|s_email/i.test(h)) || headers.find((h) => /email/i.test(h)) || "",
          parentEmail: headers.find((h) => /parent.*email|email.*phụ.*huynh|p_email/i.test(h)) || "",
          studentNotes: headers.find((h) => /characteristics|notes|đặc.*điểm|ghi.*chú/i.test(h)) || "",
          academicYear: headers.find((h) => /year|niên khóa|khoá/i.test(h)) || "",
          schoolLevel: headers.find((h) => /level|cấp|grade|khối/i.test(h)) || "",
        };

        setColumnMapping(mapping);
        runValidation(dataRows, headers, mapping);
      } catch (err) {
        console.error("Error reading import file:", err);
        alert(lang === "vi" ? "Lỗi đọc file Excel/CSV." : "Error reading Excel/CSV file.");
      }
    };
    reader.readAsBinaryString(file);
  };

  const getGradeInfoFromClass = (className: string, schoolLevelStr?: string) => {
    return parseGradeFromClass(className, schoolLevelStr);
  };

  const runValidation = (
    rows: any[][],
    headers: string[],
    mapping: typeof columnMapping
  ) => {
    const errors: { row: number; name: string; issue: string }[] = [];
    let validCount = 0;
    const seenStudentCodesInFile = new Set<string>();

    const codeIdx = headers.indexOf(mapping.studentCode);
    const nameIdx = headers.indexOf(mapping.studentName);
    const classIdx = headers.indexOf(mapping.studentClass);
    const sEmailIdx = headers.indexOf(mapping.studentEmail);
    const pEmailIdx = headers.indexOf(mapping.parentEmail);
    const notesIdx = headers.indexOf(mapping.studentNotes);
    const yearIdx = headers.indexOf(mapping.academicYear);
    const levelIdx = headers.indexOf(mapping.schoolLevel);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    rows.forEach((row, index) => {
      const rowNum = index + 2;
      const rawCode = codeIdx !== -1 && row[codeIdx] ? String(row[codeIdx]).trim() : "";
      const name = nameIdx !== -1 && row[nameIdx] ? String(row[nameIdx]).trim() : "";
      const className = classIdx !== -1 && row[classIdx] ? String(row[classIdx]).trim() : "";
      const sEmail = sEmailIdx !== -1 && row[sEmailIdx] ? String(row[sEmailIdx]).trim() : "";
      const pEmail = pEmailIdx !== -1 && row[pEmailIdx] ? String(row[pEmailIdx]).trim() : "";
      const level = levelIdx !== -1 && row[levelIdx] ? String(row[levelIdx]).trim() : "";

      const rowIssues: string[] = [];

      // 1. Student ID validation
      if (!rawCode) {
        rowIssues.push(lang === "vi" ? "Thiếu mã số học sinh (Student ID)." : "Student ID is required.");
      } else {
        const lowerCode = rawCode.toLowerCase();
        if (seenStudentCodesInFile.has(lowerCode)) {
          rowIssues.push(
            lang === "vi"
              ? "Trùng lặp mã học sinh trong file nhập."
              : "Duplicate Student ID found within the import file."
          );
        } else {
          seenStudentCodesInFile.add(lowerCode);
        }

        const existsInDB = students.some(
          (s) => s.studentCode && s.studentCode.toLowerCase() === lowerCode
        );
        if (existsInDB) {
          rowIssues.push(
            lang === "vi"
              ? `Mã học sinh "${rawCode}" đã tồn tại trong hệ thống.`
              : `Student ID "${rawCode}" already exists in the system.`
          );
        }
      }

      // 2. Full Name validation
      if (!name) {
        rowIssues.push(lang === "vi" ? "Thiếu họ và tên học sinh." : "Full Name is required.");
      }

      // 3. Class validation & Grade determination
      if (!className) {
        rowIssues.push(lang === "vi" ? "Thiếu thông tin lớp học." : "Class is required.");
      } else {
        const { gradeNumber } = getGradeInfoFromClass(className, level);
        if (gradeNumber === null) {
          rowIssues.push(
            lang === "vi"
              ? "Tên lớp không hợp lệ. Không thể xác định Khối lớp."
              : "Invalid class name. Unable to determine Grade."
          );
        } else if (gradeNumber <= 5) {
          if (!pEmail) {
            rowIssues.push(
              lang === "vi"
                ? "Yêu cầu email phụ huynh cho học sinh Khối 5 trở xuống."
                : "Parent Email is required for Grade 5 and below."
            );
          }
        } else {
          if (!sEmail) {
            rowIssues.push(
              lang === "vi"
                ? "Yêu cầu email học sinh cho học sinh Khối 6 trở lên."
                : "Student Email is required for Grade 6 and above."
            );
          }
        }
      }

      // 4. Email format
      if (sEmail && !emailRegex.test(sEmail)) {
        rowIssues.push(lang === "vi" ? "Định dạng email học sinh không hợp lệ." : "Invalid student email format.");
      }
      if (pEmail && !emailRegex.test(pEmail)) {
        rowIssues.push(lang === "vi" ? "Định dạng email phụ huynh không hợp lệ." : "Invalid parent email format.");
      }

      if (rowIssues.length > 0) {
        errors.push({
          row: rowNum,
          name: name || rawCode || (lang === "vi" ? "[Chưa có tên]" : "[No Name]"),
          issue: rowIssues.join("; "),
        });
      } else {
        validCount++;
      }
    });

    setImportErrors(errors);
    setValidImportCount(validCount);
  };

  const handleDownloadErrorReport = () => {
    if (importErrors.length === 0) return;
    const worksheet = XLSX.utils.json_to_sheet(
      importErrors.map((e) => ({
        Row: e.row,
        "Student Name": e.name,
        "Issue Description": e.issue,
      }))
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Import Errors");
    XLSX.writeFile(workbook, "Student_Import_Error_Report.xlsx");
  };

  const handleExecuteImport = async () => {
    if (parsedRows.length === 0) return;

    setIsImporting(true);
    const validStudentsToImport: any[] = [];

    const codeIdx = fileHeaders.indexOf(columnMapping.studentCode);
    const nameIdx = fileHeaders.indexOf(columnMapping.studentName);
    const classIdx = fileHeaders.indexOf(columnMapping.studentClass);
    const sEmailIdx = fileHeaders.indexOf(columnMapping.studentEmail);
    const pEmailIdx = fileHeaders.indexOf(columnMapping.parentEmail);
    const notesIdx = fileHeaders.indexOf(columnMapping.studentNotes);
    const yearIdx = fileHeaders.indexOf(columnMapping.academicYear);
    const levelIdx = fileHeaders.indexOf(columnMapping.schoolLevel);

    const errorRows = new Set(importErrors.map((e) => e.row));

    parsedRows.forEach((row, index) => {
      const rowNum = index + 2;
      if (errorRows.has(rowNum)) return;

      const rawCode = codeIdx !== -1 && row[codeIdx] ? String(row[codeIdx]).trim() : "";
      const name = nameIdx !== -1 && row[nameIdx] ? String(row[nameIdx]).trim() : "";
      const className = classIdx !== -1 && row[classIdx] ? String(row[classIdx]).trim() : "";
      const sEmail = sEmailIdx !== -1 && row[sEmailIdx] ? String(row[sEmailIdx]).trim() : "";
      const pEmail = pEmailIdx !== -1 && row[pEmailIdx] ? String(row[pEmailIdx]).trim() : "";
      const notes = notesIdx !== -1 && row[notesIdx] ? String(row[notesIdx]).trim() : "";
      const year = yearIdx !== -1 && row[yearIdx] ? String(row[yearIdx]).trim() : "2025-2026";
      const level = levelIdx !== -1 && row[levelIdx] ? String(row[levelIdx]).trim() : "";

      const { gradeLabel } = getGradeInfoFromClass(className, level);

      if (name && className && rawCode) {
        validStudentsToImport.push({
          studentCode: rawCode,
          name,
          studentEmail: sEmail,
          parentEmail: pEmail,
          studentClass: className,
          notes: notes,
          academicYear: year,
          schoolLevel: level,
          grade: gradeLabel || "10th Grade",
        });
      }
    });

    if (validStudentsToImport.length === 0) {
      alert(lang === "vi" ? "Không có dữ liệu học sinh hợp lệ để nhập!" : "No valid student records to import!");
      setIsImporting(false);
      return;
    }

    try {
      if (onBulkAddStudents) {
        await onBulkAddStudents(validStudentsToImport);
      } else {
        for (const s of validStudentsToImport) {
          await onAddStudent(s.name, s.grade, "", s.studentClass, s.studentEmail, s.parentEmail);
        }
      }
      setImportSuccessMsg(
        lang === "vi"
          ? `Đã nhập thành công ${validStudentsToImport.length} học sinh!`
          : `Successfully imported ${validStudentsToImport.length} students.`
      );
      setTimeout(() => {
        setShowImportModal(false);
        setImportFile(null);
        setParsedRows([]);
        setImportErrors([]);
        setImportSuccessMsg("");
      }, 1500);
    } catch (err) {
      console.error("Bulk import failed:", err);
    } finally {
      setIsImporting(false);
    }
  };

  // Bulk Selection State for Students
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentViewMode, setStudentViewMode] = useState<"table" | "grid">("table");

  const handleToggleSelectStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleSelectAllFilteredStudents = (filteredList: Student[]) => {
    const filteredIds = filteredList.map((s) => s.id);
    const allSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedStudentIds.includes(id));
    if (allSelected) {
      setSelectedStudentIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      const combined = Array.from(new Set([...selectedStudentIds, ...filteredIds]));
      setSelectedStudentIds(combined);
    }
  };

  const handleDeselectAllStudents = () => {
    setSelectedStudentIds([]);
  };

  const handleExecuteBulkDelete = () => {
    if (selectedStudentIds.length === 0) return;
    setDeleteConfirmTarget({ type: "bulk_students", item: selectedStudentIds });
  };

  // Advanced Filter States - Session Persisted
  const [studentYearFilter, setStudentYearFilter] = useState(() => 
    sessionStorage.getItem("f_write_student_year_filter") || ""
  );
  const [studentLevelFilter, setStudentLevelFilter] = useState(() => 
    sessionStorage.getItem("f_write_student_level_filter") || ""
  );
  const [studentClassFilter, setStudentClassFilter] = useState(() => 
    sessionStorage.getItem("f_write_student_class_filter") || ""
  );
  const [studentSearch, setStudentSearch] = useState(() => 
    sessionStorage.getItem("f_write_student_search_filter") || ""
  );

  const [classYearFilter, setClassYearFilter] = useState(() => 
    sessionStorage.getItem("f_write_class_year_filter") || ""
  );
  const [classLevelFilter, setClassLevelFilter] = useState(() => 
    sessionStorage.getItem("f_write_class_level_filter") || ""
  );
  const [classClassFilter, setClassClassFilter] = useState(() => 
    sessionStorage.getItem("f_write_class_class_filter") || ""
  );
  const [classSearch, setClassSearch] = useState(() => 
    sessionStorage.getItem("f_write_class_search_filter") || ""
  );

  const handleSetStudentYearFilter = (val: string) => {
    setStudentYearFilter(val);
    sessionStorage.setItem("f_write_student_year_filter", val);
  };
  const handleSetStudentLevelFilter = (val: string) => {
    setStudentLevelFilter(val);
    sessionStorage.setItem("f_write_student_level_filter", val);
    handleSetStudentClassFilter("");
  };
  const handleSetStudentClassFilter = (val: string) => {
    setStudentClassFilter(val);
    sessionStorage.setItem("f_write_student_class_filter", val);
  };
  const handleSetStudentSearch = (val: string) => {
    setStudentSearch(val);
    sessionStorage.setItem("f_write_student_search_filter", val);
  };

  const handleSetClassYearFilter = (val: string) => {
    setClassYearFilter(val);
    sessionStorage.setItem("f_write_class_year_filter", val);
    handleSetClassClassFilter("");
  };
  const handleSetClassLevelFilter = (val: string) => {
    setClassLevelFilter(val);
    sessionStorage.setItem("f_write_class_level_filter", val);
    handleSetClassClassFilter("");
  };
  const handleSetClassClassFilter = (val: string) => {
    setClassClassFilter(val);
    sessionStorage.setItem("f_write_class_class_filter", val);
  };
  const handleSetClassSearch = (val: string) => {
    setClassSearch(val);
    sessionStorage.setItem("f_write_class_search_filter", val);
  };

  const handleDeleteStudentWithPrompt = (student: Student) => {
    setDeleteConfirmTarget({ type: "student", item: student });
  };

  const handleDeleteClassWithPrompt = (classObj: StudentClass) => {
    if (!onDeleteClass) return;
    setDeleteConfirmTarget({ type: "class", item: classObj });
  };

  const getSchoolLevel = (gradeLevel?: string): string => {
    if (!gradeLevel) return "";
    const gl = gradeLevel.toLowerCase();
    if (gl.includes("primary") || gl.includes("tiểu học")) return "Primary School";
    if (gl.includes("middle") || gl.includes("lower secondary") || gl.includes("trung học cơ sở") || gl.includes("thcs") || gl.includes("cs")) return "Lower Secondary School";
    if (gl.includes("high") || gl.includes("upper secondary") || gl.includes("trung học phổ thông") || gl.includes("thpt") || gl.includes("pt")) return "Upper Secondary School";
    return gradeLevel; // fallback
  };

  // Filtered Students and Classes Lists
  const filteredStudents = students.filter(s => {
    const studentClassObj = classes.find(c => c.id === s.classId || (s.studentClass && c.name === s.studentClass));
    
    const matchesYear = !studentYearFilter || (studentClassObj && studentClassObj.academicYear === studentYearFilter);
    const matchesLevel = !studentLevelFilter || (studentClassObj && getSchoolLevel(studentClassObj.gradeLevel) === studentLevelFilter);
    const matchesClass = !studentClassFilter || s.studentClass === studentClassFilter || (studentClassObj && studentClassObj.name === studentClassFilter);
    
    const query = studentSearch.toLowerCase().trim();
    const matchesSearch = !studentSearch || 
      (s.studentCode && s.studentCode.toLowerCase().includes(query)) ||
      s.name.toLowerCase().includes(query) ||
      s.id.toLowerCase().includes(query) ||
      (s.studentClass && s.studentClass.toLowerCase().includes(query)) ||
      (s.studentEmail && s.studentEmail.toLowerCase().includes(query)) ||
      (s.parentEmail && s.parentEmail.toLowerCase().includes(query));
      
    return matchesYear && matchesLevel && matchesClass && matchesSearch;
  });

  const filteredClasses = classes.filter(c => {
    const matchesYear = !classYearFilter || c.academicYear === classYearFilter;
    const matchesLevel = !classLevelFilter || getSchoolLevel(c.gradeLevel) === classLevelFilter;
    const matchesClass = !classClassFilter || c.name === classClassFilter;
    const matchesSearch = !classSearch || 
      c.name.toLowerCase().includes(classSearch.toLowerCase()) || 
      (c.description && c.description.toLowerCase().includes(classSearch.toLowerCase()));
    return matchesYear && matchesLevel && matchesClass && matchesSearch;
  });

  // Classroom metrics calculation
  const totalEssays = essays.length;
  const avgErrors =
    totalEssays > 0
      ? Math.round((essays.reduce((acc, e) => acc + e.metrics.errorCount, 0) / totalEssays) * 10) / 10
      : 0;
  const avgVocab =
    totalEssays > 0
      ? Math.round((essays.reduce((acc, e) => acc + e.metrics.vocabularyScore, 0) / totalEssays) * 10) / 10
      : 0;

  // Prepare chart data chronologically (e.g. over past essays or by week)
  const getImprovementData = () => {
    if (essays.length === 0) return [];
    
    // Sort essays by date analyzed
    const sortedEssays = [...essays].sort(
      (a, b) => new Date(a.analyzedAt).getTime() - new Date(b.analyzedAt).getTime()
    );

    // Group essays or map sequence to represent general improvement trend
    return sortedEssays.map((essay, index) => {
      const student = students.find((s) => s.id === essay.studentId);
      return {
        name: `Essay ${index + 1}`,
        studentName: student ? student.name : "Student",
        "Error Count": essay.metrics.errorCount,
        "Vocabulary Score": essay.metrics.vocabularyScore,
      };
    });
  };

  const chartData = getImprovementData();

  const isPrimarySchool = (grade: string) => {
    if (!grade) return false;
    const g = grade.toLowerCase();
    return (
      g.includes("primary") ||
      g.includes("1st") ||
      g.includes("2nd") ||
      g.includes("3rd") ||
      g.includes("4th") ||
      g.includes("5th")
    );
  };

  const openAddModal = (student?: Student) => {
    if (student) {
      setEditingStudent(student);
      setStudentCode(student.studentCode || "");
      setStudentName(student.name);
      setStudentNotes(student.notes);
      setStudentClass(student.studentClass || "");
      setStudentClassId(student.classId || "");
      setStudentEmail(student.studentEmail || "");
      setParentEmail(student.parentEmail || "");

      const detected = parseGradeFromClass(student.studentClass || "");
      setStudentGrade(detected.isValid && detected.gradeLabel ? detected.gradeLabel : (student.grade || "4th Grade"));
    } else {
      setEditingStudent(null);
      setStudentCode("");
      setStudentName("");
      setStudentGrade("4th Grade");
      setStudentNotes("");
      setStudentClass("");
      setStudentClassId("");
      setStudentEmail("");
      setParentEmail("");
    }
    setValidationError("");
    setShowAddModal(true);
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing: string[] = [];
    if (!studentName.trim()) missing.push(lang === "vi" ? "Họ và tên học sinh" : "Student Full Name");
    if (!studentCode.trim()) missing.push(lang === "vi" ? "Mã số học sinh (Student ID)" : "Student ID");
    if (!studentGrade) missing.push(lang === "vi" ? "Khối lớp / Trình độ" : "Grade Level");

    if (missing.length > 0) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu thông tin học sinh" : "Missing Student Information",
        message: lang === "vi" ? "Vui lòng hoàn thiện các trường thông tin bắt buộc dưới đây để lưu học sinh:" : "Please fill in all required fields to save the student:",
        missingFields: missing,
      });
      return;
    }

    const cleanCode = studentCode.trim();

    const existingDup = students.find(
      (s) => s.studentCode && s.studentCode.toLowerCase() === cleanCode.toLowerCase() && s.id !== editingStudent?.id
    );
    if (existingDup) {
      setValidationError(
        lang === "vi"
          ? `Mã học sinh "${cleanCode}" đã tồn tại trong hệ thống.`
          : `Student ID "${cleanCode}" already exists in the system.`
      );
      return;
    }

    const matchedClass = classes.find((c) => c.id === studentClassId);
    const finalStudentClassText = matchedClass ? matchedClass.name : studentClass;

    // Validate class format and derive grade automatically
    let activeGrade = studentGrade;
    if (finalStudentClassText.trim()) {
      const gradeCheck = parseGradeFromClass(finalStudentClassText);
      if (!gradeCheck.isValid) {
        setValidationError(
          lang === "vi" ? gradeCheck.errorMessageVi! : gradeCheck.errorMessageEn!
        );
        return;
      }
      if (gradeCheck.gradeLabel) {
        activeGrade = gradeCheck.gradeLabel;
        setStudentGrade(gradeCheck.gradeLabel);
      }
    }

    // Email validation depending on education level
    const isPrimary = isPrimarySchool(activeGrade);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (isPrimary) {
      if (!parentEmail.trim()) {
        setValidationError(
          lang === "vi"
            ? "Email của Phụ huynh là bắt buộc đối với học sinh Tiểu học."
            : "Parent Email is required for Primary School students."
        );
        return;
      }
    } else {
      if (!studentEmail.trim()) {
        setValidationError(
          lang === "vi"
            ? "Email của Học sinh là bắt buộc đối với cấp THCS trở lên."
            : "Student Email is required for Secondary, High School, and above."
        );
        return;
      }
    }

    if (parentEmail.trim() && !emailRegex.test(parentEmail.trim())) {
      setValidationError(
        lang === "vi"
          ? "Địa chỉ Email của Phụ huynh không đúng định dạng."
          : "Parent Email is invalid."
      );
      return;
    }

    if (studentEmail.trim() && !emailRegex.test(studentEmail.trim())) {
      setValidationError(
        lang === "vi"
          ? "Địa chỉ Email của Học sinh không đúng định dạng."
          : "Student Email is invalid."
      );
      return;
    }

    setValidationError("");
    setIsSubmitting(true);
    try {
      const matchedClass = classes.find((c) => c.id === studentClassId);
      const finalStudentClassText = matchedClass ? matchedClass.name : studentClass;

      if (editingStudent) {
        if (onUpdateStudent) {
          await onUpdateStudent(
            editingStudent.id,
            studentName,
            studentGrade,
            studentNotes,
            finalStudentClassText,
            studentEmail,
            parentEmail,
            studentClassId || undefined,
            cleanCode
          );
        }
      } else {
        await onAddStudent(
          studentName,
          studentGrade,
          studentNotes,
          finalStudentClassText,
          studentEmail,
          parentEmail,
          studentClassId || undefined,
          cleanCode
        );
      }
      setStudentCode("");
      setStudentName("");
      setStudentGrade("4th Grade");
      setStudentNotes("");
      setStudentClass("");
      setStudentClassId("");
      setStudentEmail("");
      setParentEmail("");
      setEditingStudent(null);
      setShowAddModal(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing: string[] = [];
    if (!meetingStudentId) missing.push(lang === "vi" ? "Chọn học sinh" : "Select Student");
    if (!meetingDateTime) missing.push(lang === "vi" ? "Ngày & giờ họp" : "Meeting Date & Time");

    if (missing.length > 0) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu thông tin lịch họp" : "Missing Meeting Information",
        message: lang === "vi" ? "Vui lòng chọn học sinh và thời gian họp phụ huynh:" : "Please select student and meeting date/time:",
        missingFields: missing,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await onAddMeeting(meetingStudentId, meetingDateTime, meetingNotes);
      setMeetingStudentId("");
      setMeetingDateTime("");
      setMeetingNotes("");
      setShowMeetingModal(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Derived Class Dynamic Options
  const classYears = Array.from(new Set(classes.map((cl) => cl.academicYear).filter(Boolean))) as string[];
  const displayClassYears = classYears.length > 0 ? classYears : ["2025-2026", "2026-2027", "2027-2028"];

  const filteredClassOptions = classes.filter((cl) => {
    const matchesYear = !classYearFilter || cl.academicYear === classYearFilter;
    const matchesLevel = !classLevelFilter || getSchoolLevel(cl.gradeLevel) === classLevelFilter;
    return matchesYear && matchesLevel;
  });
  const uniqueClassNames = Array.from(new Set(filteredClassOptions.map((cl) => cl.name).filter(Boolean))) as string[];

  // Derived Student Dynamic Options
  const studentYears = Array.from(new Set(classes.map((cl) => cl.academicYear).filter(Boolean))) as string[];
  const displayStudentYears = studentYears.length > 0 ? studentYears : ["2025-2026", "2026-2027", "2027-2028"];

  const filteredStudentClassOptions = classes.filter((cl) => {
    const matchesYear = !studentYearFilter || cl.academicYear === studentYearFilter;
    const matchesLevel = !studentLevelFilter || getSchoolLevel(cl.gradeLevel) === studentLevelFilter;
    return matchesYear && matchesLevel;
  });
  const studentClassNames = Array.from(new Set(filteredStudentClassOptions.map((cl) => cl.name).filter(Boolean))) as string[];

  return (
    <div className="space-y-6">
      {/* Student & Class Management Section */}
      <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-5">
            {/* Tab Swapping Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-100 pb-3 gap-3">
              <div className="flex space-x-1 bg-slate-100 p-1 rounded-lg">
                <button
                  onClick={() => {
                    setActiveTab("students");
                    setSelectedClassId(null);
                  }}
                  className={`flex items-center space-x-2 py-1.5 px-3.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                    activeTab === "students"
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>{lang === "vi" ? "Học sinh" : "Students"}</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab("classes");
                    setSelectedClassId(null);
                  }}
                  className={`flex items-center space-x-2 py-1.5 px-3.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                    activeTab === "classes"
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>{lang === "vi" ? "Lớp học & Sĩ số" : "Classes & Rosters"}</span>
                </button>
              </div>

              {activeTab === "students" ? (
                <div className="flex items-center space-x-2">
                  <button
                    id="btn_import_students"
                    onClick={() => {
                      setImportFile(null);
                      setParsedRows([]);
                      setImportErrors([]);
                      setImportSuccessMsg("");
                      setShowImportModal(true);
                    }}
                    className="flex items-center space-x-1.5 py-1.5 px-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{lang === "vi" ? "Nhập HS từ Excel/CSV" : "Import Students (Excel/CSV)"}</span>
                  </button>

                  <button
                    id="btn_add_student"
                    onClick={() => openAddModal()}
                    className={`flex items-center space-x-1.5 py-1.5 px-3.5 ${themeColors.bgBtn} text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer`}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{t.addStudent || "Add Student"}</span>
                  </button>
                </div>
              ) : !selectedClassId ? (
                <button
                  onClick={() => {
                    setEditingClass(null);
                    setNewClassName("");
                    setNewClassGradeLevel("10th Grade");
                    setNewClassAcademicYear("2025-2026");
                    setNewClassDescription("");
                    setShowClassModal(true);
                  }}
                  className={`flex items-center space-x-1.5 py-1.5 px-3.5 ${themeColors.bgBtn} text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{lang === "vi" ? "Tạo lớp học" : "Create Class"}</span>
                </button>
              ) : null}
            </div>

            {/* TAB CONTENT 1: STUDENTS LIST */}
            {activeTab === "students" && (
              <div className="space-y-4">
                {students.length > 0 ? (
                  <>
                    {/* ADVANCED STUDENT FILTER BAR */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col md:flex-row md:items-end gap-3 text-xs shadow-inner">
                      {/* Search Box */}
                      <div className="flex-1 space-y-1">
                        <label className="font-bold text-slate-500 uppercase tracking-wider block flex items-center space-x-1">
                          <Search className="h-3 w-3 text-slate-400" />
                          <span>{lang === "vi" ? "Tìm kiếm học sinh" : "Search Students"}</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={studentSearch}
                            onChange={(e) => handleSetStudentSearch(e.target.value)}
                            placeholder={lang === "vi" ? "Nhập tên, mã số học sinh, hoặc email..." : "Search by name, ID, or email..."}
                            className="w-full pl-3 pr-8 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700 font-medium"
                          />
                          {studentSearch && (
                            <button
                              onClick={() => handleSetStudentSearch("")}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 font-bold"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Academic Year Filter */}
                      <div className="w-full md:w-44 space-y-1">
                        <label className="font-bold text-slate-500 uppercase tracking-wider block">
                          {lang === "vi" ? "Niên khóa" : "Academic Year"}
                        </label>
                        <select
                          value={studentYearFilter}
                          onChange={(e) => handleSetStudentYearFilter(e.target.value)}
                          className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value="">{lang === "vi" ? "Tất cả niên khóa" : "All Academic Years"}</option>
                          {displayStudentYears.map((year) => (
                            <option key={year} value={year}>{year}</option>
                          ))}
                        </select>
                      </div>

                      {/* School Level Filter */}
                      <div className="w-full md:w-44 space-y-1">
                        <label className="font-bold text-slate-500 uppercase tracking-wider block">
                          {lang === "vi" ? "Cấp học" : "School Level"}
                        </label>
                        <select
                          value={studentLevelFilter}
                          onChange={(e) => handleSetStudentLevelFilter(e.target.value)}
                          className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value="">{lang === "vi" ? "Tất cả cấp học" : "All School Levels"}</option>
                          <option value="Primary School">{lang === "vi" ? "Tiểu học" : "Primary School"}</option>
                          <option value="Lower Secondary School">{lang === "vi" ? "THCS (Lower Secondary)" : "Lower Secondary School"}</option>
                          <option value="Upper Secondary School">{lang === "vi" ? "THPT (Upper Secondary)" : "Upper Secondary School"}</option>
                        </select>
                      </div>

                      {/* Class Filter */}
                      <div className="w-full md:w-40 space-y-1">
                        <label className="font-bold text-slate-500 uppercase tracking-wider block">
                          {lang === "vi" ? "Lớp học" : "Class"}
                        </label>
                        <select
                          value={studentClassFilter}
                          onChange={(e) => handleSetStudentClassFilter(e.target.value)}
                          className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value="">{lang === "vi" ? "Tất cả lớp" : "All Classes"}</option>
                          {studentClassNames.map((clName) => (
                            <option key={clName} value={clName}>{clName}</option>
                          ))}
                        </select>
                      </div>

                      {/* Reset Button */}
                      {(studentYearFilter || studentLevelFilter || studentClassFilter || studentSearch) && (
                        <button
                          onClick={() => {
                            handleSetStudentYearFilter("");
                            handleSetStudentLevelFilter("");
                            handleSetStudentClassFilter("");
                            handleSetStudentSearch("");
                          }}
                          className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-lg transition-colors cursor-pointer w-full md:w-auto text-center"
                        >
                          {lang === "vi" ? "Xóa bộ lọc" : "Clear Filters"}
                        </button>
                      )}
                    </div>

                    {/* Filter statistics & View Mode indicator */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-50/80 p-3 rounded-xl border border-slate-100">
                      <div className="flex items-center space-x-2">
                        {/* Select All Checkbox */}
                        <button
                          type="button"
                          onClick={() => handleSelectAllFilteredStudents(filteredStudents)}
                          className="flex items-center space-x-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-sm"
                        >
                          <input
                            type="checkbox"
                            checked={filteredStudents.length > 0 && filteredStudents.every((s) => selectedStudentIds.includes(s.id))}
                            onChange={() => {}}
                            className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4 pointer-events-none"
                          />
                          <span>
                            {filteredStudents.length > 0 && filteredStudents.every((s) => selectedStudentIds.includes(s.id))
                              ? (lang === "vi" ? "Bỏ chọn tất cả" : "Deselect All")
                              : (lang === "vi" ? "Chọn tất cả" : "Select All")}
                          </span>
                        </button>

                        {/* View Mode Switcher */}
                        <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 shadow-sm">
                          <button
                            type="button"
                            title={lang === "vi" ? "Xem dạng danh sách bảng" : "Table List View"}
                            onClick={() => setStudentViewMode("table")}
                            className={`p-1.5 rounded-md transition-all cursor-pointer ${
                              studentViewMode === "table" ? "bg-emerald-600 text-white font-bold" : "text-slate-500 hover:text-slate-800"
                            }`}
                          >
                            <List className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title={lang === "vi" ? "Xem dạng lưới thẻ (Grid)" : "Grid Cards View"}
                            onClick={() => setStudentViewMode("grid")}
                            className={`p-1.5 rounded-md transition-all cursor-pointer ${
                              studentViewMode === "grid" ? "bg-emerald-600 text-white font-bold" : "text-slate-500 hover:text-slate-800"
                            }`}
                          >
                            <LayoutGrid className="h-4 w-4" />
                          </button>
                        </div>

                        <span className="text-[11px] text-slate-400 font-semibold hidden md:inline-block">
                          {lang === "vi" 
                            ? `(${filteredStudents.length} / ${students.length} học sinh)` 
                            : `(${filteredStudents.length} / ${students.length} students)`}
                        </span>
                      </div>

                      {/* Bulk Actions Toolbar */}
                      {selectedStudentIds.length > 0 ? (
                        <div className="flex items-center space-x-2 bg-rose-50 border border-rose-200 px-3 py-1 rounded-xl text-xs font-bold text-rose-800">
                          <span>
                            {lang === "vi" ? `Đã chọn ${selectedStudentIds.length}` : `${selectedStudentIds.length} selected`}
                          </span>
                          <button
                            type="button"
                            onClick={handleExecuteBulkDelete}
                            className="flex items-center space-x-1 px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-sm font-extrabold cursor-pointer transition-all"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{lang === "vi" ? `Xóa đồng loạt (${selectedStudentIds.length})` : `Bulk Delete (${selectedStudentIds.length})`}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleDeselectAllStudents}
                            className="text-slate-400 hover:text-slate-600 font-bold px-1.5 py-0.5 text-sm cursor-pointer"
                            title={lang === "vi" ? "Hủy chọn" : "Clear selection"}
                          >
                            ×
                          </button>
                        </div>
                      ) : (
                        (studentYearFilter || studentLevelFilter || studentClassFilter || studentSearch) && (
                          <span className="text-emerald-600 bg-emerald-50/70 border border-emerald-100 px-2 py-0.5 rounded-full text-[10px] font-bold">
                            {lang === "vi" ? "Bộ lọc đang kích hoạt" : "Active Filters"}
                          </span>
                        )
                      )}
                    </div>

                    {filteredStudents.length > 0 ? (
                      studentViewMode === "table" ? (
                        /* TABLE / LIST VIEW */
                        <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white shadow-sm">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider">
                                <th className="p-3 w-10 text-center">
                                  <input
                                    type="checkbox"
                                    checked={filteredStudents.length > 0 && filteredStudents.every((s) => selectedStudentIds.includes(s.id))}
                                    onChange={() => handleSelectAllFilteredStudents(filteredStudents)}
                                    className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                                  />
                                </th>
                                <th className="p-3">{lang === "vi" ? "Mã HS" : "Student ID"}</th>
                                <th className="p-3">{lang === "vi" ? "Họ & Tên học sinh" : "Student Name"}</th>
                                <th className="p-3">{lang === "vi" ? "Lớp học" : "Class"}</th>
                                <th className="p-3">{lang === "vi" ? "Cấp học / Khối" : "Level / Grade"}</th>
                                <th className="p-3">{lang === "vi" ? "Email Liên hệ" : "Contact Emails"}</th>
                                <th className="p-3 text-center">{lang === "vi" ? "Bài đã chấm" : "Graded Essays"}</th>
                                <th className="p-3 text-right">{lang === "vi" ? "Thao tác" : "Actions"}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-medium">
                              {filteredStudents.map((student) => {
                                const isSelected = selectedStudentIds.includes(student.id);
                                const studentEssays = essays.filter((e) => e.studentId === student.id);

                                return (
                                  <tr
                                    key={student.id}
                                    className={`hover:bg-slate-50/80 transition-colors ${isSelected ? "bg-emerald-50/40" : ""}`}
                                  >
                                    <td className="p-3 text-center">
                                      <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={() => handleToggleSelectStudent(student.id)}
                                        className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                                      />
                                    </td>
                                    <td className="p-3 font-mono font-extrabold text-xs text-amber-900">
                                      {student.studentCode ? (
                                        <span className="bg-amber-100/70 border border-amber-200/80 px-2 py-0.5 rounded text-[11px] font-mono">
                                          {student.studentCode}
                                        </span>
                                      ) : (
                                        <span className="text-slate-300 text-[11px]">--</span>
                                      )}
                                    </td>
                                    <td className="p-3">
                                      <div className="font-extrabold text-slate-800 text-sm">{student.name}</div>
                                      {student.notes && <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{student.notes}</div>}
                                    </td>
                                    <td className="p-3">
                                      {student.studentClass ? (
                                        <span className="inline-block bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded text-[11px]">
                                          {student.studentClass}
                                        </span>
                                      ) : (
                                        <span className="text-slate-300 text-[11px]">--</span>
                                      )}
                                    </td>
                                    <td className="p-3">
                                      <span className={`inline-block ${themeColors.bgPill} font-bold px-2 py-0.5 rounded text-[11px]`}>
                                        {student.grade}
                                      </span>
                                    </td>
                                    <td className="p-3 text-[11px] text-slate-500 space-y-0.5">
                                      {student.studentEmail && <div><span className="text-slate-400 font-semibold">HS:</span> {student.studentEmail}</div>}
                                      {student.parentEmail && <div><span className="text-slate-400 font-semibold">PH:</span> {student.parentEmail}</div>}
                                    </td>
                                    <td className="p-3 text-center font-bold text-slate-700">
                                      {studentEssays.length}
                                    </td>
                                    <td className="p-3 text-right">
                                      <div className="flex items-center justify-end space-x-1">
                                        <button
                                          type="button"
                                          onClick={() => onSelectStudent(student)}
                                          className={`px-2.5 py-1 ${themeColors.bgBtn} text-white font-bold rounded-lg text-[11px] hover:opacity-90 cursor-pointer shadow-xs`}
                                        >
                                          {t.openProfile || "Hồ sơ"}
                                        </button>
                                        <button
                                          type="button"
                                          title={lang === "vi" ? "Chỉnh sửa" : "Edit"}
                                          onClick={() => openAddModal(student)}
                                          className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-slate-100 rounded-md cursor-pointer transition-colors"
                                        >
                                          <Pencil className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          title={lang === "vi" ? "Xóa học sinh" : "Delete Student Profile"}
                                          onClick={() => handleDeleteStudentWithPrompt(student)}
                                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-md cursor-pointer transition-colors"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        /* GRID CARDS VIEW */
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {filteredStudents.map((student) => {
                            const isSelected = selectedStudentIds.includes(student.id);
                            const studentEssays = essays.filter((e) => e.studentId === student.id);

                            return (
                              <div
                                key={student.id}
                                className={`group border ${isSelected ? "border-emerald-500 bg-emerald-50/20" : "border-slate-100 bg-slate-50/50"} hover:${themeColors.border} hover:shadow-md rounded-xl p-4 transition-all flex flex-col justify-between space-y-4 relative`}
                              >
                                <div>
                                  <div className="flex justify-between items-start">
                                    <div className="flex items-start space-x-2.5">
                                      <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={() => handleToggleSelectStudent(student.id)}
                                        className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer mt-0.5 shrink-0"
                                      />
                                      <div>
                                        <h4 className={`font-bold text-slate-800 text-sm group-hover:${themeColors.text} transition-colors`}>
                                          {student.name}
                                        </h4>
                                        <div className="flex flex-wrap gap-1.5 mt-1">
                                          {student.studentCode && (
                                            <span className="inline-block bg-amber-100/80 text-amber-900 border border-amber-200/80 text-[10px] font-bold px-2 py-0.5 rounded font-mono">
                                              ID: {student.studentCode}
                                            </span>
                                          )}
                                          <span className={`inline-block ${themeColors.bgPill} text-[10px] font-bold px-2 py-0.5 rounded`}>
                                            {student.grade}
                                          </span>
                                          {student.studentClass && (
                                            <span className="inline-block bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded">
                                              {student.studentClass}
                                            </span>
                                          )}
                                        </div>
                                        
                                        <div className="mt-2 space-y-0.5 text-[11px] text-slate-500">
                                          {student.studentEmail && (
                                            <div className="flex items-center space-x-1">
                                              <span className="font-semibold text-slate-400">S:</span>
                                              <span className="truncate max-w-[150px]" title={student.studentEmail}>{student.studentEmail}</span>
                                            </div>
                                          )}
                                          {student.parentEmail && (
                                            <div className="flex items-center space-x-1">
                                              <span className="font-semibold text-slate-400">P:</span>
                                              <span className="truncate max-w-[150px]" title={student.parentEmail}>{student.parentEmail}</span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <div className="flex items-center space-x-1">
                                      <button
                                        type="button"
                                        title={lang === "vi" ? "Chỉnh sửa học sinh" : "Edit Student Profile"}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openAddModal(student);
                                        }}
                                        className="text-slate-400 hover:text-emerald-500 p-1 rounded-md hover:bg-white transition-colors cursor-pointer"
                                      >
                                        <Pencil className="h-4 w-4" />
                                      </button>
                                      <button
                                        type="button"
                                        title={lang === "vi" ? "Xóa học sinh" : "Delete Student Profile"}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteStudentWithPrompt(student);
                                        }}
                                        className="text-slate-400 hover:text-rose-500 p-1 rounded-md hover:bg-white transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    </div>
                                  </div>
                                  <p className="text-xs text-slate-500 line-clamp-2 mt-2 leading-relaxed">
                                    {student.notes || (lang === "vi" ? "Chưa có ghi chú đặc biệt." : "No special notes added yet.")}
                                  </p>
                                </div>

                                <div className="pt-3 border-t border-slate-100 flex justify-between items-center text-[11px] text-slate-400">
                                  <span>
                                    {lang === "vi"
                                      ? `${studentEssays.length} bài đã chấm`
                                      : studentEssays.length === 1
                                      ? "1 essay graded"
                                      : `${studentEssays.length} essays graded`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onSelectStudent(student)}
                                    className={`flex items-center space-x-1 font-semibold ${themeColors.text} hover:opacity-80 cursor-pointer`}
                                  >
                                    <span>{t.openProfile || "Open Profile"}</span>
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )
                    ) : (
                      <div className="flex flex-col items-center justify-center py-12 border border-dashed border-slate-200 rounded-xl bg-slate-50/30 text-slate-400">
                        <Search className="h-8 w-8 mb-2 text-slate-300 stroke-1.5" />
                        <p className="text-sm font-semibold text-slate-700">
                          {lang === "vi" ? "Không tìm thấy học sinh" : "No Students Found"}
                        </p>
                        <p className="text-xs text-slate-400 mt-1 mb-4 text-center max-w-sm">
                          {lang === "vi" 
                            ? "Không có học sinh nào khớp với bộ lọc hiện tại của bạn. Hãy thử thay đổi tiêu chí tìm kiếm hoặc xóa các bộ lọc." 
                            : "No students match your active filters. Try adjusting your search query or clear the active filters."}
                        </p>
                        <button
                          onClick={() => {
                            handleSetStudentYearFilter("");
                            handleSetStudentLevelFilter("");
                            handleSetStudentClassFilter("");
                            handleSetStudentSearch("");
                          }}
                          className={`py-1.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer`}
                        >
                          {lang === "vi" ? "Xóa tất cả bộ lọc" : "Clear All Filters"}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-10 border border-dashed border-slate-200 rounded-lg text-slate-400 bg-slate-50/30">
                    <UserPlus className="h-8 w-8 mb-2 text-slate-300 stroke-1.5" />
                    <p className="text-sm font-semibold">{t.noStudentsYet || "No students listed yet"}</p>
                    <p className="text-xs mb-4">{t.clickToAddStudent || "Click \"Add Student\" to create a student profile."}</p>
                    <button
                      onClick={() => openAddModal()}
                      className={`py-1.5 px-3 ${themeColors.bgBtn} text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer`}
                    >
                      {t.createStudentProfile || "Create Student Profile"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT 2: CLASSES & ROSTERS */}
            {activeTab === "classes" && (
              <div className="space-y-4">
                {!selectedClassId ? (
                  // CLASS GRID VIEW
                  <div>
                    {classes.length > 0 ? (
                      <>
                        {/* ADVANCED CLASS FILTER BAR */}
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col md:flex-row md:items-end gap-3 text-xs shadow-inner">
                          {/* Search Input */}
                          <div className="flex-1 space-y-1">
                            <label className="font-bold text-slate-500 uppercase tracking-wider block flex items-center space-x-1">
                              <Search className="h-3 w-3 text-slate-400" />
                              <span>{lang === "vi" ? "Tìm kiếm lớp học" : "Search Classes"}</span>
                            </label>
                            <div className="relative">
                              <input
                                type="text"
                                value={classSearch}
                                onChange={(e) => handleSetClassSearch(e.target.value)}
                                placeholder={lang === "vi" ? "Nhập tên lớp hoặc mô tả..." : "Search class name or description..."}
                                className="w-full pl-3 pr-8 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700 font-medium"
                              />
                              {classSearch && (
                                <button
                                  onClick={() => handleSetClassSearch("")}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 font-bold"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Academic Year Dropdown */}
                          <div className="w-full md:w-48 space-y-1">
                            <label className="font-bold text-slate-500 uppercase tracking-wider block">
                              {lang === "vi" ? "Niên khóa" : "Academic Year"}
                            </label>
                            <select
                              value={classYearFilter}
                              onChange={(e) => handleSetClassYearFilter(e.target.value)}
                              className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            >
                              <option value="">{lang === "vi" ? "Tất cả niên khóa" : "All Academic Years"}</option>
                              {displayClassYears.map((year) => (
                                <option key={year} value={year}>{year}</option>
                              ))}
                            </select>
                          </div>

                          {/* School Level Dropdown */}
                          <div className="w-full md:w-48 space-y-1">
                            <label className="font-bold text-slate-500 uppercase tracking-wider block">
                              {lang === "vi" ? "Cấp học" : "School Level"}
                            </label>
                            <select
                              value={classLevelFilter}
                              onChange={(e) => handleSetClassLevelFilter(e.target.value)}
                              className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            >
                              <option value="">{lang === "vi" ? "Tất cả cấp học" : "All School Levels"}</option>
                              <option value="Primary School">{lang === "vi" ? "Tiểu học" : "Primary School"}</option>
                              <option value="Lower Secondary School">{lang === "vi" ? "THCS (Lower Secondary)" : "Lower Secondary School"}</option>
                              <option value="Upper Secondary School">{lang === "vi" ? "THPT (Upper Secondary)" : "Upper Secondary School"}</option>
                            </select>
                          </div>

                          {/* Class Dynamic Dropdown */}
                          <div className="w-full md:w-40 space-y-1">
                            <label className="font-bold text-slate-500 uppercase tracking-wider block">
                              {lang === "vi" ? "Lớp" : "Class"}
                            </label>
                            <select
                              value={classClassFilter}
                              onChange={(e) => handleSetClassClassFilter(e.target.value)}
                              className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            >
                              <option value="">{lang === "vi" ? "Tất cả lớp" : "All Classes"}</option>
                              {uniqueClassNames.map((classNameVal) => (
                                <option key={classNameVal} value={classNameVal}>{classNameVal}</option>
                              ))}
                            </select>
                          </div>

                          {/* Reset Button */}
                          {(classYearFilter || classLevelFilter || classClassFilter || classSearch) && (
                            <button
                              onClick={() => {
                                handleSetClassYearFilter("");
                                handleSetClassLevelFilter("");
                                handleSetClassClassFilter("");
                                handleSetClassSearch("");
                              }}
                              className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-lg transition-colors cursor-pointer w-full md:w-auto text-center"
                            >
                              {lang === "vi" ? "Xóa bộ lọc" : "Clear Filters"}
                            </button>
                          )}
                        </div>

                        {/* Filter statistics indicator */}
                        <div className="flex justify-between items-center text-[11px] text-slate-400 font-semibold px-1 my-3">
                          <span>
                            {lang === "vi" 
                              ? `Hiển thị ${filteredClasses.length} trên tổng số ${classes.length} lớp học` 
                              : `Showing ${filteredClasses.length} of ${classes.length} classes`}
                          </span>
                          {(classYearFilter || classLevelFilter || classClassFilter || classSearch) && (
                            <span className="text-emerald-600 bg-emerald-50/70 border border-emerald-100 px-2 py-0.5 rounded-full text-[10px]">
                              {lang === "vi" ? "Đang lọc" : "Filters active"}
                            </span>
                          )}
                        </div>

                        {filteredClasses.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {filteredClasses.map((c) => {
                              const classStudents = students.filter(s => s.classId === c.id || s.studentClass === c.name);
                              const classEssays = essays.filter(e => classStudents.some(s => s.id === e.studentId));
                              const classVocabAvg = classEssays.length > 0
                                ? (classEssays.reduce((acc, e) => acc + e.metrics.vocabularyScore, 0) / classEssays.length).toFixed(1)
                                : "0.0";
                              const classErrorsAvg = classEssays.length > 0
                                ? (classEssays.reduce((acc, e) => acc + e.metrics.errorCount, 0) / classEssays.length).toFixed(1)
                                : "0.0";

                              return (
                                <div
                                  key={c.id}
                                  className={`group border border-slate-100 hover:${themeColors.border} hover:shadow-md rounded-xl p-4 transition-all flex flex-col justify-between space-y-4 bg-slate-50/50`}
                                >
                                  <div>
                                    <div className="flex justify-between items-start">
                                      <div>
                                        <h4 className="font-extrabold text-slate-800 text-base flex items-center space-x-1.5">
                                          <GraduationCap className={`h-4.5 w-4.5 ${themeColors.text}`} />
                                          <span>{c.name}</span>
                                        </h4>
                                        <div className="flex flex-wrap gap-1.5 mt-1">
                                          {c.gradeLevel && (
                                            <span className={`inline-block ${themeColors.bgPill} text-[9px] font-bold px-1.5 py-0.5 rounded`}>
                                              {c.gradeLevel}
                                            </span>
                                          )}
                                          {c.academicYear && (
                                            <span className="inline-block bg-slate-100 text-slate-600 text-[9px] font-bold px-1.5 py-0.5 rounded">
                                              {c.academicYear}
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center space-x-1">
                                        <button
                                          title={lang === "vi" ? "Sửa lớp" : "Edit Class"}
                                          onClick={() => {
                                            setEditingClass(c);
                                            setNewClassName(c.name);
                                            setNewClassGradeLevel(c.gradeLevel || "10th Grade");
                                            setNewClassAcademicYear(c.academicYear || "2025-2026");
                                            setNewClassDescription(c.description || "");
                                            setShowClassModal(true);
                                          }}
                                          className="text-slate-400 hover:text-emerald-500 p-1 rounded-md hover:bg-white transition-colors cursor-pointer"
                                        >
                                          <Pencil className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          title={lang === "vi" ? "Xoá lớp" : "Delete Class"}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleDeleteClassWithPrompt(c);
                                          }}
                                          className="text-slate-400 hover:text-rose-500 p-1 rounded-md hover:bg-white transition-colors cursor-pointer"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    <p className="text-xs text-slate-500 line-clamp-2 mt-2 leading-relaxed">
                                      {c.description || (lang === "vi" ? "Không có mô tả lớp." : "No class description added.")}
                                    </p>

                                    <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-100/60 text-[11px] text-slate-500">
                                      <div>
                                        {lang === "vi" ? "Sĩ số:" : "Students:"}{" "}
                                        <span className="font-bold text-slate-700">{classStudents.length}</span>
                                      </div>
                                      <div>
                                        {lang === "vi" ? "Số bài chấm:" : "Assessments:"}{" "}
                                        <span className="font-bold text-slate-700">{classEssays.length}</span>
                                      </div>
                                      <div>
                                        {lang === "vi" ? "Lỗi TB:" : "Avg Errors:"}{" "}
                                        <span className="font-bold text-rose-500">{classErrorsAvg}</span>
                                      </div>
                                      <div>
                                        {lang === "vi" ? "Từ vựng TB:" : "Avg Vocab:"}{" "}
                                        <span className={`font-bold ${themeColors.text}`}>{classVocabAvg}/10</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="pt-3 border-t border-slate-100">
                                    <button
                                      onClick={() => setSelectedClassId(c.id)}
                                      className={`w-full text-center py-1.5 px-3 rounded-lg bg-slate-100 hover:bg-slate-200/80 font-bold text-xs text-slate-700 transition-all cursor-pointer flex items-center justify-center space-x-1`}
                                    >
                                      <span>{lang === "vi" ? "Bảng điều khiển lớp" : "View Class Dashboard"}</span>
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center py-12 border border-dashed border-slate-200 rounded-xl bg-slate-50/30 text-slate-400">
                            <Search className="h-8 w-8 mb-2 text-slate-300 stroke-1.5" />
                            <p className="text-sm font-semibold text-slate-700">
                              {lang === "vi" ? "Không tìm thấy lớp học" : "No Classes Found"}
                            </p>
                            <p className="text-xs text-slate-400 mt-1 mb-4 text-center max-w-sm">
                              {lang === "vi" 
                                ? "Không có lớp học nào khớp với bộ lọc hiện tại của bạn. Hãy thử thay đổi tiêu chí tìm kiếm hoặc xóa các bộ lọc." 
                                : "No classes match your active filters. Try adjusting your search query or clear the active filters."}
                            </p>
                            <button
                              onClick={() => {
                                handleSetClassYearFilter("");
                                handleSetClassLevelFilter("");
                                handleSetClassClassFilter("");
                                handleSetClassSearch("");
                              }}
                              className={`py-1.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer`}
                            >
                              {lang === "vi" ? "Xóa tất cả bộ lọc" : "Clear All Filters"}
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-12 border border-dashed border-slate-200 rounded-lg text-slate-400 bg-slate-50/30">
                        <GraduationCap className="h-9 w-9 mb-2 text-slate-300 stroke-1.5" />
                        <p className="text-sm font-bold">{lang === "vi" ? "Chưa có lớp học nào" : "No classes registered yet"}</p>
                        <p className="text-xs mb-4 text-center max-w-sm">
                          {lang === "vi"
                            ? "Tạo các lớp học có sẵn để tổ chức sĩ số, quản lý bài luận và theo dõi tiến độ một cách có hệ thống."
                            : "Create structured classes to organize student rosters, manage historical essay logs, and keep dashboards organized."}
                        </p>
                        <button
                          onClick={() => {
                            setEditingClass(null);
                            setNewClassName("");
                            setNewClassGradeLevel("10th Grade");
                            setNewClassAcademicYear("2025-2026");
                            setNewClassDescription("");
                            setShowClassModal(true);
                          }}
                          className={`py-1.5 px-4 ${themeColors.bgBtn} text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer`}
                        >
                          {lang === "vi" ? "Tạo Lớp Học Đầu Tiên" : "Create First Class"}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  // CLASS DETAILS SUB-DASHBOARD VIEW
                  (() => {
                    const currentClass = classes.find((c) => c.id === selectedClassId);
                    if (!currentClass) return null;

                    const classStudents = students.filter(
                      (s) => s.classId === currentClass.id || s.studentClass === currentClass.name
                    );
                    const classEssays = essays.filter((e) => classStudents.some((s) => s.id === e.studentId));

                    const classVocabAvg = classEssays.length > 0
                      ? (classEssays.reduce((acc, e) => acc + e.metrics.vocabularyScore, 0) / classEssays.length).toFixed(1)
                      : "0.0";
                    const classErrorsAvg = classEssays.length > 0
                      ? (classEssays.reduce((acc, e) => acc + e.metrics.errorCount, 0) / classEssays.length).toFixed(1)
                      : "0.0";

                    // Compute CEFR Level Distribution
                    const cefrLevels = ["A1", "A2", "B1", "B2", "C1", "C2"];
                    const cefrDistribution = cefrLevels.reduce((acc, lvl) => {
                      acc[lvl] = classEssays.filter((e) => e.metrics.overallCefr === lvl).length;
                      return acc;
                    }, {} as Record<string, number>);

                    // List of unassigned students to allow adding them
                    const unassignedStudents = students.filter(
                      (s) => !s.classId || s.classId === ""
                    );

                    return (
                      <div className="space-y-5">
                        {/* Class details hero bar */}
                        <div className="flex justify-between items-start bg-slate-50 border border-slate-100 rounded-xl p-4">
                          <div className="space-y-1">
                            <button
                              onClick={() => setSelectedClassId(null)}
                              className="text-slate-500 hover:text-slate-800 text-xs font-bold flex items-center space-x-1 mb-2 transition-colors cursor-pointer"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                              <span>{lang === "vi" ? "Tất cả lớp học" : "All Classes"}</span>
                            </button>
                            <h3 className="text-lg font-black text-slate-800 flex items-center space-x-2">
                              <span>{currentClass.name}</span>
                              <span className="text-xs bg-slate-200/80 text-slate-600 font-bold px-2 py-0.5 rounded-full">
                                {currentClass.academicYear || "N/A"}
                              </span>
                            </h3>
                            <p className="text-xs text-slate-400">
                              {currentClass.gradeLevel} &bull; {currentClass.description || (lang === "vi" ? "Không có mô tả." : "No description.")}
                            </p>
                          </div>

                          <div className="flex items-center space-x-3">
                            <div className="bg-white px-3 py-2 border border-slate-100 rounded-lg text-right">
                              <span className="text-[10px] text-slate-400 font-semibold block uppercase">
                                {lang === "vi" ? "Sĩ Số Lớp" : "Class Size"}
                              </span>
                              <span className="text-2xl font-black text-slate-700">{classStudents.length}</span>
                            </div>
                            <div className="flex flex-col space-y-1">
                              {onUpdateClass && (
                                <button
                                  type="button"
                                  title={lang === "vi" ? "Sửa thông tin lớp" : "Edit Class Details"}
                                  onClick={() => {
                                    setEditingClass(currentClass);
                                    setNewClassName(currentClass.name);
                                    setNewClassGradeLevel(currentClass.gradeLevel || "High School");
                                    setNewClassAcademicYear(currentClass.academicYear || "2025-2026");
                                    setNewClassDescription(currentClass.description || "");
                                    setShowClassModal(true);
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-white border border-slate-100 rounded-lg transition-colors cursor-pointer shadow-sm"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                              )}
                              {onDeleteClass && (
                                <button
                                  type="button"
                                  title={lang === "vi" ? "Xóa lớp học" : "Delete Class"}
                                  onClick={() => handleDeleteClassWithPrompt(currentClass)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white border border-slate-100 rounded-lg transition-colors cursor-pointer shadow-sm"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Stats grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="p-3 bg-white border border-slate-100 rounded-xl text-center space-y-1">
                            <span className="text-[10px] font-semibold text-slate-400 block uppercase">
                              {lang === "vi" ? "Tổng Bài Làm" : "Assessments"}
                            </span>
                            <span className="text-lg font-extrabold text-slate-800">{classEssays.length}</span>
                          </div>
                          <div className="p-3 bg-white border border-slate-100 rounded-xl text-center space-y-1">
                            <span className="text-[10px] font-semibold text-slate-400 block uppercase">
                              {lang === "vi" ? "Lỗi Ngữ Pháp TB" : "Avg Errors"}
                            </span>
                            <span className="text-lg font-extrabold text-rose-500">{classErrorsAvg}</span>
                          </div>
                          <div className="p-3 bg-white border border-slate-100 rounded-xl text-center space-y-1">
                            <span className="text-[10px] font-semibold text-slate-400 block uppercase">
                              {lang === "vi" ? "Điểm Từ Vựng TB" : "Avg Vocabulary"}
                            </span>
                            <span className={`text-lg font-extrabold ${themeColors.text}`}>{classVocabAvg}/10</span>
                          </div>
                          <div className="p-3 bg-white border border-slate-100 rounded-xl text-center space-y-1">
                            <span className="text-[10px] font-semibold text-slate-400 block uppercase">
                              {lang === "vi" ? "Phân Bố CEFR" : "Top CEFR"}
                            </span>
                            <span className="text-lg font-extrabold text-slate-700">
                              {classEssays.length > 0
                                ? classEssays.find((e) => e.metrics.overallCefr)?.metrics.overallCefr || "N/A"
                                : "N/A"}
                            </span>
                          </div>
                        </div>

                        {/* CEFR Level distribution panel */}
                        <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-4">
                          <h4 className="text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">
                            {lang === "vi" ? "Phân phối chứng chỉ CEFR" : "CEFR LEVEL DISTRIBUTION"}
                          </h4>
                          <div className="grid grid-cols-6 gap-2">
                            {cefrLevels.map((lvl) => {
                              const count = cefrDistribution[lvl] || 0;
                              const pct = classEssays.length > 0 ? (count / classEssays.length) * 100 : 0;
                              return (
                                <div key={lvl} className="bg-white border border-slate-100/80 rounded-lg p-2 text-center space-y-1">
                                  <span className="font-bold text-xs text-slate-700 block">{lvl}</span>
                                  <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
                                    <div
                                      style={{ width: `${pct}%` }}
                                      className={`h-full ${theme === "green" ? "bg-emerald-500" : theme === "purple" ? "bg-violet-500" : theme === "orange" ? "bg-orange-500" : "bg-blue-500"}`}
                                    />
                                  </div>
                                  <span className="text-[10px] text-slate-400 block font-semibold">{count}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Class roster section */}
                        <div className="space-y-3">
                          <div className="flex justify-between items-center">
                            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1">
                              <Users className="h-3.5 w-3.5" />
                              <span>{lang === "vi" ? "Danh Sách Sĩ Số Lớp" : "Class Roster"}</span>
                            </h4>

                            <button
                              onClick={() => {
                                setEditingStudent(null);
                                setStudentName("");
                                setStudentGrade("4th Grade");
                                setStudentNotes("");
                                setStudentClass(currentClass.name);
                                setStudentClassId(currentClass.id);
                                setStudentEmail("");
                                setParentEmail("");
                                setValidationError("");
                                setShowAddModal(true);
                              }}
                              className={`flex items-center space-x-1 py-1 px-2.5 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 transition-colors cursor-pointer`}
                            >
                              <Plus className="h-3 w-3" />
                              <span>{lang === "vi" ? "Thêm mới học sinh vào lớp" : "New Student"}</span>
                            </button>
                          </div>

                          {/* Quick Add Existing Student from unassigned */}
                          {unassignedStudents.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs">
                              <span className="text-slate-500 font-medium">
                                {lang === "vi" ? "Gán học sinh tự do vào lớp:" : "Assign existing student to this class:"}
                              </span>
                              <select
                                id="assign_student_select"
                                defaultValue=""
                                onChange={async (e) => {
                                  const studId = e.target.value;
                                  if (!studId) return;
                                  const targetStud = students.find((s) => s.id === studId);
                                  if (targetStud && onUpdateStudent) {
                                    await onUpdateStudent(
                                      targetStud.id,
                                      targetStud.name,
                                      targetStud.grade,
                                      targetStud.notes,
                                      currentClass.name,
                                      targetStud.studentEmail,
                                      targetStud.parentEmail,
                                      currentClass.id
                                    );
                                  }
                                  e.target.value = "";
                                }}
                                className="border border-slate-200 rounded px-2 py-1 bg-white focus:outline-none"
                              >
                                <option value="">{lang === "vi" ? "-- Chọn học sinh --" : "-- Choose Student --"}</option>
                                {unassignedStudents.map((us) => (
                                  <option key={us.id} value={us.id}>
                                    {us.name} ({us.grade})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {classStudents.length > 0 ? (
                            <div className="border border-slate-100 rounded-xl overflow-hidden divide-y divide-slate-100">
                              {classStudents.map((s) => {
                                const sEssays = essays.filter((e) => e.studentId === s.id);
                                const lastEssay = sEssays[sEssays.length - 1];

                                return (
                                  <div key={s.id} className="p-3 hover:bg-slate-50/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white text-xs">
                                    <div>
                                      <h5 className="font-bold text-slate-800">{s.name}</h5>
                                      <p className="text-[10px] text-slate-400 mt-0.5">
                                        {s.grade} &bull; {sEssays.length} graded essays
                                        {lastEssay && ` &bull; Last overall CEFR: ${lastEssay.metrics.overallCefr || "N/A"}`}
                                      </p>
                                    </div>

                                    <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
                                      {/* Move class dropdown */}
                                      <select
                                        title={lang === "vi" ? "Chuyển lớp học" : "Change Assigned Class"}
                                        value={currentClass.id}
                                        onChange={async (e) => {
                                          const targetClassId = e.target.value;
                                          if (!onUpdateStudent) return;
                                          const matched = classes.find((cl) => cl.id === targetClassId);
                                          const newClassNameStr = matched ? matched.name : "";
                                          await onUpdateStudent(
                                            s.id,
                                            s.name,
                                            s.grade,
                                            s.notes,
                                            newClassNameStr,
                                            s.studentEmail,
                                            s.parentEmail,
                                            targetClassId || undefined
                                          );
                                        }}
                                        className="border border-slate-200 rounded px-1.5 py-1 bg-white text-[11px] text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                      >
                                        <option value="">{lang === "vi" ? "Không gán lớp" : "No Class Assigned"}</option>
                                        {classes.map((cl) => (
                                          <option key={cl.id} value={cl.id}>
                                            {lang === "vi" ? `Chuyển tới ${cl.name}` : `Move to ${cl.name}`}
                                          </option>
                                        ))}
                                      </select>

                                      {/* Delete Student / Remove from class button */}
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteStudentWithPrompt(s)}
                                        className="text-slate-400 hover:text-rose-600 p-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                                        title={lang === "vi" ? "Xóa học sinh" : "Delete Student"}
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>

                                      {/* Open Profile Button */}
                                      <button
                                        onClick={() => onSelectStudent(s)}
                                        className={`font-bold ${themeColors.text} hover:opacity-80 flex items-center space-x-0.5`}
                                      >
                                        <span>{lang === "vi" ? "Học bạ" : "Profile"}</span>
                                        <ChevronRight className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-center py-8 text-slate-400 border border-dashed border-slate-200 rounded-xl bg-slate-50/20 text-xs">
                              {lang === "vi"
                                ? "Chưa có học sinh nào được gán vào lớp học này. Hãy chọn gán học sinh có sẵn từ danh sách thả xuống ở trên."
                                : "No students assigned to this class roster yet. Please select an unassigned student from the dropdown above, or click 'New Student'."}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            )}
          </div>

      {/* ADD STUDENT MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-100 max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-800">
              {editingStudent
                ? (lang === "vi" ? "Chỉnh sửa hồ sơ học sinh" : "Edit Student Profile")
                : (lang === "vi" ? "Thêm hồ sơ học sinh mới" : "Add New Student Profile")}
            </h3>

            {validationError && (
              <div className="p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs rounded-lg font-medium">
                {validationError}
              </div>
            )}
            
            <form onSubmit={handleCreateStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Mã số học sinh (Student ID)" : "Student ID"} *
                </label>
                <input
                  type="text"
                  value={studentCode}
                  onChange={(e) => {
                    setStudentCode(e.target.value);
                    setValidationError("");
                  }}
                  placeholder="e.g. HS00125"
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Họ và tên" : "Full Name"} *
                </label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Jane Doe"
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                    {lang === "vi" ? "Khối lớp" : "Grade Level"} *
                  </label>
                  <select
                    value={studentGrade}
                    onChange={(e) => {
                      setStudentGrade(e.target.value);
                      setValidationError(""); // clear validation on change
                    }}
                    className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                  >
                    <option value="1st Grade">{lang === "vi" ? "Lớp 1 (Tiểu học)" : "1st Grade (Primary)"}</option>
                    <option value="2nd Grade">{lang === "vi" ? "Lớp 2 (Tiểu học)" : "2nd Grade (Primary)"}</option>
                    <option value="3rd Grade">{lang === "vi" ? "Lớp 3 (Tiểu học)" : "3rd Grade (Primary)"}</option>
                    <option value="4th Grade">{lang === "vi" ? "Lớp 4 (Tiểu học)" : "4th Grade (Primary)"}</option>
                    <option value="5th Grade">{lang === "vi" ? "Lớp 5 (Tiểu học)" : "5th Grade (Primary)"}</option>
                    <option value="6th Grade">{lang === "vi" ? "Lớp 6 (THCS)" : "6th Grade (Secondary)"}</option>
                    <option value="7th Grade">{lang === "vi" ? "Lớp 7 (THCS)" : "7th Grade (Secondary)"}</option>
                    <option value="8th Grade">{lang === "vi" ? "Lớp 8 (THCS)" : "8th Grade (Secondary)"}</option>
                    <option value="9th Grade">{lang === "vi" ? "Lớp 9 (THCS)" : "9th Grade (Secondary)"}</option>
                    <option value="10th Grade">{lang === "vi" ? "Lớp 10 (THPT)" : "10th Grade (High School)"}</option>
                    <option value="11th Grade">{lang === "vi" ? "Lớp 11 (THPT)" : "11th Grade (High School)"}</option>
                    <option value="12th Grade">{lang === "vi" ? "Lớp 12 (THPT)" : "12th Grade (High School)"}</option>
                    <option value="High School">{lang === "vi" ? "Cấp 3 (THPT - Chung)" : "High School (General)"}</option>
                    <option value="University & Above">{lang === "vi" ? "Đại học & Cao hơn" : "University & Above"}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                    {lang === "vi" ? "Lớp học" : "Class"}
                  </label>
                  {classes && classes.length > 0 ? (
                    <div className="space-y-2">
                      <select
                        value={studentClassId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setStudentClassId(val);
                          setValidationError("");
                          const matched = classes.find((c) => c.id === val);
                          if (matched) {
                            setStudentClass(matched.name);
                            const parsed = parseGradeFromClass(matched.name, matched.gradeLevel);
                            if (parsed.isValid && parsed.gradeLabel) {
                              setStudentGrade(parsed.gradeLabel);
                            }
                          } else {
                            if (val !== "custom") setStudentClass("");
                          }
                        }}
                        className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500 bg-white`}
                      >
                        <option value="">{lang === "vi" ? "-- Chọn Lớp Học --" : "-- Select Registered Class --"}</option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.academicYear || "N/A"})
                          </option>
                        ))}
                        <option value="custom">{lang === "vi" ? "Khác (Nhập tự do...)" : "Other (Free-text custom class...)"}</option>
                      </select>
                      
                      {(studentClassId === "custom" || studentClassId === "") && (
                        <input
                          type="text"
                          value={studentClass}
                          onChange={(e) => {
                            const val = e.target.value;
                            setStudentClass(val);
                            setValidationError("");
                            if (val.trim()) {
                              const parsed = parseGradeFromClass(val);
                              if (parsed.isValid && parsed.gradeLabel) {
                                setStudentGrade(parsed.gradeLabel);
                              }
                            }
                          }}
                          placeholder="e.g. 4A1"
                          className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                        />
                      )}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={studentClass}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStudentClass(val);
                        setValidationError("");
                        if (val.trim()) {
                          const parsed = parseGradeFromClass(val);
                          if (parsed.isValid && parsed.gradeLabel) {
                            setStudentGrade(parsed.gradeLabel);
                          }
                        }
                      }}
                      placeholder="e.g. 4A1"
                      className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Email Học sinh" : "Student Email"}{" "}
                  {!isPrimarySchool(studentGrade) ? <span className="text-rose-500 font-bold">*</span> : <span className="text-slate-400 font-normal">({lang === "vi" ? "Tùy chọn" : "Optional"})</span>}
                </label>
                <input
                  type="email"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  placeholder="e.g. student@fpt.edu.vn"
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Email Phụ huynh" : "Parent Email"}{" "}
                  {isPrimarySchool(studentGrade) ? <span className="text-rose-500 font-bold">*</span> : <span className="text-slate-400 font-normal">({lang === "vi" ? "Tùy chọn" : "Optional"})</span>}
                </label>
                <input
                  type="email"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  placeholder="e.g. parent@gmail.com"
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Trọng tâm giảng dạy & Ghi chú" : "Educator Focus & Notes"}
                </label>
                <textarea
                  value={studentNotes}
                  onChange={(e) => setStudentNotes(e.target.value)}
                  placeholder={lang === "vi" ? "Ghi chú về các khó khăn chính tả, mức độ đọc hoặc sở thích..." : "Notes about specific spelling struggles, reading levels, or interests..."}
                  rows={2}
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                />
              </div>

              <div className="flex space-x-2.5 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {lang === "vi" ? "Hủy" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`py-2 px-4 ${themeColors.bgBtn} text-white text-sm font-semibold rounded-lg cursor-pointer`}
                >
                  {isSubmitting
                    ? (lang === "vi" ? "Đang lưu..." : "Saving...")
                    : (lang === "vi" ? "Lưu hồ sơ" : "Save Profile")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SCHEDULE MEETING MODAL */}
      {showMeetingModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-100 max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-800">{lang === "vi" ? "Đặt lịch họp phụ huynh học sinh" : "Schedule Parent-Teacher Conference"}</h3>

            <form onSubmit={handleCreateMeeting} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Chọn học sinh" : "Select Student"}
                </label>
                <select
                  value={meetingStudentId}
                  onChange={(e) => setMeetingStudentId(e.target.value)}
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                  required
                >
                  <option value="">{lang === "vi" ? "-- Chọn học sinh --" : "-- Choose student --"}</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.grade})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Ngày giờ họp" : "Conference Date & Time"}
                </label>
                <input
                  type="datetime-local"
                  value={meetingDateTime}
                  onChange={(e) => setMeetingDateTime(e.target.value)}
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Chủ đề & Mục tiêu họp" : "Conference Topics & Goals"}
                </label>
                <textarea
                  value={meetingNotes}
                  onChange={(e) => setMeetingNotes(e.target.value)}
                  placeholder={lang === "vi" ? "Ví dụ: Trao đổi về cách chuyển đổi thì hiện tại sang quá khứ. Đánh giá biểu đồ vốn từ vựng..." : "e.g. Discussing transition from present to past verbs. Reviewing the vocabulary improvement chart."}
                  rows={2}
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                />
              </div>

              <div className="flex space-x-2.5 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowMeetingModal(false)}
                  className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {lang === "vi" ? "Hủy" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`py-2 px-4 ${themeColors.bgBtn} text-white text-sm font-semibold rounded-lg cursor-pointer`}
                >
                  {isSubmitting ? (lang === "vi" ? "Đang lên lịch..." : "Scheduling...") : (lang === "vi" ? "Lên lịch họp" : "Schedule Conference")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REGISTERED CLASS CREATION & EDITING MODAL */}
      {showClassModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-100 max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-800">
              {editingClass
                ? (lang === "vi" ? `Chỉnh sửa Lớp ${editingClass.name}` : `Edit Class ${editingClass.name}`)
                : (lang === "vi" ? "Tạo Lớp Học Mới" : "Create New Class")}
            </h3>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newClassName.trim()) return;
                setIsSubmitting(true);
                try {
                  if (editingClass) {
                    if (onUpdateClass) {
                      await onUpdateClass(editingClass.id, newClassName, newClassGradeLevel, newClassAcademicYear, newClassDescription);
                    }
                  } else {
                    if (onAddClass) {
                      await onAddClass(newClassName, newClassGradeLevel, newClassAcademicYear, newClassDescription);
                    }
                  }
                  setShowClassModal(false);
                  setNewClassName("");
                  setNewClassGradeLevel("10th Grade");
                  setNewClassAcademicYear("2025-2026");
                  setNewClassDescription("");
                  setEditingClass(null);
                } catch (err) {
                  console.error(err);
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Tên Lớp Học *" : "Class Name *"}
                </label>
                <input
                  type="text"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="e.g. 10A1"
                  required
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                    {lang === "vi" ? "Khối học" : "Grade Level"}
                  </label>
                  <select
                    value={newClassGradeLevel}
                    onChange={(e) => setNewClassGradeLevel(e.target.value)}
                    className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500 bg-white`}
                  >
                    <option value="Primary School">{lang === "vi" ? "Tiểu học" : "Primary School"}</option>
                    <option value="Middle School">{lang === "vi" ? "Trung học cơ sở" : "Middle School"}</option>
                    <option value="High School">{lang === "vi" ? "Trung học phổ thông" : "High School"}</option>
                    <option value="University">{lang === "vi" ? "Đại học" : "University"}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                    {lang === "vi" ? "Niên khóa" : "Academic Year"}
                  </label>
                  <input
                    type="text"
                    value={newClassAcademicYear}
                    onChange={(e) => setNewClassAcademicYear(e.target.value)}
                    placeholder="e.g. 2025-2026"
                    className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Mô tả / Ghi chú" : "Description / Notes"}
                </label>
                <textarea
                  value={newClassDescription}
                  onChange={(e) => setNewClassDescription(e.target.value)}
                  placeholder={lang === "vi" ? "Mô tả mục tiêu chính tả hoặc ghi chú chung..." : "e.g. Intensive IELTS writing focus, grammar foundation class..."}
                  rows={2}
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                />
              </div>

              <div className="flex space-x-2.5 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowClassModal(false);
                    setEditingClass(null);
                  }}
                  className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {lang === "vi" ? "Hủy" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`py-2 px-4 ${themeColors.bgBtn} text-white text-sm font-semibold rounded-lg cursor-pointer`}
                >
                  {isSubmitting
                    ? (lang === "vi" ? "Đang lưu..." : "Saving...")
                    : (lang === "vi" ? "Lưu lại" : "Save Class")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BULK IMPORT STUDENTS MODAL */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-2xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-slate-800 flex items-center space-x-2">
                  <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
                  <span>{lang === "vi" ? "Nhập danh sách học sinh từ Excel / CSV" : "Bulk Import Students via Excel / CSV"}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {lang === "vi"
                    ? "Tải file mẫu, điền thông tin học sinh và tải lên để tự động khởi tạo hồ sơ & danh sách lớp."
                    : "Download the official template, fill in student roster details, and upload to bulk create student profiles."}
                </p>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg p-1"
              >
                ×
              </button>
            </div>

            {importSuccessMsg && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm font-bold flex items-center space-x-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>{importSuccessMsg}</span>
              </div>
            )}

            {/* STEP 1: TEMPLATE DOWNLOAD */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-extrabold text-slate-700 block text-sm">
                  {lang === "vi" ? "1. Tải file mẫu chuẩn (Template)" : "1. Download Sample Excel Template"}
                </span>
                <span className="text-slate-500 block mt-0.5">
                  {lang === "vi"
                    ? "Chứa sẵn các cột: Student Name, Student Email, Parent Email, Class, Academic Year, School Level."
                    : "Pre-formatted headers: Student Name, Student Email, Parent Email, Class, Academic Year, School Level."}
                </span>
              </div>
              <button
                onClick={handleDownloadTemplate}
                className="shrink-0 flex items-center space-x-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold rounded-lg shadow-sm transition-all cursor-pointer"
              >
                <Download className="h-4 w-4 text-emerald-600" />
                <span>{lang === "vi" ? "Tải file mẫu .xlsx" : "Download .xlsx Template"}</span>
              </button>
            </div>

            {/* STEP 2: FILE UPLOAD */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                {lang === "vi" ? "2. Chọn file Excel hoặc CSV để tải lên *" : "2. Upload Completed Excel or CSV File *"}
              </label>
              <div className="border-2 border-dashed border-slate-200 hover:border-emerald-500 transition-colors rounded-xl p-5 text-center bg-slate-50/50">
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="import_file_input"
                />
                <label htmlFor="import_file_input" className="cursor-pointer block space-y-2">
                  <Upload className="h-8 w-8 mx-auto text-emerald-600 stroke-1.5" />
                  <span className="block text-xs font-extrabold text-slate-700">
                    {importFile ? importFile.name : (lang === "vi" ? "Bấm vào đây để chọn file (.xlsx, .xls, .csv)" : "Click here to select file (.xlsx, .xls, .csv)")}
                  </span>
                  <span className="block text-[10px] text-slate-400">
                    {lang === "vi" ? "Dung lượng tối đa: 5MB" : "Maximum file size: 5MB"}
                  </span>
                </label>
              </div>
            </div>

            {/* STEP 3: COLUMN MAPPING & VALIDATION STATUS */}
            {fileHeaders.length > 0 && (
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    {lang === "vi" ? "3. Cấu hình ánh khớp cột (Column Mapping)" : "3. Column Mapping"}
                  </h4>
                  <div className="flex items-center space-x-2 text-xs font-bold">
                    <span className="bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                      {lang === "vi" ? `Hợp lệ: ${validImportCount}` : `Valid: ${validImportCount}`}
                    </span>
                    {importErrors.length > 0 && (
                      <span className="bg-rose-100 text-rose-800 px-2.5 py-0.5 rounded-full flex items-center space-x-1">
                        <AlertTriangle className="h-3 w-3" />
                        <span>{lang === "vi" ? `Lỗi: ${importErrors.length}` : `Errors: ${importErrors.length}`}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Column mapping grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {lang === "vi" ? "Họ & Tên học sinh *" : "Student Name *"}
                    </label>
                    <select
                      value={columnMapping.studentName}
                      onChange={(e) => {
                        const newM = { ...columnMapping, studentName: e.target.value };
                        setColumnMapping(newM);
                        runValidation(parsedRows, fileHeaders, newM);
                      }}
                      className="w-full p-1.5 bg-white border border-slate-200 rounded text-slate-700 font-medium"
                    >
                      {fileHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {lang === "vi" ? "Email Học sinh" : "Student Email"}
                    </label>
                    <select
                      value={columnMapping.studentEmail}
                      onChange={(e) => {
                        const newM = { ...columnMapping, studentEmail: e.target.value };
                        setColumnMapping(newM);
                        runValidation(parsedRows, fileHeaders, newM);
                      }}
                      className="w-full p-1.5 bg-white border border-slate-200 rounded text-slate-700 font-medium"
                    >
                      <option value="">-- {lang === "vi" ? "Bỏ qua" : "Ignore"} --</option>
                      {fileHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {lang === "vi" ? "Email Phụ huynh" : "Parent Email"}
                    </label>
                    <select
                      value={columnMapping.parentEmail}
                      onChange={(e) => {
                        const newM = { ...columnMapping, parentEmail: e.target.value };
                        setColumnMapping(newM);
                        runValidation(parsedRows, fileHeaders, newM);
                      }}
                      className="w-full p-1.5 bg-white border border-slate-200 rounded text-slate-700 font-medium"
                    >
                      <option value="">-- {lang === "vi" ? "Bỏ qua" : "Ignore"} --</option>
                      {fileHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {lang === "vi" ? "Tên Lớp *" : "Class Name *"}
                    </label>
                    <select
                      value={columnMapping.studentClass}
                      onChange={(e) => {
                        const newM = { ...columnMapping, studentClass: e.target.value };
                        setColumnMapping(newM);
                        runValidation(parsedRows, fileHeaders, newM);
                      }}
                      className="w-full p-1.5 bg-white border border-slate-200 rounded text-slate-700 font-medium"
                    >
                      {fileHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {lang === "vi" ? "Niên Khóa *" : "Academic Year *"}
                    </label>
                    <select
                      value={columnMapping.academicYear}
                      onChange={(e) => {
                        const newM = { ...columnMapping, academicYear: e.target.value };
                        setColumnMapping(newM);
                        runValidation(parsedRows, fileHeaders, newM);
                      }}
                      className="w-full p-1.5 bg-white border border-slate-200 rounded text-slate-700 font-medium"
                    >
                      {fileHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {lang === "vi" ? "Cấp Học / Khối *" : "School Level *"}
                    </label>
                    <select
                      value={columnMapping.schoolLevel}
                      onChange={(e) => {
                        const newM = { ...columnMapping, schoolLevel: e.target.value };
                        setColumnMapping(newM);
                        runValidation(parsedRows, fileHeaders, newM);
                      }}
                      className="w-full p-1.5 bg-white border border-slate-200 rounded text-slate-700 font-medium"
                    >
                      {fileHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* ERROR REPORT TABLE */}
                {importErrors.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-rose-100">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-extrabold text-rose-700 flex items-center space-x-1">
                        <AlertTriangle className="h-4 w-4" />
                        <span>
                          {lang === "vi"
                            ? `Báo cáo lỗi kiểm tra (${importErrors.length} dòng vi phạm quy tắc)`
                            : `Validation Error Report (${importErrors.length} rows failed)`}
                        </span>
                      </span>
                      <button
                        onClick={handleDownloadErrorReport}
                        className="text-rose-600 hover:text-rose-800 font-bold text-[11px] flex items-center space-x-1 underline cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        <span>{lang === "vi" ? "Tải file báo cáo lỗi (.xlsx)" : "Download Error Report (.xlsx)"}</span>
                      </button>
                    </div>

                    <div className="max-h-40 overflow-y-auto border border-rose-200 rounded-xl divide-y divide-rose-100 bg-rose-50/30 text-xs">
                      {importErrors.map((errItem, idx) => (
                        <div key={idx} className="p-2.5 flex items-start justify-between gap-2">
                          <div className="space-x-2">
                            <span className="font-extrabold text-rose-800 bg-rose-100 px-1.5 py-0.5 rounded text-[10px]">
                              {lang === "vi" ? `Dòng ${errItem.row}` : `Row ${errItem.row}`}
                            </span>
                            <span className="font-bold text-slate-800">{errItem.name}</span>
                          </div>
                          <span className="text-rose-700 font-medium text-[11px] text-right">{errItem.issue}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* MODAL ACTION BUTTONS */}
            <div className="flex space-x-2.5 justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
              >
                {lang === "vi" ? "Đóng" : "Close"}
              </button>

              <button
                type="button"
                disabled={validImportCount === 0 || isImporting}
                onClick={handleExecuteImport}
                className={`py-2 px-5 ${themeColors.bgBtn} text-white text-xs font-extrabold rounded-lg shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1.5`}
              >
                {isImporting ? (
                  <span>{lang === "vi" ? "Đang xử lý nhập..." : "Importing..."}</span>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {lang === "vi"
                        ? `Xác nhận nhập ${validImportCount} học sinh hợp lệ`
                        : `Import ${validImportCount} Valid Students`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL DELETE CONFIRMATION MODAL */}
      {deleteConfirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 transform transition-all">
            <div className="flex items-center space-x-3 text-rose-600 mb-4">
              <div className="p-3 bg-rose-100/80 rounded-2xl">
                <Trash2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {deleteConfirmTarget.type === "class"
                    ? (lang === "vi" ? "Delete Class / Xóa Lớp Học" : "Delete Class")
                    : deleteConfirmTarget.type === "bulk_students"
                    ? (lang === "vi" ? `Xóa Đồng Loạt (${deleteConfirmTarget.item.length} học sinh)` : `Bulk Delete (${deleteConfirmTarget.item.length} students)`)
                    : (lang === "vi" ? "Delete Student / Xóa Học Sinh" : "Delete Student")}
                </h3>
                <p className="text-xs text-slate-500 font-semibold">
                  {lang === "vi" ? "Xác nhận thao tác quản lý dữ liệu" : "Confirm administrative action"}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-2 mb-6 bg-slate-50/80 p-4 rounded-xl border border-slate-200/60 leading-relaxed">
              {deleteConfirmTarget.type === "student" && (
                <div>
                  <p className="font-bold text-slate-800 mb-1">
                    {lang === "vi"
                      ? `Bạn có chắc chắn muốn xóa học sinh "${deleteConfirmTarget.item.name}" không?`
                      : `Are you sure you want to delete student "${deleteConfirmTarget.item.name}"?`}
                  </p>
                  <p className="text-slate-500">
                    {lang === "vi"
                      ? "Hành động này sẽ xóa học sinh khỏi danh sách lớp, xóa toàn bộ học bạ và không thể hoàn tác."
                      : "This action will remove the student from the class roster and cannot be undone."}
                  </p>
                </div>
              )}

              {deleteConfirmTarget.type === "class" && (
                <div>
                  <p className="font-bold text-slate-800 mb-1">
                    {lang === "vi"
                      ? `Bạn có chắc chắn muốn xóa lớp học "${deleteConfirmTarget.item.name}" không?`
                      : `Are you sure you want to delete class "${deleteConfirmTarget.item.name}"?`}
                  </p>
                  <p className="text-slate-500">
                    {lang === "vi"
                      ? "Học sinh thuộc lớp này sẽ bị hủy phân lớp."
                      : "Students assigned to this class will be unlinked."}
                  </p>
                </div>
              )}

              {deleteConfirmTarget.type === "bulk_students" && (
                <div>
                  <p className="font-bold text-slate-800 mb-1">
                    {lang === "vi"
                      ? `Bạn có chắc chắn muốn XÓA DỮ LIỆU CỦA ${deleteConfirmTarget.item.length} học sinh đã chọn?`
                      : `Are you sure you want to delete all data for ${deleteConfirmTarget.item.length} selected students?`}
                  </p>
                  <p className="text-slate-500">
                    {lang === "vi"
                      ? "Toàn bộ bài viết, học bạ và lịch họp liên quan sẽ bị xóa vĩnh viễn."
                      : "All associated essay records and scheduled meetings will be permanently deleted."}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end space-x-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteConfirmTarget(null)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                {lang === "vi" ? "Cancel / Hủy" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (deleteConfirmTarget.type === "student") {
                    await onDeleteStudent(deleteConfirmTarget.item.id);
                  } else if (deleteConfirmTarget.type === "class" && onDeleteClass) {
                    await onDeleteClass(deleteConfirmTarget.item.id);
                    if (selectedClassId === deleteConfirmTarget.item.id) {
                      setSelectedClassId(null);
                    }
                  } else if (deleteConfirmTarget.type === "bulk_students") {
                    if (onBulkDeleteStudents) {
                      await onBulkDeleteStudents(deleteConfirmTarget.item);
                    } else {
                      for (const id of deleteConfirmTarget.item) {
                        await onDeleteStudent(id);
                      }
                    }
                    setSelectedStudentIds([]);
                  }
                  setDeleteConfirmTarget(null);
                }}
                className="px-5 py-2.5 text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md cursor-pointer transition-all"
              >
                {lang === "vi" ? "Delete / Xóa" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Validation Reminder Modal */}
      <ValidationReminderModal
        isOpen={validationModal.isOpen}
        onClose={() => setValidationModal((prev) => ({ ...prev, isOpen: false }))}
        title={validationModal.title}
        message={validationModal.message}
        missingFields={validationModal.missingFields}
        lang={lang}
      />
    </div>
  );
}
