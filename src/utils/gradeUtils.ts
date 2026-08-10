export interface GradeParseResult {
  gradeNumber: number | null;
  gradeLabel: string;
  isValid: boolean;
  errorMessageVi?: string;
  errorMessageEn?: string;
}

/**
 * Parses a class name string (e.g., "10A1", "6A1", "8A2", "11B1", "2A3", "5B2", "1A1", "12A3")
 * and automatically determines the corresponding Grade label ("1st Grade", "2nd Grade", "3rd Grade",
 * "4th Grade", "5th Grade", "6th Grade", "7th Grade", "8th Grade", "9th Grade", "10th Grade", "11th Grade", "12th Grade").
 */
export function parseGradeFromClass(
  className: string,
  schoolLevelStr?: string
): GradeParseResult {
  const trimmedClass = (className || "").trim();
  const combined = `${trimmedClass} ${schoolLevelStr || ""}`.trim();

  // Empty input is valid (if class is optional or in progress), with no grade
  if (!trimmedClass && !schoolLevelStr) {
    return {
      gradeNumber: null,
      gradeLabel: "",
      isValid: true,
    };
  }

  // Look for 1..12 in class string (e.g. 10A1, 6A1, 8A2, Class 10/1, Khối 11, 12A3, 1A1, etc.)
  const match = combined.match(/(?:lớp|grade|khối|class)?\s*(\d{1,2})/i);
  if (match) {
    const g = parseInt(match[1], 10);
    if (g >= 1 && g <= 12) {
      let label = `${g}th Grade`;
      if (g === 1) label = "1st Grade";
      else if (g === 2) label = "2nd Grade";
      else if (g === 3) label = "3rd Grade";

      return {
        gradeNumber: g,
        gradeLabel: label,
        isValid: true,
      };
    }
  }

  // Fallback keywords if explicit number 1-12 not found
  if (/tiểu học|primary/i.test(combined)) {
    return { gradeNumber: 4, gradeLabel: "4th Grade", isValid: true };
  }
  if (/thcs|secondary|middle/i.test(combined)) {
    return { gradeNumber: 7, gradeLabel: "7th Grade", isValid: true };
  }
  if (/thpt|high school/i.test(combined)) {
    return { gradeNumber: 10, gradeLabel: "10th Grade", isValid: true };
  }

  return {
    gradeNumber: null,
    gradeLabel: "",
    isValid: false,
    errorMessageVi: "Tên lớp không hợp lệ. Vui lòng nhập đúng định dạng lớp (ví dụ: 6A1, 8A2, 10A1).",
    errorMessageEn: "Invalid class name. Please enter a valid class format (e.g., 6A1, 8A2, 10A1).",
  };
}

export function isPrimarySchool(grade: string): boolean {
  if (!grade) return false;
  const g = grade.toLowerCase();
  return (
    g.includes("primary") ||
    g.includes("1st") ||
    g.includes("2nd") ||
    g.includes("3rd") ||
    g.includes("4th") ||
    g.includes("5th") ||
    g.includes("tiểu học")
  );
}

export function getSchoolLevel(gradeLevel?: string): string {
  if (!gradeLevel) return "";
  const gl = gradeLevel.toLowerCase();
  if (
    gl.includes("primary") ||
    gl.includes("tiểu học") ||
    gl.includes("1st") ||
    gl.includes("2nd") ||
    gl.includes("3rd") ||
    gl.includes("4th") ||
    gl.includes("5th")
  ) {
    return "Primary School";
  }
  if (
    gl.includes("middle") ||
    gl.includes("lower secondary") ||
    gl.includes("trung học cơ sở") ||
    gl.includes("thcs") ||
    gl.includes("cs") ||
    gl.includes("6th") ||
    gl.includes("7th") ||
    gl.includes("8th") ||
    gl.includes("9th")
  ) {
    return "Lower Secondary School";
  }
  if (
    gl.includes("high") ||
    gl.includes("upper secondary") ||
    gl.includes("trung học phổ thông") ||
    gl.includes("thpt") ||
    gl.includes("pt") ||
    gl.includes("10th") ||
    gl.includes("11th") ||
    gl.includes("12th")
  ) {
    return "Upper Secondary School";
  }
  return gradeLevel;
}
