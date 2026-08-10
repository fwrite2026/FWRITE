import React, { useState, useEffect } from "react";
import AuthScreen from "./components/AuthScreen";
import ActivationScreen from "./components/ActivationScreen";
import ForcePasswordChangeModal from "./components/ForcePasswordChangeModal";
import FirstTimeTeacherSetupModal from "./components/FirstTimeTeacherSetupModal";
import FeedbackDashboard from "./components/FeedbackDashboard";
import StudentProfileView from "./components/StudentProfileView";
import ParentDashboard from "./components/ParentDashboard";
import StudentDashboard from "./components/StudentDashboard";
import AdminDashboard from "./components/AdminDashboard";
import KienSangLogo from "./components/KienSangLogo";
import { ValidationReminderModal } from "./components/ValidationReminderModal";
import { translations, Language } from "./translations";
import { Student, Essay, Meeting, StudentClass, User } from "./types";
import {
  GraduationCap,
  LogOut,
  User as UserIcon,
  Sparkles,
  Bell,
  CheckCircle,
  AlertTriangle,
  Calendar,
  Settings,
  Shield,
  BookOpen
} from "lucide-react";

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem("teacher_token"));
  const [user, setUser] = useState<User | null>(null);
  const [adminViewMode, setAdminViewMode] = useState<"admin" | "teacher">("admin");
  const [loading, setLoading] = useState(true);

  // Dynamic Personalization States
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem("f_write_lang");
    return (saved === "vi" || saved === "en") ? saved : "en";
  });
  const [themeName, setThemeName] = useState<"green" | "purple" | "orange" | "blue">(() => {
    const saved = localStorage.getItem("f_write_theme");
    return (saved === "green" || saved === "purple" || saved === "orange" || saved === "blue") ? saved : "green";
  });

  // Resolve active translation dictionary
  const t = translations[lang];

  // Theme styling definitions mapped to the selected themeName
  const themeColors = {
    green: {
      primary: "bg-emerald-600",
      primaryHover: "hover:bg-emerald-700",
      text: "text-emerald-600",
      textDark: "text-emerald-800",
      bgLight: "bg-emerald-50",
      borderLight: "border-emerald-100",
      border: "border-emerald-500",
      ring: "focus:ring-emerald-500",
      toastBg: "bg-emerald-900 border-emerald-800",
      spinner: "border-emerald-600",
      badge: "bg-emerald-100 text-emerald-800",
      rawHex: "#059669"
    },
    purple: {
      primary: "bg-violet-600",
      primaryHover: "hover:bg-violet-700",
      text: "text-violet-600",
      textDark: "text-violet-800",
      bgLight: "bg-violet-50",
      borderLight: "border-violet-100",
      border: "border-violet-500",
      ring: "focus:ring-violet-500",
      toastBg: "bg-violet-900 border-violet-800",
      spinner: "border-violet-600",
      badge: "bg-violet-100 text-violet-800",
      rawHex: "#7c3aed"
    },
    orange: {
      primary: "bg-orange-600",
      primaryHover: "hover:bg-orange-700",
      text: "text-orange-600",
      textDark: "text-orange-800",
      bgLight: "bg-orange-50",
      borderLight: "border-orange-100",
      border: "border-orange-500",
      ring: "focus:ring-orange-500",
      toastBg: "bg-orange-900 border-orange-800",
      spinner: "border-orange-600",
      badge: "bg-orange-100 text-orange-800",
      rawHex: "#ea580c"
    },
    blue: {
      primary: "bg-blue-600",
      primaryHover: "hover:bg-blue-700",
      text: "text-blue-600",
      textDark: "text-blue-800",
      bgLight: "bg-blue-50",
      borderLight: "border-blue-100",
      border: "border-blue-500",
      ring: "focus:ring-blue-500",
      toastBg: "bg-blue-900 border-blue-800",
      spinner: "border-blue-600",
      badge: "bg-blue-100 text-blue-800",
      rawHex: "#2563eb"
    }
  }[themeName];

  // Persist preferences
  useEffect(() => {
    localStorage.setItem("f_write_lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    localStorage.setItem("f_write_theme", themeName);
  }, [themeName]);

  // Classroom States
  const [students, setStudents] = useState<Student[]>([]);
  const [essays, setEssays] = useState<Essay[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [classes, setClasses] = useState<StudentClass[]>([]);

  // Selection Navigation
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  // Settings & Setup Modal States
  const [showSettings, setShowSettings] = useState(false);
  const [showFirstTimeSetup, setShowFirstTimeSetup] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState<"general" | "profile">("general");

  // Profile Form States
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileSchool, setProfileSchool] = useState("");
  const [profileClass, setProfileClass] = useState("");
  const [profilePicture, setProfilePicture] = useState("");
  const [profileGender, setProfileGender] = useState<"male" | "female">("female");
  const [profileTitle, setProfileTitle] = useState<"Mr." | "Ms./Mrs.">("Mr.");

  // Password Change States
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passError, setPassError] = useState<string | null>(null);
  const [passSuccess, setPassSuccess] = useState<string | null>(null);
  const [validationModal, setValidationModal] = useState<{
    isOpen: boolean;
    title?: string;
    message?: string;
    missingFields?: string[];
  }>({ isOpen: false });

  // Sync profile form states on user load or modal open
  useEffect(() => {
    if (showSettings && user) {
      setProfileName(user.name || "");
      setProfileEmail(user.email || "");
      setProfileSchool(user.school || "");
      setProfileClass(user.userClass || "");
      setProfilePicture(user.profilePicture || "");
      const initialTitle = user.title || (user.gender === "male" ? "Mr." : "Ms./Mrs.");
      setProfileTitle(initialTitle);
      setProfileGender(initialTitle === "Mr." ? "male" : "female");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPassError(null);
      setPassSuccess(null);
    }
  }, [showSettings, user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!profileName.trim()) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu họ và tên" : "Missing Full Name",
        message: lang === "vi" ? "Họ và tên là thông tin bắt buộc đối với tài khoản cá nhân:" : "Full name is required for user profiles:",
        missingFields: [lang === "vi" ? "Họ và tên" : "Full Name"],
      });
      return;
    }

    try {
      const res = await fetch("/api/auth/me", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          name: profileName,
          email: profileEmail,
          school: profileSchool,
          userClass: profileClass,
          profilePicture: profilePicture,
          title: profileTitle,
          gender: profileTitle === "Mr." ? "male" : "female",
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update profile.");
      }

      setUser(data.user);
      showToast(lang === "vi" ? "Đã cập nhật hồ sơ cá nhân thành công!" : "Profile details saved successfully!", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error updating profile", "alert");
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(null);

    const missing: string[] = [];
    if (!currentPassword) missing.push(lang === "vi" ? "Mật khẩu hiện tại" : "Current Password");
    if (!newPassword) missing.push(lang === "vi" ? "Mật khẩu mới" : "New Password");
    if (!confirmNewPassword) missing.push(lang === "vi" ? "Xác nhận mật khẩu mới" : "Confirm New Password");

    if (missing.length > 0) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu thông tin đổi mật khẩu" : "Missing Password Fields",
        message: lang === "vi" ? "Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới:" : "Please enter current and new password:",
        missingFields: missing,
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPassError(lang === "vi" ? "Mật khẩu mới xác nhận không khớp!" : "Confirm password does not match!");
      return;
    }

    if (newPassword.length < 8 || !/\d/.test(newPassword)) {
      setPassError(lang === "vi" ? "Mật khẩu mới phải dài ít nhất 8 ký tự và chứa ít nhất một chữ số." : "New password must be at least 8 characters and contain at least one number.");
      return;
    }

    try {
      const res = await fetch("/api/auth/me/password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ currentPassword, newPassword })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to change password.");
      }

      setPassSuccess(lang === "vi" ? "Thay đổi mật khẩu thành công!" : "Password changed successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      showToast(lang === "vi" ? "Đã thay đổi mật khẩu thành công!" : "Password changed successfully!", "success");
    } catch (err) {
      setPassError(err instanceof Error ? err.message : "Error updating password");
    }
  };

  // Notifications Toast State
  const [toasts, setToasts] = useState<{ id: string; message: string; type: "success" | "info" | "alert" }[]>([]);

  // Trigger browser-style toast alerts
  const showToast = (message: string, type: "success" | "info" | "alert" = "success") => {
    const id = Math.random().toString();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  // Check login session on mount
  useEffect(() => {
    const checkAuth = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
          await fetchClassroomData(token);
        } else {
          // Token expired or session cleared
          handleLogout();
        }
      } catch (err) {
        console.error("Auth sync failed:", err);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [token]);

  // Check upcoming meetings on data load for notification alerts
  useEffect(() => {
    if (meetings.length > 0 && students.length > 0) {
      const now = new Date();
      meetings.forEach((m) => {
        const meetingDate = new Date(m.dateTime);
        const diffDays = Math.ceil((meetingDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        
        // Show an in-app alert for conferences scheduled within 3 days
        if (diffDays >= 0 && diffDays <= 3 && !m.notified) {
          const student = students.find((s) => s.id === m.studentId);
          showToast(
            `Upcoming Conference: Meeting with ${student ? student.name : "Parent"} in ${diffDays} days! Click Report to prepare materials.`,
            "alert"
          );
          
          // Mark as notified/acknowledged in backend
          fetch(`/api/meetings/${m.id}/notify`, {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          });
        }
      });
    }
  }, [meetings, students]);

  const handleAuthSuccess = (newToken: string, authenticatedUser: typeof user) => {
    localStorage.setItem("teacher_token", newToken);
    localStorage.removeItem("explicit_logout"); // Clear the explicit logout flag so they can stay logged in or auto-login later
    setToken(newToken);
    setUser(authenticatedUser);
    showToast(`Welcome back, ${authenticatedUser?.name}! Loaded your teacher profile.`, "success");
  };

  const handleLogout = (isExplicit = false) => {
    localStorage.removeItem("teacher_token");
    if (isExplicit) {
      localStorage.setItem("explicit_logout", "true");
      showToast(
        lang === "vi" ? "Bạn đã đăng xuất thành công." : "You have signed out successfully.",
        "success"
      );
    }
    setToken(null);
    setUser(null);
    setStudents([]);
    setEssays([]);
    setMeetings([]);
    setClasses([]);
    setSelectedStudent(null);
  };

  const fetchClassroomData = async (authToken: string) => {
    try {
      const headers = { Authorization: `Bearer ${authToken}` };

      const [studentsRes, meetingsRes, classesRes] = await Promise.all([
        fetch("/api/students", { headers }),
        fetch("/api/meetings", { headers }),
        fetch("/api/classes", { headers }),
      ]);

      if (classesRes.ok) {
        const classesData = await classesRes.json();
        setClasses(classesData);
      }

      if (studentsRes.ok) {
        const studentsData = await studentsRes.json();
        setStudents(studentsData);

        // Fetch all essays for those students
        const allEssays: Essay[] = [];
        for (const s of studentsData) {
          const essaysRes = await fetch(`/api/essays/student/${s.id}`, { headers });
          if (essaysRes.ok) {
            const essaysData = await essaysRes.json();
            allEssays.push(...essaysData);
          }
        }
        setEssays(allEssays);
      }

      if (meetingsRes.ok) {
        const meetingsData = await meetingsRes.json();
        setMeetings(meetingsData);
      }
    } catch (err) {
      console.error("Failed to load classroom data:", err);
    }
  };

  // --- HANDLERS PASSED TO DASHBOARD ---

  const handleAddStudent = async (
    name: string,
    grade: string,
    notes: string,
    studentClass?: string,
    studentEmail?: string,
    parentEmail?: string,
    classId?: string,
    studentCode?: string
  ) => {
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, grade, notes, studentClass, classId, studentEmail, parentEmail, studentCode }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Could not create student");
      }
      const newStudent = await res.json();
      setStudents((prev) => [...prev, newStudent]);
      showToast(lang === "vi" ? `Đã tạo hồ sơ cho ${name}!` : `Profile created for ${name}!`, "success");
    } catch (err: any) {
      showToast(err.message || (lang === "vi" ? "Lỗi thêm hồ sơ học sinh" : "Error adding student profile"), "alert");
    }
  };

  const handleBulkAddStudents = async (studentsToImport: any[]) => {
    try {
      const res = await fetch("/api/students/bulk", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ studentsToImport }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to bulk import students");
      }

      const data = await res.json();
      if (data.createdStudents) {
        setStudents((prev) => [...prev, ...data.createdStudents]);
      }
      if (data.classes) {
        setClasses(data.classes);
      }
      showToast(
        lang === "vi"
          ? `Đã nhập thành công ${data.createdStudents.length} học sinh!`
          : `Successfully imported ${data.createdStudents.length} students!`,
        "success"
      );
      return data;
    } catch (err: any) {
      showToast(err.message || (lang === "vi" ? "Lỗi nhập danh sách học sinh" : "Error importing students"), "alert");
      throw err;
    }
  };

  const handleUpdateStudent = async (
    id: string,
    name: string,
    grade: string,
    notes: string,
    studentClass?: string,
    studentEmail?: string,
    parentEmail?: string,
    classId?: string,
    studentCode?: string
  ) => {
    try {
      const res = await fetch(`/api/students/${id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, grade, notes, studentClass, classId, studentEmail, parentEmail, studentCode }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Could not update student");
      }
      const updatedStudent = await res.json();
      setStudents((prev) => prev.map((s) => (s.id === id ? updatedStudent : s)));
      if (selectedStudent && selectedStudent.id === id) {
        setSelectedStudent(updatedStudent);
      }
      showToast(lang === "vi" ? `Đã cập nhật hồ sơ của ${name}!` : `Profile updated for ${name}!`, "success");
    } catch (err: any) {
      showToast(err.message || (lang === "vi" ? "Lỗi cập nhật hồ sơ học sinh" : "Error updating student profile"), "alert");
    }
  };

  const handleDeleteStudent = async (id: string) => {
    try {
      const res = await fetch(`/api/students/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Could not delete student");
      
      setStudents((prev) => prev.filter((s) => s.id !== id));
      setEssays((prev) => prev.filter((e) => e.studentId !== id));
      setMeetings((prev) => prev.filter((m) => m.studentId !== id));
      if (selectedStudent && selectedStudent.id === id) {
        setSelectedStudent(null);
      }
      showToast(lang === "vi" ? "Đã xóa hồ sơ học sinh và dữ liệu liên quan." : "Student profile and historic records removed.", "info");
    } catch (err) {
      showToast(lang === "vi" ? "Lỗi khi xóa hồ sơ học sinh" : "Error deleting student profile", "alert");
    }
  };

  const handleBulkDeleteStudents = async (studentIds: string[]) => {
    try {
      const res = await fetch("/api/students/bulk-delete", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ studentIds }),
      });

      if (!res.ok) throw new Error("Could not bulk delete students");

      const data = await res.json();
      const idSet = new Set(studentIds);

      setStudents((prev) => prev.filter((s) => !idSet.has(s.id)));
      setEssays((prev) => prev.filter((e) => !idSet.has(e.studentId)));
      setMeetings((prev) => prev.filter((m) => !idSet.has(m.studentId)));

      if (selectedStudent && idSet.has(selectedStudent.id)) {
        setSelectedStudent(null);
      }

      showToast(
        lang === "vi"
          ? `Đã xóa thành công ${data.deletedCount || studentIds.length} học sinh đã chọn.`
          : `Successfully deleted ${data.deletedCount || studentIds.length} selected students.`,
        "info"
      );
    } catch (err) {
      showToast(lang === "vi" ? "Lỗi khi xóa danh sách học sinh" : "Error bulk deleting students", "alert");
    }
  };

  // --- CLASS MANAGEMENT HANDLERS ---

  const handleAddClass = async (
    name: string,
    gradeLevel?: string,
    academicYear?: string,
    description?: string
  ) => {
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, gradeLevel, academicYear, description }),
      });

      if (res.ok) {
        const newClass = await res.json();
        setClasses((prev) => [...prev, newClass]);
        showToast(
          lang === "vi" ? `Lớp ${name} đã được tạo thành công!` : `Class ${name} created successfully!`,
          "success"
        );
      } else {
        const errorData = await res.json();
        showToast(`Error: ${errorData.error || "Failed to create class"}`, "alert");
      }
    } catch (err) {
      console.error("Failed to add class:", err);
      showToast("Network error. Please try again.", "alert");
    }
  };

  const handleUpdateClass = async (
    id: string,
    name: string,
    gradeLevel?: string,
    academicYear?: string,
    description?: string
  ) => {
    try {
      const res = await fetch(`/api/classes/${id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, gradeLevel, academicYear, description }),
      });

      if (res.ok) {
        const updatedClass = await res.json();
        setClasses((prev) => prev.map((c) => (c.id === id ? updatedClass : c)));
        // Also refresh data to fetch any updated studentClass text labels
        await fetchClassroomData(token!);
        showToast(
          lang === "vi" ? `Lớp ${name} đã được cập nhật!` : `Class ${name} updated successfully!`,
          "success"
        );
      } else {
        const errorData = await res.json();
        showToast(`Error: ${errorData.error || "Failed to update class"}`, "alert");
      }
    } catch (err) {
      console.error("Failed to update class:", err);
      showToast("Network error. Please try again.", "alert");
    }
  };

  const handleDeleteClass = async (id: string) => {
    try {
      const res = await fetch(`/api/classes/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        setClasses((prev) => prev.filter((c) => c.id !== id));
        // Also dissociate students
        setStudents((prev) =>
          prev.map((s) => (s.classId === id ? { ...s, classId: "", studentClass: "" } : s))
        );
        showToast(
          lang === "vi" ? "Lớp học đã được xoá!" : "Class deleted successfully!",
          "success"
        );
      } else {
        const errorData = await res.json();
        showToast(`Error: ${errorData.error || "Failed to delete class"}`, "alert");
      }
    } catch (err) {
      console.error("Failed to delete class:", err);
      showToast("Network error. Please try again.", "alert");
    }
  };

  const handleAddMeeting = async (studentId: string, dateTime: string, notes: string) => {
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ studentId, dateTime, notes }),
      });

      if (!res.ok) throw new Error("Could not schedule conference");
      const newMeeting = await res.json();
      setMeetings((prev) => [...prev, newMeeting]);
      
      const student = students.find((s) => s.id === studentId);
      showToast(
        lang === "vi"
          ? `Lịch họp phụ huynh học sinh em ${student?.name} đã được xác nhận.`
          : `Conference scheduled with ${student?.name}'s parents.`,
        "success"
      );
    } catch (err) {
      showToast(lang === "vi" ? "Lỗi khi đặt lịch họp phụ huynh" : "Error scheduling conference", "alert");
    }
  };

  const handleDeleteMeeting = async (id: string) => {
    try {
      const res = await fetch(`/api/meetings/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Could not cancel meeting");
      setMeetings((prev) => prev.filter((m) => m.id !== id));
      showToast(lang === "vi" ? "Lịch họp đã được hủy bỏ." : "Conference canceled.", "info");
    } catch (err) {
      showToast(lang === "vi" ? "Lỗi khi hủy lịch họp" : "Error canceling meeting", "alert");
    }
  };

  // --- HANDLERS PASSED TO STUDENT VIEW ---

  const handleAnalyzeEssay = async (
    originalText: string,
    title: string,
    gradeLevel: string,
    writingTask: string,
    image?: { data: string; mimeType: string },
    images?: Array<{ data: string; mimeType: string }>,
    assessmentType: string = "ielts_task2",
    customRubric?: any[]
  ) => {
    const res = await fetch("/api/essays/analyze", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        originalText,
        studentName: selectedStudent?.name,
        gradeLevel,
        writingTask,
        image,
        images,
        assessmentType,
        customRubric,
      }),
    });

    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || "Failed to analyze essay text.");
    }

    return await res.json();
  };

  const handleOcrEssay = async (
    images: Array<{ data: string; mimeType: string }>
  ) => {
    const res = await fetch("/api/essays/ocr", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ images }),
    });

    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || "Failed to extract text from pages.");
    }

    return await res.json();
  };

  const handleSaveEssay = async (essayData: Omit<Essay, "id" | "teacherId">) => {
    const res = await fetch("/api/essays", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(essayData),
    });

    if (!res.ok) {
      throw new Error("Failed to save essay evaluation.");
    }

    const data = await res.json();
    const savedEssay = data.savedEssay || data;
    const deletedIds: string[] = data.deletedIds || [];

    setEssays((prev) => {
      const filtered = prev.filter((e) => !deletedIds.includes(e.id));
      return [...filtered, savedEssay];
    });

    showToast(
      lang === "vi"
        ? `Bài viết "${essayData.title}" đã được lưu vào Học bạ!`
        : `Essay "${essayData.title}" graded & archived in portfolio!`,
      "success"
    );
  };

  const handleDeleteEssay = async (essayId: string) => {
    const res = await fetch(`/api/essays/${essayId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      throw new Error("Failed to delete essay.");
    }

    setEssays((prev) => prev.filter((e) => e.id !== essayId));
    showToast(
      lang === "vi" ? "Đã xóa bài viết khỏi lịch sử học sinh." : "Essay deleted from student history.",
      "info"
    );
  };

  const handleUpdateEssay = (updatedEssay: Essay) => {
    setEssays((prev) => prev.map((e) => (e.id === updatedEssay.id ? updatedEssay : e)));
  };

  // Set browser tab title dynamically
  useEffect(() => {
    document.title = "F-Write - Writing Coach";
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center animate-fade-in">
        <KienSangLogo size={80} theme={themeName} showText={false} className="mb-6" />
        <div className={`animate-spin rounded-full h-8 w-8 border-3 ${themeColors.spinner} border-t-transparent mb-4`} />
        <h3 className="text-slate-800 font-bold text-lg">{t.loadingClassroom}</h3>
        <p className="text-xs text-slate-400 mt-1">{t.loadingClassroomSub}</p>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <AuthScreen
        onAuthSuccess={handleAuthSuccess}
        lang={lang}
        onLangChange={setLang}
        theme={themeName}
        onThemeChange={setThemeName}
      />
    );
  }

  // Forced Password Change Screen for temporary passwords
  if (user.mustChangePassword) {
    return (
      <ForcePasswordChangeModal
        user={user}
        token={token}
        lang={lang}
        theme={themeName}
        onSuccess={(updatedUser) => {
          setUser(updatedUser);
          showToast(
            lang === "vi"
              ? "Mật khẩu của bạn đã được cập nhật thành công."
              : "Your password has been successfully updated.",
            "success"
          );
        }}
        onLogout={() => handleLogout(true)}
      />
    );
  }

  // First-time Login Access Code Activation Screen
  if (user.status === "pending" && user.role !== "admin") {
    return (
      <ActivationScreen
        user={user}
        token={token}
        lang={lang}
        theme={themeName}
        onActivationSuccess={(updatedUser) => {
          setUser(updatedUser);
          setShowFirstTimeSetup(true);
          showToast(
            lang === "vi"
              ? "Kích hoạt tài khoản thành công! Chào mừng bạn đến với F-Write."
              : "Account activated successfully! Welcome to F-Write.",
            "success"
          );
        }}
        onLogout={() => handleLogout(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col font-sans">
      
      {/* Toast Notification HUD */}
      <div className="fixed bottom-5 right-5 z-50 space-y-2 max-w-sm w-full print:hidden">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`p-4 rounded-xl shadow-lg border text-xs font-semibold flex items-start space-x-3 transition-all ${
              t.type === "success"
                ? `${themeColors.toastBg} text-white`
                : t.type === "alert"
                ? "bg-amber-900 border-amber-800 text-white"
                : "bg-slate-900 border-slate-800 text-white"
            }`}
          >
            {t.type === "success" && <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />}
            {t.type === "alert" && <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />}
            {t.type === "info" && <Bell className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />}
            <span className="leading-relaxed">{t.message}</span>
          </div>
        ))}
      </div>

      {/* Main Top Navigation Header */}
      <header className="bg-white border-b border-slate-100 shadow-xs sticky top-0 z-40 print:hidden">
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          <div className="flex items-center space-x-4">
            <KienSangLogo
              size={42}
              theme={themeName}
              showText={true}
              lang={lang}
              onClick={() => setSelectedStudent(null)}
            />

            {/* Role Badge & Mode Switcher */}
            <div className="hidden sm:flex items-center space-x-1.5 text-xs">
              {user.role === "admin" ? (
                <button
                  onClick={() => setAdminViewMode((prev) => (prev === "admin" ? "teacher" : "admin"))}
                  className={`px-3 py-1.5 rounded-xl font-extrabold transition-all cursor-pointer flex items-center space-x-1.5 shadow-xs border ${
                    adminViewMode === "admin"
                      ? "bg-purple-600 hover:bg-purple-700 text-white border-purple-500"
                      : "bg-teal-600 hover:bg-teal-700 text-white border-teal-500"
                  }`}
                  title={
                    adminViewMode === "admin"
                      ? (lang === "vi" ? "Đang ở Chế độ Admin. Nhấp để chuyển sang Chế độ Giáo viên." : "Currently in Admin Mode. Click to switch to Teacher Mode.")
                      : (lang === "vi" ? "Đang ở Chế độ Giáo viên. Nhấp để quay lại Chế độ Admin." : "Currently in Teacher Mode. Click to return to Admin Mode.")
                  }
                >
                  {adminViewMode === "admin" ? (
                    <>
                      <Shield className="w-4 h-4 text-purple-200" />
                      <span>Admin Mode</span>
                    </>
                  ) : (
                    <>
                      <BookOpen className="w-4 h-4 text-teal-200" />
                      <span>Teacher Mode</span>
                    </>
                  )}
                </button>
              ) : (
                <div className="px-3 py-1 rounded-lg font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center space-x-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{lang === "vi" ? "Giáo Viên" : "Teacher"}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-3 sm:space-x-5">
            {/* User Profile Info */}
            <div className="flex items-center space-x-2 text-right">
              <div className="hidden md:block">
                <p className="text-xs font-bold text-slate-700">{user.name}</p>
                <p className="text-[10px] text-slate-400 leading-none">{user.email}</p>
              </div>
              <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 shadow-xs flex items-center justify-center overflow-hidden shrink-0">
                {user.profilePicture ? (
                  <img
                    src={user.profilePicture}
                    alt={user.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <UserIcon className="h-4.5 w-4.5 text-slate-500" />
                )}
              </div>
            </div>

            {/* Settings Toggle Button */}
            <button
              onClick={() => setShowSettings(true)}
              title={t.settingsTitle}
              className={`p-2 hover:${themeColors.bgLight} text-slate-400 hover:${themeColors.text} rounded-xl transition-colors cursor-pointer border border-transparent hover:${themeColors.borderLight}`}
            >
              <Settings className="h-4.5 w-4.5" />
            </button>

            {/* Logout Button */}
            <button
              onClick={() => handleLogout(true)}
              title={t.signOut}
              className="p-2 hover:bg-rose-50 text-slate-400 hover:text-rose-500 rounded-xl transition-colors cursor-pointer border border-transparent hover:border-rose-100"
            >
              <LogOut className="h-4.5 w-4.5" />
            </button>
          </div>

        </div>
      </header>

      {/* Main Application Container - Full Screen Width Optimized */}
      <main className="flex-1 w-full max-w-full px-2 sm:px-4 lg:px-6 py-4 sm:py-6 transition-all duration-300">
        {selectedStudent ? (
          <StudentProfileView
            student={selectedStudent}
            essays={essays.filter((e) => e.studentId === selectedStudent.id)}
            onBack={() => setSelectedStudent(null)}
            onAnalyzeEssay={handleAnalyzeEssay}
            onOcrEssay={handleOcrEssay}
            onSaveEssay={handleSaveEssay}
            onDeleteEssay={handleDeleteEssay}
            onUpdateEssay={handleUpdateEssay}
            onScheduleMeeting={handleAddMeeting}
            onUpdateStudent={handleUpdateStudent}
            onDeleteStudent={handleDeleteStudent}
            lang={lang}
            theme={themeName}
            showToast={showToast}
          />
        ) : user.role === "admin" && adminViewMode === "admin" ? (
          <AdminDashboard
            currentUser={user}
            token={token!}
            lang={lang}
            theme={themeName}
            onLogout={() => handleLogout(true)}
            onSwitchToTeacherView={() => setAdminViewMode("teacher")}
          />
        ) : (
          <FeedbackDashboard
            students={students}
            essays={essays}
            meetings={meetings}
            classes={classes}
            onSelectStudent={setSelectedStudent}
            onAddStudent={handleAddStudent}
            onBulkAddStudents={handleBulkAddStudents}
            onUpdateStudent={handleUpdateStudent}
            onDeleteStudent={handleDeleteStudent}
            onBulkDeleteStudents={handleBulkDeleteStudents}
            onAddClass={handleAddClass}
            onUpdateClass={handleUpdateClass}
            onDeleteClass={handleDeleteClass}
            onAddMeeting={handleAddMeeting}
            onDeleteMeeting={handleDeleteMeeting}
            lang={lang}
            theme={themeName}
          />
        )}
      </main>

      {/* Footer (Hidden on print) */}
      <footer className="bg-white border-t border-slate-100 py-6 text-xs text-slate-400 mt-12 print:hidden">
        <div className="max-w-7xl mx-auto px-4 flex flex-col items-center justify-center space-y-2">
          <p className="font-bold text-slate-700">
            F-Write | Writing Coach
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-center gap-1 sm:gap-4 text-slate-500">
            <span>
              <strong>Developer:</strong> Tạ Minh Khôi (Mr.)
            </span>
            <span className="hidden sm:inline text-slate-300">|</span>
            <span>
              <strong>Email:</strong>{" "}
              <a 
                href="mailto:KhoiTM7@fe.edu.vn" 
                className={`${themeColors.text} hover:underline transition-colors font-semibold`}
              >
                KhoiTM7@fe.edu.vn
              </a>
            </span>
          </div>
          <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-100 w-full max-w-xs text-center">
            {t.footerText}
          </p>
        </div>
      </footer>

      {/* Personalization Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-lg overflow-hidden transform transition-all flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className={`bg-gradient-to-r ${themeName === 'green' ? 'from-emerald-600 to-teal-700' : themeName === 'purple' ? 'from-violet-600 to-purple-800' : themeName === 'orange' ? 'from-orange-600 to-amber-700' : 'from-blue-600 to-sky-700'} px-6 py-4 text-white flex justify-between items-center shrink-0`}>
              <div className="flex items-center space-x-2">
                <Settings className="h-5 w-5" />
                <h3 className="font-extrabold text-sm uppercase tracking-wider">{t.settingsTitle}</h3>
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className="text-white/80 hover:text-white text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Tabs Selector */}
            <div className="flex border-b border-slate-100 bg-slate-50 shrink-0">
              <button
                type="button"
                onClick={() => setActiveSettingsTab("general")}
                className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
                  activeSettingsTab === "general"
                    ? `border-${themeName === 'green' ? 'emerald' : themeName === 'purple' ? 'violet' : themeName === 'orange' ? 'orange' : 'blue'}-500 text-slate-800 bg-white`
                    : "border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100/50"
                }`}
              >
                {t.generalSettingsTab || "App Preference (Cài đặt chung)"}
              </button>
              <button
                type="button"
                onClick={() => setActiveSettingsTab("profile")}
                className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
                  activeSettingsTab === "profile"
                    ? `border-${themeName === 'green' ? 'emerald' : themeName === 'purple' ? 'violet' : themeName === 'orange' ? 'orange' : 'blue'}-500 text-slate-800 bg-white`
                    : "border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100/50"
                }`}
              >
                {t.profileSettingsTab || "Teacher Profile (Hồ sơ Giáo viên)"}
              </button>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {activeSettingsTab === "general" ? (
                <div className="space-y-6">
                  {/* Language Selection */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {t.languageSelection}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setLang("en")}
                        className={`p-3 border rounded-xl font-bold text-xs flex flex-col items-center justify-center space-y-1 transition-all cursor-pointer ${
                          lang === "en"
                            ? `border-emerald-500 bg-emerald-50 text-emerald-700`
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className="text-xl">🇺🇸</span>
                        <span>{t.english}</span>
                      </button>
                      <button
                        onClick={() => setLang("vi")}
                        className={`p-3 border rounded-xl font-bold text-xs flex flex-col items-center justify-center space-y-1 transition-all cursor-pointer ${
                          lang === "vi"
                            ? `border-emerald-500 bg-emerald-50 text-emerald-700`
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className="text-xl">🇻🇳</span>
                        <span>{t.vietnamese}</span>
                      </button>
                    </div>
                  </div>

                  {/* Theme Selection */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {t.themeSelection}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setThemeName("green")}
                        className={`p-3 border rounded-xl font-bold text-xs flex items-center space-x-2 transition-all cursor-pointer ${
                          themeName === "green"
                            ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-emerald-500 shrink-0" />
                        <span>{t.greenTheme}</span>
                      </button>
                      <button
                        onClick={() => setThemeName("purple")}
                        className={`p-3 border rounded-xl font-bold text-xs flex items-center space-x-2 transition-all cursor-pointer ${
                          themeName === "purple"
                            ? "border-violet-500 bg-violet-50 text-violet-700"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-violet-500 shrink-0" />
                        <span>{t.purpleTheme}</span>
                      </button>
                      <button
                        onClick={() => setThemeName("orange")}
                        className={`p-3 border rounded-xl font-bold text-xs flex items-center space-x-2 transition-all cursor-pointer ${
                          themeName === "orange"
                            ? "border-orange-500 bg-orange-50 text-orange-700"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-orange-500 shrink-0" />
                        <span>{t.orangeTheme}</span>
                      </button>
                      <button
                        onClick={() => setThemeName("blue")}
                        className={`p-3 border rounded-xl font-bold text-xs flex items-center space-x-2 transition-all cursor-pointer ${
                          themeName === "blue"
                            ? "border-blue-500 bg-blue-50 text-blue-700"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-blue-500 shrink-0" />
                        <span>{t.blueTheme}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Avatar Picker / Profile Picture */}
                  <div className="space-y-2">
                    <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {lang === "vi" ? "Ảnh hồ sơ & Avatar" : "Profile Picture & Avatar"}
                    </span>
                    <div className="flex flex-col sm:flex-row items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-slate-200 to-slate-300 border-2 border-white shadow-md flex items-center justify-center overflow-hidden shrink-0">
                        {profilePicture ? (
                          <img
                            src={profilePicture}
                            alt="Avatar"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              // If image fails, fallback to letter icon
                              (e.target as any).style.display = "none";
                            }}
                          />
                        ) : (
                          <span className="text-xl font-black text-slate-500 uppercase">
                            {profileName.slice(0, 1) || "T"}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 space-y-2 w-full">
                        <div className="flex justify-between items-center">
                          <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            {lang === "vi" ? "Chọn ảnh nhanh hoặc tải lên:" : "Quick Avatar or Upload:"}
                          </span>
                          <span className="text-[9px] text-slate-400 italic">
                            {lang === "vi" ? "Đề xuất: Vuông, PNG/JPG" : "Recommended: Square, PNG/JPG"}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2 items-center">
                          {[
                            "https://api.dicebear.com/7.x/avataaars/svg?seed=QuynhChi",
                            "https://api.dicebear.com/7.x/avataaars/svg?seed=Teacher",
                            "https://api.dicebear.com/7.x/avataaars/svg?seed=Educator",
                            "https://api.dicebear.com/7.x/avataaars/svg?seed=FWrite",
                            "https://api.dicebear.com/7.x/avataaars/svg?seed=Grace"
                          ].map((url, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setProfilePicture(url)}
                              className={`w-9 h-9 rounded-full bg-white border overflow-hidden p-0.5 transition-all hover:scale-105 hover:shadow-sm cursor-pointer ${
                                profilePicture === url ? "ring-2 ring-emerald-500 border-transparent" : "border-slate-200"
                              }`}
                            >
                              <img src={url} alt="preset" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            </button>
                          ))}
                          
                          {/* File Upload Trigger Button */}
                          <label className="h-9 px-3 border border-slate-200 hover:border-slate-300 rounded-xl bg-white shadow-sm flex items-center justify-center space-x-1.5 cursor-pointer text-xs font-bold text-slate-600 hover:text-slate-800 transition-all select-none">
                            <span className="text-sm">📁</span>
                            <span>{lang === "vi" ? "Tải lên" : "Upload File"}</span>
                            <input
                              type="file"
                              accept="image/png, image/jpeg, image/jpg"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const reader = new FileReader();
                                  reader.onload = (ev) => {
                                    const base64 = ev.target?.result as string;
                                    setProfilePicture(base64);
                                  };
                                  reader.readAsDataURL(file);
                                }
                              }}
                            />
                          </label>
                        </div>
                        <input
                          type="text"
                          value={profilePicture}
                          onChange={(e) => setProfilePicture(e.target.value)}
                          placeholder={lang === "vi" ? "Hoặc dán URL ảnh tự chọn..." : "Or paste image URL..."}
                          className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Profile Edit Form */}
                  <form onSubmit={handleUpdateProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                          {t.yourFullName || "Full Name"}
                        </label>
                        <input
                          type="text"
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                          className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs text-slate-800"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                          {t.emailAddress || "Email Address"}
                        </label>
                        <input
                          type="email"
                          value={profileEmail}
                          onChange={(e) => setProfileEmail(e.target.value)}
                          className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs text-slate-800"
                          required
                        />
                      </div>
                    </div>

                    {!user?.title && (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-center space-x-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <p>
                          {lang === "vi"
                            ? "Vui lòng chọn danh xưng (Mr. hoặc Ms./Mrs.) để cá nhân hóa báo cáo tiếng Việt."
                            : "Please select your title (Mr. or Ms./Mrs.) to personalize Vietnamese reports."}
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                          {lang === "vi" ? "Trường học" : "School Name"}
                        </label>
                        <input
                          type="text"
                          value={profileSchool}
                          onChange={(e) => setProfileSchool(e.target.value)}
                          placeholder={lang === "vi" ? "Ví dụ: THPT Chuyên Hà Nội-Amsterdam" : "e.g. Amsterdam High School"}
                          className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs text-slate-800 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                          {lang === "vi" ? "Lớp giảng dạy" : "Class Assignment"}
                        </label>
                        <input
                          type="text"
                          value={profileClass}
                          onChange={(e) => setProfileClass(e.target.value)}
                          placeholder={lang === "vi" ? "Ví dụ: Lớp 10A1, 11 Chuyên Anh" : "e.g. Class 10A1, 11 English Major"}
                          className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs text-slate-800 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                          {lang === "vi" ? "Danh xưng Giáo viên (Title) *" : "Teacher Title *"}
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setProfileTitle("Mr.");
                              setProfileGender("male");
                            }}
                            className={`py-2 px-2.5 rounded-lg border text-xs font-extrabold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                              profileTitle === "Mr."
                                ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20 shadow-xs"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full ${profileTitle === "Mr." ? "bg-emerald-500" : "bg-slate-300"}`} />
                            <span>Mr. ({lang === "vi" ? "Thầy" : "Male"})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileTitle("Ms./Mrs.");
                              setProfileGender("female");
                            }}
                            className={`py-2 px-2.5 rounded-lg border text-xs font-extrabold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                              profileTitle === "Ms./Mrs."
                                ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20 shadow-xs"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full ${profileTitle === "Ms./Mrs." ? "bg-emerald-500" : "bg-slate-300"}`} />
                            <span>Ms./Mrs. ({lang === "vi" ? "Cô" : "Female"})</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className={`py-2 px-4 ${themeColors.primary} text-white ${themeColors.primaryHover} font-bold text-xs uppercase tracking-wider rounded-lg shadow-sm transition-colors cursor-pointer`}
                      >
                        {lang === "vi" ? "Lưu hồ sơ" : "Save Profile Details"}
                      </button>
                    </div>
                  </form>

                  {/* Password Change Sub-Section */}
                  <div className="pt-6 border-t border-slate-100 space-y-4">
                    <div className="flex items-center space-x-2">
                      <span className="p-1 rounded bg-slate-100 text-slate-500">
                        <Settings className="w-4 h-4" />
                      </span>
                      <h4 className="font-extrabold text-xs text-slate-700 uppercase tracking-wider">
                        {lang === "vi" ? "Đổi Mật khẩu bảo mật" : "Security & Password Change"}
                      </h4>
                    </div>

                    {passError && (
                      <div className="p-3 bg-red-50 border-l-4 border-red-500 rounded text-red-700 text-xs font-medium">
                        {passError}
                      </div>
                    )}

                    {passSuccess && (
                      <div className="p-3 bg-emerald-50 border-l-4 border-emerald-500 rounded text-emerald-800 text-xs font-medium">
                        {passSuccess}
                      </div>
                    )}

                    <form onSubmit={handleUpdatePassword} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                          {lang === "vi" ? "Mật khẩu hiện tại" : "Current Password"}
                        </label>
                        <input
                          type="password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="••••••••"
                          className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                          required
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                            {lang === "vi" ? "Mật khẩu mới" : "New Password"}
                          </label>
                          <input
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="••••••••"
                            className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                            {lang === "vi" ? "Xác nhận mật khẩu mới" : "Confirm New Password"}
                          </label>
                          <input
                            type="password"
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            placeholder="••••••••"
                            className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                            required
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="py-2 px-4 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs uppercase tracking-wider rounded-lg shadow-sm transition-colors cursor-pointer"
                        >
                          {lang === "vi" ? "Cập nhật mật khẩu" : "Update Password"}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 px-6 py-4 flex justify-end shrink-0 border-t border-slate-100">
              <button
                onClick={() => setShowSettings(false)}
                className={`py-2 px-4 ${themeColors.primary} text-white ${themeColors.primaryHover} font-bold text-xs uppercase tracking-wider rounded-lg shadow-sm transition-colors cursor-pointer`}
              >
                {lang === "vi" ? "Đóng" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* First-Time Teacher Setup Modal */}
      {showFirstTimeSetup && user && token && (
        <FirstTimeTeacherSetupModal
          user={user}
          token={token}
          lang={lang}
          theme={themeName}
          onComplete={(updatedUser) => {
            setUser(updatedUser);
            setShowFirstTimeSetup(false);
            showToast(
              lang === "vi"
                ? "Đã cập nhật thông tin giáo viên và mật khẩu thành công!"
                : "Teacher profile and password updated successfully!",
              "success"
            );
          }}
          onClose={() => setShowFirstTimeSetup(false)}
        />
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
