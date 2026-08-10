export interface User {
  id: string;
  email: string;
  name: string;
  role?: 'admin' | 'teacher' | 'parent' | 'student';
  status?: 'active' | 'pending' | 'disabled' | 'suspended';
  accessCode?: string;
  title?: 'Mr.' | 'Ms./Mrs.';
  school?: string;
  userClass?: string;
  profilePicture?: string;
  gender?: 'male' | 'female';
  mustChangePassword?: boolean;
  hasPassword?: boolean;
  googleLinked?: boolean;
  googleDriveConnected?: boolean;
  googleDriveEmail?: string;
  googleDriveAccessToken?: string;
  googleDriveUpdatedAt?: string;
  createdAt?: string;
}

export interface Student {
  id: string;
  studentCode?: string; // Mandatory Student ID assigned by school
  name: string;
  grade: string;
  notes: string;
  createdAt: string;
  studentClass?: string;
  classId?: string; // Reference to StudentClass
  academicYear?: string;
  studentEmail?: string;
  parentEmail?: string;
}

export interface StudentClass {
  id: string;
  teacherId: string;
  name: string;
  gradeLevel?: string;
  academicYear?: string;
  description?: string;
  createdAt: string;
}

export type AssessmentType = "paragraph" | "ielts_task2" | "ielts_task1" | "custom_rubric";

export interface CustomRubricDescriptor {
  id: string;
  score: number;
  label?: string; // e.g., "Exceeds Expectations", "Meets Expectations", "Developing"
  description: string;
}

export interface CustomRubricCriterion {
  id: string;
  name: string;
  maxScore: number;
  description?: string;
  descriptors?: CustomRubricDescriptor[];
}

export interface RubricTemplate {
  id: string;
  title?: string;
  name?: string;
  description?: string;
  criteria: CustomRubricCriterion[];
}

export interface CriterionAssessment {
  criterionId?: string;
  criterionName: string;
  score: number; // e.g. 6.5 for IELTS, 8 for 10-pt scale, or custom awarded score
  maxScore?: number; // e.g. 9.0 for IELTS, 10 for Paragraph, or custom max score
  cefrLevel?: string;
  explanation: string;
  strengths: string[];
  improvements: string[];
  evidence?: string[];
  selectedDescriptorText?: string;
  nextDescriptorText?: string;
}

export interface CategoryAssessment {
  cefrLevel: string; // e.g., "A1", "A2", "B1", "B2", "C1", "C2"
  score: number; // e.g., 0-10 or 0-100 score
  explanation: string; // Vietnamese first, English below
  strengths: string[];
  improvements: string[];
}

export interface EssayMetric {
  wordCount: number;
  vocabularyScore: number;
  errorCount: number;
  readability: string;
  assessmentType?: AssessmentType;
  overallScore?: number; // Normalized 0-10 score
  overallCefr?: string; // Overall estimated CEFR level (A1-C2)
  overallIeltsBand?: number; // Overall IELTS Band score (e.g. 6.5)
  overallCustomScore?: { score: number; maxScore: number }; // Overall custom score
  
  // Category assessments for Paragraph Writing
  vocabularyAssessment?: CategoryAssessment;
  grammarAssessment?: CategoryAssessment;
  coherenceAssessment?: CategoryAssessment;
  taskAchievementAssessment?: CategoryAssessment;

  // Generic criterion assessments list covering all criteria
  criterionAssessments?: CriterionAssessment[];

  targetCefr?: string;
  targetIeltsBand?: number;
  cefrScores?: {
    taskAchievement: string; // e.g. "A1", "A2", "B1", "B2", "C1", "C2"
    grammar: string;
    vocabulary: string;
    cohesionCoherence: string;
  };
  ieltsScores?: {
    taskResponseOrAchievement: number;
    coherenceCoherence: number;
    lexicalResource: number;
    grammaticalRangeAccuracy: number;
  };
}

export interface EssayFeedback {
  overall: string;
  strengths: string[];
  improvements: string[];
  howToImprove?: string[]; // Practical recommendations to immediately apply
  commonTask1Issues?: string[]; // Specifically for IELTS Task 1 (missing overview, trend errors, etc.)
}

export interface Suggestion {
  original: string;
  corrected: string;
  explanation: string;
  type: string;
  originalSentence?: string;
  incorrectPart?: string;
  learningTip?: string;
}

export interface EnhancedSentence {
  originalSentence: string;
  enhancedSentence: string;
  whyBetter: string; // Explaining how the revised sentence improves the writing
  learningNote: string; // Pedagogical note of what the student can learn
}

export interface WritingEnhancement {
  currentCefr?: string;
  targetCefr?: string;
  currentBand?: string; // e.g. "Band 6.0" or "B1"
  targetBand?: string;  // e.g. "Band 7.0" or "B2"
  enhancedSentences: EnhancedSentence[];
  howToReachTarget: string[]; // 4-6 personalized recommendations
  vocabUpgrades?: Array<{ original: string; upgrade: string }>; // 5-10 phrase/word upgrades for practice
}

export interface Essay {
  id: string;
  studentId: string;
  teacherId: string;
  title: string;
  writingTask?: string; // The writing task prompt
  assessmentType?: AssessmentType;
  customRubric?: CustomRubricCriterion[];
  originalText: string;
  overallIeltsBand?: number;
  overallScore?: number;
  analyzedAt: string;
  metrics: EssayMetric;
  feedback: EssayFeedback;
  suggestions: Suggestion[];
  writingEnhancement?: WritingEnhancement;
  isExportedToPdf?: boolean;
  isEmailed?: boolean;
  isUploadedToDrive?: boolean;
  isPortfolio?: boolean;
}

export interface Meeting {
  id: string;
  studentId: string;
  dateTime: string;
  notes: string;
  notified: boolean;
  createdAt: string;
}
