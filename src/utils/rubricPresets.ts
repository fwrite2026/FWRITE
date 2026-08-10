import { CustomRubricCriterion, CustomRubricDescriptor, RubricTemplate } from "../types";

export function generateDefaultDescriptorsForName(criterionName: string): CustomRubricDescriptor[] {
  const lower = criterionName.toLowerCase().trim();

  if (lower.includes("gram") || lower.includes("ngữ pháp") || lower.includes("mechanic") || lower.includes("chính tả")) {
    return [
      {
        id: "desc_g_3",
        score: 3.0,
        description: "No grammatical errors or only very minor slip-ups that do not affect communication. (Không có lỗi ngữ pháp hoặc chỉ có lỗi nhỏ không ảnh hưởng giao tiếp.)"
      },
      {
        id: "desc_g_25",
        score: 2.5,
        description: "A few minor grammatical errors, but overall meaning remains clear throughout. (Một vài lỗi ngữ pháp nhỏ, nhưng ý nghĩa bài viết vẫn hoàn toàn rõ ràng.)"
      },
      {
        id: "desc_g_2",
        score: 2.0,
        description: "Several noticeable grammatical errors that occasionally hinder understanding. (Một số lỗi ngữ pháp có thể thấy, đôi khi gây cản trở thấu hiểu.)"
      },
      {
        id: "desc_g_1",
        score: 1.0,
        description: "Frequent grammatical errors that often interfere with clear communication. (Lỗi ngữ pháp xuất hiện thường xuyên, hay gây gián đoạn giao tiếp.)"
      },
      {
        id: "desc_g_0",
        score: 0.0,
        description: "Serious, persistent grammatical errors throughout the text. (Lỗi ngữ pháp nghiêm trọng và dồn dập xuyên suốt bài viết.)"
      }
    ];
  }

  if (lower.includes("vocab") || lower.includes("từ vựng") || lower.includes("lexical") || lower.includes("word choice")) {
    return [
      {
        id: "desc_v_3",
        score: 3.0,
        description: "Wide, precise vocabulary used naturally with strong collocations and variety. (Vốn từ vựng phong phú, sử dụng chính xác, tự nhiên và đa dạng.)"
      },
      {
        id: "desc_v_25",
        score: 2.5,
        description: "Generally appropriate vocabulary with occasional repetition or minor inaccuracy. (Từ vựng nhìn chung phù hợp, thỉnh thoảng lặp từ hoặc có sai sót nhỏ.)"
      },
      {
        id: "desc_v_2",
        score: 2.0,
        description: "Limited vocabulary with frequent reliance on simple or repetitive words. (Vốn từ vựng hạn chế, lặp lại nhiều từ ngữ đơn giản.)"
      },
      {
        id: "desc_v_1",
        score: 1.0,
        description: "Inaccurate word choices that distort meaning or create confusion. (Dùng từ sai hoặc không phù hợp, làm xáo trộn ý nghĩa câu văn.)"
      },
      {
        id: "desc_v_0",
        score: 0.0,
        description: "Extremely poor word choice making the text difficult to comprehend. (Dùng từ rất kém, khiến người đọc cực kỳ khó hiểu.)"
      }
    ];
  }

  if (lower.includes("content") || lower.includes("nội dung") || lower.includes("idea") || lower.includes("thesis") || lower.includes("task")) {
    return [
      {
        id: "desc_c_3",
        score: 3.0,
        description: "Fully develops ideas with relevant details, clear examples, and deep thought. (Phát triển ý tưởng đầy đủ với chi tiết liên quan, ví dụ rõ ràng và sâu sắc.)"
      },
      {
        id: "desc_c_25",
        score: 2.5,
        description: "Addresses prompt well with sufficient supporting details, though some points need elaboration. (Đáp ứng tốt đề bài với chi tiết nâng đỡ đủ, dù một vài ý cần mở rộng.)"
      },
      {
        id: "desc_c_2",
        score: 2.0,
        description: "Basic response to prompt with limited or partially developed supporting ideas. (Đáp ứng cơ bản đề bài nhưng chi tiết nâng đỡ còn hạn chế hoặc dở dang.)"
      },
      {
        id: "desc_c_1",
        score: 1.0,
        description: "Superficial content or partially off-topic ideas that lack substance. (Nội dung hời hợt, hoặc có ý đi chệch khỏi chủ đề chính.)"
      },
      {
        id: "desc_c_0",
        score: 0.0,
        description: "Unrelated content that fails to respond to the prompt. (Nội dung không liên quan, hoàn toàn lạc đề.)"
      }
    ];
  }

  if (lower.includes("organiz") || lower.includes("bố cục") || lower.includes("structure") || lower.includes("coheren") || lower.includes("flow")) {
    return [
      {
        id: "desc_o_3",
        score: 3.0,
        description: "Logical, seamless organization with clear paragraphing and effective transitions. (Bố cục logic, mạch lạc với chia đoạn hợp lý và từ nối chuyển ý mượt mà.)"
      },
      {
        id: "desc_o_25",
        score: 2.5,
        description: "Clear overall structure, though some transitions feel abrupt or repetitive. (Cấu trúc tổng thể rõ ràng, dù một số đoạn chuyển ý còn hơi cứng hoặc lặp.)"
      },
      {
        id: "desc_o_2",
        score: 2.0,
        description: "Inconsistent paragraphing or weak logical connections between ideas. (Chia đoạn chưa thật sự chuẩn xác hoặc liên kết giữa các ý tưởng còn yếu.)"
      },
      {
        id: "desc_o_1",
        score: 1.0,
        description: "Disorganized writing with poorly defined paragraphs or confusing sequence. (Bài viết thiếu ngăn nắp, đoạn văn không rõ ràng, trình tự gây bối rối.)"
      },
      {
        id: "desc_o_0",
        score: 0.0,
        description: "No logical structure or paragraphing present. (Hoàn toàn không có cấu trúc hay chia đoạn.)"
      }
    ];
  }

  if (lower.includes("creat") || lower.includes("sáng tạo") || lower.includes("voice") || lower.includes("style") || lower.includes("original")) {
    return [
      {
        id: "desc_cr_3",
        score: 3.0,
        description: "Highly creative, original expression with engaging personal style and vivid tone. (Rất sáng tạo, góc nhìn độc đáo cùng văn phong cá nhân cuốn hút.)"
      },
      {
        id: "desc_cr_25",
        score: 2.5,
        description: "Shows thoughtful creative effort and authentic personal engagement. (Thể hiện sự cố gắng sáng tạo chu đáo và dấu ấn cá nhân chân thật.)"
      },
      {
        id: "desc_cr_2",
        score: 2.0,
        description: "Predictable or formulaic approach with standard, routine expressions. (Cách tiếp cận có phần quen thuộc, diễn đạt theo môtíp tiêu chuẩn.)"
      },
      {
        id: "desc_cr_1",
        score: 1.0,
        description: "Lacks originality or personal style throughout the text. (Thiếu sự độc đáo hoặc dấu ấn cá nhân xuyên suốt bài viết.)"
      },
      {
        id: "desc_cr_0",
        score: 0.0,
        description: "Mechanical or copied text with zero creative input. (Diễn đạt máy móc, không có sự đóng góp sáng tạo nào.)"
      }
    ];
  }

  // Generic fallback template
  return [
    {
      id: `desc_gen_${Date.now()}_3`,
      score: 3.0,
      description: `Excellent performance fully satisfying all expectations for ${criterionName || "this criterion"}. (Thực hiện xuất sắc, đáp ứng hoàn hảo các yêu cầu của tiêu chí.)`
    },
    {
      id: `desc_gen_${Date.now()}_25`,
      score: 2.5,
      description: `Good performance meeting most expectations with minor areas for refinement. (Thực hiện tốt, đáp ứng hầu hết kỳ vọng, chỉ cần trau chuốt thêm.)`
    },
    {
      id: `desc_gen_${Date.now()}_2`,
      score: 2.0,
      description: `Satisfactory performance meeting basic expectations with room for growth. (Thực hiện đạt mức cơ bản, còn nhiều điểm có thể nâng cao.)`
    },
    {
      id: `desc_gen_${Date.now()}_1`,
      score: 1.0,
      description: `Needs improvement, meeting only a few minimal requirements. (Cần cải thiện nhiều, chỉ mới đạt một vài yêu cầu tối thiểu.)`
    },
    {
      id: `desc_gen_${Date.now()}_0`,
      score: 0.0,
      description: `Unsatisfactory performance failing to meet expectations. (Chưa đạt, không đáp ứng các yêu cầu đề ra.)`
    }
  ];
}

export const PRESET_RUBRIC_TEMPLATES: RubricTemplate[] = [
  {
    id: "tpl_grade6_paragraph",
    name: "Grade 6 Paragraph Writing (Thang 10đ Đoạn Văn Lớp 6)",
    description: "Ideal for secondary school short paragraph assignments (Content 3.0, Grammar 3.0, Vocab 2.0, Structure 2.0)",
    criteria: [
      {
        id: "crit_g6_content",
        name: "Content & Topic Development (Nội Dung & Phát Triển Chủ Đề)",
        maxScore: 3.0,
        description: "Clear topic sentence and relevant supporting points.",
        descriptors: generateDefaultDescriptorsForName("Content & Topic Development")
      },
      {
        id: "crit_g6_grammar",
        name: "Grammar & Mechanics (Ngữ Pháp & Chính Tả)",
        maxScore: 3.0,
        description: "Accurate tenses, punctuation, and capitalization.",
        descriptors: generateDefaultDescriptorsForName("Grammar & Mechanics")
      },
      {
        id: "crit_g6_vocab",
        name: "Vocabulary & Word Choice (Vốn Từ Vựng & Dùng Từ)",
        maxScore: 2.0,
        description: "Appropriate vocabulary avoiding excessive repetition.",
        descriptors: generateDefaultDescriptorsForName("Vocabulary & Word Choice")
      },
      {
        id: "crit_g6_org",
        name: "Organization & Transitions (Bố Cục & Từ Nối)",
        maxScore: 2.0,
        description: "Logical sequence of sentences and transition words.",
        descriptors: generateDefaultDescriptorsForName("Organization & Transitions")
      }
    ]
  },
  {
    id: "tpl_grade9_essay",
    name: "Grade 9 Academic Essay (Bài Luận Học Thuật Lớp 9)",
    description: "Comprehensive 4-part essay rubric (Thesis 3.0, Organization 2.5, Grammar 2.5, Vocab 2.0)",
    criteria: [
      {
        id: "crit_g9_thesis",
        name: "Thesis & Argument Development (Luận Điểm & Phát Triển Lập Luận)",
        maxScore: 3.0,
        descriptors: generateDefaultDescriptorsForName("Thesis & Argument Development")
      },
      {
        id: "crit_g9_org",
        name: "Organization & Paragraph Cohesion (Bố Cục & Mạch Lạc Đoạn)",
        maxScore: 2.5,
        descriptors: generateDefaultDescriptorsForName("Organization & Paragraph Cohesion")
      },
      {
        id: "crit_g9_grammar",
        name: "Grammatical Accuracy & Range (Độ Chính Xác Ngữ Pháp)",
        maxScore: 2.5,
        descriptors: generateDefaultDescriptorsForName("Grammatical Accuracy & Range")
      },
      {
        id: "crit_g9_vocab",
        name: "Academic Vocabulary Sophistication (Từ Vựng Học Thuật)",
        maxScore: 2.0,
        descriptors: generateDefaultDescriptorsForName("Academic Vocabulary Sophistication")
      }
    ]
  },
  {
    id: "tpl_creative_writing",
    name: "Creative & Narrative Storytelling (Viết Sáng Tạo & Kể Chuyện)",
    description: "Evaluates imagery, characterization, narrative arc, and originality.",
    criteria: [
      {
        id: "crit_cw_narrative",
        name: "Plot & Narrative Arc (Cốt Truyện & Diễn Biến)",
        maxScore: 3.0,
        descriptors: generateDefaultDescriptorsForName("Plot & Narrative Arc")
      },
      {
        id: "crit_cw_creativity",
        name: "Creativity & Originality (Sáng Tạo & Độc Đáo)",
        maxScore: 3.0,
        descriptors: generateDefaultDescriptorsForName("Creativity & Originality")
      },
      {
        id: "crit_cw_imagery",
        name: "Descriptive Language & Imagery (Ngôn Ngữ Miêu Tả & Hình Ảnh)",
        maxScore: 2.0,
        descriptors: generateDefaultDescriptorsForName("Descriptive Language & Imagery")
      },
      {
        id: "crit_cw_conventions",
        name: "Language Conventions & Mechanics (Quy Tắc Ngôn Ngữ & Ngữ Pháp)",
        maxScore: 2.0,
        descriptors: generateDefaultDescriptorsForName("Language Conventions & Mechanics")
      }
    ]
  }
];
