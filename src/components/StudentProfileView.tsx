import React, { useState, useEffect } from "react";
import { Student, Essay, Suggestion, CategoryAssessment, AssessmentType, CustomRubricCriterion, CriterionAssessment, User } from "../types";
import { translations, Language } from "../translations";
import { exportAssessmentToPDF } from "../utils/pdfGenerator";
import { calculateIeltsBandScore, formatIeltsBand, extractEssayDetailedMetrics } from "../utils/scoreUtils";
import { parseGradeFromClass, isPrimarySchool } from "../utils/gradeUtils";
import { translateVietnameseToEnglish, hasViChar } from "../utils/translationUtils";
import { CustomRubricBuilder } from "./CustomRubricBuilder";
import { IeltsTask2RubricPreview, getCleanIeltsDescriptor } from "./IeltsTask2RubricPreview";
import { PRESET_RUBRIC_TEMPLATES } from "../utils/rubricPresets";
import { ValidationReminderModal } from "./ValidationReminderModal";
import { GoogleDriveTroubleshootingModal } from "./GoogleDriveTroubleshootingModal";
import {
  ArrowLeft,
  FileText,
  Sparkles,
  BarChart2,
  Bookmark,
  Star,
  Calendar,
  Award,
  BookOpen,
  Plus,
  Trash2,
  RotateCw,
  ZoomIn,
  ZoomOut,
  FileUp,
  X,
  Printer,
  Download,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Pencil,
  Mail,
  Cloud,
  Calculator,
  GripVertical
} from "lucide-react";
import { initAuth, googleSignIn, connectGoogleDrive, logoutGoogle } from "../utils/firebaseAuth";
import { uploadPdfToDrive } from "../utils/googleDrive";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";

interface UploadPage {
  id: string;
  name: string;
  dataUrl: string;
  mimeType: string;
  rotation: number;
}

interface StudentProfileViewProps {
  student: Student;
  essays: Essay[];
  onBack: () => void;
  onAnalyzeEssay: (
    text: string,
    title: string,
    grade: string,
    writingTask: string,
    image?: { data: string; mimeType: string },
    images?: Array<{ data: string; mimeType: string }>,
    assessmentType?: AssessmentType,
    customRubric?: CustomRubricCriterion[]
  ) => Promise<any>;
  onOcrEssay: (
    images: Array<{ data: string; mimeType: string }>
  ) => Promise<{ text: string }>;
  onSaveEssay: (essayData: Omit<Essay, "id" | "teacherId">) => Promise<void>;
  onDeleteEssay: (id: string) => Promise<void>;
  onUpdateEssay?: (essay: Essay) => void;
  onScheduleMeeting: (studentId: string, dateTime: string, notes: string) => Promise<void>;
  onUpdateStudent?: (id: string, name: string, grade: string, notes: string, studentClass?: string, studentEmail?: string, parentEmail?: string, classId?: string, studentCode?: string) => Promise<void>;
  onDeleteStudent?: (id: string) => Promise<void>;
  lang?: Language;
  theme?: "green" | "purple" | "orange" | "blue";
  showToast?: (message: string, type: "success" | "info" | "alert") => void;
  user?: User;
}

// Parse bilingual text (Vietnamese first, English second)
export function parseBilingualText(text: string): { vi: string; en: string | null } {
  if (!text || typeof text !== "string") return { vi: "", en: null };

  const trimmed = text.trim();
  if (!trimmed) return { vi: "", en: null };

  const hasVi = (str: string) => /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(str);

  // 1. Explicit " / " separator
  if (trimmed.includes(" / ")) {
    const parts = trimmed.split(" / ");
    if (parts.length >= 2) {
      const p1 = parts[0].trim();
      const p2 = parts.slice(1).join(" / ").trim();
      return { vi: p1, en: p2 };
    }
  }

  // 2. Newline separated
  if (trimmed.includes("\n")) {
    const lines = trimmed.split(/\r?\n+/).map(l => l.trim()).filter(Boolean);
    if (lines.length >= 2) {
      const viLines: string[] = [];
      const enLines: string[] = [];

      lines.forEach((line) => {
        if (hasVi(line)) {
          viLines.push(line);
        } else {
          enLines.push(line);
        }
      });

      if (viLines.length > 0 && enLines.length > 0) {
        return { vi: viLines.join("\n"), en: enLines.join("\n") };
      }

      if (lines.length === 2) {
        return { vi: lines[0], en: lines[1] };
      }
    }
  }

  // 3. Sentence split in single paragraph
  const sentences = trimmed.match(/[^.!?]+[.!?]+/g);
  if (sentences && sentences.length >= 2) {
    const viSentences: string[] = [];
    const enSentences: string[] = [];

    sentences.forEach((s) => {
      if (hasVi(s)) {
        viSentences.push(s.trim());
      } else {
        enSentences.push(s.trim());
      }
    });

    if (viSentences.length > 0 && enSentences.length > 0) {
      return { vi: viSentences.join(" "), en: enSentences.join(" ") };
    }
  }

  return { vi: trimmed, en: null };
}

// Reusable Bilingual Text Component (Vietnamese first, English on separate line underneath in italics, matching font size)
export const BilingualText: React.FC<{
  text: string;
  className?: string;
  viClassName?: string;
  enClassName?: string;
}> = ({ text, className = "", viClassName = "", enClassName = "" }) => {
  if (!text) return null;
  const { vi, en } = parseBilingualText(text);

  const displayEn = en || (hasViChar(vi) ? translateVietnameseToEnglish(vi) : null);

  return (
    <div className={`space-y-1 ${className}`}>
      <p className={`whitespace-pre-line leading-relaxed ${viClassName}`}>{vi}</p>
      {displayEn && (
        <p className={`whitespace-pre-line leading-relaxed italic text-slate-500 font-sans ${viClassName} ${enClassName}`}>
          {displayEn}
        </p>
      )}
    </div>
  );
};

// Global helper to render individual CEFR criterion block
const renderCategoryBlock = (
  title: string,
  color: "emerald" | "indigo" | "amber" | "sky",
  assessment: CategoryAssessment | undefined,
  legacyScoreString: string | undefined,
  legacyScoreNum: number | undefined,
  t: any
) => {
  const cefr = assessment?.cefrLevel || legacyScoreString || "N/A";
  const score = assessment?.score !== undefined ? assessment.score : (legacyScoreNum !== undefined ? legacyScoreNum : 5);
  const explanation = assessment?.explanation || "No detailed breakdown available for this older graded essay.";
  const strengths = assessment?.strengths || [];
  const improvements = assessment?.improvements || [];

  const colorClasses = {
    emerald: { bg: "bg-emerald-50/30", border: "border-emerald-100", text: "text-emerald-700", accent: "bg-emerald-100 text-emerald-800", dot: "text-emerald-500" },
    indigo: { bg: "bg-indigo-50/30", border: "border-indigo-100", text: "text-indigo-700", accent: "bg-indigo-100 text-indigo-800", dot: "text-indigo-500" },
    amber: { bg: "bg-amber-50/30", border: "border-amber-100", text: "text-amber-700", accent: "bg-amber-100 text-amber-800", dot: "text-amber-500" },
    sky: { bg: "bg-sky-50/30", border: "border-sky-100", text: "text-sky-700", accent: "bg-sky-100 text-sky-800", dot: "text-sky-500" }
  }[color];

  return (
    <div className={`p-4 rounded-xl border ${colorClasses.border} ${colorClasses.bg} space-y-3`}>
      <div className="flex justify-between items-center pb-2 border-b border-slate-100/50">
        <h5 className={`font-bold text-xs uppercase tracking-wider ${colorClasses.text}`}>{title}</h5>
        <div className="flex items-center space-x-2">
          <span className={`${colorClasses.accent} text-[10px] font-extrabold px-2 py-0.5 rounded uppercase`}>
            CEFR: {cefr}
          </span>
          <span className="bg-slate-100 text-slate-700 text-[10px] font-extrabold px-2 py-0.5 rounded">
            Rating: {score}/10
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <div>
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">{t.assessmentExplanation || "Assessment Explanation"}</span>
          <BilingualText text={explanation} className="mt-0.5" viClassName="text-xs text-slate-600 font-sans font-normal" />
        </div>

        {strengths.length > 0 && (
          <div>
            <span className="text-[9px] font-bold text-emerald-800 uppercase tracking-wider block">{t.categoryStrengths || "Strengths (Evidence & Quotes)"}</span>
            <ul className="space-y-1.5 mt-1 font-sans">
              {strengths.map((st, i) => (
                <li key={i} className="text-xs text-slate-600 flex items-start space-x-1.5">
                  <span className={`${colorClasses.dot} font-bold shrink-0 mt-0.5`}>✓</span>
                  <BilingualText text={st} className="flex-1" />
                </li>
              ))}
            </ul>
          </div>
        )}

        {improvements.length > 0 && (
          <div>
            <span className="text-[9px] font-bold text-blue-800 uppercase tracking-wider block">{t.categoryImprovements || "Areas for Growth & Actionable Revision Guidance"}</span>
            <ul className="space-y-1.5 mt-1 font-sans">
              {improvements.map((imp, i) => (
                <li key={i} className="text-xs text-slate-600 flex items-start space-x-1.5">
                  <span className="text-blue-500 font-bold shrink-0 mt-0.5">•</span>
                  <BilingualText text={imp} className="flex-1" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

const formatEssayScoreBadge = (essay: Essay) => {
  const type = essay.metrics?.assessmentType || essay.assessmentType || "paragraph";
  if (type === "ielts_task1" || type === "ielts_task2") {
    let band = essay.metrics?.overallIeltsBand;
    if (essay.metrics?.criterionAssessments && essay.metrics.criterionAssessments.length > 0) {
      band = calculateIeltsBandScore(essay.metrics.criterionAssessments);
    }
    return `Band ${formatIeltsBand(band || 6.5)}`;
  }
  if (type === "custom_rubric") {
    if (essay.metrics?.overallCustomScore) {
      return `${essay.metrics.overallCustomScore.score}/${essay.metrics.overallCustomScore.maxScore} pts`;
    }
    const criteria = essay.metrics?.criterionAssessments || [];
    const score = Math.round(criteria.reduce((acc, c) => acc + (c.score || 0), 0) * 10) / 10;
    const max = Math.round(criteria.reduce((acc, c) => acc + (c.maxScore || 10), 0) * 10) / 10;
    return `${score}/${max} pts`;
  }
  if (essay.metrics?.overallScore !== undefined) {
    return `${essay.metrics.overallScore}/10`;
  }
  const criteria = essay.metrics?.criterionAssessments || [];
  if (criteria.length > 0) {
    const sumMax = criteria.reduce((acc, c) => acc + (c.maxScore || 10), 0);
    const sumScore = criteria.reduce((acc, c) => acc + (c.score || 0), 0);
    const val = sumMax === 10 ? Math.round(sumScore * 10) / 10 : Math.round((sumScore / sumMax * 10) * 10) / 10;
    return `${val}/10`;
  }
  return `${essay.metrics?.vocabularyScore || 0}/10`;
};

// Global helper to render individual Criterion block (IELTS & Custom Rubrics)
const renderCriterionBlock = (
  criterion: CriterionAssessment,
  index: number,
  t: any,
  lang: string = "en",
  assessmentType: AssessmentType = "ielts_task2"
) => {
  const colors = ["emerald", "indigo", "amber", "sky", "violet", "teal"];
  const selectedColor = colors[index % colors.length];
  
  const colorMap: Record<string, { bg: string; border: string; text: string; badge: string }> = {
    emerald: { bg: "bg-emerald-50/30", border: "border-emerald-100", text: "text-emerald-800", badge: "bg-emerald-100 text-emerald-800" },
    indigo: { bg: "bg-indigo-50/30", border: "border-indigo-100", text: "text-indigo-800", badge: "bg-indigo-100 text-indigo-800" },
    amber: { bg: "bg-amber-50/30", border: "border-amber-100", text: "text-amber-800", badge: "bg-amber-100 text-amber-800" },
    sky: { bg: "bg-sky-50/30", border: "border-sky-100", text: "text-sky-800", badge: "bg-sky-100 text-sky-800" },
    violet: { bg: "bg-violet-50/30", border: "border-violet-100", text: "text-violet-800", badge: "bg-violet-100 text-violet-800" },
    teal: { bg: "bg-teal-50/30", border: "border-teal-100", text: "text-teal-800", badge: "bg-teal-100 text-teal-800" },
  };

  const theme = colorMap[selectedColor];

  const isIelts = criterion.maxScore === 9.0 || assessmentType === "ielts_task1" || assessmentType === "ielts_task2";
  const taskType = assessmentType === "ielts_task1" ? "task1" : "task2";
  const targetLang = (lang === "vi" ? "vi" : "en") as "vi" | "en";

  const cleanSelectedDesc = isIelts
    ? getCleanIeltsDescriptor(criterion.selectedDescriptorText, criterion.criterionName, criterion.score, "selected", taskType, targetLang)
    : criterion.selectedDescriptorText;

  const cleanNextDesc = isIelts
    ? getCleanIeltsDescriptor(criterion.nextDescriptorText, criterion.criterionName, criterion.score, "next", taskType, targetLang)
    : criterion.nextDescriptorText;

  return (
    <div key={index} className={`p-4 rounded-xl border ${theme.border} ${theme.bg} space-y-3`}>
      <div className="flex justify-between items-center pb-2 border-b border-slate-100/50">
        <h5 className={`font-extrabold text-xs uppercase tracking-wider ${theme.text}`}>{criterion.criterionName}</h5>
        <div className="flex items-center space-x-2">
          {criterion.cefrLevel && (
            <span className="bg-slate-100 text-slate-700 text-[10px] font-extrabold px-2 py-0.5 rounded uppercase">
              CEFR: {criterion.cefrLevel}
            </span>
          )}
          <span className={`${theme.badge} text-[10px] font-extrabold px-2 py-0.5 rounded uppercase`}>
            {criterion.maxScore === 9.0 ? `Band ${criterion.score}` : `${criterion.score} / ${criterion.maxScore || 10}`}
          </span>
        </div>
      </div>

      <div className="space-y-2 font-sans">
        {cleanSelectedDesc && (
          <div className="bg-indigo-50/70 border border-indigo-150 p-2.5 rounded-lg space-y-1">
            <span className="text-[9px] font-extrabold text-indigo-800 uppercase tracking-wider block">
              {lang === "vi" ? "Mức Mô Tả Đạt Được (Selected Performance Descriptor)" : "Best-Matching Official IELTS Descriptor"}
            </span>
            <p className="text-xs font-semibold text-indigo-950 italic">
              "{cleanSelectedDesc}"
            </p>
          </div>
        )}

        {cleanNextDesc && (
          <div className="bg-amber-50/70 border border-amber-150 p-2.5 rounded-lg space-y-1">
            <span className="text-[9px] font-extrabold text-amber-800 uppercase tracking-wider block">
              {lang === "vi" ? "Mức Mô Tả Mục Tiêu Tiếp Theo (Target Performance Descriptor to Aim For)" : "Target Performance Descriptor for Next Band"}
            </span>
            <p className="text-xs font-semibold text-amber-950 italic">
              "{cleanNextDesc}"
            </p>
          </div>
        )}

        <div>
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
            {t.assessmentExplanation || "Detailed Evaluation & Explanation"}
          </span>
          <div className="bg-white/80 p-2.5 rounded-lg border border-slate-100 space-y-2">
            <BilingualText text={criterion.explanation} viClassName="text-xs text-slate-700" />
            {criterion.evidence && criterion.evidence.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  {lang === "vi" ? "Dẫn chứng từ bài viết của học sinh:" : "Evidence & Quotes from Essay:"}
                </span>
                <ul className="space-y-1 pl-1">
                  {criterion.evidence.map((quote, qIdx) => (
                    <li key={qIdx} className="text-xs text-slate-800 font-serif italic bg-slate-50/80 p-2 rounded border-l-2 border-amber-500 flex items-start space-x-1.5">
                      <span>“{quote}”</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {criterion.strengths && criterion.strengths.length > 0 && (
          <div>
            <span className="text-[9px] font-bold text-emerald-800 uppercase tracking-wider block mb-1">
              {t.categoryStrengths || "Strengths"}
            </span>
            <ul className="space-y-1.5">
              {criterion.strengths.map((str, idx) => (
                <li key={idx} className="text-xs text-slate-600 flex items-start space-x-1.5">
                  <span className="text-emerald-500 font-bold shrink-0 mt-0.5">✓</span>
                  <BilingualText text={str} className="flex-1" />
                </li>
              ))}
            </ul>
          </div>
        )}

        {criterion.improvements && criterion.improvements.length > 0 && (
          <div>
            <span className="text-[9px] font-bold text-blue-800 uppercase tracking-wider block mb-1">
              {t.categoryImprovements || "Areas for Growth"}
            </span>
            <ul className="space-y-1.5">
              {criterion.improvements.map((imp, idx) => (
                <li key={idx} className="text-xs text-slate-600 flex items-start space-x-1.5">
                  <span className="text-blue-500 font-bold shrink-0 mt-0.5">•</span>
                  <BilingualText text={imp} className="flex-1" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

// Global helper to render progress comparison
const renderProgressComparison = (current: any, previous: Essay | undefined, t: any, lang: string = "en") => {
  const isVi = lang === "vi";
  if (!previous) {
    return (
      <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 text-center">
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          {isVi ? "Tiến độ so với bài đánh giá trước" : "Progress Since Previous Assessment"}
        </p>
        <p className="text-xs text-slate-400 mt-1 italic">
          {isVi
            ? "Đây là bài đánh giá đầu tiên của học sinh. Các báo cáo sau sẽ so sánh tiến độ với bài viết này."
            : "This is the student's first assessment. Future reports will compare progress against this baseline."}
        </p>
      </div>
    );
  }

  const currWordCount = current.metrics?.wordCount || 0;
  const prevWordCount = previous.metrics?.wordCount || 0;
  const wordDiff = currWordCount - prevWordCount;

  const currReadability = current.metrics?.readability || "N/A";
  const prevReadability = previous.metrics?.readability || "N/A";

  return (
    <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
          {isVi ? "Tiến độ so với bài đánh giá trước" : "Progress Since Previous Assessment"}
        </h4>
        <span className="text-[10px] text-slate-400 font-medium">
          {isVi ? `So sánh với bài: ${previous.title || previous.writingTask || "Bài viết trước"}` : `Compared to: ${previous.title || previous.writingTask || "Previous essay"}`}
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-600 bg-slate-100/80">
              <th className="py-2.5 px-3.5">{isVi ? "Chỉ số" : "Metric"}</th>
              <th className="py-2.5 px-3.5">{isVi ? "Bài đánh giá trước" : "Previous Assessment"}</th>
              <th className="py-2.5 px-3.5">{isVi ? "Bài đánh giá này" : "Current Assessment"}</th>
              <th className="py-2.5 px-3.5">{isVi ? "Thay đổi" : "Change"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="py-3 px-3.5 font-semibold text-slate-800">{isVi ? "Số lượng từ" : "Word Count"}</td>
              <td className="py-3 px-3.5 text-slate-600">{prevWordCount} {isVi ? "từ" : "words"}</td>
              <td className="py-3 px-3.5 text-slate-600">{currWordCount} {isVi ? "từ" : "words"}</td>
              <td className="py-3 px-3.5 font-bold">
                {wordDiff > 0 ? (
                  <span className="text-emerald-600">+{wordDiff} {isVi ? "từ" : "words"}</span>
                ) : wordDiff < 0 ? (
                  <span className="text-rose-500">{wordDiff} {isVi ? "từ" : "words"}</span>
                ) : (
                  <span className="text-slate-400">0</span>
                )}
              </td>
            </tr>
            <tr>
              <td className="py-3 px-3.5 font-semibold text-slate-800">{isVi ? "Độ dễ đọc" : "Readability"}</td>
              <td className="py-3 px-3.5 text-slate-600">{prevReadability}</td>
              <td className="py-3 px-3.5 text-slate-600">{currReadability}</td>
              <td className="py-3 px-3.5 font-medium text-slate-600">
                {prevReadability === currReadability ? (
                  <span className="text-slate-400">{isVi ? "Không đổi" : "Unchanged"}</span>
                ) : (
                  <span className="text-indigo-600 font-semibold">{prevReadability} → {currReadability}</span>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

// Fallback generator for historic/saved essays that don't have writingEnhancement stored
const getWritingEnhancementFallback = (currentCefr: string, writingTask: string) => {
  const targetCefr = currentCefr === "C2" ? "C2" : (currentCefr === "C1" ? "C2" : (currentCefr === "B2" ? "C1" : (currentCefr === "B1" ? "B2" : (currentCefr === "A2" ? "B1" : "A2"))));
  return {
    currentCefr,
    targetCefr,
    enhancedSentences: [
      {
        originalSentence: "I like my school because the teachers are friendly.",
        enhancedSentence: "I highly appreciate my school environment as the educators are exceptionally welcoming and supportive.",
        whyBetter: "Sử dụng từ vựng nâng cao hơn và cấu trúc câu tự nhiên, trang trọng hơn. / Uses more sophisticated vocabulary and a more natural, formal sentence structure.",
        learningNote: "Hãy thử thay thế những từ đơn giản như 'like' hay 'friendly' bằng các tính từ và động từ mạnh mẽ hơn như 'appreciate' hoặc 'supportive'. / Try replacing simple words like 'like' or 'friendly' with stronger, more descriptive verbs and adjectives such as 'appreciate' or 'supportive'."
      }
    ],
    howToReachTarget: [
      `Tập trung luyện tập sử dụng các từ vựng học thuật phong phú và chính xác hơn liên quan đến đề tài "${writingTask}". / Focus on using richer and more precise academic vocabulary related to "${writingTask}".`,
      "Kết hợp các ý tưởng đơn lẻ thành các câu phức và câu ghép-phức để tạo độ trôi chảy. / Combine single ideas into complex and compound-complex sentences for better flow.",
      "Sử dụng đa dạng các từ nối chuyển ý như 'Furthermore', 'Consequently', 'In contrast' để cải thiện tính liên kết. / Employ a variety of transition words like 'Furthermore', 'Consequently', 'In contrast' to improve cohesion."
    ]
  };
};

// Global helper to render a complete assessment report
const renderDetailedAssessment = (essay: {
  title?: string;
  writingTask?: string;
  assessmentType?: AssessmentType;
  customRubric?: CustomRubricCriterion[];
  originalText: string;
  analyzedAt?: string;
  metrics: Essay["metrics"];
  feedback: Essay["feedback"];
  suggestions: Essay["suggestions"];
  writingEnhancement?: Essay["writingEnhancement"];
}, previousEssay: Essay | undefined, t: any, lang: string = "en") => {
  const detailedMetrics = extractEssayDetailedMetrics(essay, lang);
  const currentType = detailedMetrics.assessmentType;
  const criteriaList = essay.metrics.criterionAssessments || [];

  return (
    <div className="space-y-6 text-left">
      {/* Title block */}
      {essay.title && (
        <div className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm">{essay.title}</h3>
            {essay.writingTask && (
              <p className="text-xs text-slate-500 mt-1 font-sans">
                <span className="font-bold text-slate-600 uppercase tracking-wide text-[10px]">{t.writingTaskLabel || "Writing Task / Prompt"}:</span> "{essay.writingTask}"
              </p>
            )}
          </div>
          {essay.analyzedAt && (
            <span className="text-[10px] font-bold text-slate-400 bg-slate-50 border border-slate-100 px-2 py-1 rounded select-none">
              Graded: {new Date(essay.analyzedAt).toLocaleDateString()}
            </span>
          )}
        </div>
      )}

      {/* 1. Overall Score & Assessment Type Summary Cards */}
      {(() => {
        if (currentType === "ielts_task2" || currentType === "ielts_task1") {
          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-gradient-to-br from-amber-50 to-orange-50/50 border border-amber-200 rounded-2xl p-5 text-center flex flex-col justify-center items-center shadow-sm">
                <span className="text-[10px] font-extrabold text-amber-900 uppercase tracking-widest block mb-1">
                  Overall IELTS Band Score
                </span>
                <div className="relative inline-flex items-center justify-center">
                  <span className="text-4xl font-black text-amber-600">{detailedMetrics.overallScoreDisplay}</span>
                </div>
                <p className="text-[11px] text-amber-800 font-medium mt-2 font-sans">
                  {lang === "vi" ? "Tính từ 4 tiêu chí chuẩn IELTS" : "Calculated from 4 official IELTS criteria"}
                </p>
              </div>

              <div className="bg-gradient-to-br from-indigo-50 to-blue-50/50 border border-indigo-100 rounded-2xl p-5 text-center flex flex-col justify-center items-center shadow-sm">
                <span className="text-[10px] font-bold text-indigo-800 uppercase tracking-widest block mb-1">
                  {t.estimatedCefrLevel || "Equivalent CEFR Level"}
                </span>
                <span className="text-4xl font-black text-indigo-600 tracking-wide uppercase">
                  {detailedMetrics.overallCefr}
                </span>
                <p className="text-[11px] text-indigo-700 font-medium mt-2 font-sans">
                  {lang === "vi" ? "Trình độ khung tham chiếu Châu Âu tương đương" : "Mapped European Framework CEFR Equivalent"}
                </p>
              </div>
            </div>
          );
        } else if (currentType === "custom_rubric") {
          const max = detailedMetrics.overallScoreMax || 10;
          const pct = max > 0 ? Math.round((detailedMetrics.overallScore / max) * 100) : 0;
          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-gradient-to-br from-indigo-50 to-violet-50/50 border border-indigo-200 rounded-2xl p-5 text-center flex flex-col justify-center items-center shadow-sm">
                <span className="text-[10px] font-extrabold text-indigo-900 uppercase tracking-widest block mb-1">
                  Overall Writing Score
                </span>
                <div className="relative inline-flex items-center justify-center">
                  <span className="text-4xl font-black text-indigo-600">{detailedMetrics.overallScore}</span>
                  <span className="text-sm font-semibold text-indigo-800/60 ml-1">/ {max} pts</span>
                </div>
                <p className="text-[11px] text-indigo-700 font-medium mt-2 font-sans">
                  {lang === "vi" ? "Tổng điểm tích lũy theo các tiêu chí đã định nghĩa" : "Accumulated points from teacher custom criteria"}
                </p>
              </div>

              <div className="bg-gradient-to-br from-emerald-50 to-teal-50/50 border border-emerald-100 rounded-2xl p-5 text-center flex flex-col justify-center items-center shadow-sm">
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-widest block mb-1">
                  {lang === "vi" ? "Tỷ Lệ Đạt Yêu Cầu" : "Percentage Achievement"}
                </span>
                <span className="text-4xl font-black text-emerald-600 tracking-wide">
                  {pct}%
                </span>
                <p className="text-[11px] text-emerald-700 font-medium mt-2 font-sans">
                  {lang === "vi" ? "Tỷ lệ hoàn thành so với điểm số tối đa" : "Target completion ratio relative to maximum points"}
                </p>
              </div>
            </div>
          );
        }

        // Default Paragraph Writing (10-point scale + CEFR)
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-emerald-50 to-teal-50/50 border border-emerald-100 rounded-2xl p-5 text-center flex flex-col justify-center items-center shadow-sm">
              <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-widest block mb-1">
                Overall Writing Score
              </span>
              <div className="relative inline-flex items-center justify-center">
                <span className="text-4xl font-black text-emerald-600">{detailedMetrics.overallScore}</span>
                <span className="text-sm font-semibold text-emerald-800/60 ml-1">/ 10</span>
              </div>
              <p className="text-[11px] text-emerald-700 font-medium mt-2 font-sans">{lang === "vi" ? "Tổng điểm tính từ các tiêu chí thành phần" : "Total calculated score from criteria metrics"}</p>
            </div>

            <div className="bg-gradient-to-br from-indigo-50 to-blue-50/50 border border-indigo-100 rounded-2xl p-5 text-center flex flex-col justify-center items-center shadow-sm">
              <span className="text-[10px] font-bold text-indigo-800 uppercase tracking-widest block mb-1">{t.estimatedCefrLevel || "Estimated CEFR Level"}</span>
              <span className="text-4xl font-black text-indigo-600 tracking-wide uppercase">{detailedMetrics.overallCefr}</span>
              <p className="text-[11px] text-indigo-700 font-medium mt-2 font-sans">{t.cefrDeterminedText || "Automatically determined by writing features"}</p>
            </div>
          </div>
        );
      })()}

      {/* Score Calculation Transparency Panel */}
      <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3 font-sans shadow-2xs">
        <div className="flex items-center space-x-2 pb-2 border-b border-slate-200/80">
          <Calculator className="h-4 w-4 text-emerald-600 shrink-0" />
          <h4 className="font-extrabold text-xs text-slate-700 uppercase tracking-wider">
            {lang === "vi" ? "Minh Bạch Cách Tính Điểm (Score Calculation Breakdown)" : "Score Calculation Breakdown & Transparency"}
          </h4>
        </div>

        {currentType === "ielts_task1" || currentType === "ielts_task2" ? (() => {
          const sum = criteriaList.reduce((acc, c) => acc + (c.score || 0), 0);
          const rawAvg = criteriaList.length > 0 ? (sum / criteriaList.length).toFixed(2) : "6.50";
          return (
            <div className="space-y-2 text-xs text-slate-600">
              <p className="font-medium">
                {lang === "vi" ? "Điểm Overall IELTS Band được tính bằng trung bình cộng 4 tiêu chí chuẩn IELTS (làm tròn theo quy tắc Band Score IELTS: đuôi .25 và .75 làm tròn lên):" : "IELTS Overall Band Score is the exact average of the 4 standard criteria, rounded according to official IELTS band rules (.25 and .75 round up):"}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-3 rounded-xl border border-slate-200/60 font-sans text-[11px]">
                {criteriaList.map((c, i) => (
                  <div key={i} className="flex flex-col">
                    <span className="text-slate-400 text-[10px] font-bold">{c.criterionName}</span>
                    <span className="font-extrabold text-amber-700">Band {c.score}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50/80 p-2.5 rounded-lg border border-amber-200/60 font-semibold text-amber-900">
                <span className="text-[11px]">Công thức: ({criteriaList.map(c => c.score).join(" + ") || "6.5 + 6.5 + 6.5 + 6.5"}) / 4 = {rawAvg}</span>
                <span className="font-black text-amber-800 text-xs">➔ Overall Band: {detailedMetrics.overallScoreDisplay}</span>
              </div>
            </div>
          );
        })() : currentType === "custom_rubric" ? (() => {
          const max = detailedMetrics.overallScoreMax || 10;
          const pct = max > 0 ? Math.round((detailedMetrics.overallScore / max) * 100) : 0;
          return (
            <div className="space-y-2 text-xs text-slate-600">
              <p className="font-medium">
                {lang === "vi" ? "Điểm Tổng Thang Tùy Chỉnh = Tổng điểm đạt được từ tất cả các tiêu chí do giáo viên thiết lập:" : "Custom Rubric Total = Sum of awarded scores from all teacher-defined criteria:"}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white p-3 rounded-xl border border-slate-200/60 text-[11px]">
                {criteriaList.map((c, i) => (
                  <div key={i} className="flex justify-between items-center py-0.5 border-b border-slate-100 last:border-0">
                    <span className="text-slate-600 font-medium">{c.criterionName}:</span>
                    <span className="font-extrabold text-indigo-700">{c.score} / {c.maxScore} pts</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-indigo-50/80 p-2.5 rounded-lg border border-indigo-200/60 font-semibold text-indigo-900">
                <span className="text-[11px]">Tổng điểm tích lũy: {criteriaList.map(c => `${c.score}`).join(" + ") || `${detailedMetrics.overallScore}`}</span>
                <span className="font-black text-indigo-800 text-xs">➔ Overall Score: {detailedMetrics.overallScore} / {max} pts ({pct}%)</span>
              </div>
            </div>
          );
        })() : (() => {
          return (
            <div className="space-y-2 text-xs text-slate-600">
              <p className="font-medium">
                {lang === "vi" ? "Điểm Tổng Viết Đoạn Văn (Thang 10) được tổng hợp trực tiếp từ các tiêu chí thành phần:" : "Overall Paragraph Writing Score (10-point scale) calculated directly from assigned criteria:"}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-3 rounded-xl border border-slate-200/60 text-[11px]">
                {criteriaList.map((c, i) => (
                  <div key={i} className="flex flex-col">
                    <span className="text-slate-400 text-[10px] font-bold">{c.criterionName}</span>
                    <span className="font-extrabold text-emerald-700">{c.score} / {c.maxScore || 10}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-emerald-50/80 p-2.5 rounded-lg border border-emerald-200/60 font-semibold text-emerald-900">
                <span className="text-[11px]">Tổng điểm tiêu chí: {criteriaList.map(c => `${c.score}`).join(" + ") || `${detailedMetrics.overallScore}`}</span>
                <span className="font-black text-emerald-800 text-xs">➔ Overall Writing Score: {detailedMetrics.overallScore} / 10</span>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Progress Comparison */}
      {renderProgressComparison(essay, previousEssay, t, lang)}

      {/* Word count and metrics pillbox */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-center">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">{t.wordCount || "Word Count"}</span>
          <span className="text-base font-extrabold text-slate-700 mt-0.5 block">{essay.metrics.wordCount}</span>
        </div>
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-center">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">{t.readability || "Readability"}</span>
          <span className="text-base font-extrabold text-slate-700 mt-0.5 block">{essay.metrics.readability}</span>
        </div>
      </div>

      {/* Original Text segment */}
      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm space-y-2">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t.essayContentLabel || "Submitted Text / Transcription"}</h4>
        <p className="text-xs text-slate-600 font-sans leading-relaxed whitespace-pre-wrap bg-slate-50 p-3 rounded-lg border border-slate-100 max-h-40 overflow-y-auto">
          {essay.originalText}
        </p>
      </div>

      {/* Task 1 Common Issues Alert Panel if Task 1 */}
      {essay.feedback?.commonTask1Issues && essay.feedback.commonTask1Issues.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl space-y-2">
          <h4 className="font-extrabold text-rose-800 text-xs uppercase tracking-wider flex items-center space-x-1.5">
            <AlertCircle className="h-4 w-4 text-rose-600" />
            <span>{lang === "vi" ? "Kiểm Tra Lỗi Đặc Thù IELTS Task 1 (Task 1 Issues Detected)" : "IELTS Task 1 Specific Issues Identified"}</span>
          </h4>
          <ul className="space-y-1 font-sans">
            {essay.feedback.commonTask1Issues.map((issue, idx) => (
              <li key={idx} className="text-xs text-rose-700 font-medium flex items-start space-x-2">
                <span className="text-rose-500 font-bold">•</span>
                <span>{issue}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Category or Criterion Breakdown */}
      <div className="space-y-4">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
          {essay.metrics.criterionAssessments && essay.metrics.criterionAssessments.length > 0
            ? (lang === "vi" ? "Phân Tích Chi Tiết Theo Tiêu Chí Đánh Giá" : "Detailed Criteria Assessment Breakdown")
            : (t.detailedCefrBreakdown || "Detailed CEFR Criteria Breakdown")}
        </h4>

        {essay.metrics.criterionAssessments && essay.metrics.criterionAssessments.length > 0 ? (
          <div className="grid grid-cols-1 gap-4">
            {essay.metrics.criterionAssessments.map((criterion, idx) =>
              renderCriterionBlock(criterion, idx, t, lang, currentType)
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {renderCategoryBlock(
              t.vocabularyAssessment || "Vocabulary Assessment",
              "amber",
              essay.metrics.vocabularyAssessment,
              essay.metrics.cefrScores?.vocabulary,
              essay.metrics.vocabularyScore,
              t
            )}
            {renderCategoryBlock(
              t.grammarAssessment || "Grammar Assessment",
              "indigo",
              essay.metrics.grammarAssessment,
              essay.metrics.cefrScores?.grammar,
              essay.metrics.vocabularyScore ? Math.max(1, essay.metrics.vocabularyScore - 1) : 6,
              t
            )}
            {renderCategoryBlock(
              t.coherenceAssessment || "Coherence & Cohesion Assessment",
              "sky",
              essay.metrics.coherenceAssessment,
              essay.metrics.cefrScores?.cohesionCoherence,
              7,
              t
            )}
            {renderCategoryBlock(
              t.taskAchievementAssessment || "Task Achievement Assessment",
              "emerald",
              essay.metrics.taskAchievementAssessment,
              essay.metrics.cefrScores?.taskAchievement,
              8,
              t
            )}
          </div>
        )}
      </div>

      {/* 6. Grammar Error Analysis & Suggested Corrections */}
      <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-4">
        <h4 className="font-bold text-slate-800 text-sm tracking-tight">
          {t.grammarErrorAnalysisTitle || "Grammar Error Analysis & Suggested Corrections"} ({essay.suggestions.length})
        </h4>
        {essay.suggestions.length > 0 ? (
          <div className="space-y-4">
            {essay.suggestions.map((sug, idx) => {
              let badgeColor = "bg-rose-50 text-rose-700 border-rose-100";
              const lowerType = (sug.type || "").toLowerCase();
              if (lowerType.includes("tense") || lowerType.includes("verb") || lowerType.includes("agree")) {
                badgeColor = "bg-rose-50 text-rose-700 border-rose-150";
              } else if (lowerType.includes("spell") || lowerType.includes("word") || lowerType.includes("vocab")) {
                badgeColor = "bg-amber-50 text-amber-700 border-amber-150";
              } else if (lowerType.includes("prep") || lowerType.includes("article") || lowerType.includes("pronoun")) {
                badgeColor = "bg-indigo-50 text-indigo-700 border-indigo-150";
              } else if (lowerType.includes("punct") || lowerType.includes("capital")) {
                badgeColor = "bg-slate-50 text-slate-700 border-slate-200";
              } else if (lowerType.includes("structure") || lowerType.includes("sentence")) {
                badgeColor = "bg-violet-50 text-violet-700 border-violet-150";
              }

              // Highlight error word in sentence if marked with *word* or [word]
              const renderHighlightedSentence = (sentence: string | undefined, defaultWord: string) => {
                const s = sentence || `... [${defaultWord}] ...`;
                const parts = s.split(/(\*[^*]+\*|\[[^\]]+\])/g);
                return parts.map((part, i) => {
                  if ((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('[') && part.endsWith(']'))) {
                    const word = part.slice(1, -1);
                    return (
                      <span key={i} className="bg-rose-100/80 text-rose-800 font-extrabold px-1.5 py-0.5 rounded border border-rose-200/60 mx-1 line-through decoration-rose-900/60 decoration-2">
                        {word}
                      </span>
                    );
                  }
                  return <span key={i} className="text-slate-700 font-medium">{part}</span>;
                });
              };

              return (
                <div key={idx} className="bg-slate-50/40 border border-slate-200/60 rounded-xl p-4 md:p-5 space-y-4 hover:border-slate-300 hover:shadow-sm transition-all relative overflow-hidden">
                  {/* Card top banner */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100/80">
                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        #{idx + 1}
                      </span>
                      <span className={`inline-block border text-[10px] font-extrabold px-2.5 py-0.5 rounded-full capitalize tracking-wide ${badgeColor}`}>
                        {sug.type || "Grammar"}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 font-mono">
                      F-WRITE COACH
                    </span>
                  </div>

                  {/* 1. Original Sentence with highlight */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
                      {t.originalSentenceLabel || "Original Sentence with Error"}
                    </span>
                    <p className="text-xs font-sans leading-relaxed bg-white border border-slate-100 p-3 rounded-lg shadow-inner-sm">
                      "{renderHighlightedSentence(sug.originalSentence, sug.original)}"
                    </p>
                  </div>

                  {/* 2. Side-by-side Incorrect / Correct block */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-rose-50/20 border border-rose-100/60 rounded-lg p-3 space-y-1">
                      <span className="text-[9px] font-extrabold text-rose-800 uppercase tracking-wider block">
                        {t.incorrectPartLabel || "Incorrect Part"}
                      </span>
                      <p className="text-sm font-extrabold text-rose-600 font-mono bg-white px-2 py-1 rounded border border-rose-100/30 inline-block">
                        "{sug.incorrectPart || sug.original}"
                      </p>
                    </div>

                    <div className="bg-emerald-50/20 border border-emerald-100/60 rounded-lg p-3 space-y-1">
                      <span className="text-[9px] font-extrabold text-emerald-800 uppercase tracking-wider block">
                        {t.correctionLabel || "Suggested Correction"}
                      </span>
                      <p className="text-sm font-extrabold text-emerald-600 font-mono bg-white px-2 py-1 rounded border border-emerald-100/30 inline-block">
                        "{sug.corrected}"
                      </p>
                    </div>
                  </div>

                  {/* 3. Explanation section */}
                  <div className="space-y-1 bg-white/70 p-3 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
                      {t.explanationLabel || "Grammatical Rule & Explanation"}
                    </span>
                    <BilingualText text={sug.explanation} viClassName="text-xs text-slate-600 font-sans" />
                  </div>

                  {/* 4. Pedagogical Learning Tip */}
                  {(sug.learningTip || sug.explanation) && (
                    <div className="bg-amber-50/30 border border-amber-150/60 rounded-xl p-3.5 space-y-2 flex items-start space-x-3">
                      <div className="bg-amber-100 p-1.5 rounded-lg text-amber-800 mt-0.5 shadow-sm">
                        <Sparkles className="h-3.5 w-3.5" />
                      </div>
                      <div className="space-y-0.5 flex-1">
                        <span className="text-[10px] font-black text-amber-800 uppercase tracking-wide block">
                          {t.learningTipLabel || "Pedagogical Learning Tip"}
                        </span>
                        <BilingualText
                          text={sug.learningTip || "Luyện tập viết cẩn thận và soát lại bài viết kỹ lưỡng để tránh lỗi tương tự. / Practice structured writing and double-check your work to avoid similar slips."}
                          viClassName="text-xs text-amber-900 font-sans font-medium"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">{t.noErrorsFound || "No grammar or spelling slips found! Flawless writing."}</p>
        )}
      </div>

      {/* 7. Overall Feedback & Recommendations */}
      <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-4">
        <div className="pb-3 border-b border-slate-100/50">
          <h4 className="font-bold text-slate-800 text-sm">{t.supportiveFeedbackTitle || "Supportive Classroom Feedback & Recommendations"}</h4>
        </div>

        <div className="space-y-4">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">{t.overallEducatorAdvice || "Overall Educator Advice"}</span>
            <div className="bg-slate-50 p-4 rounded-xl">
              <BilingualText text={essay.feedback.overall} viClassName="text-xs text-slate-700 font-sans leading-relaxed" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <h5 className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider mb-2">{t.keyAccomplishments || "Key Accomplishments"}</h5>
              <ul className="space-y-1.5 font-sans">
                {essay.feedback.strengths.map((str, idx) => (
                  <li key={idx} className="text-xs text-slate-600 flex items-start space-x-2">
                    <span className="text-emerald-500 font-bold shrink-0 mt-0.5">✓</span>
                    <BilingualText text={str} className="flex-1" />
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h5 className="text-[10px] font-bold text-blue-800 uppercase tracking-wider mb-2">{t.recommendationsPractice || "Recommendations for Practice"}</h5>
              <ul className="space-y-1.5 font-sans">
                {essay.feedback.improvements.map((imp, idx) => (
                  <li key={idx} className="text-xs text-slate-600 flex items-start space-x-2">
                    <span className="text-blue-500 font-bold shrink-0 mt-0.5">•</span>
                    <BilingualText text={imp} className="flex-1" />
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* New detailed "How to Improve This Writing" suggestions block */}
          {essay.feedback.howToImprove && essay.feedback.howToImprove.length > 0 && (
            <div className="bg-gradient-to-br from-amber-50/50 to-orange-50/30 p-5 rounded-xl border border-amber-100 shadow-sm space-y-3 mt-4">
              <h4 className="font-bold text-amber-800 text-xs uppercase tracking-wider flex items-center space-x-2">
                <Sparkles className="h-4 w-4 text-amber-600" />
                <span>{t.howToImproveHeading || "How to Improve This Writing"}</span>
              </h4>
              <ul className="space-y-2 font-sans">
                {essay.feedback.howToImprove.map((item, idx) => (
                  <li key={idx} className="text-xs text-slate-700 flex items-start space-x-2">
                    <span className="text-amber-500 font-extrabold shrink-0 mt-0.5">•</span>
                    <BilingualText text={item} className="flex-1" />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* 8. Writing Enhancement Suggestions */}
      {(() => {
        const enhancement = essay.writingEnhancement || getWritingEnhancementFallback(detailedMetrics.overallCefr, essay.writingTask || "Writing Practice");
        const isVi = lang === "vi";
        return (
          <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-5">
            <div className="pb-3 border-b border-slate-100/80 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="flex items-start space-x-2.5">
                <div className="bg-indigo-50 p-2 rounded-xl border border-indigo-100/30 shrink-0 mt-0.5">
                  <Award className="h-5 w-5 text-indigo-600" />
                </div>
                <div>
                  <h4 className="font-extrabold text-slate-800 text-sm">
                    {isVi ? "Gợi ý nâng cấp bài viết lên trình độ cao hơn" : "Writing Enhancement Suggestions"}
                  </h4>
                  <p className="text-[10px] text-slate-400 mt-0.5 font-sans">
                    {isVi ? "Bí quyết và bài tập nâng cấp từ vựng, cấu trúc câu để phát triển diễn đạt." : "Coaching insights to elevate phrasing, vocabulary, and syntactic complexity."}
                  </p>
                </div>
              </div>

              {/* CEFR level progression badge */}
              <div className="flex items-center space-x-2.5 bg-indigo-50/40 border border-indigo-100/20 px-3 py-1.5 rounded-xl shrink-0">
                <div className="flex flex-col items-center">
                  <span className="text-[8px] uppercase font-bold text-slate-400 leading-none mb-0.5">{isVi ? "Hiện tại" : "Current"}</span>
                  <span className="text-xs font-black text-slate-600 leading-none">{enhancement.currentCefr}</span>
                </div>
                <span className="text-indigo-400 font-extrabold text-xs font-sans">➔</span>
                <div className="flex flex-col items-center">
                  <span className="text-[8px] uppercase font-bold text-indigo-500 leading-none mb-0.5">{isVi ? "Mục tiêu" : "Target"}</span>
                  <span className="text-xs font-black text-indigo-600 leading-none">{enhancement.targetCefr}</span>
                </div>
              </div>
            </div>

            {/* List of upgraded sentences */}
            <div className="space-y-4">
              {enhancement.enhancedSentences.map((item, idx) => (
                <div key={idx} className="group border border-slate-100 hover:border-indigo-100/60 rounded-xl p-4 transition-all duration-200 bg-slate-50/10 hover:bg-white hover:shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold px-2 py-0.5 bg-slate-100 text-slate-500 rounded uppercase font-sans">
                      {isVi ? `Gợi ý nâng cấp ${idx + 1}` : `Enhancement suggestion ${idx + 1}`}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Original sentence card */}
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">{isVi ? "Câu gốc của học sinh" : "Original Sentence"}</span>
                      <div className="bg-slate-50/55 p-3 rounded-lg border border-slate-100 text-xs text-slate-600 font-sans italic relative">
                        "{item.originalSentence}"
                      </div>
                    </div>

                    {/* Enhanced sentence card */}
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold text-indigo-500 uppercase tracking-wider block flex items-center">
                        <Sparkles className="h-3 w-3 text-indigo-500 mr-1 animate-pulse" />
                        {isVi ? `Phiên bản nâng cấp ${enhancement.targetCefr}` : `Enhanced ${enhancement.targetCefr} Version`}
                      </span>
                      <div className="bg-indigo-50/10 p-3 rounded-lg border border-indigo-100/30 text-xs font-bold text-indigo-950 font-sans">
                        "{item.enhancedSentence}"
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {/* Why it is better */}
                    <div className="bg-white border border-slate-100 rounded-lg p-3 space-y-1 font-sans">
                      <span className="text-[9px] font-bold text-indigo-600 uppercase tracking-wider block">
                        {isVi ? "Vì sao hiệu quả hơn?" : "Why It Is Better"}
                      </span>
                      <BilingualText text={item.whyBetter} viClassName="text-xs text-slate-600" />
                    </div>

                    {/* Educational note */}
                    <div className="bg-emerald-50/10 border border-emerald-100/10 rounded-lg p-3 space-y-1 font-sans">
                      <span className="text-[9px] font-bold text-emerald-600 uppercase tracking-wider block flex items-center">
                        <BookOpen className="h-3 w-3 mr-1 text-emerald-500" />
                        {isVi ? "Bài học rút ra" : "Educational Note"}
                      </span>
                      <BilingualText text={item.learningNote} viClassName="text-xs text-emerald-800" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* How to Reach Target summary card */}
            <div className="bg-gradient-to-br from-indigo-50/30 to-purple-50/15 p-5 rounded-xl border border-indigo-100/30 space-y-3">
              <h4 className="font-bold text-indigo-900 text-xs uppercase tracking-wider flex items-center space-x-2">
                <Award className="h-4 w-4 text-indigo-600" />
                <span>
                  {isVi ? `Bí quyết đạt trình độ CEFR tiếp theo (${enhancement.targetCefr})` : `How to Reach the Next CEFR Level (${enhancement.targetCefr})`}
                </span>
              </h4>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 font-sans">
                {enhancement.howToReachTarget.map((rec, idx) => (
                  <li key={idx} className="text-xs text-slate-700 bg-white/60 p-3 rounded-lg border border-indigo-100/10 flex items-start space-x-2 shadow-xs">
                    <span className="text-indigo-600 font-bold shrink-0 mt-0.5">★</span>
                    <BilingualText text={rec} className="flex-1" />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

let pdfjsPromise: Promise<any> | null = null;

function loadPdfJS(): Promise<any> {
  if (pdfjsPromise) return pdfjsPromise;

  pdfjsPromise = new Promise((resolve, reject) => {
    if ((window as any).pdfjsLib) {
      resolve((window as any).pdfjsLib);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    script.onload = () => {
      const pdfjsLib = (window as any).pdfjsLib;
      pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      resolve(pdfjsLib);
    };
    script.onerror = (err) => {
      pdfjsPromise = null;
      reject(new Error("Failed to load PDF processing engine. Please check your internet connection."));
    };
    document.head.appendChild(script);
  });

  return pdfjsPromise;
}

async function convertPdfToImages(file: File): Promise<string[]> {
  const pdfjsLib = await loadPdfJS();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const numPages = pdf.numPages;
  const images: string[] = [];

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) continue;

    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({
      canvasContext: context,
      viewport: viewport,
    }).promise;

    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    images.push(dataUrl);
  }

  return images;
}

function rotateImage(dataUrl: string, rotation: number): Promise<string> {
  return new Promise((resolve) => {
    if (rotation === 0) {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      
      const angle = (rotation * Math.PI) / 180;
      const is90or270 = rotation === 90 || rotation === 270;
      
      canvas.width = is90or270 ? img.height : img.width;
      canvas.height = is90or270 ? img.width : img.height;
      
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(angle);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      
      resolve(canvas.toDataURL("image/jpeg", 0.9));
    };
    img.onerror = () => {
      resolve(dataUrl);
    };
    img.src = dataUrl;
  });
}

export default function StudentProfileView({
  student,
  essays,
  onBack,
  onAnalyzeEssay,
  onOcrEssay,
  onSaveEssay,
  onDeleteEssay,
  onUpdateEssay,
  onScheduleMeeting,
  onUpdateStudent,
  onDeleteStudent,
  lang = "en",
  theme = "green",
  showToast,
  user,
}: StudentProfileViewProps) {
  const t = translations[lang];

  // Map theme name to dynamic styles
  const themeColors = {
    green: {
      primary: "emerald",
      bgBtn: "bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500",
      text: "text-emerald-700",
      bgPill: "bg-emerald-100 text-emerald-800",
      activeText: "text-emerald-700",
      loaderBorder: "border-emerald-600"
    },
    purple: {
      primary: "violet",
      bgBtn: "bg-violet-600 hover:bg-violet-700 focus:ring-violet-500",
      text: "text-violet-700",
      bgPill: "bg-violet-100 text-violet-800",
      activeText: "text-violet-700",
      loaderBorder: "border-violet-600"
    },
    orange: {
      primary: "orange",
      bgBtn: "bg-orange-600 hover:bg-orange-700 focus:ring-orange-500",
      text: "text-orange-700",
      bgPill: "bg-orange-100 text-orange-800",
      activeText: "text-orange-700",
      loaderBorder: "border-orange-600"
    },
    blue: {
      primary: "blue",
      bgBtn: "bg-blue-600 hover:bg-blue-700 focus:ring-blue-500",
      text: "text-blue-700",
      bgPill: "bg-blue-100 text-blue-800",
      activeText: "text-blue-700",
      loaderBorder: "border-blue-600"
    }
  }[theme];

  const [activeTab, setActiveTab] = useState<"grade" | "history" | "report">("grade");

  // Split pane resizable columns state
  const [leftPanelWidthPercent, setLeftPanelWidthPercent] = useState<number>(35);
  const [isDraggingLeftPanel, setIsDraggingLeftPanel] = useState<boolean>(false);
  const [isLgScreen, setIsLgScreen] = useState<boolean>(() => typeof window !== "undefined" && window.innerWidth >= 1024);
  const resizableContainerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleResize = () => {
      setIsLgScreen(window.innerWidth >= 1024);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!isDraggingLeftPanel) return;

    const handleMove = (e: MouseEvent | TouchEvent) => {
      if (!resizableContainerRef.current) return;
      const rect = resizableContainerRef.current.getBoundingClientRect();
      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
      const offset = clientX - rect.left;
      const newPercent = (offset / rect.width) * 100;
      // Clamp between 20% and 70% width for left panel
      const clamped = Math.max(20, Math.min(70, newPercent));
      setLeftPanelWidthPercent(clamped);
    };

    const handleEnd = () => {
      setIsDraggingLeftPanel(false);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleEnd);
    window.addEventListener("touchmove", handleMove);
    window.addEventListener("touchend", handleEnd);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleEnd);
      window.removeEventListener("touchmove", handleMove);
      window.removeEventListener("touchend", handleEnd);
    };
  }, [isDraggingLeftPanel]);

  // Google Drive Integration States
  const [firebaseUser, setFirebaseUser] = useState<any>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [isUploadingToDrive, setIsUploadingToDrive] = useState<string | null>(null);
  const [driveUploadSuccess, setDriveUploadSuccess] = useState<{ fileName: string; viewLink: string } | null>(null);
  const [showDriveTroubleshootingModal, setShowDriveTroubleshootingModal] = useState(false);
  const [driveTroubleshootingError, setDriveTroubleshootingError] = useState("");

  // Chart Rubric Mode and Filtering States
  const [chartRubricMode, setChartRubricMode] = useState<"ielts_task2" | "custom_rubric">("ielts_task2");
  const [showIeltsOverall, setShowIeltsOverall] = useState(true);
  const [showIeltsTR, setShowIeltsTR] = useState(true);
  const [showIeltsCC, setShowIeltsCC] = useState(true);
  const [showIeltsLR, setShowIeltsLR] = useState(true);
  const [showIeltsGRA, setShowIeltsGRA] = useState(true);

  const [showCustomTotal, setShowCustomTotal] = useState(true);
  const [customCriteriaFilters, setCustomCriteriaFilters] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setFirebaseUser(user);
        setGoogleAccessToken(token);
      },
      () => {
        setFirebaseUser(null);
        setGoogleAccessToken(null);
      }
    );
    return () => {
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, []);

  const ensureGoogleAuth = async (forceNewPopup = false): Promise<string | null> => {
    if (!forceNewPopup && googleAccessToken && googleAccessToken !== "google_authenticated") {
      return googleAccessToken;
    }
    if (!forceNewPopup && user?.googleDriveConnected && user?.googleDriveAccessToken && user.googleDriveAccessToken !== "google_authenticated") {
      setGoogleAccessToken(user.googleDriveAccessToken);
      return user.googleDriveAccessToken;
    }
    
    try {
      const result = await connectGoogleDrive();
      if (result && result.accessToken) {
        setGoogleAccessToken(result.accessToken);

        // Link Google Drive account to current F-WRITE account on server
        const fwToken = localStorage.getItem("fwrite_token") || localStorage.getItem("teacher_token") || "";
        if (fwToken) {
          try {
            await fetch("/api/auth/me/google-drive", {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${fwToken}`
              },
              body: JSON.stringify({
                googleDriveEmail: result.email,
                googleDriveAccessToken: result.accessToken
              })
            });
          } catch (linkErr) {
            console.error("Failed to persist Google Drive connection to server:", linkErr);
          }
        }

        return result.accessToken;
      }
    } catch (error: any) {
      const errCode = error?.code || "";
      const errMsg = error instanceof Error ? error.message : String(error);
      setDriveTroubleshootingError(errMsg);
      
      let message = "";
      if (
        errCode === "auth/popup-closed-by-user" ||
        errCode === "auth/cancelled-popup-request" ||
        errMsg.includes("popup-closed-by-user") ||
        errMsg.includes("cancelled-popup-request")
      ) {
        console.warn("Google Drive sign-in popup was closed by user.");
        message = lang === "vi"
          ? "Cửa sổ kết nối Google Drive đã bị đóng. Vui lòng kết nối Google Drive để lưu báo cáo!"
          : "The Google Drive popup was closed. Please connect Google Drive to save this report!";
      } else {
        console.error("Google Drive Auth failed:", error);
        setShowDriveTroubleshootingModal(true);
        message = lang === "vi" 
          ? "Kết nối Google Drive bị chặn. Vui lòng kiểm tra hướng dẫn xử lý lỗi Access Blocked."
          : "Google Drive connection was blocked. Please review the Access Blocked troubleshooting guide.";
      }

      if (showToast) {
        showToast(message, "alert");
      } else {
        alert(message);
      }
    }
    return null;
  };

  const handleTogglePortfolio = async (essay: Essay) => {
    try {
      const token = localStorage.getItem("fwrite_token") || "";
      const updatedValue = !essay.isPortfolio;
      const res = await fetch(`/api/essays/${essay.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ isPortfolio: updatedValue })
      });
      if (res.ok) {
        const updatedEssay = await res.json();
        if (onUpdateEssay) {
          onUpdateEssay(updatedEssay);
        }
        if (selectedHistoryEssay?.id === essay.id) {
          setSelectedHistoryEssay(updatedEssay);
        }
        if (showToast) {
          showToast(
            lang === "vi"
              ? (updatedValue ? "Đã thêm bài viết vào Học bạ Portfolio!" : "Đã xóa bài viết khỏi Học bạ Portfolio!")
              : (updatedValue ? "Added essay to Student Portfolio!" : "Removed essay from Student Portfolio!"),
            "success"
          );
        }
      }
    } catch (error) {
      console.error("Failed to toggle portfolio status:", error);
    }
  };

  const handleMarkAsExported = async (essay: Essay) => {
    if (essay.isExportedToPdf) return;
    try {
      const token = localStorage.getItem("fwrite_token") || "";
      const res = await fetch(`/api/essays/${essay.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ isExportedToPdf: true })
      });
      if (res.ok) {
        const updatedEssay = await res.json();
        if (onUpdateEssay) {
          onUpdateEssay(updatedEssay);
        }
        if (selectedHistoryEssay?.id === essay.id) {
          setSelectedHistoryEssay(updatedEssay);
        }
      }
    } catch (error) {
      console.error("Failed to mark essay as exported:", error);
    }
  };

  const handleUploadToDrive = async (essay: Essay, isLatestReport = false) => {
    let tokenToUse = await ensureGoogleAuth();
    if (!tokenToUse) return;

    const identifier = isLatestReport ? "report" : essay.id;
    setIsUploadingToDrive(identifier);
    setDriveUploadSuccess(null);

    try {
      // 1. Generate PDF
      const doc = await exportAssessmentToPDF(student, essay, lang, essays);
      
      // 2. Get as Blob
      const pdfBlob = doc.output("blob");
      
      // 3. File name
      const sanitizedStudentName = student.name.replace(/[^a-zA-Z0-9]/g, "_");
      const fileName = isLatestReport
        ? `F-Write_Academic_Report_${sanitizedStudentName}_${new Date().toLocaleDateString().replace(/\//g, "-")}.pdf`
        : `F-Write_Assessment_${sanitizedStudentName}_${essay.id.slice(-6)}.pdf`;

      // 4. Ensure we have a valid token with Drive scope
      if (tokenToUse === "google_authenticated") {
        tokenToUse = (await ensureGoogleAuth(true)) || "";
        if (!tokenToUse || tokenToUse === "google_authenticated") {
          if (showToast) {
            showToast(
              lang === "vi"
                ? `Vui lòng cho phép quyền truy cập Google Drive để tải báo cáo lên Google Drive.`
                : `Please grant Google Drive permission to upload reports to Google Drive.`,
              "alert"
            );
          }
          return;
        }
      }

      // 5. Upload with auto folder hierarchy (F-WRITE / Academic Year / Class / Student)
      let result;
      try {
        result = await uploadPdfToDrive(
          tokenToUse,
          pdfBlob,
          fileName,
          student.studentClass,
          student.name,
          student.academicYear || "",
          lang
        );
      } catch (uploadErr: any) {
        // If expired or missing scope, re-prompt once for drive scope authorization
        const errStr = String(uploadErr);
        if (
          errStr.includes("DRIVE_AUTH_EXPIRED") ||
          errStr.includes("401") ||
          errStr.includes("403") ||
          errStr.includes("SCOPE_INSUFFICIENT")
        ) {
          console.warn("Drive token expired or restricted. Requesting fresh Google Drive OAuth token...");
          const freshToken = await ensureGoogleAuth(true);
          if (freshToken && freshToken !== "google_authenticated") {
            result = await uploadPdfToDrive(
              freshToken,
              pdfBlob,
              fileName,
              student.studentClass,
              student.name,
              student.academicYear || "",
              lang
            );
          } else {
            throw uploadErr;
          }
        } else {
          throw uploadErr;
        }
      }
      
      setDriveUploadSuccess({
        fileName,
        viewLink: result.webViewLink,
      });

      if (showToast) {
        showToast(
          lang === "vi"
            ? `Đã tự động tạo thư mục và tải báo cáo "${fileName}" lên Google Drive thành công!`
            : `Created folder structure and uploaded "${fileName}" to Google Drive!`,
          "success"
        );
      }

      // Update Drive status on server
      try {
        const token = localStorage.getItem("fwrite_token") || "";
        const patchRes = await fetch(`/api/essays/${essay.id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({ isUploadedToDrive: true })
        });
        if (patchRes.ok) {
          const updatedEssay = await patchRes.json();
          if (onUpdateEssay) {
            onUpdateEssay(updatedEssay);
          }
          if (selectedHistoryEssay?.id === essay.id) {
            setSelectedHistoryEssay(updatedEssay);
          }
        }
      } catch (patchErr) {
        console.error("Failed to mark essay as uploaded to Google Drive:", patchErr);
      }
    } catch (error: any) {
      const errMsg = error?.message || String(error);
      console.warn("Failed to upload to Google Drive:", error);
      setDriveTroubleshootingError(errMsg);
      setShowDriveTroubleshootingModal(true);

      if (showToast) {
        showToast(
          lang === "vi"
            ? `Không thể tải lên Google Drive: ${errMsg}`
            : `Could not upload to Google Drive: ${errMsg}`,
          "alert"
        );
      }
    } finally {
      setIsUploadingToDrive(null);
    }
  };

  // Student info edit modal states
  const [showEditModal, setShowEditModal] = useState(false);
  const [studentCode, setStudentCode] = useState(student.studentCode || "");
  const [studentName, setStudentName] = useState(student.name);
  const [studentGrade, setStudentGrade] = useState(student.grade);
  const [studentNotes, setStudentNotes] = useState(student.notes || "");
  const [studentClass, setStudentClass] = useState(student.studentClass || "");
  const [studentEmail, setStudentEmail] = useState(student.studentEmail || "");
  const [parentEmail, setParentEmail] = useState(student.parentEmail || "");
  const [editValidationError, setEditValidationError] = useState("");

  useEffect(() => {
    setStudentCode(student.studentCode || "");
    setStudentName(student.name);
    setStudentGrade(student.grade);
    setStudentNotes(student.notes || "");
    setStudentClass(student.studentClass || "");
    setStudentEmail(student.studentEmail || "");
    setParentEmail(student.parentEmail || "");

    if (student.studentClass) {
      const parsed = parseGradeFromClass(student.studentClass);
      if (parsed.isValid && parsed.gradeLabel) {
        setStudentGrade(parsed.gradeLabel);
      }
    }
  }, [student]);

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

  const handleDeleteStudentPrompt = () => {
    if (!onDeleteStudent) return;
    setShowDeleteStudentConfirmModal(true);
  };

  const handleUpdateStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName || !studentGrade) return;

    const cleanCode = studentCode.trim();
    if (!cleanCode) {
      setEditValidationError(
        lang === "vi"
          ? "Mã số học sinh (Student ID) là bắt buộc."
          : "Student ID is required."
      );
      return;
    }

    // Validate class format and derive grade automatically
    let activeGrade = studentGrade;
    if (studentClass.trim()) {
      const gradeCheck = parseGradeFromClass(studentClass);
      if (!gradeCheck.isValid) {
        setEditValidationError(
          lang === "vi" ? gradeCheck.errorMessageVi! : gradeCheck.errorMessageEn!
        );
        return;
      }
      if (gradeCheck.gradeLabel) {
        activeGrade = gradeCheck.gradeLabel;
        setStudentGrade(gradeCheck.gradeLabel);
      }
    }

    const isPrimary = isPrimarySchool(activeGrade);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (isPrimary) {
      if (!parentEmail.trim()) {
        setEditValidationError(
          lang === "vi"
            ? "Email của Phụ huynh là bắt buộc đối với học sinh Tiểu học."
            : "Parent Email is required for Primary School students."
        );
        return;
      }
    } else {
      if (!studentEmail.trim()) {
        setEditValidationError(
          lang === "vi"
            ? "Email của Học sinh là bắt buộc đối với cấp THCS trở lên."
            : "Student Email is required for Secondary, High School, and above."
        );
        return;
      }
    }

    if (parentEmail.trim() && !emailRegex.test(parentEmail.trim())) {
      setEditValidationError(
        lang === "vi"
          ? "Địa chỉ Email của Phụ huynh không đúng định dạng."
          : "Parent Email is invalid."
      );
      return;
    }

    if (studentEmail.trim() && !emailRegex.test(studentEmail.trim())) {
      setEditValidationError(
        lang === "vi"
          ? "Địa chỉ Email của Học sinh không đúng định dạng."
          : "Student Email is invalid."
      );
      return;
    }

    setEditValidationError("");
    try {
      if (onUpdateStudent) {
        await onUpdateStudent(
          student.id,
          studentName,
          activeGrade,
          studentNotes,
          studentClass,
          studentEmail,
          parentEmail,
          student.classId,
          cleanCode
        );
        setShowEditModal(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Report email states
  const [isSendingReport, setIsSendingReport] = useState(false);
  const [reportSuccessMessage, setReportSuccessMessage] = useState("");
  const [reportErrorMessage, setReportErrorMessage] = useState("");

  const handleSendReport = async () => {
    setReportSuccessMessage("");
    setReportErrorMessage("");

    if (essays.length === 0) {
      setReportErrorMessage(
        lang === "vi"
          ? "Học sinh chưa có bài viết nào được chấm điểm. Vui lòng chấm điểm ít nhất một bài viết để gửi báo cáo."
          : "This student does not have any graded essays. Please grade at least one essay before sending a report."
      );
      return;
    }

    const isPrimary = isPrimarySchool(student.grade);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (isPrimary) {
      if (!student.parentEmail || !student.parentEmail.trim()) {
        setReportErrorMessage(
          lang === "vi"
            ? "Email Phụ huynh bị thiếu. Vui lòng cập nhật hồ sơ học sinh trước khi gửi báo cáo."
            : "Parent Email is missing. Please edit the student profile to add their email before sending the report."
        );
        return;
      }
      if (!emailRegex.test(student.parentEmail.trim())) {
        setReportErrorMessage(
          lang === "vi"
            ? "Email Phụ huynh không hợp lệ. Vui lòng cập nhật hồ sơ học sinh."
            : "Parent Email is invalid. Please edit the student profile to correct it."
        );
        return;
      }
    } else {
      if (!student.studentEmail || !student.studentEmail.trim()) {
        setReportErrorMessage(
          lang === "vi"
            ? "Email Học sinh bị thiếu. Vui lòng cập nhật hồ sơ học sinh trước khi gửi báo cáo."
            : "Student Email is missing. Please edit the student profile to add their email before sending the report."
        );
        return;
      }
      if (!emailRegex.test(student.studentEmail.trim())) {
        setReportErrorMessage(
          lang === "vi"
            ? "Email Học sinh không hợp lệ. Vui lòng cập nhật hồ sơ học sinh."
            : "Student Email is invalid. Please edit the student profile to correct it."
        );
        return;
      }
    }

    setIsSendingReport(true);
    try {
      const latestEssay = essays[essays.length - 1];
      const pdfDoc = await exportAssessmentToPDF(student, latestEssay, lang);
      const pdfBase64 = pdfDoc.output("datauristring").split(",")[1];

      const token = localStorage.getItem("fwrite_token") || "";
      const response = await fetch("/api/send-report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          studentId: student.id,
          essayId: latestEssay.id,
          pdfBase64
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to send email on server.");
      }

      if (onUpdateEssay) {
        onUpdateEssay({ ...latestEssay, isEmailed: true });
      }
      if (selectedHistoryEssay?.id === latestEssay.id) {
        setSelectedHistoryEssay({ ...latestEssay, isEmailed: true });
      }

      setReportSuccessMessage(result.message || "Báo cáo đã gửi thành công.");
    } catch (err: any) {
      console.error(err);
      setReportErrorMessage(
        lang === "vi"
          ? `Gửi báo cáo thất bại: ${err.message || "Lỗi không xác định"}`
          : `Sending report failed: ${err.message || "Unknown error occurred"}`
      );
    } finally {
      setIsSendingReport(false);
    }
  };
  
  // Grade Tab States
  const [essayTitle, setEssayTitle] = useState("");
  const [writingTask, setWritingTask] = useState("");
  const [assessmentType, setAssessmentType] = useState<AssessmentType>("ielts_task2");
  const [customRubric, setCustomRubric] = useState<CustomRubricCriterion[]>(
    PRESET_RUBRIC_TEMPLATES[0].criteria
  );

  const handleAddCriterion = () => {
    const newId = `c_${Date.now()}`;
    setCustomRubric(prev => [...prev, { id: newId, name: `New Criterion ${prev.length + 1}`, maxScore: 2 }]);
  };

  const handleUpdateCriterion = (id: string, field: "name" | "maxScore", value: any) => {
    setCustomRubric(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const handleRemoveCriterion = (id: string) => {
    if (customRubric.length <= 1) return;
    setCustomRubric(prev => prev.filter(c => c.id !== id));
  };

  const [essayText, setEssayText] = useState("");
  const [uploadedImage, setUploadedImage] = useState<{ data: string; mimeType: string } | null>(null);
  const [uploadedPages, setUploadedPages] = useState<UploadPage[]>([]);
  const [zoomedPage, setZoomedPage] = useState<UploadPage | null>(null);
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<{
    metrics: Essay["metrics"];
    feedback: Essay["feedback"];
    suggestions: Essay["suggestions"];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [validationModal, setValidationModal] = useState<{
    isOpen: boolean;
    title?: string;
    message?: string;
    missingFields?: string[];
  }>({ isOpen: false });

  // History Detail & Deletion States
  const [selectedHistoryEssay, setSelectedHistoryEssay] = useState<Essay | null>(null);
  const [essayToDelete, setEssayToDelete] = useState<Essay | null>(null);
  const [isDeletingEssay, setIsDeletingEssay] = useState(false);
  const [showDeleteStudentConfirmModal, setShowDeleteStudentConfirmModal] = useState(false);
  const [isDeletingStudent, setIsDeletingStudent] = useState(false);

  const handleDeleteConfirm = async () => {
    if (!essayToDelete) return;
    setIsDeletingEssay(true);
    try {
      await onDeleteEssay(essayToDelete.id);
      
      // Update local state immediately without refresh
      if (selectedHistoryEssay?.id === essayToDelete.id) {
        setSelectedHistoryEssay(null);
      }
      
      if (showToast) {
        showToast(
          lang === "vi" ? "Đã xóa bài viết thành công." : "Assessment deleted successfully.",
          "success"
        );
      }
      
      setEssayToDelete(null);
    } catch (err) {
      console.error("Failed to delete essay:", err);
      if (showToast) {
        showToast(
          lang === "vi" 
            ? "Không thể xóa bài viết. Vui lòng thử lại hoặc liên hệ với quản trị viên hệ thống nếu sự cố vẫn tiếp diễn."
            : "Unable to delete the assessment. Please try again or contact the system administrator if the problem persists.",
          "alert"
        );
      }
    } finally {
      setIsDeletingEssay(false);
    }
  };

  // Schedule meeting inline state
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [meetingDate, setMeetingDate] = useState("");
  const [meetingNotes, setMeetingNotes] = useState("");
  const [meetingLoading, setMeetingLoading] = useState(false);

  // Auto populate title on grade level
  useEffect(() => {
    setEssayTitle("");
    setWritingTask("");
    setEssayText("");
    setUploadedImage(null);
    setUploadedPages([]);
    setAnalysisResult(null);
    setError(null);
  }, [student]);

  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [draggedPageIndex, setDraggedPageIndex] = useState<number | null>(null);

  const handleFilesChange = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setIsProcessingFiles(true);

    const fileList = Array.from(files);
    
    // Set essay title based on first file if title is empty
    if (!essayTitle && fileList.length > 0) {
      const firstFile = fileList[0];
      const nameWithoutExt = firstFile.name.substring(0, firstFile.name.lastIndexOf('.')) || firstFile.name;
      setEssayTitle(nameWithoutExt);
    }

    const newPages: UploadPage[] = [];

    for (const file of fileList) {
      const isImage = file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
      const isPdf = file.type === "application/pdf" || file.name.endsWith(".pdf");
      const isTxt = file.type === "text/plain" || file.name.endsWith(".txt");

      if (isImage) {
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target?.result as string);
            reader.onerror = () => reject(new Error("Failed to read image file."));
            reader.readAsDataURL(file);
          });

          newPages.push({
            id: `img-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            name: file.name,
            dataUrl,
            mimeType: file.type || "image/jpeg",
            rotation: 0,
          });
        } catch (err: any) {
          setError(`Error loading image "${file.name}": ${err.message}`);
        }
      } else if (isPdf) {
        try {
          if (showToast) {
            showToast(
              lang === "vi" 
                ? "Đang giải nén các trang PDF..." 
                : "Extracting pages from PDF, please wait...",
              "info"
            );
          }
          const pdfImages = await convertPdfToImages(file);
          pdfImages.forEach((dataUrl, idx) => {
            newPages.push({
              id: `pdf-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 9)}`,
              name: `${file.name} (Page ${idx + 1})`,
              dataUrl,
              mimeType: "image/jpeg",
              rotation: 0,
            });
          });
        } catch (err: any) {
          setError(`Error reading PDF "${file.name}": ${err.message}`);
        }
      } else if (isTxt) {
        try {
          const text = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target?.result as string);
            reader.onerror = () => reject(new Error("Failed to read text file."));
            reader.readAsText(file);
          });
          setEssayText((prev) => prev ? `${prev}\n\n${text}` : text);
          if (showToast) {
            showToast(
              lang === "vi"
                ? `Đã nhập nội dung từ tệp tin "${file.name}"`
                : `Imported text from file "${file.name}"`,
              "success"
            );
          }
        } catch (err: any) {
          setError(`Error reading text file "${file.name}": ${err.message}`);
        }
      } else {
        setError(`Unsupported file format for "${file.name}". Please upload JPG, PNG, WEBP, or PDF.`);
      }
    }

    if (newPages.length > 0) {
      setUploadedPages((prev) => [...prev, ...newPages]);
      if (showToast) {
        showToast(
          lang === "vi"
            ? `Đã tải lên thành công ${newPages.length} trang.`
            : `Successfully uploaded ${newPages.length} page(s).`,
          "success"
        );
      }
    }

    setIsProcessingFiles(false);
  };

  const handleRotatePage = (id: string, direction: "cw" | "ccw" = "cw") => {
    setUploadedPages((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const addAngle = direction === "cw" ? 90 : -90;
        let newRotation = (p.rotation + addAngle) % 360;
        if (newRotation < 0) newRotation += 360;
        return { ...p, rotation: newRotation };
      })
    );
  };

  const handleDeletePage = (id: string) => {
    setUploadedPages((prev) => prev.filter((p) => p.id !== id));
  };

  const handleMovePage = (id: string, direction: "left" | "right") => {
    const idx = uploadedPages.findIndex((p) => p.id === id);
    if (idx === -1) return;
    
    const newIdx = direction === "left" ? idx - 1 : idx + 1;
    if (newIdx < 0 || newIdx >= uploadedPages.length) return;

    const updated = [...uploadedPages];
    const temp = updated[idx];
    updated[idx] = updated[newIdx];
    updated[newIdx] = temp;
    setUploadedPages(updated);
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedPageIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedPageIndex === null || draggedPageIndex === index) return;

    const updated = [...uploadedPages];
    const item = updated[draggedPageIndex];
    updated.splice(draggedPageIndex, 1);
    updated.splice(index, 0, item);
    setUploadedPages(updated);
    setDraggedPageIndex(null);
  };

  const handleOcr = async () => {
    if (uploadedPages.length === 0) {
      setError(lang === "vi" ? "Vui lòng tải lên ít nhất một ảnh hoặc trang PDF." : "Please upload at least one image or PDF page.");
      return;
    }

    setIsOcrLoading(true);
    setError(null);

    try {
      if (showToast) {
        showToast(
          lang === "vi" ? "Đang trích xuất văn bản viết tay bằng AI..." : "Extracting handwritten text using AI...",
          "info"
        );
      }
      
      const processedImages = await Promise.all(
        uploadedPages.map(async (page) => {
          const processedUrl = await rotateImage(page.dataUrl, page.rotation);
          const base64Data = processedUrl.split(",")[1];
          return {
            data: base64Data,
            mimeType: page.mimeType,
          };
        })
      );

      const result = await onOcrEssay(processedImages);
      if (result && result.text) {
        setEssayText(result.text);
        if (showToast) {
          showToast(
            lang === "vi" 
              ? "Trích xuất văn bản viết tay thành công! Bạn có thể xem và sửa lỗi nhận diện bên dưới." 
              : "Handwritten text extracted successfully! Review and correct any OCR errors below.",
            "success"
          );
        }
      } else {
        throw new Error("No text was returned by OCR processing.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err instanceof Error ? err.message : "OCR failed. Please check Gemini API configuration.");
    } finally {
      setIsOcrLoading(false);
    }
  };

  const handleAnalyze = async () => {
    const missing: string[] = [];
    if (!essayText.trim() && uploadedPages.length === 0) {
      missing.push(
        lang === "vi"
          ? "Nội dung bài làm (văn bản nhập tay hoặc ảnh/PDF bài viết)"
          : "Student essay content (typed text or uploaded photo/PDF)"
      );
    }
    if (!essayTitle.trim()) {
      missing.push(
        lang === "vi" ? "Tiêu đề bài viết / Tên bài tập" : "Essay Title / Assignment Name"
      );
    }
    if (!writingTask.trim()) {
      missing.push(
        lang === "vi" ? "Đề bài (Writing Task Prompt)" : "Writing Task Prompt"
      );
    }

    if (missing.length > 0) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu thông tin bắt buộc để chấm bài" : "Required Assessment Information Missing",
        message:
          lang === "vi"
            ? "Vui lòng điền/tải lên đầy đủ các mục thông tin bắt buộc dưới đây trước khi bắt đầu phân tích:"
            : "Please fill in or upload all required fields below before starting analysis:",
        missingFields: missing,
      });
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setAnalysisResult(null);

    try {
      let processedImages: Array<{ data: string; mimeType: string }> | undefined = undefined;
      if (uploadedPages.length > 0) {
        if (showToast) {
          showToast(
            lang === "vi" ? "Đang chuẩn bị trang tải lên và phân tích bài..." : "Preparing pages and analyzing writing...",
            "info"
          );
        }
        processedImages = await Promise.all(
          uploadedPages.map(async (page) => {
            const processedUrl = await rotateImage(page.dataUrl, page.rotation);
            const base64Data = processedUrl.split(",")[1];
            return {
              data: base64Data,
              mimeType: page.mimeType,
            };
          })
        );
      }

      const result = await onAnalyzeEssay(
        essayText,
        essayTitle,
        student.grade,
        writingTask,
        undefined,
        processedImages,
        assessmentType,
        customRubric
      );
      
      if (result.originalText) {
        setEssayText(result.originalText);
      }
      setAnalysisResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed. Please check Gemini API configuration.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveResult = async () => {
    if (!analysisResult) return;

    try {
      await onSaveEssay({
        studentId: student.id,
        title: essayTitle,
        writingTask: writingTask,
        assessmentType: assessmentType,
        customRubric: assessmentType === "custom_rubric" ? customRubric : undefined,
        originalText: essayText,
        analyzedAt: new Date().toISOString(),
        metrics: analysisResult.metrics,
        feedback: analysisResult.feedback,
        suggestions: analysisResult.suggestions,
        writingEnhancement: analysisResult.writingEnhancement,
      });

      // Reset
      setEssayTitle("");
      setWritingTask("");
      setEssayText("");
      setAnalysisResult(null);
      setActiveTab("history");
      const savedMsg = lang === "vi" 
        ? "Kết quả chấm điểm bài viết đã được lưu vào Học bạ thành công!" 
        : "Essay graded feedback saved to Student Portfolio successfully!";
      if (showToast) {
        showToast(savedMsg, "success");
      } else {
        alert(savedMsg);
      }
    } catch (err) {
      setError("Failed to save graded essay to database.");
    }
  };

  const handleScheduleMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetingDate) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu ngày hẹn họp" : "Missing Meeting Date",
        message: lang === "vi" ? "Vui lòng chọn ngày giờ tổ chức cuộc họp phụ huynh." : "Please select a date and time for the meeting.",
        missingFields: [lang === "vi" ? "Ngày & giờ họp" : "Meeting Date & Time"],
      });
      return;
    }

    setMeetingLoading(true);
    try {
      await onScheduleMeeting(student.id, meetingDate, meetingNotes);
      setMeetingDate("");
      setMeetingNotes("");
      setShowScheduleForm(false);
      const scheduledMsg = lang === "vi"
        ? "Đã lên lịch họp phụ huynh thành công!"
        : "Parent-Teacher Conference Scheduled successfully!";
      if (showToast) {
        showToast(scheduledMsg, "success");
      } else {
        alert(scheduledMsg);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setMeetingLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Separate essays by Rubric / Task Type
  const ieltsEssays = [...essays]
    .filter(e => {
      const type = e.metrics?.assessmentType || e.assessmentType || "paragraph";
      return type === "ielts_task2" || type === "ielts_task1";
    })
    .sort((a, b) => new Date(a.analyzedAt).getTime() - new Date(b.analyzedAt).getTime());

  const customEssays = [...essays]
    .filter(e => {
      const type = e.metrics?.assessmentType || e.assessmentType || "paragraph";
      return type === "custom_rubric" || type === "paragraph";
    })
    .sort((a, b) => new Date(a.analyzedAt).getTime() - new Date(b.analyzedAt).getTime());

  // Auto-switch mode if student only has custom essays
  useEffect(() => {
    if (ieltsEssays.length === 0 && customEssays.length > 0) {
      setChartRubricMode("custom_rubric");
    }
  }, [ieltsEssays.length, customEssays.length]);

  // IELTS Task 2 Chart Data
  const ieltsChartData = ieltsEssays.map(e => {
    const criteriaList = e.metrics?.criterionAssessments || [];
    let trScore = 6.0, ccScore = 6.0, lrScore = 6.0, graScore = 6.0;

    if (criteriaList.length > 0) {
      criteriaList.forEach(c => {
        const nameLower = (c.criterionName || "").toLowerCase();
        if (nameLower.includes("task") || nameLower.includes("response") || nameLower.includes("achievement")) {
          trScore = Number(c.score) || 6.0;
        } else if (nameLower.includes("coherence") || nameLower.includes("cohesion")) {
          ccScore = Number(c.score) || 6.0;
        } else if (nameLower.includes("lexical") || nameLower.includes("vocabulary") || nameLower.includes("resource")) {
          lrScore = Number(c.score) || 6.0;
        } else if (nameLower.includes("grammatical") || nameLower.includes("grammar") || nameLower.includes("accuracy")) {
          graScore = Number(c.score) || 6.0;
        }
      });
    } else if (e.metrics?.ieltsScores) {
      trScore = Number(e.metrics.ieltsScores.taskResponseOrAchievement) || 6.0;
      ccScore = Number(e.metrics.ieltsScores.coherenceCoherence) || 6.0;
      lrScore = Number(e.metrics.ieltsScores.lexicalResource) || 6.0;
      graScore = Number(e.metrics.ieltsScores.grammaticalRangeAccuracy) || 6.0;
    } else {
      trScore = Number(e.metrics?.taskAchievementAssessment?.score) || 6.0;
      ccScore = Number(e.metrics?.coherenceAssessment?.score) || 6.0;
      lrScore = Number(e.metrics?.vocabularyAssessment?.score ?? e.metrics?.vocabularyScore) || 6.0;
      graScore = Number(e.metrics?.grammarAssessment?.score) || 6.0;
    }

    let overallBand = e.metrics?.overallIeltsBand;
    if (overallBand === undefined && criteriaList.length > 0) {
      overallBand = calculateIeltsBandScore(criteriaList);
    }
    if (overallBand === undefined) {
      overallBand = calculateIeltsBandScore([{ score: trScore }, { score: ccScore }, { score: lrScore }, { score: graScore }]);
    }

    const trKey = lang === "vi" ? "Hoàn thành bài viết (TR)" : "Task Response (TR)";
    const ccKey = lang === "vi" ? "Mạch lạc & Liên kết (CC)" : "Coherence & Cohesion (CC)";
    const lrKey = lang === "vi" ? "Vốn từ vựng (LR)" : "Lexical Resource (LR)";
    const graKey = lang === "vi" ? "Cấu trúc ngữ pháp (GRA)" : "Grammatical Range (GRA)";
    const overallKey = lang === "vi" ? "IELTS Overall Band" : "Overall Band Score";

    return {
      name: e.title.length > 12 ? e.title.substring(0, 10) + "..." : e.title,
      fullTitle: e.title,
      date: new Date(e.analyzedAt).toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US", { month: "short", day: "numeric" }),
      [overallKey]: Number(formatIeltsBand(overallBand)),
      [trKey]: Number(trScore.toFixed(1)),
      [ccKey]: Number(ccScore.toFixed(1)),
      [lrKey]: Number(lrScore.toFixed(1)),
      [graKey]: Number(graScore.toFixed(1)),
    };
  });

  // Custom Rubric Chart Data
  const totalScoreKey = lang === "vi" ? "Điểm tổng" : "Total Score";
  const customChartData = customEssays.map(e => {
    const detailed = extractEssayDetailedMetrics(e, lang);
    const item: Record<string, any> = {
      name: e.title.length > 12 ? e.title.substring(0, 10) + "..." : e.title,
      fullTitle: e.title,
      date: new Date(e.analyzedAt).toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US", { month: "short", day: "numeric" }),
      [totalScoreKey]: detailed.overallScore,
    };
    detailed.criteria.forEach(c => {
      item[c.name] = c.score;
    });
    return item;
  });

  // Unique criteria keys across custom essays
  const customCriteriaKeys = Array.from(
    new Set(
      customChartData.flatMap(item =>
        Object.keys(item).filter(
          k => k !== "name" && k !== "fullTitle" && k !== "date" && k !== totalScoreKey
        )
      )
    )
  );

  const customColorPalette = ["#f59e0b", "#6366f1", "#f43f5e", "#3b82f6", "#8b5cf6", "#14b8a6", "#ec4899", "#84cc16"];

  const totalStudentEssays = essays.length;
  const avgStudentErrors = totalStudentEssays > 0
    ? Math.round((essays.reduce((sum, e) => sum + e.metrics.errorCount, 0) / totalStudentEssays) * 10) / 10
    : 0;
  const avgStudentVocab = totalStudentEssays > 0
    ? Math.round((essays.reduce((sum, e) => sum + e.metrics.vocabularyScore, 0) / totalStudentEssays) * 10) / 10
    : 0;

  return (
    <div className="space-y-6">
      
      {/* Header action bar (Hidden on print) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0 pb-4 border-b border-slate-100 print:hidden">
        <div className="flex items-center space-x-3">
          <button
            onClick={onBack}
            className="p-2 hover:bg-slate-100 rounded-lg border border-slate-100 transition-colors cursor-pointer text-slate-600"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-xl font-bold text-slate-800">{student.name}</h2>
              <button
                title={lang === "vi" ? "Chỉnh sửa hồ sơ" : "Edit Profile"}
                onClick={() => setShowEditModal(true)}
                className="text-slate-400 hover:text-emerald-500 p-1 rounded-md hover:bg-slate-50 transition-all cursor-pointer"
              >
                <Pencil className="h-4 w-4" />
              </button>
              {onDeleteStudent && (
                <button
                  title={lang === "vi" ? "Xóa học sinh" : "Delete Student"}
                  onClick={handleDeleteStudentPrompt}
                  className="text-slate-400 hover:text-rose-600 p-1 rounded-md hover:bg-rose-50 transition-all cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              {student.studentCode && (
                <span className="bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold px-2 py-0.5 rounded flex items-center gap-1 font-mono">
                  <span className="text-[10px] uppercase text-amber-700">ID:</span>
                  <span>{student.studentCode}</span>
                </span>
              )}
              <span className={`text-xs font-semibold px-2 py-0.5 rounded ${themeColors.bgPill}`}>
                {student.grade}
              </span>
              {student.studentClass && (
                <span className="bg-slate-100 text-slate-700 text-xs font-semibold px-2 py-0.5 rounded">
                  {student.studentClass}
                </span>
              )}
              {student.studentEmail && (
                <span className="text-xs text-slate-500 flex items-center space-x-1 border border-slate-100 px-1.5 py-0.5 rounded bg-slate-50">
                  <span className="font-semibold text-slate-400">S:</span>
                  <span>{student.studentEmail}</span>
                </span>
              )}
              {student.parentEmail && (
                <span className="text-xs text-slate-500 flex items-center space-x-1 border border-slate-100 px-1.5 py-0.5 rounded bg-slate-50">
                  <span className="font-semibold text-slate-400">P:</span>
                  <span>{student.parentEmail}</span>
                </span>
              )}
              <span className="text-xs text-slate-400">
                Created: {new Date(student.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        {/* Action tabs */}
        <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-lg">
          <button
            onClick={() => {
              setActiveTab("grade");
              setDriveUploadSuccess(null);
            }}
            className={`py-1.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "grade" ? `bg-white ${themeColors.activeText} shadow-sm` : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.tabGradeEssay || "Grade New Essay"}
          </button>
          <button
            onClick={() => {
              setActiveTab("history");
              setDriveUploadSuccess(null);
            }}
            className={`py-1.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "history" ? `bg-white ${themeColors.activeText} shadow-sm` : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.tabPortfolioHistory || "Student Portfolio"} ({essays.length})
          </button>
          <button
            onClick={() => {
              setActiveTab("report");
              setDriveUploadSuccess(null);
            }}
            className={`py-1.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "report" ? `bg-white ${themeColors.activeText} shadow-sm` : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.tabProgressReport || "Conference Report"}
          </button>
        </div>
      </div>

      {/* --- TAB 1: GRADE NEW ESSAY --- */}
      {activeTab === "grade" && (
        <div
          ref={resizableContainerRef}
          className={`flex flex-col lg:flex-row items-stretch print:hidden relative ${
            isDraggingLeftPanel ? "select-none cursor-col-resize" : ""
          }`}
        >
          {/* Essay Input Column */}
          <div
            style={isLgScreen ? { width: `${leftPanelWidthPercent}%` } : undefined}
            className="space-y-4 shrink-0 w-full lg:w-auto lg:pr-2"
          >
            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-800 text-sm flex items-center space-x-2">
                <FileText className="h-4 w-4 text-emerald-600" />
                <span>Pasted Student Writing</span>
              </h3>

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs rounded-lg flex items-start space-x-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-3">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Essay / Assignment Title
                    </label>
                    <input
                      type="text"
                      value={essayTitle}
                      onChange={(e) => setEssayTitle(e.target.value)}
                      placeholder="e.g. My Summer Trip"
                      className="block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  {/* Assessment Type Dropdown */}
                  <div className="bg-emerald-50/40 border border-emerald-100 p-3.5 rounded-xl space-y-2">
                    <label className="block text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Award className="h-4 w-4 text-emerald-600" />
                        {lang === "vi" ? "Loại Hình Đánh Giá (Assessment Type)" : "Assessment Type"}
                      </span>
                      <span className="text-[10px] text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200 font-extrabold">
                        {assessmentType === "ielts_task2" && "IELTS Band 0.0 - 9.0"}
                        {assessmentType === "custom_rubric" && "Teacher Custom Rubric"}
                        {assessmentType === "paragraph" && "10 Points / CEFR"}
                        {assessmentType === "ielts_task1" && "IELTS Task 1 Descriptors"}
                      </span>
                    </label>
                    <select
                      value={assessmentType}
                      onChange={(e) => setAssessmentType(e.target.value as AssessmentType)}
                      className="block w-full py-2 px-3 border border-emerald-200 rounded-lg text-sm font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-xs"
                    >
                      <option value="ielts_task2">IELTS Academic Writing Task 2</option>
                      <option value="custom_rubric">{lang === "vi" ? "Khung Tiêu Chí Tùy Chỉnh (Custom Rubric)" : "Custom Rubric"}</option>
                    </select>

                    <p className="text-[11px] text-slate-600 font-sans italic pt-0.5 leading-snug">
                      {assessmentType === "ielts_task2" && (lang === "vi" ? "Đánh giá bài luận IELTS Task 2 theo thang điểm IELTS Band 0.0 - 9.0 cho Task Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy." : "Grades Task 2 essays on official IELTS Band scores (0.0-9.0) following official descriptors.")}
                      {assessmentType === "custom_rubric" && (lang === "vi" ? "Khung đánh giá vạn năng: Tùy chỉnh danh sách tiêu chí và điểm số cho mọi dạng bài (Viết đoạn văn, Task 1, Luận, Sáng tác, Cảm nhận...)." : "Universal assessment framework: define custom criteria and maximum points for paragraph writing, Task 1, essays, or any teacher-designed writing task.")}
                      {assessmentType === "paragraph" && (lang === "vi" ? "Đánh giá theo thang 10 điểm và cấp độ CEFR A1-C2 dựa trên 4 tiêu chí." : "Evaluates on a 10-point scale and CEFR levels across 4 core writing criteria.")}
                      {assessmentType === "ielts_task1" && (lang === "vi" ? "Đánh giá bài mô tả biểu đồ/sơ đồ IELTS Task 1." : "Grades Task 1 reports with specialized checks.")}
                    </p>
                  </div>

                  {/* Custom Rubric Builder Panel when custom_rubric is selected */}
                  {assessmentType === "custom_rubric" && (
                    <CustomRubricBuilder
                      customRubric={customRubric}
                      onChange={setCustomRubric}
                      lang={lang}
                    />
                  )}

                  {/* IELTS Task 1 & Task 2 Official Assessment Rubric Display */}
                  {(assessmentType === "ielts_task1" || assessmentType === "ielts_task2") && (
                    <IeltsTask2RubricPreview
                      taskType={assessmentType === "ielts_task1" ? "task1" : "task2"}
                      lang={lang}
                    />
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Writing Task / Prompt (required)
                    </label>
                    <textarea
                      value={writingTask}
                      onChange={(e) => setWritingTask(e.target.value)}
                      rows={2}
                      placeholder="e.g. Write a paragraph describing your favorite hobby and why you enjoy it."
                      className="block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed"
                    />
                  </div>
                </div>

                {/* File & Image Upload Area */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                    {lang === "vi" ? "Tải bài viết hoặc hình ảnh/PDF" : "Upload Student Writing (TXT, PDF, or Written Product Photos)"}
                  </label>
                  <div 
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFilesChange(e.dataTransfer.files);
                    }}
                    className="border-2 border-dashed border-slate-200 hover:border-emerald-500 bg-slate-50/50 hover:bg-emerald-50/10 transition-all rounded-lg p-5 text-center relative cursor-pointer group"
                  >
                    <input
                      type="file"
                      accept=".txt,image/*,application/pdf"
                      multiple
                      onChange={(e) => {
                        if (e.target.files) handleFilesChange(e.target.files);
                      }}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div className="space-y-1.5 text-slate-500 flex flex-col items-center justify-center">
                      <FileUp className="h-6 w-6 text-slate-400 group-hover:text-emerald-500 transition-colors" />
                      <p className="text-xs font-semibold text-slate-600">
                        {lang === "vi" ? "Thả tệp tin vào đây, hoặc " : "Paste text below, or "}<span className="text-emerald-600 font-bold">{lang === "vi" ? "nhấp để tải lên" : "click/drag to upload files"}</span>
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {lang === "vi" ? "Hỗ trợ tệp TXT, PDF hoặc ảnh chụp bài viết viết tay (PNG, JPG, WEBP)" : "Supports TXT, PDFs, or handwritten photos (PNG, JPG, WEBP) for OCR"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Processing feedback loader */}
                {isProcessingFiles && (
                  <div className="p-3 bg-emerald-50 text-emerald-800 rounded-lg flex items-center space-x-3 text-xs font-medium border border-emerald-100 animate-pulse">
                    <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-emerald-800 border-t-transparent" />
                    <span>{lang === "vi" ? "Đang xử lý tài liệu tải lên..." : "Processing uploaded documents, please wait..."}</span>
                  </div>
                )}

                {/* Page Management Interface */}
                {uploadedPages.length > 0 && (
                  <div className="space-y-3 bg-slate-50 border border-slate-200/60 p-4 rounded-xl">
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                      <div className="text-left">
                        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                          {lang === "vi" ? `Quản Lý Trang (${uploadedPages.length} trang)` : `Page Management (${uploadedPages.length} pages)`}
                        </h4>
                        <p className="text-[10px] text-slate-400">
                          {lang === "vi" ? "Kéo thả hoặc nhấn mũi tên để sắp xếp. Nhấn vào ảnh để phóng to." : "Drag and drop or use arrows to rearrange. Click images to zoom."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUploadedPages([])}
                        className="text-[10px] font-bold text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded cursor-pointer"
                      >
                        {lang === "vi" ? "Xóa Tất Cả" : "Clear All Pages"}
                      </button>
                    </div>

                    {/* Thumbnails Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-h-[380px] overflow-y-auto p-1.5 scrollbar-thin">
                      {uploadedPages.map((page, idx) => (
                        <div
                          key={page.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, idx)}
                          onDragOver={(e) => handleDragOver(e, idx)}
                          onDrop={(e) => handleDrop(e, idx)}
                          className={`relative bg-white border ${draggedPageIndex === idx ? "border-emerald-500 ring-2 ring-emerald-500/20" : "border-slate-200"} hover:border-slate-300 rounded-lg p-2 flex flex-col justify-between shadow-sm hover:shadow transition-all group cursor-grab active:cursor-grabbing`}
                        >
                          {/* Image preview with rotation transform applied */}
                          <div 
                            onClick={() => setZoomedPage(page)}
                            className="aspect-[3/4] bg-slate-100 rounded border border-slate-100 flex items-center justify-center overflow-hidden relative cursor-zoom-in"
                          >
                            <img
                              src={page.dataUrl}
                              alt={`Page ${idx + 1}`}
                              style={{ transform: `rotate(${page.rotation}deg)` }}
                              className="max-h-full max-w-full object-contain transition-transform duration-200"
                              referrerPolicy="no-referrer"
                            />
                            {/* Zoom Hover Badge */}
                            <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded">
                              <ZoomIn className="h-5 w-5 text-white" />
                            </div>
                          </div>

                          {/* Control actions overlay for layout management */}
                          <div className="mt-2 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                {lang === "vi" ? `Trang ${idx + 1}/${uploadedPages.length}` : `Page ${idx + 1} of ${uploadedPages.length}`}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeletePage(page.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                title="Delete page"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between pt-1 border-t border-slate-100 gap-1">
                              <div className="flex items-center space-x-1">
                                <button
                                  type="button"
                                  onClick={() => handleMovePage(page.id, "left")}
                                  disabled={idx === 0}
                                  className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 rounded transition-colors cursor-pointer"
                                  title="Move Left"
                                >
                                  <ArrowLeft className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMovePage(page.id, "right")}
                                  disabled={idx === uploadedPages.length - 1}
                                  className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 rounded transition-colors cursor-pointer"
                                  title="Move Right"
                                >
                                  <span className="inline-block transform rotate-180">
                                    <ArrowLeft className="h-3 w-3" />
                                  </span>
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRotatePage(page.id, "cw")}
                                className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors cursor-pointer"
                                title="Rotate 90° Clockwise"
                              >
                                <RotateCw className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Unified AI OCR Extract Action Bar */}
                    <div className="pt-2 border-t border-slate-200/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-3 rounded-lg">
                      <div className="text-left flex-1 max-w-md">
                        <p className="text-[11px] font-bold text-slate-700">
                          {lang === "vi" ? "1. Trích Xuất Văn Bản Bằng AI (Khuyên Dùng)" : "1. Extract Student Writing with AI (Recommended)"}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {lang === "vi" 
                            ? "Sử dụng AI OCR để tự động đọc toàn bộ các trang viết tay hoặc PDF và điền vào hộp văn bản dưới đây để thầy cô có thể xem và sửa lỗi trước khi chấm."
                            : "Uses AI OCR to read all pages and populate the textbox below, allowing you to edit spelling or format errors before final assessment."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleOcr}
                        disabled={isOcrLoading || isAnalyzing}
                        className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-md transition-colors cursor-pointer flex items-center space-x-1.5 whitespace-nowrap shadow-sm disabled:opacity-50"
                      >
                        {isOcrLoading ? (
                          <>
                            <div className="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent" />
                            <span>{lang === "vi" ? "Đang trích xuất..." : "Extracting Text..."}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3 w-3" />
                            <span>{lang === "vi" ? "Trích Xuất Văn Bản (OCR)" : "Extract Text (OCR)"}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                    {lang === "vi" ? "2. Nội Dung Bài Viết Của Học Sinh (Có thể chỉnh sửa)" : "2. Student Essay Text (Review & Edit here)"}
                    {uploadedPages.length > 0 && (
                      <span className="text-emerald-600 font-normal italic lowercase ml-1">
                        {lang === "vi" ? "(nhấp Trích Xuất để tự động điền bài viết)" : "(click Extract Text to auto-fill)"}
                      </span>
                    )}
                  </label>
                  <textarea
                    value={essayText}
                    onChange={(e) => setEssayText(e.target.value)}
                    placeholder={uploadedPages.length > 0 ? "Click 'Extract Text (OCR)' above to transcribe the uploaded handwriting/PDF pages automatically, or paste the text here..." : "Paste or write the student's essay or paragraph exactly as they wrote it..."}
                    rows={12}
                    className="block w-full py-3 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed font-sans"
                  />
                </div>
              </div>

              <button
                onClick={handleAnalyze}
                disabled={isAnalyzing || isOcrLoading}
                className={`w-full py-2.5 px-4 ${themeColors.bgBtn} text-white font-semibold text-sm rounded-lg shadow-sm transition-colors cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50`}
              >
                {isAnalyzing ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    <span>{lang === "vi" ? "Gemini đang chấm bài..." : "AI Assessing with Gemini..."}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>{lang === "vi" ? "3. Chấm Điểm & Phân Tích Bài Viết" : "3. Analyze & Assess Writing"}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Resizer Handle (Visible on lg screens) */}
          <div
            onMouseDown={() => setIsDraggingLeftPanel(true)}
            onTouchStart={() => setIsDraggingLeftPanel(true)}
            onDoubleClick={() => setLeftPanelWidthPercent(35)}
            className={`hidden lg:flex w-5 cursor-col-resize items-stretch justify-center group select-none transition-all relative self-stretch shrink-0 z-20 px-1 py-1 rounded-md ${
              isDraggingLeftPanel ? "bg-emerald-50/80" : "hover:bg-slate-100/80"
            }`}
            title={lang === "vi" ? "Kéo sang trái / phải để điều chỉnh độ rộng 2 cột (Nhấp kép để đặt lại)" : "Drag left / right to resize columns (Double click to reset)"}
          >
            {/* Continuous Full-Height Line */}
            <div
              className={`w-1 h-full rounded-full transition-all duration-150 flex items-center justify-center relative ${
                isDraggingLeftPanel
                  ? "bg-emerald-600 shadow-sm"
                  : "bg-slate-300/80 group-hover:bg-emerald-500"
              }`}
            >
              {/* Sticky Drag Grip Indicator Badge */}
              <div
                className={`sticky top-1/2 -translate-y-1/2 w-4 h-10 rounded-md border shadow-sm transition-all flex items-center justify-center cursor-col-resize z-10 ${
                  isDraggingLeftPanel
                    ? "bg-emerald-600 border-emerald-600 text-white shadow-lg ring-4 ring-emerald-100 scale-110"
                    : "bg-white border-slate-200 text-slate-400 group-hover:border-emerald-500 group-hover:text-emerald-600 group-hover:shadow"
                }`}
              >
                <GripVertical className="w-3 h-3" />
              </div>
            </div>
          </div>

          {/* Grading Output Column */}
          <div
            style={isLgScreen ? { width: `${100 - leftPanelWidthPercent}%` } : undefined}
            className="flex-1 min-w-0 w-full lg:w-auto lg:pl-2"
          >
            {analysisResult ? (
              <div className="space-y-6">
                {(() => {
                  const sortedEssays = [...essays].sort((a, b) => new Date(a.analyzedAt).getTime() - new Date(b.analyzedAt).getTime());
                  const latestPrev = sortedEssays.length > 0 ? sortedEssays[sortedEssays.length - 1] : undefined;
                  return renderDetailedAssessment({
                    originalText: essayText,
                    writingTask: writingTask,
                    metrics: analysisResult.metrics,
                    feedback: analysisResult.feedback,
                    suggestions: analysisResult.suggestions,
                    writingEnhancement: analysisResult.writingEnhancement,
                  }, latestPrev, t, lang);
                })()}

                {/* Save Feedback and Add to Portfolio */}
                <button
                  onClick={handleSaveResult}
                  className={`w-full py-3.5 px-4 ${themeColors.bgBtn} text-white font-extrabold text-sm rounded-xl shadow-md transition-all hover:shadow-lg hover:-translate-y-0.5 cursor-pointer text-center`}
                >
                  {t.saveFeedbackBtn || "Save Feedback and Add to Student Portfolio"}
                </button>
              </div>
            ) : (
              <div className="bg-slate-50/50 border border-dashed border-slate-200 rounded-2xl p-12 text-center text-slate-400 h-full flex flex-col justify-center items-center min-h-[400px]">
                <Sparkles className="h-10 w-10 text-slate-300 mb-3 animate-pulse" />
                <h4 className="text-base font-semibold text-slate-700">{t.awaitingEssayTitle || "Awaiting Essay Paste"}</h4>
                <p className="text-xs max-w-sm mt-1 leading-relaxed">
                  {t.awaitingEssayDescription || "Provide an essay title, the writing task / prompt, and the student's text, then click \"Analyze\" to generate CEFR-graded corrections, readability statistics, and category sub-assessments."}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- TAB 2: PORTFOLIO & HISTORIC PROGRESS --- */}
      {activeTab === "history" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
          
          {/* History Trend Line Chart */}
          <div className="lg:col-span-12 bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
                <BarChart2 className="h-4.5 w-4.5 text-emerald-600" />
                <span>{lang === "vi" ? "Biểu đồ theo dõi tiến bộ lịch sử" : "Historical Improvement Chart"}</span>
              </h3>

              {/* Rubric / Task Type Mode Selector */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setChartRubricMode("ielts_task2")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center space-x-1.5 ${
                    chartRubricMode === "ielts_task2"
                      ? "bg-white text-emerald-700 shadow-sm font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Award className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{lang === "vi" ? "IELTS Writing Task 2" : "IELTS Task 2"}</span>
                  <span className="ml-1 px-1.5 py-0.2 text-[10px] rounded-full bg-slate-200/70 text-slate-600 font-bold">
                    {ieltsEssays.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setChartRubricMode("custom_rubric")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center space-x-1.5 ${
                    chartRubricMode === "custom_rubric"
                      ? "bg-white text-emerald-700 shadow-sm font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                  <span>{lang === "vi" ? "Thang đánh giá Tùy chỉnh (Custom Rubric)" : "Custom Rubric"}</span>
                  <span className="ml-1 px-1.5 py-0.2 text-[10px] rounded-full bg-slate-200/70 text-slate-600 font-bold">
                    {customEssays.length}
                  </span>
                </button>
              </div>
            </div>

            {/* MODE 1: IELTS TASK 2 */}
            {chartRubricMode === "ielts_task2" && (
              ieltsChartData.length > 0 ? (
                <div className="space-y-4">
                  {/* Visibility Toggles / Chart Filters */}
                  <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mr-2">
                      {lang === "vi" ? "Bộ lọc biểu đồ:" : "Chart Filters:"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowIeltsOverall(!showIeltsOverall)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center space-x-1.5 ${
                        showIeltsOverall
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                          : "bg-white border-slate-200 text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <span>{lang === "vi" ? "Overall Band Score" : "Overall Band"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowIeltsTR(!showIeltsTR)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center space-x-1.5 ${
                        showIeltsTR
                          ? "bg-amber-50 border-amber-300 text-amber-800"
                          : "bg-white border-slate-200 text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      <span>{lang === "vi" ? "Task Response (TR)" : "Task Response (TR)"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowIeltsCC(!showIeltsCC)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center space-x-1.5 ${
                        showIeltsCC
                          ? "bg-purple-50 border-purple-300 text-purple-800"
                          : "bg-white border-slate-200 text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                      <span>{lang === "vi" ? "Coherence & Cohesion (CC)" : "Coherence & Cohesion (CC)"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowIeltsLR(!showIeltsLR)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center space-x-1.5 ${
                        showIeltsLR
                          ? "bg-blue-50 border-blue-300 text-blue-800"
                          : "bg-white border-slate-200 text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                      <span>{lang === "vi" ? "Lexical Resource (LR)" : "Lexical Resource (LR)"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowIeltsGRA(!showIeltsGRA)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center space-x-1.5 ${
                        showIeltsGRA
                          ? "bg-indigo-50 border-indigo-300 text-indigo-800"
                          : "bg-white border-slate-200 text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                      <span>{lang === "vi" ? "Grammatical Range & Accuracy (GRA)" : "Grammatical Range (GRA)"}</span>
                    </button>
                  </div>

                  {/* Line Chart */}
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={ieltsChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} domain={[0, 9]} ticks={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]} />
                        <Tooltip
                          contentStyle={{ background: "#1e293b", borderRadius: "8px", border: "none" }}
                          labelStyle={{ color: "#94a3b8", fontWeight: "bold" }}
                          itemStyle={{ color: "#fff", fontSize: "11px" }}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />

                        {showIeltsOverall && (
                          <Line
                            type="monotone"
                            dataKey={lang === "vi" ? "IELTS Overall Band" : "Overall Band Score"}
                            stroke="#10b981"
                            strokeWidth={3}
                            strokeDasharray="4 4"
                            dot={{ r: 5 }}
                            activeDot={{ r: 7 }}
                          />
                        )}
                        {showIeltsTR && (
                          <Line
                            type="monotone"
                            dataKey={lang === "vi" ? "Hoàn thành bài viết (TR)" : "Task Response (TR)"}
                            stroke="#f59e0b"
                            strokeWidth={2.5}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                          />
                        )}
                        {showIeltsCC && (
                          <Line
                            type="monotone"
                            dataKey={lang === "vi" ? "Mạch lạc & Liên kết (CC)" : "Coherence & Cohesion (CC)"}
                            stroke="#8b5cf6"
                            strokeWidth={2.5}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                          />
                        )}
                        {showIeltsLR && (
                          <Line
                            type="monotone"
                            dataKey={lang === "vi" ? "Vốn từ vựng (LR)" : "Lexical Resource (LR)"}
                            stroke="#3b82f6"
                            strokeWidth={2.5}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                          />
                        )}
                        {showIeltsGRA && (
                          <Line
                            type="monotone"
                            dataKey={lang === "vi" ? "Cấu trúc ngữ pháp (GRA)" : "Grammatical Range (GRA)"}
                            stroke="#6366f1"
                            strokeWidth={2.5}
                            dot={{ r: 4 }}
                            activeDot={{ r: 6 }}
                          />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  {/* IELTS Criteria Description Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 mt-4 text-[10px] text-slate-500 bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                    <div>
                      <span className="font-bold text-emerald-700 block text-xs">{lang === "vi" ? "Overall Band" : "Overall Band"}</span>
                      <span>{lang === "vi" ? "Band điểm tổng trung bình cộng 4 tiêu chí." : "Average score across 4 criteria."}</span>
                    </div>
                    <div>
                      <span className="font-bold text-amber-700 block text-xs">Task Response (TR)</span>
                      <span>{lang === "vi" ? "Trả lời đúng trọng tâm và phát triển ý tưởng." : "Addresses prompt requirements & ideas."}</span>
                    </div>
                    <div>
                      <span className="font-bold text-purple-700 block text-xs">Coherence & Cohesion (CC)</span>
                      <span>{lang === "vi" ? "Mạch lạc, chia đoạn và từ nối tự nhiên." : "Logical structure & paragraph cohesion."}</span>
                    </div>
                    <div>
                      <span className="font-bold text-blue-700 block text-xs">Lexical Resource (LR)</span>
                      <span>{lang === "vi" ? "Vốn từ vựng đa dạng, chính xác và tự nhiên." : "Range & precision of vocabulary."}</span>
                    </div>
                    <div>
                      <span className="font-bold text-indigo-700 block text-xs">Grammatical Range (GRA)</span>
                      <span>{lang === "vi" ? "Cấu trúc câu phong phú và kiểm soát lỗi ngữ pháp." : "Grammar range & structural accuracy."}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-10 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                  <Award className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs text-slate-500 font-medium">
                    {lang === "vi"
                      ? "Chưa có bài viết IELTS Writing Task 2 nào trong hồ sơ. Hãy chấm bài viết IELTS Task 2 để theo dõi tiến trình tăng Band điểm."
                      : "No IELTS Writing Task 2 essays saved yet. Grade an IELTS Task 2 essay to start tracking band score progress."}
                  </p>
                </div>
              )
            )}

            {/* MODE 2: CUSTOM RUBRIC */}
            {chartRubricMode === "custom_rubric" && (
              customChartData.length > 0 ? (
                <div className="space-y-4">
                  {/* Visibility Toggles / Chart Filters */}
                  <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mr-2">
                      {lang === "vi" ? "Bộ lọc biểu đồ:" : "Chart Filters:"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCustomTotal(!showCustomTotal)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center space-x-1.5 ${
                        showCustomTotal
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                          : "bg-white border-slate-200 text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <span>{lang === "vi" ? "Điểm tổng" : "Total Score"}</span>
                    </button>

                    {customCriteriaKeys.map((criterionKey, idx) => {
                      const color = customColorPalette[idx % customColorPalette.length];
                      const isActive = customCriteriaFilters[criterionKey] !== false;
                      return (
                        <button
                          key={criterionKey}
                          type="button"
                          onClick={() => setCustomCriteriaFilters(prev => ({ ...prev, [criterionKey]: !isActive }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center space-x-1.5 ${
                            isActive
                              ? "bg-slate-100 border-slate-300 text-slate-800"
                              : "bg-white border-slate-200 text-slate-400 hover:border-slate-300"
                          }`}
                        >
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                          <span>{criterionKey}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Line Chart */}
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={customChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} />
                        <Tooltip
                          contentStyle={{ background: "#1e293b", borderRadius: "8px", border: "none" }}
                          labelStyle={{ color: "#94a3b8", fontWeight: "bold" }}
                          itemStyle={{ color: "#fff", fontSize: "11px" }}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />

                        {showCustomTotal && (
                          <Line
                            type="monotone"
                            dataKey={lang === "vi" ? "Điểm tổng" : "Total Score"}
                            stroke="#10b981"
                            strokeWidth={3}
                            strokeDasharray="4 4"
                            dot={{ r: 5 }}
                            activeDot={{ r: 7 }}
                          />
                        )}

                        {customCriteriaKeys.map((criterionKey, idx) => {
                          const color = customColorPalette[idx % customColorPalette.length];
                          if (customCriteriaFilters[criterionKey] === false) return null;
                          return (
                            <Line
                              key={criterionKey}
                              type="monotone"
                              dataKey={criterionKey}
                              stroke={color}
                              strokeWidth={2.5}
                              dot={{ r: 4 }}
                              activeDot={{ r: 6 }}
                            />
                          );
                        })}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : (
                <div className="text-center py-10 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                  <BookOpen className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs text-slate-500 font-medium">
                    {lang === "vi"
                      ? "Chưa có bài viết thuộc Thang đánh giá tùy chỉnh trong hồ sơ. Hãy chấm bài viết theo thang tùy chỉnh để xem biểu đồ."
                      : "No Custom Rubric essays saved yet. Grade a Custom Rubric essay to start tracking criteria progress."}
                  </p>
                </div>
              )
            )}
          </div>

          {/* Graded Essays List */}
          <div className="lg:col-span-5 xl:col-span-3 bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-sm">Graded Essay Archive</h3>
              
              {/* Google Drive Status Button/Badge */}
              {firebaseUser ? (
                <div className="flex items-center space-x-1">
                  <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-[10px] font-medium text-slate-600 truncate max-w-[80px]" title={firebaseUser.email || ""}>
                    {firebaseUser.displayName || "Google Drive"}
                  </span>
                  <button
                    onClick={() => logoutGoogle()}
                    className="text-[9px] font-bold text-slate-400 hover:text-rose-500 cursor-pointer ml-1 whitespace-nowrap"
                  >
                    (Disconnect)
                  </button>
                </div>
              ) : (
                <button
                  onClick={ensureGoogleAuth}
                  className="text-[10px] font-bold text-blue-600 hover:text-blue-800 flex items-center space-x-1 cursor-pointer"
                >
                  <Cloud className="h-3 w-3" />
                  <span>Connect Drive</span>
                </button>
              )}
            </div>
            
            {essays.length > 0 ? (
              <div className="space-y-3 max-h-[450px] overflow-y-auto pr-1">
                {essays.map((essay) => (
                  <div
                    key={essay.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedHistoryEssay(essay)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedHistoryEssay(essay);
                      }
                    }}
                    className={`w-full p-3.5 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                      selectedHistoryEssay?.id === essay.id
                        ? "border-emerald-600 bg-emerald-50/40 shadow-sm"
                        : "border-slate-100 hover:border-slate-200 bg-slate-50/40"
                    }`}
                  >
                    <div className="flex justify-between items-start w-full gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-bold text-slate-800 text-xs truncate" title={essay.title}>{essay.title}</h4>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTogglePortfolio(essay);
                            }}
                            className="p-0.5 rounded hover:bg-slate-100/80 transition-colors cursor-pointer shrink-0"
                            title={essay.isPortfolio ? (lang === "vi" ? "Đã lưu trong Học bạ" : "Saved in Portfolio") : (lang === "vi" ? "Lưu vào Học bạ" : "Save to Portfolio")}
                          >
                            <Star
                              className={`h-3.5 w-3.5 transition-all ${
                                essay.isPortfolio
                                  ? "fill-amber-400 text-amber-500 drop-shadow-sm"
                                  : "text-slate-300 hover:text-amber-500 hover:scale-110"
                              }`}
                            />
                          </button>
                        </div>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {new Date(essay.analyzedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[9px] font-extrabold bg-emerald-50 text-emerald-800 px-1.5 py-0.5 rounded border border-emerald-200">
                          {formatEssayScoreBadge(essay)}
                        </span>
                        <span className="text-[9px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                          {essay.metrics.overallCefr || "CEFR"}
                        </span>
                      </div>
                    </div>

                    {/* Status Badges */}
                    {(essay.isPortfolio || essay.isEmailed || essay.isUploadedToDrive || essay.isExportedToPdf) && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {essay.isPortfolio && (
                          <span className="text-amber-700 bg-amber-50 border border-amber-100 rounded px-1.5 py-0.5 text-[8px] font-bold flex items-center gap-0.5">
                            <Star className="h-2 w-2 fill-amber-500 text-amber-500" />
                            {lang === "vi" ? "Học bạ" : "Portfolio"}
                          </span>
                        )}
                        {essay.isEmailed && (
                          <span className="text-indigo-700 bg-indigo-50 border border-indigo-100 rounded px-1.5 py-0.5 text-[8px] font-bold flex items-center gap-0.5">
                            <Mail className="h-2 w-2" />
                            {lang === "vi" ? "Đã gửi mail" : "Emailed"}
                          </span>
                        )}
                        {essay.isUploadedToDrive && (
                          <span className="text-blue-700 bg-blue-50 border border-blue-100 rounded px-1.5 py-0.5 text-[8px] font-bold flex items-center gap-0.5">
                            <Cloud className="h-2 w-2" />
                            {lang === "vi" ? "Đã lưu Drive" : "Drive"}
                          </span>
                        )}
                        {essay.isExportedToPdf && (
                          <span className="text-emerald-700 bg-emerald-50 border border-emerald-100 rounded px-1.5 py-0.5 text-[8px] font-bold flex items-center gap-0.5">
                            <Download className="h-2 w-2" />
                            {lang === "vi" ? "Đã tải PDF" : "PDF"}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 mt-3 text-[10px] text-slate-500 font-medium pt-2.5 border-t border-slate-100/50">
                      <div>Errors: <span className="font-bold text-rose-500">{essay.metrics.errorCount}</span></div>
                      <div>Vocab: <span className="font-bold text-emerald-600">{essay.metrics.vocabularyScore}/10</span></div>
                      <div>Readability: <span className="font-bold text-slate-700 truncate block max-w-full" title={essay.metrics.readability}>{essay.metrics.readability}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-200 rounded-lg">
                No archived essays. Paste a student paragraph above to begin grading.
              </p>
            )}
          </div>

          {/* Essay Detail Inspector */}
          <div className="lg:col-span-7 xl:col-span-9">
            {selectedHistoryEssay ? (
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="font-extrabold text-slate-800 text-sm">Archived Evaluation Details</h3>
                    <p className="text-[11px] text-slate-400">
                      View and print graded classroom records for {student.name}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={async () => {
                        try {
                          const doc = await exportAssessmentToPDF(student, selectedHistoryEssay, lang, essays);
                          const sanitizedStudentName = student.name.replace(/[^a-zA-Z0-9]/g, "_");
                          doc.save(`F-Write_Assessment_${sanitizedStudentName}_${selectedHistoryEssay.id.slice(-6)}.pdf`);
                          await handleMarkAsExported(selectedHistoryEssay);
                        } catch (error) {
                          console.error("PDF Export failed", error);
                        }
                      }}
                      className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-emerald-700 rounded transition-colors cursor-pointer"
                      title={lang === "vi" ? "Xuất PDF" : "Export PDF"}
                    >
                      <Download className="h-4.5 w-4.5" />
                    </button>
                    <button
                      onClick={() => handleUploadToDrive(selectedHistoryEssay)}
                      disabled={isUploadingToDrive !== null}
                      className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-emerald-700 rounded transition-colors cursor-pointer disabled:opacity-50"
                      title={lang === "vi" ? "Lưu lên Google Drive" : "Save to Google Drive"}
                    >
                      {isUploadingToDrive === selectedHistoryEssay.id ? (
                        <div className="animate-spin rounded-full h-4.5 w-4.5 border-2 border-emerald-600 border-t-transparent" />
                      ) : (
                        <Cloud className="h-4.5 w-4.5 text-blue-600 hover:text-blue-800" />
                      )}
                    </button>
                    <button
                      title={lang === "vi" ? "Xóa bài viết" : "Delete Essay Entry"}
                      onClick={() => {
                        if (selectedHistoryEssay) {
                          setEssayToDelete(selectedHistoryEssay);
                        }
                      }}
                      className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-rose-500 rounded transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4.5 w-4.5" />
                    </button>
                  </div>
                </div>

                {driveUploadSuccess && (
                  <div className="bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-xl p-3 flex items-center justify-between animate-fadeIn">
                    <div className="flex items-center space-x-2">
                      <Cloud className="h-4.5 w-4.5 text-blue-600 animate-pulse shrink-0" />
                      <span className="font-medium">
                        {lang === "vi"
                          ? `Đã tải lên tệp thành công!`
                          : `Successfully uploaded PDF report to Google Drive!`}
                      </span>
                    </div>
                    <a
                      href={driveUploadSuccess.viewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-blue-700 hover:underline shrink-0 ml-2"
                    >
                      {lang === "vi" ? "Xem trên Drive" : "View on Drive"}
                    </a>
                  </div>
                )}

                {(() => {
                  const sortedChronologicalEssays = [...essays].sort(
                    (a, b) => new Date(a.analyzedAt).getTime() - new Date(b.analyzedAt).getTime()
                  );
                  const historyIndex = sortedChronologicalEssays.findIndex(e => e.id === selectedHistoryEssay.id);
                  const previousEssay = historyIndex > 0 ? sortedChronologicalEssays[historyIndex - 1] : undefined;
                  return renderDetailedAssessment(selectedHistoryEssay, previousEssay, t, lang);
                })()}
              </div>
            ) : (
              <div className="bg-slate-50/50 border border-dashed border-slate-200 rounded-xl p-10 text-center text-slate-400 h-full flex flex-col justify-center items-center min-h-[300px]">
                <FileText className="h-8 w-8 mb-2" />
                <p className="text-sm font-semibold">{t.selectSavedEssay || "Select a saved essay"}</p>
                <p className="text-xs">{t.chooseEssayPrompt || "Choose any essay from the portfolio list to inspect feedback details."}</p>
              </div>
            )}
          </div>

        </div>
      )}

      {/* --- TAB 3: CONFERENCE REPORT (PRINT OPTIMIZED) --- */}
      {activeTab === "report" && (
        <div className="space-y-6">
          
          {/* Controls - Hidden on print */}
          <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0 print:hidden gap-4">
            <div>
              <h3 className="font-bold text-slate-800">
                {lang === "vi" ? "Báo cáo họp phụ huynh có sẵn bố cục" : "Parent-Teacher Conference Ready Layout"}
              </h3>
              <p className="text-xs text-slate-400">
                {lang === "vi"
                  ? "Báo cáo này tổng hợp thống kê học sinh, xếp lớp, sự tiến bộ của bài luận và mục tiêu để dễ dàng in/lưu dưới dạng PDF hoặc gửi cho phụ huynh/học sinh."
                  : "This report aggregates student statistics, grades, essay improvements, and goals for easy printing/saving as PDF, or sending directly."}
              </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleSendReport}
                disabled={isSendingReport}
                className={`flex items-center justify-center space-x-2 py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-lg shadow-sm cursor-pointer disabled:opacity-50`}
              >
                <Mail className="h-4 w-4" />
                <span>
                  {isSendingReport
                    ? (lang === "vi" ? "Đang gửi báo cáo..." : "Sending Report...")
                    : (lang === "vi" ? "Gửi báo cáo" : "Send Report")}
                </span>
              </button>
              
              <button
                onClick={async () => {
                  if (essays.length === 0) {
                    const noEssaysMsg = lang === "vi"
                      ? "Học sinh chưa có bài viết nào được chấm điểm để xuất."
                      : "This student does not have any graded essays to export.";
                    if (showToast) {
                      showToast(noEssaysMsg, "alert");
                    } else {
                      alert(noEssaysMsg);
                    }
                    return;
                  }
                  try {
                    const latestEssay = essays[essays.length - 1];
                    const doc = await exportAssessmentToPDF(student, latestEssay, lang, essays);
                    const sanitizedStudentName = student.name.replace(/[^a-zA-Z0-9]/g, "_");
                    doc.save(`F-Write_Assessment_${sanitizedStudentName}_${latestEssay.id.slice(-6)}.pdf`);
                    await handleMarkAsExported(latestEssay);
                  } catch (error) {
                    console.error("PDF Export failed", error);
                  }
                }}
                className={`flex items-center justify-center space-x-2 py-2 px-4 ${themeColors.bgBtn} text-white font-bold text-sm rounded-lg shadow-sm cursor-pointer`}
              >
                <Download className="h-4 w-4" />
                <span>{lang === "vi" ? "Xuất báo cáo PDF" : "Export PDF"}</span>
              </button>

              <button
                onClick={async () => {
                  if (essays.length === 0) {
                    const noEssaysSaveMsg = lang === "vi"
                      ? "Học sinh chưa có bài viết nào được chấm điểm để lưu."
                      : "This student does not have any graded essays to save.";
                    if (showToast) {
                      showToast(noEssaysSaveMsg, "alert");
                    } else {
                      alert(noEssaysSaveMsg);
                    }
                    return;
                  }
                  const latestEssay = essays[essays.length - 1];
                  await handleUploadToDrive(latestEssay, true);
                }}
                disabled={essays.length === 0 || isUploadingToDrive !== null}
                className={`flex items-center justify-center space-x-2 py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-lg shadow-sm cursor-pointer disabled:opacity-50`}
              >
                {isUploadingToDrive === "report" ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                ) : (
                  <Cloud className="h-4 w-4" />
                )}
                <span>{lang === "vi" ? "Lưu lên Google Drive" : "Save to Google Drive"}</span>
              </button>
            </div>
          </div>

          {/* Google Drive Upload Success Alert */}
          {driveUploadSuccess && (
            <div className="w-full max-w-full mx-auto bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-xl p-3 flex items-center justify-between shadow-xs print:hidden animate-fadeIn">
              <div className="flex items-center space-x-2">
                <Cloud className="h-4.5 w-4.5 text-blue-600 animate-pulse shrink-0" />
                <span>
                  {lang === "vi"
                    ? `Đã tải lên tệp "${driveUploadSuccess.fileName}" thành công lên Google Drive!`
                    : `Successfully uploaded report "${driveUploadSuccess.fileName}" to Google Drive!`}
                </span>
              </div>
              <a
                href={driveUploadSuccess.viewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-blue-700 hover:underline shrink-0 ml-2"
              >
                {lang === "vi" ? "Xem trên Drive" : "View on Drive"}
              </a>
            </div>
          )}

          {/* Success or Error messages for sending report */}
          {(reportSuccessMessage || reportErrorMessage) && (
            <div className="w-full max-w-full mx-auto print:hidden">
              {reportSuccessMessage && (
                <div className="p-4 bg-emerald-50 border border-emerald-100 text-emerald-800 text-sm rounded-xl font-medium shadow-xs flex items-start space-x-2.5">
                  <div className="bg-emerald-500 text-white rounded-full p-0.5">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                  </div>
                  <div>
                    <p className="font-semibold">{lang === "vi" ? "Đã gửi thành công" : "Successfully Sent"}</p>
                    <p className="text-xs opacity-90 mt-0.5">{reportSuccessMessage}</p>
                  </div>
                </div>
              )}
              {reportErrorMessage && (
                <div className="p-4 bg-rose-50 border border-rose-100 text-rose-800 text-sm rounded-xl font-medium shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-start space-x-2.5">
                    <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">{lang === "vi" ? "Thông tin liên hệ bị thiếu" : "Required Contact Missing"}</p>
                      <p className="text-xs opacity-90 mt-0.5">{reportErrorMessage}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowEditModal(true)}
                    className="shrink-0 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold py-1.5 px-3 rounded-lg flex items-center space-x-1 cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{lang === "vi" ? "Cập nhật hồ sơ" : "Edit Profile Now"}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Printable page layout - Full Width Workspace */}
          <div className="bg-white p-6 sm:p-8 md:p-10 border border-slate-200 rounded-2xl w-full max-w-full mx-auto shadow-xs print:shadow-none print:border-none print:p-0 font-sans text-slate-800 space-y-8">
            
            {/* Report Header */}
            <div className={`flex justify-between items-start border-b-2 border-${themeColors.primary}-600 pb-5`}>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 uppercase tracking-tight">
                  {lang === "vi" ? "Báo cáo Học thuật F-Write" : "F-Write Academic Report"}
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  {lang === "vi" ? "Tiến độ Lớp học & Phát triển Kỹ năng Viết Đoạn văn" : "Classroom Progress & Paragraph Writing Development"}
                </p>
              </div>
              <div className="text-right">
                <span className="inline-block bg-slate-100 text-slate-700 text-xs font-bold px-2.5 py-1 rounded">
                  {student.grade}
                </span>
                <p className="text-[10px] text-slate-400 mt-1">Date: {new Date().toLocaleDateString()}</p>
              </div>
            </div>

            {/* Profile detail cards */}
            <div className="grid grid-cols-2 gap-6 bg-slate-50 p-5 rounded-lg border border-slate-100">
              <div className="space-y-1">
                <p className="text-[10px] uppercase font-bold text-slate-400">Student Name</p>
                <p className="text-base font-bold text-slate-800">{student.name} {student.studentCode ? <span className="text-xs font-mono font-medium text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded ml-1">ID: {student.studentCode}</span> : null}</p>
                <p className="text-xs text-slate-500">Total Graded Submissions: {totalStudentEssays}</p>
              </div>

              <div className="space-y-1">
                <p className="text-[10px] uppercase font-bold text-slate-400">Teacher Notes & Focus</p>
                <p className="text-xs text-slate-600 leading-relaxed italic">
                  "{student.notes || "Consistently practicing sentence structures."}"
                </p>
              </div>
            </div>

            {/* Overall Academic Performance metrics */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-emerald-800 uppercase tracking-wider border-b border-slate-200 pb-1.5">
                Overview of Writing metrics
              </h3>
              
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-4 border border-slate-100 rounded-lg">
                  <p className="text-[10px] text-slate-400 uppercase font-medium">Vocabulary Richness</p>
                  <p className="text-2xl font-extrabold text-slate-800 mt-1">{avgStudentVocab} <span className="text-xs font-normal text-slate-400">/10</span></p>
                  <p className="text-[9px] text-slate-400 mt-1">Avg. score based on word selection</p>
                </div>

                <div className="p-4 border border-slate-100 rounded-lg">
                  <p className="text-[10px] text-slate-400 uppercase font-medium">Grammar Error Rate</p>
                  <p className="text-2xl font-extrabold text-slate-800 mt-1">{avgStudentErrors}</p>
                  <p className="text-[9px] text-slate-400 mt-1">Avg. slips per submission</p>
                </div>

                <div className="p-4 border border-slate-100 rounded-lg">
                  <p className="text-[10px] text-slate-400 uppercase font-medium">Graded Essays</p>
                  <p className="text-2xl font-extrabold text-slate-800 mt-1">{totalStudentEssays}</p>
                  <p className="text-[9px] text-slate-400 mt-1">Total assignments logged</p>
                </div>
              </div>
            </div>

            {/* Progress history listing */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-emerald-800 uppercase tracking-wider border-b border-slate-200 pb-1.5">
                Graded Essays Portfolio History
              </h3>

              {essays.length > 0 ? (
                <div className="border border-slate-100 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 uppercase tracking-wider font-semibold">
                        <th className="p-3">Title / Assignment</th>
                        <th className="p-3">Date Graded</th>
                        <th className="p-3 text-center">Readability</th>
                        <th className="p-3 text-center">Grammar Errors</th>
                        <th className="p-3 text-center">CEFR Target</th>
                        <th className="p-3 text-center">CEFR Breakdown</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {essays.map((essay) => (
                        <tr key={essay.id}>
                          <td className="p-3 font-semibold">{essay.title}</td>
                          <td className="p-3">{new Date(essay.analyzedAt).toLocaleDateString()}</td>
                          <td className="p-3 text-center">{essay.metrics.readability}</td>
                          <td className="p-3 text-center font-bold text-rose-500">{essay.metrics.errorCount}</td>
                          <td className="p-3 text-center font-semibold text-emerald-700 uppercase">{essay.metrics.targetCefr || "N/A"}</td>
                          <td className="p-3 text-center">
                            {essay.metrics.cefrScores ? (
                              <div className="flex justify-center space-x-1.5 text-[10px]">
                                <span title="Task Achievement" className="font-bold text-emerald-600">TA: {essay.metrics.cefrScores.taskAchievement}</span>
                                <span title="Grammar" className="font-bold text-indigo-600">GR: {essay.metrics.cefrScores.grammar}</span>
                                <span title="Vocabulary" className="font-bold text-amber-600">VO: {essay.metrics.cefrScores.vocabulary}</span>
                                <span title="Coherence" className="font-bold text-sky-600">CO: {essay.metrics.cefrScores.cohesionCoherence}</span>
                              </div>
                            ) : (
                              <span className="font-semibold text-slate-500">Vocab: {essay.metrics.vocabularyScore}/10</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No submissions have been graded for this student yet.</p>
              )}
            </div>

            {/* Last Essay detailed feedback */}
            {essays.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-emerald-800 uppercase tracking-wider border-b border-slate-200 pb-1.5">
                  Latest Academic Writing Evaluation
                </h3>

                {(() => {
                  const lastEssay = essays[essays.length - 1];
                  return (
                    <div className="border border-slate-100 p-5 rounded-lg space-y-4 bg-slate-50/50">
                      <div>
                        <span className="text-[10px] text-slate-400">TITLE: "{lastEssay.title}"</span>
                        <p className="text-xs italic text-slate-500 mt-1 font-sans">
                          "{lastEssay.originalText}"
                        </p>
                      </div>

                      {lastEssay.metrics.cefrScores && (
                        <div className="grid grid-cols-4 gap-2 text-center bg-white p-2.5 rounded border border-slate-100/60">
                          <div>
                            <p className="text-[8px] text-slate-400 font-bold uppercase tracking-wide">Task Achievement</p>
                            <p className="text-xs font-black text-emerald-600">{lastEssay.metrics.cefrScores.taskAchievement}</p>
                          </div>
                          <div>
                            <p className="text-[8px] text-slate-400 font-bold uppercase tracking-wide">Grammar Score</p>
                            <p className="text-xs font-black text-indigo-600">{lastEssay.metrics.cefrScores.grammar}</p>
                          </div>
                          <div>
                            <p className="text-[8px] text-slate-400 font-bold uppercase tracking-wide">Vocabulary Score</p>
                            <p className="text-xs font-black text-amber-600">{lastEssay.metrics.cefrScores.vocabulary}</p>
                          </div>
                          <div>
                            <p className="text-[8px] text-slate-400 font-bold uppercase tracking-wide">Coherence</p>
                            <p className="text-xs font-black text-sky-600">{lastEssay.metrics.cefrScores.cohesionCoherence}</p>
                          </div>
                        </div>
                      )}

                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        <p className="text-xs font-bold text-slate-700">Teacher's Evaluation Summary:</p>
                        <div className="bg-white p-3 rounded border border-slate-100">
                          <BilingualText text={lastEssay.feedback.overall} viClassName="text-xs text-slate-600" />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 pt-2">
                        <div>
                          <p className="text-[10px] font-bold text-emerald-700 uppercase">Key Strengths</p>
                          <ul className="text-xs text-slate-600 space-y-1 mt-1">
                            {lastEssay.feedback.strengths.slice(0, 2).map((str, i) => (
                              <li key={i} className="flex items-start space-x-1">
                                <span className="text-emerald-500 font-bold shrink-0 mt-0.5">✓</span>
                                <BilingualText text={str} className="flex-1" />
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-blue-700 uppercase">Key Practice Goals</p>
                          <ul className="text-xs text-slate-600 space-y-1 mt-1">
                            {lastEssay.feedback.improvements.slice(0, 2).map((imp, i) => (
                              <li key={i} className="flex items-start space-x-1">
                                <span className="text-blue-500 font-bold shrink-0 mt-0.5">•</span>
                                <BilingualText text={imp} className="flex-1" />
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Conference Signature Block */}
            <div className="pt-10 border-t border-slate-200 grid grid-cols-2 gap-12 text-center text-xs text-slate-400">
              <div className="space-y-6">
                <div className="border-b border-slate-200 h-10 w-full" />
                <p>Teacher Signature</p>
              </div>
              <div className="space-y-6">
                <div className="border-b border-slate-200 h-10 w-full" />
                <p>Parent/Guardian Signature</p>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* EDIT STUDENT MODAL */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-xl shadow-xl border border-slate-100 max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto text-left">
            <h3 className="text-lg font-bold text-slate-800">
              {lang === "vi" ? "Chỉnh sửa hồ sơ học sinh" : "Edit Student Profile"}
            </h3>

            {editValidationError && (
              <div className="p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs rounded-lg font-medium">
                {editValidationError}
              </div>
            )}
            
            <form onSubmit={handleUpdateStudentSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Mã số học sinh (Student ID)" : "Student ID"} *
                </label>
                <input
                  type="text"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  placeholder="e.g. HS00125 or FPT-10A1-023"
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500 font-mono`}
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
                      setEditValidationError("");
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
                  <input
                    type="text"
                    value={studentClass}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStudentClass(val);
                      setEditValidationError("");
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
                  placeholder={lang === "vi" ? "Ghi chú..." : "Notes..."}
                  rows={2}
                  className={`block w-full py-2 px-3 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-${themeColors.primary}-500`}
                />
              </div>

              <div className="flex space-x-2.5 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {lang === "vi" ? "Hủy" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className={`py-2 px-4 ${themeColors.bgBtn} text-white text-sm font-semibold rounded-lg cursor-pointer`}
                >
                  {lang === "vi" ? "Lưu thay đổi" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Page Zoom Preview Modal */}
      {zoomedPage && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden relative border border-slate-100">
            {/* Header bar */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wide">
                  {lang === "vi" ? "Xem Chi Tiết Trang" : "Page Preview"}
                </h3>
                <p className="text-[10px] text-slate-400">
                  {zoomedPage.name}
                </p>
              </div>
              <div className="flex items-center space-x-3">
                {/* Custom magnification controls */}
                <div className="flex items-center bg-slate-200/60 rounded-lg p-1 space-x-1">
                  <button
                    type="button"
                    onClick={() => {
                      const img = document.querySelector(".zoom-canvas-container img") as HTMLImageElement;
                      if (img) {
                        const currentScale = parseFloat(img.dataset.scale || "1.0");
                        const newScale = Math.max(0.5, currentScale - 0.25);
                        img.style.transform = `scale(${newScale}) rotate(${zoomedPage.rotation}deg)`;
                        img.dataset.scale = newScale.toString();
                      }
                    }}
                    className="p-1.5 hover:bg-white text-slate-600 hover:text-slate-800 rounded transition-colors cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <span className="text-[10px] font-bold text-slate-500 w-12 text-center select-none">
                    {lang === "vi" ? "Thu phóng" : "Scale"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const img = document.querySelector(".zoom-canvas-container img") as HTMLImageElement;
                      if (img) {
                        const currentScale = parseFloat(img.dataset.scale || "1.0");
                        const newScale = Math.min(3.0, currentScale + 0.25);
                        img.style.transform = `scale(${newScale}) rotate(${zoomedPage.rotation}deg)`;
                        img.dataset.scale = newScale.toString();
                      }
                    }}
                    className="p-1.5 hover:bg-white text-slate-600 hover:text-slate-800 rounded transition-colors cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                </div>
                
                <button
                  type="button"
                  onClick={() => setZoomedPage(null)}
                  className="p-1.5 hover:bg-slate-200 text-slate-500 hover:text-slate-800 rounded-lg transition-colors cursor-pointer"
                  title="Close"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>

            {/* Display stage */}
            <div className="flex-1 bg-slate-900/5 overflow-auto p-6 flex items-center justify-center zoom-canvas-container select-none min-h-[300px]">
              <img
                src={zoomedPage.dataUrl}
                alt={zoomedPage.name}
                data-scale="1.0"
                style={{ transform: `scale(1) rotate(${zoomedPage.rotation}deg)` }}
                className="max-h-[60vh] max-w-full object-contain shadow-md rounded border border-slate-200/50 bg-white transition-transform duration-150"
                referrerPolicy="no-referrer"
              />
            </div>

            {/* Footer */}
            <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setZoomedPage(null)}
                className="py-2 px-4 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold rounded-lg cursor-pointer"
              >
                {lang === "vi" ? "Đóng" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE ESSAY CONFIRMATION MODAL */}
      {essayToDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-xl shadow-xl border border-slate-100 max-w-md w-full p-6 space-y-4 text-left">
            <h3 className="text-lg font-bold text-slate-800 flex items-center space-x-2">
              <Trash2 className="h-5 w-5 text-rose-500" />
              <span>{lang === "vi" ? "Xóa Bài viết Đánh giá" : "Delete Assessment"}</span>
            </h3>

            <div className="space-y-2">
              <p className="text-sm text-slate-600 leading-relaxed">
                {lang === "vi"
                  ? `Bạn có chắc chắn muốn xóa vĩnh viễn bài viết "${essayToDelete.title}" khỏi Học bạ (Graded Essay Archive) không?`
                  : `Are you sure you want to permanently delete this assessment "${essayToDelete.title}" from the Graded Essay Archive?`}
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                {lang === "vi"
                  ? "Hành động này sẽ xóa toàn bộ kết quả phân tích, lỗi ngữ pháp, phản hồi chi tiết và các đề xuất sư phạm liên quan."
                  : "This action will delete all analysis results, grammatical errors, detailed feedback, and associated pedagogical recommendations."}
              </p>
            </div>

            <p className="text-xs text-rose-600 font-semibold bg-rose-50 border border-rose-100 rounded-lg p-3">
              {lang === "vi"
                ? "Hành động này không thể hoàn tác."
                : "This action cannot be undone."}
            </p>

            <div className="flex space-x-2.5 justify-end pt-2">
              <button
                type="button"
                onClick={() => setEssayToDelete(null)}
                disabled={isDeletingEssay}
                className="py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50"
              >
                {lang === "vi" ? "Hủy" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isDeletingEssay}
                className="py-2 px-4 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-lg cursor-pointer flex items-center space-x-2 disabled:opacity-50"
              >
                {isDeletingEssay ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                <span>{lang === "vi" ? "Xóa" : "Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE STUDENT CONFIRMATION MODAL */}
      {showDeleteStudentConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 transform transition-all">
            <div className="flex items-center space-x-3 text-rose-600 mb-4">
              <div className="p-3 bg-rose-100/80 rounded-2xl">
                <Trash2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {lang === "vi" ? "Delete Student / Xóa Học Sinh" : "Delete Student"}
                </h3>
                <p className="text-xs text-slate-500 font-semibold">
                  {lang === "vi" ? "Xác nhận xóa hồ sơ học sinh" : "Confirm student profile removal"}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-2 mb-6 bg-slate-50/80 p-4 rounded-xl border border-slate-200/60 leading-relaxed">
              <p className="font-bold text-slate-800">
                {lang === "vi"
                  ? `Bạn có chắc chắn muốn xóa học sinh "${student.name}" không?`
                  : `Are you sure you want to delete student "${student.name}"?`}
              </p>
              <p className="text-slate-500">
                {lang === "vi"
                  ? "Hành động này sẽ xóa học sinh khỏi danh sách lớp, xóa toàn bộ học bạ và không thể hoàn tác."
                  : "This action will remove the student from the class roster and cannot be undone."}
              </p>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDeletingStudent}
                onClick={() => setShowDeleteStudentConfirmModal(false)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                {lang === "vi" ? "Hủy" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={isDeletingStudent}
                onClick={async () => {
                  if (!onDeleteStudent) return;
                  setIsDeletingStudent(true);
                  try {
                    await onDeleteStudent(student.id);
                    setShowDeleteStudentConfirmModal(false);
                    onBack();
                  } catch (err: any) {
                    setIsDeletingStudent(false);
                    if (showToast) {
                      showToast(
                        err.message || (lang === "vi" ? "Không thể xóa học sinh này." : "Unable to delete this student."),
                        "alert"
                      );
                    }
                  }
                }}
                className="px-5 py-2.5 text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md cursor-pointer transition-all flex items-center space-x-1.5"
              >
                {isDeletingStudent ? (
                  <span>{lang === "vi" ? "Đang xóa..." : "Deleting..."}</span>
                ) : (
                  <span>{lang === "vi" ? "Xóa Học Sinh" : "Delete Student"}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Validation Reminder Modal */}
      <ValidationReminderModal
        isOpen={validationModal.isOpen}
        onClose={() => setValidationModal((prev) => ({ ...prev, isOpen: false }))}
        title={validationModal.title}
        message={validationModal.message}
        missingFields={validationModal.missingFields}
        lang={lang}
      />

      {/* Google Drive Troubleshooting Modal */}
      <GoogleDriveTroubleshootingModal
        isOpen={showDriveTroubleshootingModal}
        onClose={() => setShowDriveTroubleshootingModal(false)}
        lang={lang}
        errorDetail={driveTroubleshootingError}
        userEmail={user?.googleDriveEmail || user?.email}
        onRetry={async () => {
          setShowDriveTroubleshootingModal(false);
          await ensureGoogleAuth(true);
        }}
      />
    </div>
  );
}
