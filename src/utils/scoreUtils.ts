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

/**
 * Determines overall CEFR level holistically across all individual criteria levels.
 * Prevents artificial inflation (where 1 advanced word inflates overall to C1 when all other skills are B2).
 */
export function calculateHolisticCefr(cefrLevels: string[]): string {
  if (!cefrLevels || cefrLevels.length === 0) return "A2";
  const map: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
  const reverseMap: Record<number, string> = { 1: "A1", 2: "A2", 3: "B1", 4: "B2", 5: "C1", 6: "C2" };

  const nums = cefrLevels
    .map(lvl => map[(lvl || "").toUpperCase()] || 0)
    .filter(n => n > 0)
    .sort((a, b) => a - b);

  if (nums.length === 0) return "A2";

  for (let lvl = 6; lvl >= 1; lvl--) {
    const atLeastL = nums.filter(n => n >= lvl).length;
    if (atLeastL >= Math.ceil(nums.length * 0.75) || (nums.length >= 3 && atLeastL >= nums.length - 1)) {
      return reverseMap[lvl];
    }
  }

  const midIndex = Math.floor((nums.length - 1) / 2);
  return reverseMap[nums[midIndex]] || "A2";
}

/**
 * Strictly aligns and sanitizes criterion assessments against a teacher's custom rubric.
 * Snaps scores to exact performance descriptor levels created by the user and ensures
 * exact matching of criterion names, max scores, and selected descriptor texts.
 */
export function alignAndSanitizeCustomRubric(
  rawCriteriaList: any[],
  customRubric: any[]
): { alignedCriteria: CriterionAssessment[]; overallScore: number; maxScore: number } {
  if (!customRubric || !Array.isArray(customRubric) || customRubric.length === 0) {
    const totalAwarded = Math.round((rawCriteriaList || []).reduce((sum: number, c: any) => sum + (Number(c.score) || 0), 0) * 10) / 10;
    const totalMax = Math.round((rawCriteriaList || []).reduce((sum: number, c: any) => sum + (Number(c.maxScore) || 10), 0) * 10) / 10;
    return {
      alignedCriteria: rawCriteriaList || [],
      overallScore: totalAwarded || 8,
      maxScore: totalMax || 10
    };
  }

  const alignedCriteria: CriterionAssessment[] = [];

  for (const rubricCriterion of customRubric) {
    const cNameLower = (rubricCriterion.name || "").trim().toLowerCase();
    const cId = rubricCriterion.id;

    // Find matching raw criterion assessment from AI model output
    let matchedRaw = (rawCriteriaList || []).find((raw: any) => {
      if (raw.criterionId && raw.criterionId === cId) return true;
      if (raw.criterionName && (raw.criterionName || "").trim().toLowerCase() === cNameLower) return true;
      if (raw.criterionName && ((raw.criterionName || "").toLowerCase().includes(cNameLower) || cNameLower.includes((raw.criterionName || "").toLowerCase()))) return true;
      return false;
    });

    const descriptors = Array.isArray(rubricCriterion.descriptors) && rubricCriterion.descriptors.length > 0
      ? [...rubricCriterion.descriptors].sort((a: any, b: any) => Number(b.score) - Number(a.score))
      : [];

    const criterionMaxScore = descriptors.length > 0
      ? Math.max(...descriptors.map((d: any) => Number(d.score) || 0))
      : (Number(rubricCriterion.maxScore) || 10);

    let finalScore = criterionMaxScore;
    let selectedDescriptorText = "";
    let nextDescriptorText = "";

    if (descriptors.length > 0) {
      if (matchedRaw) {
        const rawScore = Number(matchedRaw.score);
        const rawSelectedText = (matchedRaw.selectedDescriptorText || matchedRaw.explanation || "").toLowerCase();

        // 1. Try exact or partial descriptor text match
        let matchedDescriptor = descriptors.find((d: any) =>
          d.description && rawSelectedText && rawSelectedText.includes(d.description.toLowerCase().trim())
        );

        // 2. If no text match, find descriptor with closest numerical score
        if (!matchedDescriptor) {
          if (!isNaN(rawScore)) {
            let minDiff = Infinity;
            descriptors.forEach((d: any) => {
              const diff = Math.abs(Number(d.score) - rawScore);
              if (diff < minDiff) {
                minDiff = diff;
                matchedDescriptor = d;
              }
            });
          }
        }

        if (!matchedDescriptor) {
          matchedDescriptor = descriptors[0];
        }

        finalScore = Number(matchedDescriptor.score);
        selectedDescriptorText = matchedDescriptor.description || "";

        // Find next descriptor (higher target level)
        const idx = descriptors.findIndex((d: any) => d.id === matchedDescriptor!.id || (d.score === matchedDescriptor!.score && d.description === matchedDescriptor!.description));
        if (idx > 0) {
          nextDescriptorText = descriptors[idx - 1].description || "";
        }
      } else {
        // AI model omitted this criterion completely -> default to top/middle level
        const defaultDesc = descriptors[Math.min(1, descriptors.length - 1)];
        finalScore = Number(defaultDesc.score);
        selectedDescriptorText = defaultDesc.description || "";
        if (descriptors.length > 1 && defaultDesc !== descriptors[0]) {
          nextDescriptorText = descriptors[0].description || "";
        }
      }
    } else {
      // No explicit descriptors array, only numerical maxScore
      if (matchedRaw) {
        const rawScore = Number(matchedRaw.score);
        finalScore = !isNaN(rawScore) ? Math.min(criterionMaxScore, Math.max(0, rawScore)) : criterionMaxScore;
        selectedDescriptorText = matchedRaw.selectedDescriptorText || matchedRaw.explanation || "";
        nextDescriptorText = matchedRaw.nextDescriptorText || "";
      } else {
        finalScore = Math.round(criterionMaxScore * 0.8 * 10) / 10;
      }
    }

    alignedCriteria.push({
      criterionId: cId,
      criterionName: rubricCriterion.name,
      score: Math.round(finalScore * 10) / 10,
      maxScore: Math.round(criterionMaxScore * 10) / 10,
      selectedDescriptorText: selectedDescriptorText || matchedRaw?.selectedDescriptorText || undefined,
      nextDescriptorText: nextDescriptorText || matchedRaw?.nextDescriptorText || undefined,
      evidence: Array.isArray(matchedRaw?.evidence) ? matchedRaw.evidence : [],
      explanation: matchedRaw?.explanation || selectedDescriptorText || `Đạt mức mô tả (${finalScore}/${criterionMaxScore}) cho tiêu chí "${rubricCriterion.name}".`,
      strengths: Array.isArray(matchedRaw?.strengths) && matchedRaw.strengths.length > 0
        ? matchedRaw.strengths
        : [`Bài viết đáp ứng các yêu cầu đặt ra cho tiêu chí "${rubricCriterion.name}".`],
      improvements: Array.isArray(matchedRaw?.improvements) && matchedRaw.improvements.length > 0
        ? matchedRaw.improvements
        : [nextDescriptorText ? `Hướng đến mức tiếp theo: "${nextDescriptorText}"` : `Duy trì và phát huy tiêu chuẩn cho tiêu chí "${rubricCriterion.name}".`]
    });
  }

  const overallScore = Math.round(alignedCriteria.reduce((sum, c) => sum + c.score, 0) * 10) / 10;
  const maxScore = Math.round(alignedCriteria.reduce((sum, c) => sum + c.maxScore, 0) * 10) / 10;

  return { alignedCriteria, overallScore, maxScore };
}

export interface SanitizeResult {
  essay: any;
  isValid: boolean;
  errors: string[];
}

/**
 * Validates and sanitizes an essay metrics object before display or PDF export.
 * Enforces single source of truth rules:
 * 1. Criterion score <= Criterion maxScore
 * 2. Total score = sum of criterion scores
 * 3. Total maxScore = sum of criterion maxScores
 * 4. Overall CEFR level is consistent across dimensions
 */
export function validateAndSanitizeEssayMetrics(essay: any): SanitizeResult {
  const errors: string[] = [];
  if (!essay) {
    return { essay, isValid: false, errors: ["Essay object is null or undefined"] };
  }

  const sanitized = JSON.parse(JSON.stringify(essay));
  if (!sanitized.metrics) {
    sanitized.metrics = {};
  }

  const metrics = sanitized.metrics;
  const assessmentType: AssessmentType = metrics.assessmentType || sanitized.assessmentType || "paragraph";
  metrics.assessmentType = assessmentType;

  const rubric = sanitized.customRubric || metrics.customRubric;

  let criteria: CriterionAssessment[] = Array.isArray(metrics.criterionAssessments) ? metrics.criterionAssessments : [];

  if (assessmentType === "custom_rubric" && rubric && Array.isArray(rubric) && rubric.length > 0) {
    const { alignedCriteria, overallScore, maxScore } = alignAndSanitizeCustomRubric(criteria, rubric);
    criteria = alignedCriteria;
    metrics.criterionAssessments = criteria;
    metrics.overallCustomScore = { score: overallScore, maxScore };
  } else if (criteria.length > 0) {
    criteria = criteria.map((c: any, index: number) => {
      const maxScore = Number(c.maxScore) > 0 ? Number(c.maxScore) : (assessmentType === "ielts_task1" || assessmentType === "ielts_task2" ? 9 : 10);
      let score = Number(c.score);
      if (isNaN(score)) score = 0;

      if (score > maxScore) {
        errors.push(`Criterion "${c.criterionName || index}" score (${score}) exceeded maxScore (${maxScore}). Clamped to ${maxScore}.`);
        score = maxScore;
      }
      if (score < 0) {
        errors.push(`Criterion "${c.criterionName || index}" score (${score}) was below 0. Clamped to 0.`);
        score = 0;
      }

      return {
        ...c,
        score: Math.round(score * 10) / 10,
        maxScore: Math.round(maxScore * 10) / 10,
      };
    });
    metrics.criterionAssessments = criteria;
  }

  if (assessmentType === "custom_rubric") {
    if (criteria.length > 0) {
      const sumAwarded = Math.round(criteria.reduce((acc, c) => acc + (c.score || 0), 0) * 10) / 10;
      const sumMax = Math.round(criteria.reduce((acc, c) => acc + (c.maxScore || 0), 0) * 10) / 10;

      if (metrics.overallCustomScore) {
        if (metrics.overallCustomScore.score !== sumAwarded || metrics.overallCustomScore.maxScore !== sumMax) {
          errors.push(`Overall Custom Rubric score mismatch. Updated from ${metrics.overallCustomScore.score}/${metrics.overallCustomScore.maxScore} to ${sumAwarded}/${sumMax}.`);
        }
      }
      metrics.overallCustomScore = {
        score: sumAwarded,
        maxScore: sumMax
      };
    } else if (!metrics.overallCustomScore) {
      metrics.overallCustomScore = { score: 8, maxScore: 10 };
    }
  } else if (assessmentType === "ielts_task1" || assessmentType === "ielts_task2") {
    if (criteria.length > 0) {
      const calculatedIelts = calculateIeltsBandScore(criteria);
      if (metrics.overallIeltsBand !== undefined && metrics.overallIeltsBand !== calculatedIelts) {
        errors.push(`IELTS Band score mismatch. Updated from ${metrics.overallIeltsBand} to ${calculatedIelts}.`);
      }
      metrics.overallIeltsBand = calculatedIelts;
    }
  } else {
    // Paragraph writing (10-point scale)
    if (criteria.length > 0) {
      const sumMax = criteria.reduce((acc, c) => acc + (c.maxScore || 10), 0);
      const sumScore = criteria.reduce((acc, c) => acc + (c.score || 0), 0);
      const computedScore = sumMax === 10 ? Math.round(sumScore * 10) / 10 : Math.round((sumScore / (sumMax || 40) * 10) * 10) / 10;

      if (metrics.overallScore !== undefined && metrics.overallScore !== computedScore) {
        errors.push(`Paragraph overall score mismatch. Updated from ${metrics.overallScore} to ${computedScore}.`);
      }
      metrics.overallScore = computedScore;
    }
  }

  const criterionCefrs = criteria.map(c => c.cefrLevel).filter(Boolean) as string[];
  if (criterionCefrs.length > 0) {
    const holisticCefr = calculateHolisticCefr(criterionCefrs);
    if (metrics.overallCefr && metrics.overallCefr !== holisticCefr) {
      errors.push(`Overall CEFR level adjusted to match holistic performance across criteria: from ${metrics.overallCefr} to ${holisticCefr}.`);
    }
    metrics.overallCefr = holisticCefr;
  }

  return {
    essay: sanitized,
    isValid: errors.length === 0,
    errors
  };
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
  const { essay: sanitizedEssay } = validateAndSanitizeEssayMetrics(essay);
  const metrics = sanitizedEssay.metrics || {} as Essay["metrics"];
  const currentType: AssessmentType = metrics.assessmentType || sanitizedEssay.assessmentType || "paragraph";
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
      title: "Overall Score",
      scoreDisplay: `${score} / ${maxScore} pts`,
      scoreValue: score,
      maxScoreDisplay: `${maxScore}`,
      assessmentType: currentType
    };
  }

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
  scoreText?: string;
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
  const { essay: sanitizedEssay } = validateAndSanitizeEssayMetrics(essay);
  const metrics = sanitizedEssay?.metrics || {};
  const assessmentType: AssessmentType = metrics.assessmentType || sanitizedEssay?.assessmentType || "paragraph";
  const overallCefr = metrics.overallCefr || sanitizedEssay?.writingEnhancement?.currentCefr || "A2";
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
    } else {
      overallScore = 6.5;
    }
    overallScoreDisplay = `Band ${formatIeltsBand(overallScore)}`;

    if (criterionAssessments.length > 0) {
      criteria = criterionAssessments.map(c => ({
        name: c.criterionName,
        score: Number(c.score) || 0,
        maxScore: Number(c.maxScore) || 9,
        cefrLevel: c.cefrLevel || overallCefr,
        scoreText: `Band ${formatIeltsBand(Number(c.score) || 0)}`
      }));
    } else if (metrics.ieltsScores) {
      criteria = [
        { name: isVi ? "Hoàn thành đề bài" : "Task Achievement", key: "task", score: Number(metrics.ieltsScores.taskResponseOrAchievement) || 6.0, maxScore: 9, cefrLevel: overallCefr, scoreText: `Band 6.0` },
        { name: isVi ? "Mạch lạc & Liên kết" : "Coherence & Cohesion", key: "coherence", score: Number(metrics.ieltsScores.coherenceCoherence) || 6.0, maxScore: 9, cefrLevel: overallCefr, scoreText: `Band 6.0` },
        { name: isVi ? "Vốn từ vựng" : "Lexical Resource", key: "vocabulary", score: Number(metrics.ieltsScores.lexicalResource) || 6.0, maxScore: 9, cefrLevel: overallCefr, scoreText: `Band 6.0` },
        { name: isVi ? "Ngữ pháp" : "Grammatical Range", key: "grammar", score: Number(metrics.ieltsScores.grammaticalRangeAccuracy) || 6.0, maxScore: 9, cefrLevel: overallCefr, scoreText: `Band 6.0` },
      ];
    } else {
      criteria = [
        { name: isVi ? "Hoàn thành đề bài" : "Task Achievement", key: "task", score: Number(metrics.taskAchievementAssessment?.score) || 6.0, maxScore: 9, cefrLevel: overallCefr, scoreText: `Band 6.0` },
        { name: isVi ? "Mạch lạc & Liên kết" : "Coherence & Cohesion", key: "coherence", score: Number(metrics.coherenceAssessment?.score) || 6.0, maxScore: 9, cefrLevel: overallCefr, scoreText: `Band 6.0` },
        { name: isVi ? "Vốn từ vựng" : "Lexical Resource", key: "vocabulary", score: Number(metrics.vocabularyAssessment?.score ?? metrics.vocabularyScore) || 6.0, maxScore: 9, cefrLevel: overallCefr, scoreText: `Band 6.0` },
        { name: isVi ? "Ngữ pháp" : "Grammatical Range", key: "grammar", score: Number(metrics.grammarAssessment?.score) || 6.0, maxScore: 9, cefrLevel: overallCefr, scoreText: `Band 6.0` },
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
    overallScoreDisplay = `${overallScore} / ${overallScoreMax || 10} pts`;

    if (criterionAssessments.length > 0) {
      criteria = criterionAssessments.map(c => ({
        name: c.criterionName,
        score: Number(c.score) || 0,
        maxScore: Number(c.maxScore) || 10,
        cefrLevel: c.cefrLevel || "-",
        scoreText: `${Number(c.score) || 0} / ${Number(c.maxScore) || 10} pts`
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
        cefrLevel: c.cefrLevel || overallCefr,
        scoreText: `${Number(c.score) || 0} / ${Number(c.maxScore) || 10}`
      }));
    } else {
      criteria = [
        { name: isVi ? "Hoàn thành đề bài" : "Task Achievement", key: "task", score: Number(metrics.taskAchievementAssessment?.score) || 6.0, maxScore: 10, cefrLevel: overallCefr, scoreText: "6.0 / 10" },
        { name: isVi ? "Mạch lạc & Liên kết" : "Coherence & Cohesion", key: "coherence", score: Number(metrics.coherenceAssessment?.score) || 6.0, maxScore: 10, cefrLevel: overallCefr, scoreText: "6.0 / 10" },
        { name: isVi ? "Vốn từ vựng" : "Vocabulary", key: "vocabulary", score: Number(metrics.vocabularyAssessment?.score ?? metrics.vocabularyScore) || 6.0, maxScore: 10, cefrLevel: overallCefr, scoreText: "6.0 / 10" },
        { name: isVi ? "Ngữ pháp" : "Grammar", key: "grammar", score: Number(metrics.grammarAssessment?.score) || 6.0, maxScore: 10, cefrLevel: overallCefr, scoreText: "6.0 / 10" },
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
