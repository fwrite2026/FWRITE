import { Essay, CriterionAssessment, AssessmentType } from "../types";

/**
 * Calculates official IELTS Band Score according to official IELTS rounding rules:
 * - Average of the 4 criteria: (TA/TR + CC + LR + GRA) / 4
 * - Rounding rules:
 *   .125 -> rounds DOWN to .0 (e.g. 6.125 -> 6.0)
 *   .25 -> rounds UP to .5 (e.g. 6.25 -> 6.5)
 *   .375 -> rounds UP to .5 (e.g. 6.375 -> 6.5)
 *   .50 -> stays at .5 (e.g. 6.5 -> 6.5)
 *   .625 -> rounds DOWN to .5 (e.g. 6.625 -> 6.5)
 *   .75 -> rounds UP to next whole band 1.0 (e.g. 6.75 -> 7.0)
 *   .875 -> rounds UP to next whole band 1.0 (e.g. 6.875 -> 7.0)
 */
export function calculateIeltsBandScore(criteria: { score: number }[]): number {
  if (!criteria || criteria.length === 0) return 6.5;
  const sum = criteria.reduce((acc, c) => acc + (Number(c.score) || 0), 0);
  const avg = sum / criteria.length;

  const roundedAvg = Math.round(avg * 1000) / 1000;
  const floor = Math.floor(roundedAvg);
  const diff = Math.round((roundedAvg - floor) * 1000) / 1000;

  if (diff < 0.25) return floor;               // .0, .125 -> floor (.0)
  if (diff < 0.75) return floor + 0.50;        // .25, .375, .50, .625 -> floor + 0.5
  return floor + 1.0;                          // .75, .875 -> floor + 1.0
}

export function formatIeltsBand(score: number): string {
  return score.toFixed(1);
}

export interface ScoreDisplayResult {
  title: string;
  scoreDisplay: string;
  scoreValue: number;
  maxScoreDisplay?: string;
  assessmentType: AssessmentType;
}

/**
 * Returns standardized result title and score display format based on assessment type.
 */
export function getEssayOverallScoreDisplay(
  essay: Partial<Essay> & { metrics?: Essay["metrics"] },
  lang: string = "en"
): ScoreDisplayResult {
  const metrics = essay.metrics || {} as Essay["metrics"];
  const currentType: AssessmentType = metrics.assessmentType || essay.assessmentType || "paragraph";
  const criteriaList: CriterionAssessment[] = metrics.criterionAssessments || [];

  if (currentType === "ielts_task1" || currentType === "ielts_task2") {
    let bandScore = metrics.overallIeltsBand;
    if (criteriaList.length > 0) {
      bandScore = calculateIeltsBandScore(criteriaList);
    }
    if (bandScore === undefined) bandScore = 6.5;

    return {
      title: "Overall IELTS Band Score",
      scoreDisplay: formatIeltsBand(bandScore),
      scoreValue: bandScore,
      assessmentType: currentType
    };
  }

  if (currentType === "custom_rubric") {
    let score = metrics.overallCustomScore?.score;
    let maxScore = metrics.overallCustomScore?.maxScore;

    if (score === undefined || maxScore === undefined) {
      if (criteriaList.length > 0) {
        score = Math.round(criteriaList.reduce((acc, c) => acc + (c.score || 0), 0) * 10) / 10;
        maxScore = Math.round(criteriaList.reduce((acc, c) => acc + (c.maxScore || 10), 0) * 10) / 10;
      } else {
        score = 8;
        maxScore = 10;
      }
    }

    return {
      title: "Overall Writing Score",
      scoreDisplay: `${score} / ${maxScore}`,
      scoreValue: score,
      maxScoreDisplay: `${maxScore}`,
      assessmentType: currentType
    };
  }

  // Default: Paragraph Writing
  let pScore = metrics.overallScore;
  if (pScore === undefined && criteriaList.length > 0) {
    const sumMax = criteriaList.reduce((acc, c) => acc + (c.maxScore || 10), 0);
    const sumScore = criteriaList.reduce((acc, c) => acc + (c.score || 0), 0);
    pScore = sumMax === 10 ? Math.round(sumScore * 10) / 10 : Math.round((sumScore / sumMax * 10) * 10) / 10;
  }
  if (pScore === undefined) {
    pScore = metrics.vocabularyScore || 7.0;
  }

  return {
    title: "Overall Writing Score",
    scoreDisplay: `${pScore} / 10`,
    scoreValue: pScore,
    maxScoreDisplay: "10",
    assessmentType: currentType
  };
}

export interface ExtractedCriterionScore {
  name: string;
  key?: string;
  score: number;
  maxScore: number;
  cefrLevel?: string;
}

export interface ExtractedEssayMetrics {
  assessmentType: AssessmentType;
  overallScore: number;
  overallScoreDisplay: string;
  overallScoreMax?: number;
  overallCefr: string;
  criteria: ExtractedCriterionScore[];
}

/**
 * Robust helper to extract overall score, CEFR, and criteria sub-scores from any Essay object,
 * handling IELTS (0.0-9.0), custom rubrics, and paragraph writing.
 */
export function extractEssayDetailedMetrics(essay: any, lang: string = "en"): ExtractedEssayMetrics {
  const isVi = lang === "vi";
  if (!essay || (!essay.metrics && essay.overallScore === undefined && essay.overallIeltsBand === undefined)) {
    return {
      assessmentType: "paragraph",
      overallScore: 6.0,
      overallScoreDisplay: "6.0 / 10",
      overallCefr: "A2",
      criteria: []
    };
  }

  const metrics = essay.metrics || {};
  const assessmentType: AssessmentType = metrics.assessmentType || essay.assessmentType || "paragraph";
  const overallCefr = metrics.overallCefr || essay.writingEnhancement?.currentCefr || "A2";
  const criterionAssessments: CriterionAssessment[] = metrics.criterionAssessments || [];

  let overallScore = 6.0;
  let overallScoreDisplay = "";
  let overallScoreMax: number | undefined = undefined;
  let criteria: ExtractedCriterionScore[] = [];

  if (assessmentType === "ielts_task1" || assessmentType === "ielts_task2") {
    if (criterionAssessments.length > 0) {
      overallScore = calculateIeltsBandScore(criterionAssessments);
    } else if (metrics.overallIeltsBand !== undefined) {
      overallScore = metrics.overallIeltsBand;
    } else if (essay.overallIeltsBand !== undefined) {
      overallScore = essay.overallIeltsBand;
    } else {
      overallScore = 6.5;
    }
    overallScoreDisplay = `Band ${formatIeltsBand(overallScore)}`;

    if (criterionAssessments.length > 0) {
      criteria = criterionAssessments.map(c => ({
        name: c.criterionName,
        score: Number(c.score) || 0,
        maxScore: Number(c.maxScore) || 9,
        cefrLevel: c.cefrLevel
      }));
    } else if (metrics.ieltsScores) {
      criteria = [
        { name: isVi ? "Hoàn thành đề bài" : "Task Achievement", key: "task", score: Number(metrics.ieltsScores.taskResponseOrAchievement) || 6.0, maxScore: 9 },
        { name: isVi ? "Mạch lạc & Liên kết" : "Coherence & Cohesion", key: "coherence", score: Number(metrics.ieltsScores.coherenceCoherence) || 6.0, maxScore: 9 },
        { name: isVi ? "Vốn từ vựng" : "Lexical Resource", key: "vocabulary", score: Number(metrics.ieltsScores.lexicalResource) || 6.0, maxScore: 9 },
        { name: isVi ? "Ngữ pháp" : "Grammatical Range", key: "grammar", score: Number(metrics.ieltsScores.grammaticalRangeAccuracy) || 6.0, maxScore: 9 },
      ];
    } else {
      criteria = [
        { name: isVi ? "Hoàn thành đề bài" : "Task Achievement", key: "task", score: Number(metrics.taskAchievementAssessment?.score) || 6.0, maxScore: 9 },
        { name: isVi ? "Mạch lạc & Liên kết" : "Coherence & Cohesion", key: "coherence", score: Number(metrics.coherenceAssessment?.score) || 6.0, maxScore: 9 },
        { name: isVi ? "Vốn từ vựng" : "Lexical Resource", key: "vocabulary", score: Number(metrics.vocabularyAssessment?.score ?? metrics.vocabularyScore) || 6.0, maxScore: 9 },
        { name: isVi ? "Ngữ pháp" : "Grammatical Range", key: "grammar", score: Number(metrics.grammarAssessment?.score) || 6.0, maxScore: 9 },
      ];
    }
  } else if (assessmentType === "custom_rubric") {
    if (metrics.overallCustomScore?.score !== undefined) {
      overallScore = metrics.overallCustomScore.score;
      overallScoreMax = metrics.overallCustomScore.maxScore;
    } else if (criterionAssessments.length > 0) {
      overallScore = Math.round(criterionAssessments.reduce((acc, c) => acc + (c.score || 0), 0) * 10) / 10;
      overallScoreMax = Math.round(criterionAssessments.reduce((acc, c) => acc + (c.maxScore || 10), 0) * 10) / 10;
    } else {
      overallScore = 8.0;
      overallScoreMax = 10;
    }
    overallScoreDisplay = `${overallScore} / ${overallScoreMax || 10}`;

    if (criterionAssessments.length > 0) {
      criteria = criterionAssessments.map(c => ({
        name: c.criterionName,
        score: Number(c.score) || 0,
        maxScore: Number(c.maxScore) || 10,
        cefrLevel: c.cefrLevel
      }));
    }
  } else {
    // paragraph writing
    if (metrics.overallScore !== undefined) {
      overallScore = metrics.overallScore;
    } else if (criterionAssessments.length > 0) {
      const sumMax = criterionAssessments.reduce((acc, c) => acc + (c.maxScore || 10), 0);
      const sumScore = criterionAssessments.reduce((acc, c) => acc + (c.score || 0), 0);
      overallScore = sumMax === 10 ? Math.round(sumScore * 10) / 10 : Math.round((sumScore / sumMax * 10) * 10) / 10;
    } else {
      overallScore = metrics.vocabularyScore || 7.0;
    }
    overallScoreDisplay = `${overallScore} / 10`;

    if (criterionAssessments.length > 0) {
      criteria = criterionAssessments.map(c => ({
        name: c.criterionName,
        score: Number(c.score) || 0,
        maxScore: Number(c.maxScore) || 10,
        cefrLevel: c.cefrLevel
      }));
    } else {
      criteria = [
        { name: isVi ? "Hoàn thành đề bài" : "Task Achievement", key: "task", score: Number(metrics.taskAchievementAssessment?.score) || 6.0, maxScore: 10 },
        { name: isVi ? "Mạch lạc & Liên kết" : "Coherence & Cohesion", key: "coherence", score: Number(metrics.coherenceAssessment?.score) || 6.0, maxScore: 10 },
        { name: isVi ? "Vốn từ vựng" : "Vocabulary", key: "vocabulary", score: Number(metrics.vocabularyAssessment?.score ?? metrics.vocabularyScore) || 6.0, maxScore: 10 },
        { name: isVi ? "Ngữ pháp" : "Grammar", key: "grammar", score: Number(metrics.grammarAssessment?.score) || 6.0, maxScore: 10 },
      ];
    }
  }

  return {
    assessmentType,
    overallScore,
    overallScoreDisplay,
    overallScoreMax,
    overallCefr,
    criteria
  };
}
