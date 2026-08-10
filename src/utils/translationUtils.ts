export function hasViChar(str: string): boolean {
  if (!str) return false;
  return /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(str);
}

export function removeDiacritics(str: string): string {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export function translateVietnameseToEnglish(text: string): string {
  if (!text || typeof text !== "string") return "";
  const trimmed = text.trim();
  if (!trimmed) return "";

  if (!hasViChar(trimmed)) {
    return trimmed;
  }

  let translated = trimmed;

  const phraseMap: [RegExp, string][] = [
    [/thầy\/cô|thầy|cô/gi, "the educator"],
    [/hoàn thành tốt (các )?yêu cầu/gi, "effectively fulfills all requirements"],
    [/hoàn thành (đầy đủ|tốt) bài viết/gi, "successfully completes the writing task"],
    [/hoàn thành/gi, "completes"],
    [/bài viết của học sinh/gi, "the student's essay"],
    [/bài viết này/gi, "this essay"],
    [/bài viết/gi, "the essay"],
    [/học sinh/gi, "the student"],
    [/cung cấp thêm ví dụ (minh họa|cụ thể)?/gi, "provide more concrete supporting examples"],
    [/cần (thêm|bổ sung) ví dụ/gi, "needs additional supporting examples"],
    [/cần cải thiện (về|thêm)?/gi, "needs further improvement in"],
    [/cần rèn luyện (thêm|thường xuyên)?/gi, "requires ongoing practice in"],
    [/cần chú ý hơn đến/gi, "should pay closer attention to"],
    [/cần chú ý/gi, "pay close attention to"],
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
    [/bố cục đoạn văn/gi, "paragraph structure"],
    [/bố cục bài viết/gi, "essay organization and structure"],
    [/bố cục/gi, "paragraph structure"],
    [/sử dụng linh hoạt/gi, "flexible and natural usage"],
    [/sử dụng chính xác/gi, "accurate usage"],
    [/phát triển ý tưởng/gi, "idea development"],
    [/diễn đạt và câu từ/gi, "expression and phrasing"],
    [/diễn đạt/gi, "expression and phrasing"],
    [/điểm mạnh nổi bật/gi, "key highlighted strength"],
    [/điểm mạnh/gi, "key strength"],
    [/điểm cần cải thiện/gi, "area for growth"],
    [/điểm cần rèn luyện/gi, "area for focus"],
    [/mẹo học tập hiệu quả/gi, "pedagogical learning tip"],
    [/mẹo học tập/gi, "learning tip"],
    [/bài học rút ra/gi, "learning note"],
    [/gợi ý nâng cấp/gi, "upgrade suggestion"],
    [/gợi ý điều chỉnh/gi, "revision guidance"],
    [/gợi ý/gi, "suggestion"],
    [/vì sao hiệu quả hơn/gi, "why it is more effective"],
    [/vì sao/gi, "why"],
    [/phù hợp với/gi, "appropriate for"],
    [/đa dạng/gi, "a wide variety of"],
    [/chưa thực sự/gi, "not fully"],
    [/đặc biệt là/gi, "especially in"],
    [/tuy nhiên/gi, "however"],
    [/ngoài ra/gi, "additionally"],
    [/ví dụ như/gi, "for instance"],
    [/ví dụ/gi, "example"],
    [/như/gi, "such as"],
    [/mắc lỗi/gi, "makes errors in"],
    [/lỗi/gi, "error"],
    [/sửa thành|sửa/gi, "correct to"],
    [/không/gi, "not"],
    [/có thể/gi, "can"],
    [/giúp/gi, "helps"],
    [/nâng cao/gi, "improve"],
    [/mức độ/gi, "level"],
    [/trình độ/gi, "proficiency"],
    [/hiệu quả/gi, "effective"],
    [/trích bài/gi, "quote from text"],
    [/nhược điểm/gi, "limitation"],
    [/ưu điểm/gi, "strength"],
    [/khuyên con/gi, "advises you to"],
    [/rất ấn tượng/gi, "is very impressed with"],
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

  return "The student demonstrated good effort in addressing the writing task.";
}
