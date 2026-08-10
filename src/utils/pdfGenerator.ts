import { jsPDF } from "jspdf";
import { Student, Essay } from "../types";
import { calculateIeltsBandScore, formatIeltsBand, extractEssayDetailedMetrics } from "./scoreUtils";
import { getCleanIeltsDescriptor } from "../components/IeltsTask2RubricPreview";

// Helper to convert ArrayBuffer to Base64
function sanitizePdfText(str: string): string {
  if (!str) return "";
  return str
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/[\u200B-\u200D\uFEFF]/g, "");
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

// Global cache for fonts to avoid refetching on every export
let cachedRegularBase64 = "";
let cachedBoldBase64 = "";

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

async function loadFonts(doc: jsPDF): Promise<boolean> {
  try {
    if (cachedRegularBase64 && cachedBoldBase64) {
      doc.addFileToVFS("NotoSans-Regular.ttf", cachedRegularBase64);
      doc.addFont("NotoSans-Regular.ttf", "NotoSans", "normal");
      doc.addFileToVFS("NotoSans-Bold.ttf", cachedBoldBase64);
      doc.addFont("NotoSans-Bold.ttf", "NotoSans", "bold");
      return true;
    }

    // Robust, multi-layered fallback URLs to get high-quality unsubsetted unicode fonts supporting Vietnamese
    const regularUrls = [
      "https://raw.githubusercontent.com/notofonts/latin-greek-cyrillic/main/Fonts/NotoSans/unhinted/ttf/NotoSans-Regular.ttf",
      "https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans@0.2.0/NotoSans_400Regular.ttf",
      "https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans/NotoSans_400Regular.ttf",
      "https://cdn.jsdelivr.net/npm/@expo-google-fonts/roboto@0.2.0/Roboto_400Regular.ttf"
    ];
    const boldUrls = [
      "https://raw.githubusercontent.com/notofonts/latin-greek-cyrillic/main/Fonts/NotoSans/unhinted/ttf/NotoSans-Bold.ttf",
      "https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans@0.2.0/NotoSans_700Bold.ttf",
      "https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans/NotoSans_700Bold.ttf",
      "https://cdn.jsdelivr.net/npm/@expo-google-fonts/roboto@0.2.0/Roboto_700Bold.ttf"
    ];

    const fetchWithFallback = async (urls: string[]): Promise<ArrayBuffer> => {
      let lastError: any = null;
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            return await res.arrayBuffer();
          }
          throw new Error(`HTTP ${res.status}`);
        } catch (err) {
          console.warn(`Failed to fetch font from ${url}:`, err);
          lastError = err;
        }
      }
      throw lastError || new Error("All URLs failed");
    };

    const [regRes, boldRes] = await Promise.all([
      fetchWithFallback(regularUrls),
      fetchWithFallback(boldUrls)
    ]);

    cachedRegularBase64 = arrayBufferToBase64(regRes);
    cachedBoldBase64 = arrayBufferToBase64(boldRes);

    doc.addFileToVFS("NotoSans-Regular.ttf", cachedRegularBase64);
    doc.addFont("NotoSans-Regular.ttf", "NotoSans", "normal");
    doc.addFileToVFS("NotoSans-Bold.ttf", cachedBoldBase64);
    doc.addFont("NotoSans-Bold.ttf", "NotoSans", "bold");
    return true;
  } catch (err) {
    console.error("Failed to load NotoSans unicode fonts. Falling back to Helvetica:", err);
    return false;
  }
}

// Utility to split Vietnamese and English strings
const HAS_VI_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function hasViChar(str: string): boolean {
  return HAS_VI_REGEX.test(str);
}

function splitBilingualText(text: string): { en: string; vi: string } {
  if (!text) return { en: "", vi: "" };
  const trimmed = text.trim();
  if (!trimmed) return { en: "", vi: "" };

  // 1. Look for custom " / " or " | " separator
  const partsBySlash = trimmed.split(/\s*(?:\/|\|)\s*/).map(p => p.trim()).filter(Boolean);
  if (partsBySlash.length >= 2) {
    const viParts = partsBySlash.filter(p => hasViChar(p));
    const enParts = partsBySlash.filter(p => !hasViChar(p));

    if (viParts.length > 0 && enParts.length > 0) {
      return { vi: viParts.join(" / "), en: enParts.join(" / ") };
    }
    if (partsBySlash.length === 2) {
      if (hasViChar(partsBySlash[0])) {
        return { vi: partsBySlash[0], en: partsBySlash[1] };
      } else if (hasViChar(partsBySlash[1])) {
        return { vi: partsBySlash[1], en: partsBySlash[0] };
      }
    }
  }

  // 2. Look for newline separated bilingual texts
  if (trimmed.includes("\n")) {
    const lines = trimmed.split(/\r?\n+/).map(l => l.trim()).filter(Boolean);
    if (lines.length >= 2) {
      const viLines = lines.filter(l => hasViChar(l));
      const enLines = lines.filter(l => !hasViChar(l));

      if (viLines.length > 0 && enLines.length > 0) {
        return { vi: viLines.join("\n"), en: enLines.join("\n") };
      }
      if (lines.length === 2) {
        if (hasViChar(lines[0]) && !hasViChar(lines[1])) {
          return { vi: lines[0], en: lines[1] };
        }
        if (!hasViChar(lines[0]) && hasViChar(lines[1])) {
          return { vi: lines[1], en: lines[0] };
        }
      }
    }
  }

  // 3. Look for sentence splits
  const sentences = trimmed.match(/[^.!?]+[.!?]+/g);
  if (sentences && sentences.length >= 2) {
    const viSentences = sentences.filter(s => hasViChar(s));
    const enSentences = sentences.filter(s => !hasViChar(s));

    if (viSentences.length > 0 && enSentences.length > 0) {
      return { vi: viSentences.join(" ").trim(), en: enSentences.join(" ").trim() };
    }
  }

  if (hasViChar(trimmed)) {
    return { vi: trimmed, en: "" };
  } else {
    return { vi: trimmed, en: trimmed };
  }
}

function removeDiacritics(str: string): string {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function translateCommonVietnameseToEnglish(text: string): string {
  if (!text) return "";
  const trimmed = text.trim();
  if (!trimmed) return "";

  const lower = trimmed.toLowerCase();

  if (lower.includes("không có phân tích chi tiết")) {
    return "No detailed breakdown available for this older graded essay.";
  }

  let translated = trimmed;

  const phraseMap: [RegExp, string][] = [
    [/đáp ứng (rất tốt|tốt|đúng) (trọng tâm|yêu cầu) (của đề bài|đề bài)?/gi, "effectively addresses the core requirements of the writing prompt"],
    [/hoàn thành tốt (các )?yêu cầu/gi, "effectively fulfills all requirements"],
    [/hoàn thành (đầy đủ|tốt) bài viết/gi, "successfully completes the writing task"],
    [/bài viết của học sinh/gi, "the student's essay"],
    [/bài viết/gi, "the essay"],
    [/học sinh/gi, "the student"],
    [/cung cấp thêm ví dụ (minh họa|cụ thể)?/gi, "provide more concrete supporting examples"],
    [/cần (thêm|bổ sung) ví dụ/gi, "needs additional supporting examples"],
    [/cần chú ý (hơn|thêm)?/gi, "should pay closer attention to"],
    [/cần cải thiện (về|thêm)?/gi, "needs further improvement in"],
    [/cần rèn luyện (thêm|thường xuyên)?/gi, "requires ongoing practice in"],
    [/mạch lạc và liên kết/gi, "coherence and cohesion"],
    [/mạch lạc/gi, "coherence and logical flow"],
    [/liên kết câu/gi, "sentence cohesion"],
    [/liên kết/gi, "cohesive transitions"],
    [/vốn từ vựng/gi, "vocabulary usage"],
    [/từ vựng phong phú/gi, "a rich and varied vocabulary"],
    [/từ vựng/gi, "vocabulary"],
    [/độ chính xác ngữ pháp/gi, "grammatical accuracy"],
    [/ngữ pháp/gi, "grammar and sentence structure"],
    [/cấu trúc câu/gi, "sentence structures"],
    [/bố cục bài viết/gi, "essay organization and structure"],
    [/bố cục/gi, "paragraph structure"],
    [/sử dụng linh hoạt/gi, "flexible and natural usage"],
    [/sử dụng chính xác/gi, "accurate usage"],
    [/sử dụng/gi, "use of"],
    [/phát triển ý tưởng/gi, "idea development"],
    [/ý tưởng/gi, "ideas and arguments"],
    [/diễn đạt/gi, "expression and phrasing"],
    [/điểm mạnh/gi, "key strength"],
    [/điểm cần cải thiện/gi, "area for growth"],
    [/điểm cần rèn luyện/gi, "area for focus"],
    [/phù hợp với/gi, "appropriate for"],
    [/đa dạng/gi, "a wide variety of"],
    [/chưa thực sự/gi, "not fully"],
    [/chưa/gi, "has not yet"],
    [/rất tốt/gi, "very good"],
    [/khá tốt/gi, "quite good"],
    [/tốt/gi, "good"],
    [/rõ ràng/gi, "clear and well-articulated"],
    [/chính xác/gi, "accurate"],
    [/tuy nhiên/gi, "however"],
    [/ngoài ra/gi, "additionally"],
    [/ví dụ như/gi, "for instance"],
    [/ví dụ/gi, "example"],
    [/như/gi, "such as"],
    [/mắc lỗi/gi, "makes errors in"],
    [/lỗi/gi, "error"],
    [/sửa/gi, "correct"],
    [/không/gi, "not"],
    [/có thể/gi, "can"],
    [/giúp/gi, "helps"],
    [/nâng cao/gi, "improve"],
    [/mức độ/gi, "level"],
    [/trình độ/gi, "proficiency"],
    [/mẹo học tập/gi, "learning tip"],
    [/bài học rút ra/gi, "learning note"],
    [/gợi ý/gi, "suggestion"],
    [/vì sao/gi, "why"],
    [/hiệu quả/gi, "effective"],
  ];

  for (const [regex, replacement] of phraseMap) {
    translated = translated.replace(regex, replacement);
  }

  if (hasViChar(translated)) {
    translated = removeDiacritics(translated);
  }

  translated = translated
    .replace(/\s+/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/^[:\s/|-]+|[:\s/|-]+$/g, "")
    .trim();

  if (translated) {
    return translated.charAt(0).toUpperCase() + translated.slice(1);
  }

  return "The student demonstrated good effort in addressing the writing prompt.";
}

function translateCommonEnglishToVietnamese(text: string): string {
  if (!text) return "";
  const trimmed = text.trim();
  if (!trimmed) return "";

  const lower = trimmed.toLowerCase();

  if (lower.includes("no detailed breakdown available")) {
    return "Không có phân tích chi tiết cho bài viết cũ này.";
  }

  let translated = trimmed;

  const phraseMap: [RegExp, string][] = [
    [/effectively addresses the core requirements of the writing prompt/gi, "đáp ứng tốt trọng tâm và yêu cầu của đề bài"],
    [/effectively fulfills all requirements/gi, "hoàn thành tốt các yêu cầu của bài viết"],
    [/successfully completes the writing task/gi, "hoàn thành xuất sắc bài viết"],
    [/the student's essay/gi, "bài viết của học sinh"],
    [/the writing/gi, "bài viết"],
    [/the student/gi, "học sinh"],
    [/provide more concrete supporting examples/gi, "bổ sung thêm các ví dụ minh họa cụ thể"],
    [/needs additional supporting examples/gi, "cần thêm các ví dụ minh họa"],
    [/should pay closer attention to/gi, "cần chú ý hơn đến"],
    [/needs further improvement in/gi, "cần cải thiện thêm về"],
    [/requires ongoing practice in/gi, "cần rèn luyện thường xuyên về"],
    [/coherence and cohesion/gi, "mạch lạc và liên kết"],
    [/grammatical accuracy/gi, "độ chính xác ngữ pháp"],
    [/vocabulary usage/gi, "vốn từ vựng"],
    [/sentence structures/gi, "cấu trúc câu"],
    [/paragraph structure/gi, "bố cục đoạn văn"],
    [/idea development/gi, "phát triển ý tưởng"],
    [/expression and phrasing/gi, "diễn đạt và câu từ"],
    [/key strength/gi, "điểm mạnh nổi bật"],
    [/area for growth|area for focus/gi, "điểm cần rèn luyện thêm"],
    [/pedagogical learning tip/gi, "mẹo học tập hiệu quả"],
    [/learning note/gi, "bài học rút ra"],
    [/upgrade suggestion/gi, "gợi ý nâng cấp"],
    [/why it is better/gi, "vì sao diễn đạt này hiệu quả hơn"],
  ];

  for (const [regex, replacement] of phraseMap) {
    translated = translated.replace(regex, replacement);
  }

  return translated.trim();
}

function translateCriterionName(name: string, targetLang: "en" | "vi"): string {
  if (!name) return "";
  const cleaned = name.replace(/\s*\(.*?\)/g, "").trim();
  const lower = cleaned.toLowerCase();

  if (targetLang === "en") {
    if (lower.includes("hoàn thành") || lower.includes("đáp ứng") || lower.includes("task")) return "Task Achievement / Response";
    if (lower.includes("mạch lạc") || lower.includes("liên kết") || lower.includes("coherence")) return "Coherence & Cohesion";
    if (lower.includes("từ vựng") || lower.includes("lexical") || lower.includes("vocabulary")) return "Lexical Resource & Vocabulary";
    if (lower.includes("ngữ pháp") || lower.includes("grammar")) return "Grammatical Range & Accuracy";
    if (lower.includes("nội dung") || lower.includes("ý tưởng") || lower.includes("content")) return "Content & Ideas";
    if (lower.includes("bố cục") || lower.includes("structure")) return "Organization & Structure";
    return extractLangText(name, "en") || name;
  } else {
    if (lower.includes("task achievement") || lower.includes("task response") || lower.includes("hoàn thành")) return "Hoàn thành đề bài";
    if (lower.includes("coherence") || lower.includes("cohesion") || lower.includes("mạch lạc")) return "Mạch lạc & Liên kết";
    if (lower.includes("lexical") || lower.includes("vocabulary") || lower.includes("từ vựng")) return "Vốn từ vựng";
    if (lower.includes("grammat") || lower.includes("grammar") || lower.includes("ngữ pháp")) return "Độ chính xác ngữ pháp";
    if (lower.includes("content") || lower.includes("idea") || lower.includes("nội dung")) return "Nội dung & Ý tưởng";
    if (lower.includes("organization") || lower.includes("structure") || lower.includes("bố cục")) return "Bố cục & Cấu trúc";
    return extractLangText(name, "vi") || name;
  }
}

// Extractor function for "Expression Upgrade" practice items based on student's writing
function extractExpressionUpgrades(essay: Essay): Array<{ original: string; upgrade?: string }> {
  const items: Array<{ original: string; upgrade?: string }> = [];
  const seenOriginals = new Set<string>();

  // 1. Primary source: explicit vocabUpgrades array in writingEnhancement
  if (essay.writingEnhancement?.vocabUpgrades && Array.isArray(essay.writingEnhancement.vocabUpgrades)) {
    for (const item of essay.writingEnhancement.vocabUpgrades) {
      if (item.original && item.original.trim()) {
        const orig = item.original.trim().replace(/^["'“]|["'”]$/g, "");
        const lower = orig.toLowerCase();
        if (!seenOriginals.has(lower) && orig.length > 1 && orig.split(" ").length <= 8) {
          seenOriginals.add(lower);
          items.push({ original: orig, upgrade: item.upgrade });
        }
      }
    }
  }

  // 2. Secondary source: suggestions (grammar/vocab suggestions)
  if (items.length < 10 && essay.suggestions && Array.isArray(essay.suggestions)) {
    for (const sug of essay.suggestions) {
      const orig = (sug.incorrectPart || sug.original || "").trim().replace(/^["'“]|["'”]$/g, "");
      const lower = orig.toLowerCase();
      if (orig && !seenOriginals.has(lower) && orig.length > 1 && orig.split(" ").length <= 8) {
        seenOriginals.add(lower);
        items.push({ original: orig, upgrade: sug.corrected });
      }
      if (items.length >= 10) break;
    }
  }

  // 3. Tertiary source: quoted phrases inside enhancedSentences whyBetter or learningNote
  if (items.length < 10 && essay.writingEnhancement?.enhancedSentences) {
    for (const sentenceObj of essay.writingEnhancement.enhancedSentences) {
      const textToSearch = `${sentenceObj.whyBetter || ""} ${sentenceObj.learningNote || ""}`;
      const quotedMatches = textToSearch.match(/['"“‘]([^'"”’]+)['"”’]/g);
      if (quotedMatches) {
        for (const match of quotedMatches) {
          const clean = match.replace(/['"“‘”’]/g, "").trim();
          const lower = clean.toLowerCase();
          if (
            clean &&
            clean.length > 1 &&
            clean.split(" ").length <= 6 &&
            !seenOriginals.has(lower) &&
            !/^(English|Vietnamese|CEFR|Band|IELTS|Task|Rule|Tip|Grade)$/i.test(clean)
          ) {
            seenOriginals.add(lower);
            items.push({ original: clean });
          }
          if (items.length >= 10) break;
        }
      }

      // If still under 5 items, use short original sentence if available
      if (items.length < 5 && sentenceObj.originalSentence) {
        const origSent = sentenceObj.originalSentence.trim();
        if (origSent.split(" ").length <= 7) {
          const lower = origSent.toLowerCase();
          if (!seenOriginals.has(lower)) {
            seenOriginals.add(lower);
            items.push({ original: origSent });
          }
        }
      }
      if (items.length >= 10) break;
    }
  }

  // Fallback defaults if essay had zero suggestions or upgrades extracted
  if (items.length === 0) {
    items.push(
      { original: "very good" },
      { original: "a lot of people" },
      { original: "get better" },
      { original: "very important" },
      { original: "good for society" }
    );
  }

  return items.slice(0, 10);
}

function extractLangText(bilingualText: string, targetLang: "en" | "vi"): string {
  if (!bilingualText) return "";
  const parsed = splitBilingualText(bilingualText);

  if (targetLang === "en") {
    let result = parsed.en.trim();

    if (!result || hasViChar(result)) {
      const sentences = bilingualText.match(/[^.!?\n]+[.!?\n]*/g) || [bilingualText];
      const enSentences = sentences.map(s => s.trim()).filter(s => s && !hasViChar(s));
      if (enSentences.length > 0) {
        result = enSentences.join(" ");
      }
    }

    result = result.replace(/^(?:en|english|tiếng anh)\s*:\s*/i, "").trim();
    result = result.replace(/^[\/|\s-]+|[\/|\s-]+$/g, "").trim();

    if (hasViChar(result) || !result) {
      result = translateCommonVietnameseToEnglish(bilingualText);
    }

    return sanitizePdfText(result);
  } else {
    let result = parsed.vi.trim();
    if (!result || !hasViChar(result)) {
      const sentences = bilingualText.match(/[^.!?\n]+[.!?\n]*/g) || [bilingualText];
      const viSentences = sentences.map(s => s.trim()).filter(s => s && hasViChar(s));
      if (viSentences.length > 0) {
        result = viSentences.join(" ");
      }
    }

    result = result.replace(/^(?:vi|vietnamese|tiếng việt)\s*:\s*/i, "").trim();
    result = result.replace(/^[\/|\s-]+|[\/|\s-]+$/g, "").trim();

    if (!hasViChar(result) && result) {
      result = translateCommonEnglishToVietnamese(result);
    }

    return sanitizePdfText(result || bilingualText);
  }
}

function translateGrade(grade: string, targetLang: "en" | "vi"): string {
  if (!grade) return "N/A";
  if (targetLang === "en") {
    return grade.replace(/Lớp\s*(\d+)/i, "Grade $1");
  }
  return grade.replace(/(\d+)(?:st|nd|rd|th)?\s*Grade/i, "Lớp $1");
}

function translateErrorType(type: string, targetLang: "en" | "vi"): string {
  if (!type) return targetLang === "en" ? "Grammar / Vocab" : "Ngữ pháp / Từ vựng";
  if (targetLang === "en") {
    const mapEn: Record<string, string> = {
      "thì động từ": "Verb Tense",
      "sự hòa hợp s-v": "Subject-Verb Agreement",
      "mạo từ": "Articles",
      "giới từ": "Prepositions",
      "đại từ": "Pronouns",
      "từ loại": "Word Form",
      "cấu trúc câu": "Sentence Structure",
      "dấu câu": "Punctuation",
      "viết hoa": "Capitalization",
      "chính tả": "Spelling",
      "từ vựng": "Vocabulary",
    };
    return mapEn[type.toLowerCase()] || type;
  }
  const mapVi: Record<string, string> = {
    "verb tense": "Thì động từ",
    "subject-verb agreement": "Sự hòa hợp S-V",
    "articles": "Mạo từ",
    "prepositions": "Giới từ",
    "pronouns": "Đại từ",
    "word form": "Từ loại",
    "sentence structure": "Cấu trúc câu",
    "punctuation": "Dấu câu",
    "capitalization": "Viết hoa",
    "spelling": "Chính tả",
    "vocabulary": "Từ vựng",
  };
  return mapVi[type.toLowerCase()] || type;
}

export async function exportAssessmentToPDF(student: Student, essay: Essay, lang: "vi" | "en" = "en", allEssays: Essay[] = []) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const hasUnicode = await loadFonts(doc);
  const fontName = hasUnicode ? "NotoSans" : "Helvetica";

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 20;
  const contentWidth = pageWidth - 2 * margin; // 170mm

  let y = margin;

  // Helper: check page break and handle page numbering
  const checkPageBreak = (neededHeight: number, targetLang: "en" | "vi") => {
    if (y + neededHeight > pageHeight - margin - 15) {
      drawFooter(targetLang);
      doc.addPage();
      y = margin + 15;
      drawHeader();
    }
  };

  const drawHeader = () => {
    // Elegant line at the top
    doc.setFillColor(15, 118, 110); // Emerald color
    doc.rect(margin, margin, contentWidth, 2, "F");
  };

  const drawFooter = (targetLang: "en" | "vi") => {
    doc.setFont(fontName, "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184); // Slate 400
    const footerText = targetLang === "vi"
      ? `Báo cáo Học thuật F-Write  |  ${student.name}  |  Xuất bản ngày: ${new Date().toLocaleDateString()}`
      : `F-Write Academic Report  |  ${student.name}  |  Exported on: ${new Date().toLocaleDateString()}`;

    doc.text(footerText, margin, pageHeight - 10);
    doc.text(
      `Page ${doc.internal.pages.length - 1}`,
      pageWidth - margin,
      pageHeight - 10,
      { align: "right" }
    );
  };

  const drawDivider = (targetLang: "en" | "vi") => {
    checkPageBreak(5, targetLang);
    doc.setDrawColor(226, 232, 240); // Slate 200
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  // Helper function to render a single-language version of the academic report
  const renderVersion = (targetLang: "en" | "vi") => {
    // 1. HEADER TITLE
    drawHeader();
    y += 10;
    doc.setFont(fontName, "bold");
    doc.setFontSize(22);
    doc.setTextColor(15, 118, 110); // Emerald 700
    doc.text(
      targetLang === "vi" ? "BÁO CÁO ĐÁNH GIÁ NĂNG LỰC VIẾT" : "WRITING ASSESSMENT REPORT",
      margin,
      y
    );
    y += 6;

    doc.setFont(fontName, "normal");
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139); // Slate 500
    doc.text(
      targetLang === "vi"
        ? "Phân tích chi tiết ngữ pháp, từ vựng và khung năng lực CEFR"
        : "Detailed analysis of grammar, vocabulary, and CEFR competency framework",
      margin,
      y
    );
    y += 10;

    // 2. STUDENT METADATA CARD (Two-Column Layout)
    checkPageBreak(40, targetLang);
    // Grey background box
    doc.setFillColor(248, 250, 252); // Slate 50
    doc.setDrawColor(241, 245, 249); // Slate 100
    doc.roundedRect(margin, y, contentWidth, 32, 3, 3, "FD");

    const startCardY = y + 6;
    doc.setFont(fontName, "bold");
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184); // Slate 400
    doc.text(
      targetLang === "vi" ? "THÔNG TIN HỌC SINH" : "STUDENT INFORMATION",
      margin + 6,
      startCardY
    );
    doc.text(
      targetLang === "vi" ? "THÔNG TIN LIÊN HỆ" : "CONTACT INFORMATION",
      margin + 90,
      startCardY
    );

    doc.setFont(fontName, "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59); // Slate 800
    doc.text(`${targetLang === "vi" ? "Họ tên" : "Name"}: ${student.name}  |  ${targetLang === "vi" ? "Mã HS" : "Student ID"}: ${student.studentCode || "N/A"}`, margin + 6, startCardY + 7);

    doc.setFont(fontName, "normal");
    doc.setFontSize(9.5);
    doc.text(
      `${targetLang === "vi" ? "Lớp" : "Class"}: ${student.studentClass || "N/A"}  |  ${
        targetLang === "vi" ? "Trình độ" : "Level"
      }: ${translateGrade(student.grade, targetLang)}`,
      margin + 6,
      startCardY + 13
    );

    doc.text(
      `${targetLang === "vi" ? "Email học sinh" : "Student Email"}: ${student.studentEmail || "N/A"}`,
      margin + 90,
      startCardY + 7
    );
    doc.text(
      `${targetLang === "vi" ? "Email phụ huynh" : "Parent Email"}: ${student.parentEmail || "N/A"}`,
      margin + 90,
      startCardY + 13
    );

    y += 38;

    // 3. WRITING PRACTICE TASK INFO
    checkPageBreak(30, targetLang);
    doc.setFont(fontName, "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 118, 110);
    doc.text(
      targetLang === "vi" ? "1. Đề bài & Bài viết của học sinh" : "1. Writing Task & Student Essay",
      margin,
      y
    );
    y += 5;

    doc.setFont(fontName, "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `${targetLang === "vi" ? "Chủ đề viết" : "Writing Task"}: ${essay.writingTask || essay.title}`,
      margin,
      y
    );
    y += 5;

    // Student paragraph block text (always kept in student's actual written language, i.e., English)
    const essayLines = doc.splitTextToSize(essay.originalText, contentWidth - 10);
    const essayBlockHeight = essayLines.length * 5 + 8;
    checkPageBreak(essayBlockHeight + 5, targetLang);

    doc.setFillColor(254, 254, 254);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, essayBlockHeight, 2, 2, "FD");

    doc.setFont(fontName, "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105); // Slate 600
    essayLines.forEach((lineText: string, i: number) => {
      doc.text(lineText, margin + 5, y + 6 + i * 5);
    });
    y += essayBlockHeight + 8;

    // 4. ASSESSMENT RESULTS (CEFR & Scores)
    checkPageBreak(65, targetLang);
    doc.setFont(fontName, "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 118, 110);
    doc.text(
      targetLang === "vi" ? "2. Kết quả đánh giá năng lực CEFR" : "2. CEFR Assessment Results",
      margin,
      y
    );
    y += 6;

    // Large Score Board adapted to assessmentType
    const currentAssessmentType = essay.metrics.assessmentType || essay.assessmentType || "paragraph";

    const taskAchievementScore = essay.metrics.taskAchievementAssessment?.score !== undefined 
      ? essay.metrics.taskAchievementAssessment.score 
      : 8;
    const coherenceScore = essay.metrics.coherenceAssessment?.score !== undefined 
      ? essay.metrics.coherenceAssessment.score 
      : 7;
    const vocabularyScoreValue = essay.metrics.vocabularyAssessment?.score !== undefined 
      ? essay.metrics.vocabularyAssessment.score 
      : (essay.metrics.vocabularyScore || 6);
    const grammarScoreValue = essay.metrics.grammarAssessment?.score !== undefined 
      ? essay.metrics.grammarAssessment.score 
      : 6;

    const scoresList = [taskAchievementScore, coherenceScore, vocabularyScoreValue, grammarScoreValue];
    const overallScore = essay.metrics.overallScore !== undefined 
      ? essay.metrics.overallScore 
      : (scoresList.length > 0 ? Math.round((scoresList.reduce((a, b) => a + b, 0) / scoresList.length) * 10) / 10 : 5);

    doc.setFillColor(240, 253, 250); // Emerald 50
    doc.setDrawColor(204, 251, 241); // Emerald 100
    doc.roundedRect(margin, y, contentWidth, 22, 2, 2, "FD");

    doc.setFont(fontName, "bold");
    doc.setFontSize(10);
    doc.setTextColor(13, 148, 136); // Teal 600

    if (currentAssessmentType === "ielts_task1" || currentAssessmentType === "ielts_task2") {
      doc.text(
        "OVERALL IELTS BAND SCORE",
        margin + 6,
        y + 8
      );
      doc.text(targetLang === "vi" ? "TRÌNH ĐỘ CEFR TƯƠNG ĐƯƠNG" : "EQUIVALENT CEFR LEVEL", margin + 110, y + 8);

      doc.setFont(fontName, "bold");
      doc.setFontSize(18);
      doc.setTextColor(15, 118, 110);
      let bandVal = "6.5";
      if (essay.metrics.criterionAssessments && essay.metrics.criterionAssessments.length > 0) {
        bandVal = formatIeltsBand(calculateIeltsBandScore(essay.metrics.criterionAssessments));
      } else if (essay.metrics.overallIeltsBand !== undefined) {
        bandVal = formatIeltsBand(essay.metrics.overallIeltsBand);
      }
      doc.text(`Band ${bandVal}`, margin + 6, y + 16);
      doc.text(essay.metrics.overallCefr || "B2", margin + 110, y + 16);
    } else if (currentAssessmentType === "custom_rubric") {
      doc.text(
        "OVERALL WRITING SCORE",
        margin + 6,
        y + 8
      );
      doc.text(targetLang === "vi" ? "TỶ LỆ ĐẠT" : "ACHIEVEMENT PERCENTAGE", margin + 110, y + 8);

      doc.setFont(fontName, "bold");
      doc.setFontSize(18);
      doc.setTextColor(15, 118, 110);
      const customScore = essay.metrics.overallCustomScore || {
        score: Math.round((essay.metrics.criterionAssessments?.reduce((acc, c) => acc + (c.score || 0), 0) || 0) * 10) / 10,
        maxScore: Math.round((essay.metrics.criterionAssessments?.reduce((acc, c) => acc + (c.maxScore || 10), 0) || 10) * 10) / 10
      };
      const { score, maxScore } = customScore;
      doc.text(`${score} / ${maxScore} pts`, margin + 6, y + 16);
      const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
      doc.text(`${pct}%`, margin + 110, y + 16);
    } else {
      doc.text(
        targetLang === "vi" ? "TỔNG ĐIỂM BÀI VIẾT" : "OVERALL WRITING SCORE",
        margin + 6,
        y + 8
      );
      doc.text(targetLang === "vi" ? "CẤP ĐỘ CEFR ƯỚC LƯỢNG" : "ESTIMATED CEFR LEVEL", margin + 110, y + 8);

      doc.setFont(fontName, "bold");
      doc.setFontSize(18);
      doc.setTextColor(15, 118, 110);
      doc.text(`${overallScore} / 10`, margin + 6, y + 16);
      doc.text(essay.metrics.overallCefr || "A2", margin + 110, y + 16);
    }

    y += 28;

    // Categories Breakdown Table
    checkPageBreak(40, targetLang);

    // Build metrics rows dynamically from criterionAssessments if present
    let metricsRows: { name: string; level: string; scoreText: string }[] = [];
    if (essay.metrics.criterionAssessments && essay.metrics.criterionAssessments.length > 0) {
      metricsRows = essay.metrics.criterionAssessments.map(c => {
        let scoreText = `${c.score} / ${c.maxScore}`;
        if (currentAssessmentType === "ielts_task1" || currentAssessmentType === "ielts_task2") {
          scoreText = `Band ${c.score}`;
        } else if (currentAssessmentType === "paragraph") {
          scoreText = `${c.score} / 10`;
        } else if (currentAssessmentType === "custom_rubric") {
          scoreText = `${c.score} / ${c.maxScore} pts`;
        }
        return {
          name: c.criterionName,
          level: c.cefrLevel || essay.metrics.overallCefr || "-",
          scoreText
        };
      });
    } else {
      const taskAchievementScore = essay.metrics.taskAchievementAssessment?.score !== undefined ? essay.metrics.taskAchievementAssessment.score : 8;
      const coherenceScore = essay.metrics.coherenceAssessment?.score !== undefined ? essay.metrics.coherenceAssessment.score : 7;
      const vocabularyScoreValue = essay.metrics.vocabularyAssessment?.score !== undefined ? essay.metrics.vocabularyAssessment.score : (essay.metrics.vocabularyScore || 6);
      const grammarScoreValue = essay.metrics.grammarAssessment?.score !== undefined ? essay.metrics.grammarAssessment.score : 6;

      metricsRows = [
        {
          name: targetLang === "vi" ? "Hoàn thành đề bài (Task Achievement)" : "Task Achievement",
          level: essay.metrics.cefrScores?.taskAchievement || essay.metrics.overallCefr || "A2",
          scoreText: `${taskAchievementScore}/10`,
        },
        {
          name: targetLang === "vi" ? "Mạch lạc & Liên kết (Coherence & Cohesion)" : "Coherence & Cohesion",
          level: essay.metrics.cefrScores?.cohesionCoherence || essay.metrics.overallCefr || "A2",
          scoreText: `${coherenceScore}/10`,
        },
        {
          name: targetLang === "vi" ? "Vốn từ vựng (Vocabulary / Lexical Resource)" : "Vocabulary / Lexical Resource",
          level: essay.metrics.cefrScores?.vocabulary || essay.metrics.overallCefr || "A2",
          scoreText: `${vocabularyScoreValue}/10`,
        },
        {
          name: targetLang === "vi" ? "Độ chính xác ngữ pháp (Grammar Range)" : "Grammatical Range & Accuracy",
          level: essay.metrics.cefrScores?.grammar || essay.metrics.overallCefr || "A2",
          scoreText: `${grammarScoreValue}/10`,
        },
      ];
    }

    // Draw simple custom table for category scores
    doc.setFillColor(248, 250, 252); // Header fill
    doc.rect(margin, y, contentWidth, 7, "F");
    doc.setFont(fontName, "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      targetLang === "vi" ? "Tiêu chí đánh giá" : "Assessment Category",
      margin + 4,
      y + 5
    );
    doc.text(targetLang === "vi" ? "Trình độ / Mức độ" : "Level / Grade", margin + 105, y + 5);
    doc.text(targetLang === "vi" ? "Kết quả" : "Score", margin + 145, y + 5);
    y += 7;

    doc.setFont(fontName, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);

    metricsRows.forEach((row) => {
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.2);
      doc.line(margin, y, pageWidth - margin, y);

      doc.text(row.name, margin + 4, y + 5);
      doc.setFont(fontName, "bold");
      doc.text(row.level, margin + 105, y + 5);
      doc.text(row.scoreText, margin + 145, y + 5);
      doc.setFont(fontName, "normal");
      y += 7;
    });

    if (currentAssessmentType === "ielts_task1" || currentAssessmentType === "ielts_task2") {
      const criteriaList = essay.metrics.criterionAssessments || [];
      if (criteriaList.length > 0) {
        const sum = criteriaList.reduce((acc, c) => acc + (c.score || 0), 0);
        const rawAvg = (sum / criteriaList.length).toFixed(2);
        const finalBand = calculateIeltsBandScore(criteriaList);

        y += 2;
        doc.setFillColor(254, 243, 199); // Amber 100
        doc.setDrawColor(252, 211, 77); // Amber 300
        doc.roundedRect(margin, y, contentWidth, 10, 1.5, 1.5, "FD");
        
        doc.setFont(fontName, "bold");
        doc.setFontSize(8);
        doc.setTextColor(146, 64, 14); // Amber 800
        const calcText = `Calculation Formula: (${criteriaList.map(c => Number(c.score).toFixed(1)).join(" + ")}) / 4 = ${rawAvg}`;
        const resText = `Overall IELTS Band Score: ${formatIeltsBand(finalBand)}`;
        doc.text(calcText, margin + 4, y + 6);
        doc.text(resText, margin + 110, y + 6);
        y += 10;
      }
    }

    y += 8;

    // 3. PROGRESS & IMPROVEMENT COMPARISON SECTION
    checkPageBreak(40, targetLang);
    doc.setFont(fontName, "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 118, 110);
    doc.text(
      targetLang === "vi" ? "3. So sánh tiến bộ & Cải thiện" : "3. Progress & Improvement Comparison",
      margin,
      y
    );
    y += 6;

    // Filter and sort to find previous essays
    const previousEssays = (allEssays || [])
      .filter((e) => e.studentId === student.id && new Date(e.analyzedAt).getTime() < new Date(essay.analyzedAt).getTime())
      .sort((a, b) => new Date(a.analyzedAt).getTime() - new Date(b.analyzedAt).getTime());

    if (previousEssays.length === 0) {
      checkPageBreak(25, targetLang);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, y, contentWidth, 18, 2, 2, "FD");

      doc.setFont(fontName, "normal");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      const noPrevText = targetLang === "vi"
        ? "Đây là bài viết đầu tiên được đánh giá của học sinh. Báo cáo của các bài viết tiếp theo sẽ tự động hiển thị biểu đồ so sánh tiến bộ so với bài viết này."
        : "This is the student's first assessed writing. Subsequent reports will automatically compare progress and highlight improvements against this baseline.";
      
      const noPrevLines = doc.splitTextToSize(noPrevText, contentWidth - 8);
      noPrevLines.forEach((lineText: string, i: number) => {
        doc.text(lineText, margin + 4, y + 6 + i * 4.5);
      });
      y += 24;
    } else {
      const prevEssay = previousEssays[previousEssays.length - 1];
      const prevExtracted = extractEssayDetailedMetrics(prevEssay, targetLang);
      const currExtracted = extractEssayDetailedMetrics(essay, targetLang);

      const isIeltsType = currExtracted.assessmentType === "ielts_task1" || currExtracted.assessmentType === "ielts_task2";

      const overallLabel = isIeltsType
        ? (targetLang === "vi" ? "Điểm IELTS Band" : "Overall IELTS Band")
        : (currExtracted.assessmentType === "custom_rubric"
            ? (targetLang === "vi" ? "Tổng điểm tiêu chí" : "Total Criteria Score")
            : (targetLang === "vi" ? "Điểm trung bình" : "Overall Score"));

      const prevOverallScore = prevExtracted.overallScore;
      const currOverallScore = currExtracted.overallScore;
      const overallScoreDiff = Math.round((currOverallScore - prevOverallScore) * 10) / 10;

      const wordDiff = essay.metrics.wordCount - prevEssay.metrics.wordCount;
      const prevReadability = prevEssay.metrics.readability || "N/A";
      const currReadability = essay.metrics.readability || "N/A";

      const comparisonRows: {
        name: string;
        prev: string;
        curr: string;
        diffText: string;
        isImproved: boolean;
        isWorse: boolean;
      }[] = [
        {
          name: targetLang === "vi" ? "Số lượng từ (Word Count)" : "Word Count",
          prev: `${prevEssay.metrics.wordCount} ${targetLang === "vi" ? "từ" : "words"}`,
          curr: `${essay.metrics.wordCount} ${targetLang === "vi" ? "từ" : "words"}`,
          diffText: wordDiff > 0 ? `+${wordDiff} ${targetLang === "vi" ? "từ" : "words"}` : (wordDiff < 0 ? `${wordDiff} ${targetLang === "vi" ? "từ" : "words"}` : "0"),
          isImproved: wordDiff > 0,
          isWorse: wordDiff < 0,
        },
        {
          name: targetLang === "vi" ? "Độ dễ đọc (Readability)" : "Readability",
          prev: prevReadability,
          curr: currReadability,
          diffText: prevReadability === currReadability ? (targetLang === "vi" ? "Không đổi" : "Unchanged") : `${prevReadability} → ${currReadability}`,
          isImproved: false,
          isWorse: false,
        },
      ];

      // Formulate dynamic summary
      let progressDesc = "";
      const scoreDiff = overallScoreDiff;
      const errorDiff = prevEssay.metrics.errorCount - essay.metrics.errorCount; // positive if improved

      if (targetLang === "vi") {
        let parts = [];
        if (scoreDiff > 0) parts.push(`điểm đánh giá tăng thêm ${scoreDiff} điểm`);
        else if (scoreDiff < 0) parts.push(`điểm đánh giá giảm đi ${Math.abs(scoreDiff)} điểm`);

        if (wordDiff > 0) parts.push(`độ dài bài tăng ${wordDiff} từ`);
        else if (wordDiff < 0) parts.push(`độ dài bài giảm ${Math.abs(wordDiff)} từ`);

        if (errorDiff > 0) parts.push(`ít hơn ${errorDiff} lỗi sai ngữ pháp`);
        else if (errorDiff < 0) parts.push(`nhiều hơn ${Math.abs(errorDiff)} lỗi sai ngữ pháp`);

        if (parts.length > 0) {
          progressDesc = `Nhận xét tiến trình: Học sinh đã thể hiện sự thay đổi tích cực so với bài viết trước ("${prevEssay.title || prevEssay.writingTask}"). Cụ thể: ${parts.join(", ")}.`;
        } else {
          progressDesc = `Nhận xét tiến trình: Học sinh duy trì mức năng lực ổn định, các chỉ số đánh giá tương đương với bài viết trước ("${prevEssay.title || prevEssay.writingTask}").`;
        }
      } else {
        let parts = [];
        if (scoreDiff > 0) parts.push(`overall score increased by ${scoreDiff}`);
        else if (scoreDiff < 0) parts.push(`overall score decreased by ${Math.abs(scoreDiff)}`);

        if (wordDiff > 0) parts.push(`word count increased by ${wordDiff} words`);
        else if (wordDiff < 0) parts.push(`word count decreased by ${Math.abs(wordDiff)} words`);

        if (errorDiff > 0) parts.push(`made ${errorDiff} fewer grammatical errors`);
        else if (errorDiff < 0) parts.push(`made ${Math.abs(errorDiff)} more grammatical errors`);

        if (parts.length > 0) {
          progressDesc = `Progress Feedback: The student shows notable development compared to the previous writing ("${prevEssay.title || prevEssay.writingTask}"). Specifically, ${parts.join(", ")}.`;
        } else {
          progressDesc = `Progress Feedback: The student maintained consistent performance across all metrics compared to the previous writing ("${prevEssay.title || prevEssay.writingTask}").`;
        }
      }

      // Draw dynamic comment box
      const descLines = doc.splitTextToSize(progressDesc, contentWidth - 8);
      const descHeight = descLines.length * 4.5 + 8;
      checkPageBreak(descHeight + 5, targetLang);

      doc.setFillColor(240, 253, 250); // Emerald 50
      doc.setDrawColor(204, 251, 241); // Emerald 100
      doc.roundedRect(margin, y, contentWidth, descHeight, 2, 2, "FD");

      doc.setFont(fontName, "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 118, 110);
      descLines.forEach((lineText: string, idx: number) => {
        doc.text(lineText, margin + 4, y + 5.5 + idx * 4.5);
      });
      y += descHeight + 6;

      // Draw table header
      checkPageBreak(40, targetLang);
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 7, "F");
      doc.setFont(fontName, "bold");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(targetLang === "vi" ? "Tiêu chí so sánh" : "Comparison Metric", margin + 4, y + 5);
      doc.text(targetLang === "vi" ? "Bài trước" : "Previous Writing", margin + 75, y + 5);
      doc.text(targetLang === "vi" ? "Bài hiện tại" : "Current Writing", margin + 110, y + 5);
      doc.text(targetLang === "vi" ? "Sự thay đổi" : "Improvement / Change", margin + 140, y + 5);
      y += 7;

      comparisonRows.forEach((row) => {
        checkPageBreak(8, targetLang);
        doc.setDrawColor(241, 245, 249);
        doc.setLineWidth(0.2);
        doc.line(margin, y, pageWidth - margin, y);

        doc.setFont(fontName, "normal");
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        doc.text(row.name, margin + 4, y + 5);
        doc.text(row.prev, margin + 75, y + 5);
        doc.text(row.curr, margin + 110, y + 5);

        const diffText = row.diffText;
        const isImproved = row.isImproved;
        const isWorse = row.isWorse;

        if (isImproved) {
          doc.setTextColor(13, 148, 136); // Teal 600
          doc.setFont(fontName, "bold");
        } else if (isWorse) {
          doc.setTextColor(225, 29, 72); // Rose 600
        } else {
          doc.setTextColor(148, 163, 184); // Slate 400
        }

        doc.text(diffText, margin + 140, y + 5);
        y += 7;
      });
      y += 6;
    }

    y += 8;

    // 5. DETAILED CATEGORY ASSESSMENTS
    checkPageBreak(50, targetLang);
    doc.setFont(fontName, "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text(
      targetLang === "vi" ? "Chi tiết đánh giá theo kỹ năng" : "Detailed Skill-by-Skill Assessments",
      margin,
      y
    );
    y += 5;

    const renderCategoryBox = (title: string, category: any, legacyScore: number, legacyCefr: string) => {
      const cat = category || {
        cefrLevel: legacyCefr,
        score: legacyScore,
        explanation: targetLang === "vi" 
          ? "Không có phân tích chi tiết cho bài viết cũ này." 
          : "No detailed breakdown available for this older graded essay.",
        strengths: [],
        improvements: []
      };
      
      const taskType = (essay.metrics?.assessmentType || essay.assessmentType) === "ielts_task1" ? "task1" : "task2";
      const isIelts = cat.maxScore === 9.0 || essay.metrics?.assessmentType === "ielts_task1" || essay.metrics?.assessmentType === "ielts_task2";

      const rawSelDesc = cat.selectedDescriptorText ? extractLangText(cat.selectedDescriptorText, targetLang) : "";
      const selDescText = isIelts
        ? getCleanIeltsDescriptor(rawSelDesc, title || cat.criterionName || "", cat.score || 0, "selected", taskType, targetLang)
        : rawSelDesc;
      const selDescLines = selDescText ? doc.splitTextToSize(selDescText, contentWidth - 14) : [];

      const rawNextDesc = cat.nextDescriptorText ? extractLangText(cat.nextDescriptorText, targetLang) : "";
      const nextDescText = isIelts
        ? getCleanIeltsDescriptor(rawNextDesc, title || cat.criterionName || "", cat.score || 0, "next", taskType, targetLang)
        : rawNextDesc;
      const nextDescLines = nextDescText ? doc.splitTextToSize(nextDescText, contentWidth - 14) : [];

      const evidenceList: string[] = cat.evidence || [];
      const parsedEvidenceLines: string[][] = [];
      if (evidenceList.length > 0) {
        evidenceList.forEach((ev) => {
          const evText = extractLangText(ev, targetLang);
          parsedEvidenceLines.push(doc.splitTextToSize(`"${evText}"`, contentWidth - 16));
        });
      }

      const explText = extractLangText(cat.explanation || "", targetLang);
      const explLines = explText ? doc.splitTextToSize(explText, contentWidth - 10) : [];
      
      const strengths: string[] = cat.strengths || [];
      const improvements: string[] = cat.improvements || [];

      // Calculate total height of the box
      let boxHeight = 6; // start padding
      boxHeight += 6; // Title of category

      if (selDescLines.length > 0) {
        boxHeight += 5 + selDescLines.length * 4;
      }

      if (parsedEvidenceLines.length > 0) {
        boxHeight += 5;
        parsedEvidenceLines.forEach((evL) => {
          boxHeight += evL.length * 3.8 + 1;
        });
      }

      if (explLines.length > 0) {
        boxHeight += 5 + explLines.length * 4; // explanation lines
      }
      
      // Calculate lines for strengths
      const parsedStrengths: string[][] = [];
      if (strengths.length > 0) {
        boxHeight += 6; // "Strengths" header label
        strengths.forEach((st) => {
          const stText = extractLangText(st, targetLang);
          const stLines = doc.splitTextToSize(`•  ${stText}`, contentWidth - 14);
          parsedStrengths.push(stLines);
          boxHeight += stLines.length * 4;
        });
      }

      // Calculate lines for improvements
      const parsedImprovements: string[][] = [];
      if (improvements.length > 0) {
        boxHeight += 6; // "Areas for Improvement" header label
        improvements.forEach((imp) => {
          const impText = extractLangText(imp, targetLang);
          const impLines = doc.splitTextToSize(`•  ${impText}`, contentWidth - 14);
          parsedImprovements.push(impLines);
          boxHeight += impLines.length * 4;
        });
      }

      if (nextDescLines.length > 0) {
        boxHeight += 5 + nextDescLines.length * 4;
      }

      boxHeight += 6; // end padding

      // Check if we need a page break before starting this box
      checkPageBreak(boxHeight, targetLang);

      // Now draw the box
      doc.setFillColor(252, 253, 254);
      doc.setDrawColor(226, 232, 240); // Slate 200
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, contentWidth, boxHeight, 1.5, 1.5, "FD");

      let currentY = y + 6;

      // Category main title
      doc.setFont(fontName, "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 118, 110); // Emerald 700
      const isIeltsType = currentAssessmentType === "ielts_task1" || currentAssessmentType === "ielts_task2" || cat.maxScore === 9;
      const scoreLabel = isIeltsType
        ? `Band ${formatIeltsBand(Number(cat.score))}`
        : (cat.maxScore !== undefined 
          ? `${cat.score} / ${cat.maxScore} pts` 
          : `${cat.score || 6}/10`);
      const translatedTitle = translateCriterionName(title || cat.criterionName || "", targetLang);
      const headerTitle = cat.cefrLevel 
        ? `${translatedTitle} (${cat.cefrLevel} - ${scoreLabel})` 
        : `${translatedTitle} (${scoreLabel})`;
      doc.text(headerTitle, margin + 5, currentY);
      currentY += 6;

      // Divider line inside card
      doc.setDrawColor(241, 245, 249); // Slate 100
      doc.line(margin + 5, currentY - 2, margin + contentWidth - 5, currentY - 2);

      // Achieved Descriptor
      if (selDescLines.length > 0) {
        doc.setFont(fontName, "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(180, 83, 9); // Amber 700
        const selLabel = targetLang === "vi" ? "Mô tả tiêu chí đạt được (Achieved Descriptor):" : "Achieved Rubric/Band Descriptor:";
        doc.text(selLabel, margin + 5, currentY);
        currentY += 4.5;

        doc.setFont(fontName, "normal");
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        selDescLines.forEach((line: string) => {
          doc.text(line, margin + 7, currentY);
          currentY += 4;
        });
        currentY += 2;
      }

      // Explanation & Integrated Evidence
      if (explLines.length > 0 || parsedEvidenceLines.length > 0) {
        doc.setFont(fontName, "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139); // Slate 500
        const explLabelText = targetLang === "vi" ? "Giải thích đánh giá" : "Assessment Explanation";
        doc.text(explLabelText, margin + 5, currentY);
        currentY += 4.5;

        if (explLines.length > 0) {
          doc.setFont(fontName, "normal");
          doc.setFontSize(8.5);
          doc.setTextColor(51, 65, 85); // Slate 700
          explLines.forEach((line: string) => {
            doc.text(line, margin + 5, currentY);
            currentY += 4;
          });
        }

        if (parsedEvidenceLines.length > 0) {
          currentY += 1.5;
          doc.setFont(fontName, "bold");
          doc.setFontSize(8);
          doc.setTextColor(180, 83, 9); // Amber 700
          const evLabel = targetLang === "vi" ? "Dẫn chứng từ bài viết của học sinh:" : "Evidence & Quotes from Writing:";
          doc.text(evLabel, margin + 5, currentY);
          currentY += 4;

          doc.setFont(fontName, "normal");
          doc.setFontSize(8);
          doc.setTextColor(51, 65, 85);
          parsedEvidenceLines.forEach((evLines) => {
            evLines.forEach((line: string) => {
              doc.text(`• ${line}`, margin + 7, currentY);
              currentY += 3.8;
            });
          });
        }
      }

      // Strengths if present
      if (parsedStrengths.length > 0) {
        currentY += 2;
        doc.setFont(fontName, "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(16, 124, 65); // Green 700
        const strengthsLabelText = targetLang === "vi" ? "Điểm mạnh (Nhận xét & Dẫn chứng)" : "Strengths (Evidence & Quotes)";
        doc.text(strengthsLabelText, margin + 5, currentY);
        currentY += 4.5;

        doc.setFont(fontName, "normal");
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        parsedStrengths.forEach((stLines) => {
          stLines.forEach((line: string, lineIdx: number) => {
            const bulletText = lineIdx === 0 ? "✓" : " ";
            const textToDraw = lineIdx === 0 ? line.substring(3) : line;
            doc.setFont(fontName, "bold");
            doc.setTextColor(16, 124, 65);
            doc.text(bulletText, margin + 5, currentY);
            doc.setFont(fontName, "normal");
            doc.setTextColor(51, 65, 85);
            doc.text(textToDraw, margin + 8.5, currentY);
            currentY += 4;
          });
        });
      }

      // Improvements if present
      if (parsedImprovements.length > 0) {
        currentY += 2;
        doc.setFont(fontName, "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(180, 83, 9); // Amber 700
        const improvementsLabelText = targetLang === "vi" ? "Điểm cần cải thiện & Gợi ý điều chỉnh chi tiết" : "Areas for Growth & Actionable Revision Guidance";
        doc.text(improvementsLabelText, margin + 5, currentY);
        currentY += 4.5;

        doc.setFont(fontName, "normal");
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        parsedImprovements.forEach((impLines) => {
          impLines.forEach((line: string, lineIdx: number) => {
            const bulletText = lineIdx === 0 ? "•" : " ";
            const textToDraw = lineIdx === 0 ? line.substring(3) : line;
            doc.setFont(fontName, "bold");
            doc.setTextColor(180, 83, 9);
            doc.text(bulletText, margin + 5, currentY);
            doc.setFont(fontName, "normal");
            doc.setTextColor(51, 65, 85);
            doc.text(textToDraw, margin + 8.5, currentY);
            currentY += 4;
          });
        });
      }

      // Target Descriptor / Next Band
      if (nextDescLines.length > 0) {
        currentY += 2;
        doc.setFont(fontName, "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(79, 70, 229); // Indigo 600
        const nextLabel = targetLang === "vi" ? "Định hướng đạt mức cao hơn (Target Descriptor):" : "Target Descriptor for Next Band:";
        doc.text(nextLabel, margin + 5, currentY);
        currentY += 4.5;

        doc.setFont(fontName, "normal");
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        nextDescLines.forEach((line: string) => {
          doc.text(line, margin + 7, currentY);
          currentY += 4;
        });
      }

      y = y + boxHeight + 6;
    };

    if (essay.metrics.criterionAssessments && essay.metrics.criterionAssessments.length > 0) {
      essay.metrics.criterionAssessments.forEach((c) => {
        renderCategoryBox(
          c.criterionName,
          c,
          c.score,
          c.cefrLevel || ""
        );
      });
    } else {
      renderCategoryBox(
        targetLang === "vi" ? "Hoàn thành đề bài" : "Task Achievement",
        essay.metrics.taskAchievementAssessment,
        taskAchievementScore,
        essay.metrics.cefrScores?.taskAchievement || essay.metrics.overallCefr || "A2"
      );
      renderCategoryBox(
        targetLang === "vi" ? "Mạch lạc & Liên kết" : "Coherence & Cohesion",
        essay.metrics.coherenceAssessment,
        coherenceScore,
        essay.metrics.cefrScores?.cohesionCoherence || essay.metrics.overallCefr || "A2"
      );
      renderCategoryBox(
        targetLang === "vi" ? "Vốn từ vựng" : "Lexical Resource & Vocabulary",
        essay.metrics.vocabularyAssessment,
        vocabularyScoreValue,
        essay.metrics.cefrScores?.vocabulary || essay.metrics.overallCefr || "A2"
      );
      renderCategoryBox(
        targetLang === "vi" ? "Độ chính xác ngữ pháp" : "Grammar Range & Accuracy",
        essay.metrics.grammarAssessment,
        grammarScoreValue,
        essay.metrics.cefrScores?.grammar || essay.metrics.overallCefr || "A2"
      );
    }

    // 6. GRAMMATICAL MISTAKES LIST (CARD-BASED TO SHOW FULL PLATFORM DETAIL)
    if (essay.suggestions && essay.suggestions.length > 0) {
      checkPageBreak(40, targetLang);
      doc.setFont(fontName, "bold");
      doc.setFontSize(12);
      doc.setTextColor(15, 118, 110);
      doc.text(
        targetLang === "vi" ? "4. Phân tích lỗi ngữ pháp & Từ vựng" : "4. Detailed Corrections & Suggestions",
        margin,
        y
      );
      y += 6;

      essay.suggestions.forEach((s, idx) => {
        const typeText = translateErrorType(s.type, targetLang);
        
        // 1. Prepare texts
        const originalSentenceText = s.originalSentence || s.original;
        const incorrectWordText = s.incorrectPart || s.original;
        const correctedText = s.corrected;
        const explanationText = extractLangText(s.explanation, targetLang);
        const learningTipText = s.learningTip ? extractLangText(s.learningTip, targetLang) : "";

        // 2. Format lines
        const origSentLines = doc.splitTextToSize(`"${originalSentenceText}"`, contentWidth - 10);
        const explLines = doc.splitTextToSize(explanationText, contentWidth - 10);
        const tipLines = learningTipText ? doc.splitTextToSize(learningTipText, contentWidth - 16) : [];

        // 3. Calculate dynamic height
        let cardHeight = 6; // start padding
        cardHeight += 6; // Header: #1 Type
        cardHeight += 4.5 + origSentLines.length * 4; // Original sentence section
        cardHeight += 12; // Side-by-side incorrect/corrected block height
        cardHeight += 4.5 + explLines.length * 4; // Explanation section
        if (learningTipText) {
          cardHeight += 6 + tipLines.length * 4; // Learning tip box height
        }
        cardHeight += 6; // end padding

        // 4. Check page break
        checkPageBreak(cardHeight, targetLang);

        // 5. Draw container
        doc.setFillColor(254, 254, 254);
        doc.setDrawColor(226, 232, 240); // Slate 200
        doc.setLineWidth(0.3);
        doc.roundedRect(margin, y, contentWidth, cardHeight, 2, 2, "FD");

        let currentY = y + 5;

        // Header
        doc.setFont(fontName, "bold");
        doc.setFontSize(9);
        doc.setTextColor(15, 118, 110); // Emerald 700
        const correctionHeader = targetLang === "vi"
          ? `Lỗi #${idx + 1}: ${typeText}`
          : `Correction #${idx + 1}: ${typeText}`;
        doc.text(correctionHeader, margin + 5, currentY);
        currentY += 5;

        // Divider
        doc.setDrawColor(241, 245, 249);
        doc.line(margin + 5, currentY - 2, margin + contentWidth - 5, currentY - 2);

        // Original Sentence
        doc.setFont(fontName, "bold");
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184); // Slate 400
        doc.text(targetLang === "vi" ? "CÂU GỐC CÓ LỖI" : "ORIGINAL SENTENCE WITH ERROR", margin + 5, currentY);
        currentY += 4.5;

        doc.setFont(fontName, "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        origSentLines.forEach((line) => {
          doc.text(line, margin + 5, currentY);
          currentY += 4;
        });
        currentY += 2;

        // Side-by-side: Incorrect Part & Suggested Correction
        const colWidth = (contentWidth - 14) / 2;
        
        // Incorrect box (Rose)
        doc.setFillColor(254, 242, 242); // Rose 50
        doc.setDrawColor(254, 226, 226); // Rose 100
        doc.roundedRect(margin + 5, currentY, colWidth, 10, 1, 1, "FD");
        
        doc.setFont(fontName, "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(153, 27, 27); // Rose 800
        doc.text(targetLang === "vi" ? "TỪ/CỤM TỪ SAI" : "INCORRECT PART", margin + 8, currentY + 4);
        
        doc.setFont(fontName, "bold");
        doc.setFontSize(8);
        doc.setTextColor(220, 38, 38); // Rose 600
        doc.text(`"${incorrectWordText}"`, margin + 8, currentY + 8);

        // Correction box (Teal)
        doc.setFillColor(240, 253, 250); // Teal 50
        doc.setDrawColor(204, 251, 241); // Teal 100
        doc.roundedRect(margin + colWidth + 9, currentY, colWidth, 10, 1, 1, "FD");

        doc.setFont(fontName, "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(13, 148, 136); // Teal 600
        doc.text(targetLang === "vi" ? "GỢI Ý SỬA LẠI" : "SUGGESTED CORRECTION", margin + colWidth + 12, currentY + 4);
        
        doc.setFont(fontName, "bold");
        doc.setFontSize(8);
        doc.setTextColor(13, 148, 136); // Teal 600
        doc.text(`"${correctedText}"`, margin + colWidth + 12, currentY + 8);

        currentY += 13;

        // Explanation & Rule
        doc.setFont(fontName, "bold");
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184); // Slate 400
        doc.text(targetLang === "vi" ? "GIẢI THÍCH NGỮ PHÁP" : "GRAMMATICAL RULE & EXPLANATION", margin + 5, currentY);
        currentY += 4.5;

        doc.setFont(fontName, "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(51, 65, 85);
        explLines.forEach((line) => {
          doc.text(line, margin + 5, currentY);
          currentY += 4;
        });
        currentY += 2;

        // Pedagogical Learning Tip (if present)
        if (learningTipText) {
          doc.setFillColor(255, 251, 235); // Amber 50
          doc.setDrawColor(253, 230, 138); // Amber 200
          
          const tipBoxHeight = tipLines.length * 4 + 5;
          doc.roundedRect(margin + 5, currentY, contentWidth - 10, tipBoxHeight, 1.5, 1.5, "FD");

          doc.setFont(fontName, "bold");
          doc.setFontSize(7.5);
          doc.setTextColor(146, 64, 14); // Amber 800
          doc.text(targetLang === "vi" ? "MẸO HỌC TẬP" : "PEDAGOGICAL LEARNING TIP", margin + 8, currentY + 3.5);

          doc.setFont(fontName, "normal");
          doc.setFontSize(8);
          doc.setTextColor(120, 53, 4); // Amber 900
          tipLines.forEach((line, lineIdx) => {
            doc.text(line, margin + 8, currentY + 7.5 + lineIdx * 4);
          });

          currentY += tipBoxHeight + 3;
        }

        y = y + cardHeight + 5;
      });

      y += 5;
    }

    // 7. OVERALL FEEDBACK
    checkPageBreak(40, targetLang);
    doc.setFont(fontName, "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 118, 110);
    doc.text(
      targetLang === "vi" ? "5. Nhận xét tổng quát & Định hướng" : "5. Overall Feedback & Recommendations",
      margin,
      y
    );
    y += 5;

    const feedbackText = extractLangText(essay.feedback.overall, targetLang);
    const feedbackLines = doc.splitTextToSize(feedbackText, contentWidth);
    checkPageBreak(feedbackLines.length * 4.5 + 10, targetLang);

    doc.setFont(fontName, "normal");
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    feedbackLines.forEach((line: string, i: number) => {
      doc.text(line, margin, y + 4 + i * 4.5);
    });
    y += feedbackLines.length * 4.5 + 8;

    // Strengths & Improvements bullet points
    if (essay.feedback.strengths && essay.feedback.strengths.length > 0) {
      checkPageBreak(30, targetLang);
      doc.setFont(fontName, "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(15, 118, 110);
      doc.text(targetLang === "vi" ? "Điểm mạnh cần phát huy" : "Key Strengths", margin, y);
      y += 5;

      doc.setFont(fontName, "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      essay.feedback.strengths.forEach((st) => {
        const localizedSt = extractLangText(st, targetLang);
        const stLines = doc.splitTextToSize(localizedSt, contentWidth - 6);
        checkPageBreak(stLines.length * 4 + 2, targetLang);
        stLines.forEach((line: string, idx: number) => {
          doc.text(idx === 0 ? `•  ${line}` : `   ${line}`, margin + 2, y + 3);
          y += 4;
        });
      });
      y += 4;
    }

    if (essay.feedback.improvements && essay.feedback.improvements.length > 0) {
      checkPageBreak(30, targetLang);
      doc.setFont(fontName, "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(180, 83, 9); // Amber 700
      doc.text(targetLang === "vi" ? "Các điểm cần rèn luyện thêm" : "Areas for Focus", margin, y);
      y += 5;

      doc.setFont(fontName, "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      essay.feedback.improvements.forEach((imp) => {
        const localizedImp = extractLangText(imp, targetLang);
        const impLines = doc.splitTextToSize(localizedImp, contentWidth - 6);
        checkPageBreak(impLines.length * 4 + 2, targetLang);
        impLines.forEach((line: string, idx: number) => {
          doc.text(idx === 0 ? `•  ${line}` : `   ${line}`, margin + 2, y + 3);
          y += 4;
        });
      });
      y += 4;
    }

    // 7.5 WRITING ENHANCEMENT SUGGESTIONS (CRITICAL NEW COACHING FEATURE)
    const enhancement = essay.writingEnhancement || getWritingEnhancementFallback(essay.metrics.overallCefr || "A2", essay.writingTask || "Writing Practice");
    if (enhancement) {
      checkPageBreak(30, targetLang);
      doc.setFont(fontName, "bold");
      doc.setFontSize(10);
      doc.setTextColor(79, 70, 229); // Indigo 600
      doc.text(
        targetLang === "vi" ? "Gợi ý nâng cấp bài viết lên trình độ cao hơn" : "Writing Enhancement Suggestions",
        margin,
        y + 2
      );
      y += 8;

      doc.setFont(fontName, "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105); // Slate 600
      doc.text(
        `${targetLang === "vi" ? "Cấp độ hiện tại" : "Current Level"}: ${enhancement.currentCefr}    ➔    ${targetLang === "vi" ? "Cấp độ mục tiêu" : "Target Level"}: ${enhancement.targetCefr}`,
        margin,
        y
      );
      y += 6;

      // Render sentence comparisons
      enhancement.enhancedSentences.forEach((item, idx) => {
        checkPageBreak(38, targetLang);
        
        // Header
        doc.setFont(fontName, "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(79, 70, 229); // Indigo 600
        doc.text(`${targetLang === "vi" ? `Gợi ý nâng cấp ${idx + 1}` : `Upgrade Suggestion ${idx + 1}`}`, margin, y);
        y += 4.5;

        // Original Sentence
        doc.setFont(fontName, "normal");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139); // Slate 500
        const origText = `${targetLang === "vi" ? "Câu gốc" : "Original"}: "${item.originalSentence}"`;
        const origLines = doc.splitTextToSize(origText, contentWidth - 4);
        origLines.forEach((line: string) => {
          doc.text(line, margin + 2, y);
          y += 3.8;
        });

        // Enhanced Sentence
        doc.setFont(fontName, "bold");
        doc.setFontSize(8);
        doc.setTextColor(30, 41, 59); // Slate 800
        const enhText = `${targetLang === "vi" ? "Nâng cấp" : "Enhanced"}: "${item.enhancedSentence}"`;
        const enhLines = doc.splitTextToSize(enhText, contentWidth - 4);
        enhLines.forEach((line: string) => {
          doc.text(line, margin + 2, y);
          y += 3.8;
        });

        // Why Better
        doc.setFont(fontName, "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(51, 65, 85); // Slate 700
        const whyBetterText = extractLangText(item.whyBetter, targetLang);
        const explanationText = `${targetLang === "vi" ? "Vì sao hiệu quả hơn? " : "Why it is better: "}${whyBetterText}`;
        const explanationLines = doc.splitTextToSize(explanationText, contentWidth - 4);
        explanationLines.forEach((line: string) => {
          doc.text(line, margin + 2, y);
          y += 3.5;
        });

        // Educational Note
        const learningNoteText = extractLangText(item.learningNote, targetLang);
        const lessonText = `${targetLang === "vi" ? "Bài học rút ra: " : "Learning note: "}${learningNoteText}`;
        const lessonLines = doc.splitTextToSize(lessonText, contentWidth - 4);
        lessonLines.forEach((line: string) => {
          doc.text(line, margin + 2, y);
          y += 3.5;
        });

        y += 3;
      });

      // How to Reach Target recommendations
      if (enhancement.howToReachTarget && enhancement.howToReachTarget.length > 0) {
        checkPageBreak(30, targetLang);
        doc.setFont(fontName, "bold");
        doc.setFontSize(9);
        doc.setTextColor(79, 70, 229); // Indigo 600
        doc.text(
          targetLang === "vi" ? `Bí quyết đạt trình độ CEFR tiếp theo (${enhancement.targetCefr})` : `How to Reach the Next CEFR Level (${enhancement.targetCefr})`,
          margin,
          y
        );
        y += 5;

        doc.setFont(fontName, "normal");
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85); // Slate 700
        enhancement.howToReachTarget.forEach((rec) => {
          const recText = extractLangText(rec, targetLang);
          const recLines = doc.splitTextToSize(recText, contentWidth - 6);
          checkPageBreak(recLines.length * 4 + 2, targetLang);
          recLines.forEach((line: string, idx: number) => {
            doc.text(idx === 0 ? `★  ${line}` : `   ${line}`, margin + 2, y);
            y += 3.8;
          });
        });
        y += 4;
      }
    }

    // 7.6 "EXPRESSION UPGRADE" WRITING PRACTICE (EXCLUSIVELY IN ENGLISH REPORT)
    if (targetLang === "en") {
      const practiceItems = extractExpressionUpgrades(essay);
      if (practiceItems.length > 0) {
        checkPageBreak(30 + practiceItems.length * 9, targetLang);
        
        // Title
        doc.setFont(fontName, "bold");
        doc.setFontSize(11);
        doc.setTextColor(15, 118, 110); // Emerald 700 / Teal
        doc.text("Expression Upgrade Practice", margin, y);
        y += 4.5;

        // Subtitle
        doc.setFont(fontName, "normal");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139); // Slate 500
        doc.text(
          "Advanced expression practice exercises based on your essay",
          margin,
          y
        );
        y += 5.5;

        // Two-Column Table Header
        const col1Width = 80; // mm
        const rowHeight = 8.5; // mm

        doc.setFillColor(241, 245, 249); // Slate 100
        doc.setDrawColor(226, 232, 240); // Slate 200
        doc.rect(margin, y, contentWidth, 7, "FD");

        doc.setFont(fontName, "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(51, 65, 85); // Slate 700
        doc.text("My Original Expression", margin + 4, y + 4.5);
        doc.text("My Upgrade", margin + col1Width + 4, y + 4.5);

        y += 7;

        // Rows
        doc.setFont(fontName, "normal");
        doc.setFontSize(8.5);

        practiceItems.forEach((item, index) => {
          checkPageBreak(rowHeight + 2, targetLang);

          if (index % 2 === 1) {
            doc.setFillColor(248, 250, 252); // Slate 50
            doc.rect(margin, y, contentWidth, rowHeight, "FD");
          } else {
            doc.setDrawColor(226, 232, 240);
            doc.rect(margin, y, contentWidth, rowHeight, "S");
          }

          // Column 1: Student's Original Expression
          doc.setTextColor(30, 41, 59); // Slate 800
          doc.text(`"${sanitizePdfText(item.original)}"`, margin + 4, y + 5.5);

          // Column 2: My Upgrade (blank line for student to recall & fill)
          doc.setTextColor(148, 163, 184); // Slate 400
          doc.text("______________________________________", margin + col1Width + 4, y + 5.5);

          y += rowHeight;
        });

        y += 6;
      }
    }

    // 8. REPORT TIMESTAMPS INFO (Assessment vs Export Date)
    checkPageBreak(35, targetLang);
    drawDivider(targetLang);
    doc.setFont(fontName, "bold");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184); // Slate 400
    doc.text(
      targetLang === "vi" ? "THÔNG TIN HỆ THỐNG & DẤU THỜI GIAN" : "SYSTEM META INFORMATION & TIMESTAMPS",
      margin,
      y
    );
    y += 5;

    doc.setFont(fontName, "normal");
    doc.setFontSize(8);
    doc.text(
      `${
        targetLang === "vi" ? "Ngày giờ chấm điểm (Assessment Date)" : "Assessment Timestamp"
      }: ${new Date(essay.analyzedAt).toLocaleString()}`,
      margin,
      y
    );
    y += 4;
    doc.text(
      `${targetLang === "vi" ? "Ngày giờ xuất báo cáo (Export Date)" : "Export Timestamp"}: ${new Date().toLocaleString()}`,
      margin,
      y
    );

    // Draw final footer for this language version
    drawFooter(targetLang);
  };

  // Render complete dual-language PDF report structure:
  // Section 1 - English Report (Displayed First)
  renderVersion("en");

  // Section 2 - Vietnamese Report (Displayed Second)
  doc.addPage();
  y = margin + 15;
  drawHeader();
  renderVersion("vi");

  return doc;
}
