import React, { useState } from "react";
import { Award, ChevronDown, ChevronRight, Maximize2, Minimize2, Lock, Info } from "lucide-react";
import { Language } from "../translations";

interface IeltsTask2RubricPreviewProps {
  lang?: Language;
  taskType?: "task1" | "task2";
}

export interface IeltsCriterionBandDescriptor {
  band: number;
  labelEn: string;
  labelVi: string;
  descriptorEn: string;
  descriptorVi: string;
}

export interface IeltsCriterionDefinition {
  id: string;
  code: string;
  nameEn: string;
  nameVi: string;
  descriptionEn: string;
  descriptionVi: string;
  descriptors: IeltsCriterionBandDescriptor[];
}

export const OFFICIAL_IELTS_TASK2_RUBRIC: IeltsCriterionDefinition[] = [
  {
    id: "task_response",
    code: "TR",
    nameEn: "Task Response (TR)",
    nameVi: "Task Response - Trả Lời Yêu Cầu Đề Bài",
    descriptionEn: "Evaluates how fully, appropriately, and relevantly the response addresses all parts of the Task 2 prompt with a clear position, supported ideas, and developed arguments.",
    descriptionVi: "Đánh giá mức độ đáp ứng toàn diện, chính xác các yêu cầu của đề bài, có quan điểm rõ ràng xuyên suốt và các ý tưởng/luận điểm được mở rộng, hỗ trợ đầy đủ.",
    descriptors: [
      {
        band: 9,
        labelEn: "Band 9.0 - Expert User",
        labelVi: "Band 9.0 - Xuất Sắc / Chuyên Gia",
        descriptorEn: "Fully addresses all parts of the task. Presents a fully developed position in answer to the question with fully extended and well supported ideas.",
        descriptorVi: "Đáp ứng hoàn hảo tất cả các phần của đề bài. Trình bày quan điểm được phát triển toàn diện, các luận điểm mở rộng sâu sắc và có bằng chứng chứng minh thuyết phục."
      },
      {
        band: 8,
        labelEn: "Band 8.0 - Very Good User",
        labelVi: "Band 8.0 - Rất Tốt",
        descriptorEn: "Sufficiently addresses all parts of the task. Presents a well-developed response to the question with relevant, extended and supported ideas.",
        descriptorVi: "Đáp ứng đầy đủ và thỏa đáng mọi yêu cầu của đề bài. Trình bày câu trả lời được phát triển tốt với các ý tưởng liên quan, được mở rộng và có lập luận chặt chẽ."
      },
      {
        band: 7,
        labelEn: "Band 7.0 - Good User",
        labelVi: "Band 7.0 - Khá Tốt",
        descriptorEn: "Addresses all parts of the task. Presents a clear position throughout the response. Presents, extends and supports main ideas, but there may be a tendency to over-generalise and/or supporting ideas may lack focus.",
        descriptorVi: "Đáp ứng tất cả các phần của đề bài. Trình bày lập trường rõ ràng xuyên suốt bài viết. Nêu ra, mở rộng và hỗ trợ các ý chính, dù đôi khi có xu hướng khái quát hóa quá mức hoặc ý hỗ trợ chưa thật tập trung."
      },
      {
        band: 6,
        labelEn: "Band 6.0 - Competent User",
        labelVi: "Band 6.0 - Đạt Yêu Cầu / Trung Bình Khá",
        descriptorEn: "Addresses all parts of the task at least partially. Presents a relevant position although the conclusions may become unclear or repetitive. Presents relevant main ideas but some may be inadequately developed or unclear.",
        descriptorVi: "Giải quyết tất cả các phần của đề bài ít nhất ở mức độ một phần. Nêu được quan điểm liên quan dù kết luận đôi khi chưa thật rõ hoặc bị lặp. Nêu các ý chính liên quan nhưng một số ý chưa được phát triển đầy đủ."
      },
      {
        band: 5,
        labelEn: "Band 5.0 - Modest User",
        labelVi: "Band 5.0 - Khá Yếu / Trung Bình",
        descriptorEn: "Expresses a position but the development is not always clear. Presents main ideas but these are limited or insufficiently developed; addresses the task only partially; format may be inappropriate.",
        descriptorVi: "Bày tỏ quan điểm nhưng sự phát triển ý chưa luôn rõ ràng. Nêu ý chính nhưng còn hạn chế hoặc phát triển chưa tới; chỉ giải quyết một phần đề bài; định dạng bài viết có thể chưa thực sự phù hợp."
      },
      {
        band: 4,
        labelEn: "Band 4.0 - Limited User",
        labelVi: "Band 4.0 - Yếu",
        descriptorEn: "Responds to the task only in a minimal way or the position is unclear. Presents ideas which are largely undeveloped or irrelevant.",
        descriptorVi: "Chỉ phản hồi yêu cầu đề bài ở mức độ tối thiểu hoặc quan điểm không rõ ràng. Nêu ra các ý tưởng hầu như không được phát triển hoặc không liên quan tới đề bài."
      },
      {
        band: 3,
        labelEn: "Band 3.0 - Extremely Limited User",
        labelVi: "Band 3.0 - Cực Kỳ Hạn Chế",
        descriptorEn: "Does not adequately address any part of the task. Does not express a clear position. Presents few ideas, which are largely undeveloped or irrelevant.",
        descriptorVi: "Không giải quyết thỏa đáng bất kỳ phần nào của đề bài. Không thể hiện quan điểm rõ ràng. Đưa ra rất ít ý tưởng và hầu như không được phát triển hoặc không liên quan."
      },
      {
        band: 2,
        labelEn: "Band 2.0 - Intermittent User",
        labelVi: "Band 2.0 - Yếu Bậc Nặng",
        descriptorEn: "Barely responds to the task. Does not express a position. May contain completely memorized or irrelevant content.",
        descriptorVi: "Hầu như không phản hồi đề bài. Không đưa ra quan điểm. Bài viết có thể hoàn toàn là học thuộc lòng hoặc không liên quan."
      },
      {
        band: 1,
        labelEn: "Band 1.0 - Non User",
        labelVi: "Band 1.0 - Không Sử Dụng Được Ngôn Ngữ",
        descriptorEn: "Answer is completely unrelated to the task. Fails to communicate any meaningful message.",
        descriptorVi: "Câu trả lời hoàn toàn không liên quan đến đề bài. Không truyền tải được thông điệp có nghĩa nào."
      },
      {
        band: 0,
        labelEn: "Band 0.0 - Did Not Attempt",
        labelVi: "Band 0.0 - Không Nộp Bài / Không Thực Hiện",
        descriptorEn: "Does not attend or fails to produce any writing. Does not attempt the task in any way or writes in another language.",
        descriptorVi: "Không tham gia làm bài hoặc không nộp bài viết. Không thực hiện bài thi hoặc viết bằng ngôn ngữ khác ngoài tiếng Anh."
      }
    ]
  },
  {
    id: "coherence_cohesion",
    code: "CC",
    nameEn: "Coherence & Cohesion (CC)",
    nameVi: "Coherence & Cohesion - Mạch Lạc & Liên Kết",
    descriptionEn: "Evaluates the clarity, logical organization, paragraph structure, and seamless progression of ideas using cohesive devices and linking transitions.",
    descriptionVi: "Đánh giá tính logic, khả năng tổ chức đoạn văn, trình tự phát triển ý tưởng mượt mà và việc sử dụng các từ/cụm từ nối liên kết hiệu quả.",
    descriptors: [
      {
        band: 9,
        labelEn: "Band 9.0 - Expert User",
        labelVi: "Band 9.0 - Xuất Sắc / Chuyên Gia",
        descriptorEn: "Uses cohesion in such a way that it attracts no attention. Skillfully manages paragraphing throughout the response.",
        descriptorVi: "Sử dụng phép liên kết vô cùng tự nhiên và nhuần nhuyễn. Phân chia và quản lý đoạn văn một cách điêu luyện và hoàn hảo."
      },
      {
        band: 8,
        labelEn: "Band 8.0 - Very Good User",
        labelVi: "Band 8.0 - Rất Tốt",
        descriptorEn: "Sequences information and ideas logically. Manages all aspects of cohesion well. Uses paragraphing sufficiently and appropriately.",
        descriptorVi: "Sắp xếp thông tin và ý tưởng theo trình tự logic chặt chẽ. Quản lý tốt mọi khía cạnh liên kết. Sử dụng đoạn văn đầy đủ, hợp lý và rõ ràng."
      },
      {
        band: 7,
        labelEn: "Band 7.0 - Good User",
        labelVi: "Band 7.0 - Khá Tốt",
        descriptorEn: "Logically organizes information and ideas; clear progression throughout. Uses a range of cohesive devices appropriately although there may be some under- or over-use. Presents a clear central topic within each paragraph.",
        descriptorVi: "Tổ chức thông tin và ý tưởng logic; tiến trình bài viết rõ ràng. Sử dụng đa dạng các công cụ liên kết phù hợp (dù đôi khi có chút ít hoặc nhiều quá). Mỗi đoạn văn đều có một chủ đề trung tâm rõ ràng."
      },
      {
        band: 6,
        labelEn: "Band 6.0 - Competent User",
        labelVi: "Band 6.0 - Đạt Yêu Cầu / Trung Bình Khá",
        descriptorEn: "Arranges information and ideas coherently with clear overall progression. Uses cohesive devices effectively, but cohesion within and/or between sentences may be faulty or mechanical. Uses paragraphing but not always logically.",
        descriptorVi: "Sắp xếp thông tin mạch lạc với tiến trình chung rõ ràng. Sử dụng các công cụ liên kết hiệu quả, nhưng liên kết trong/giữa các câu đôi khi còn gượng gạo hoặc cơ học. Có chia đoạn nhưng chưa thật sự logic."
      },
      {
        band: 5,
        labelEn: "Band 5.0 - Modest User",
        labelVi: "Band 5.0 - Khá Yếu / Trung Bình",
        descriptorEn: "Presents information with some organization but there may be a lack of overall progression. Makes inadequate, inaccurate or over-use of cohesive devices. Paragraphing may be inadequate or missing.",
        descriptorVi: "Trình bày thông tin có cấu trúc nhất định nhưng thiếu tiến trình mạch lạc tổng thể. Sử dụng từ nối chưa hợp lý, thiếu chính xác hoặc lặp lại. Việc phân đoạn chưa đủ hoặc bị thiếu."
      },
      {
        band: 4,
        labelEn: "Band 4.0 - Limited User",
        labelVi: "Band 4.0 - Yếu",
        descriptorEn: "Presents information and ideas but these are not arranged logically. Uses some basic cohesive devices, but these may be inaccurate or repetitive.",
        descriptorVi: "Trình bày thông tin và ý tưởng nhưng chưa được sắp xếp logic. Sử dụng một số công cụ nối cơ bản nhưng dễ sai hoặc lặp đi lặp lại."
      },
      {
        band: 3,
        labelEn: "Band 3.0 - Extremely Limited User",
        labelVi: "Band 3.0 - Cực Kỳ Hạn Chế",
        descriptorEn: "Does not organize ideas logically. Uses very limited cohesive devices and those used do not indicate logical relationships.",
        descriptorVi: "Không sắp xếp các ý tưởng theo trình tự logic. Sử dụng rất ít công cụ liên kết và các từ nối không thể hiện được mối quan hệ logic."
      },
      {
        band: 2,
        labelEn: "Band 2.0 - Intermittent User",
        labelVi: "Band 2.0 - Yếu Bậc Nặng",
        descriptorEn: "Has very little control of organizational features. Fails to communicate logical sentences or cohesive structure.",
        descriptorVi: "Rất ít khả năng kiểm soát việc tổ chức bài viết. Không tạo được các câu logic hoặc cấu trúc liên kết."
      },
      {
        band: 1,
        labelEn: "Band 1.0 - Non User",
        labelVi: "Band 1.0 - Không Sử Dụng Được Ngôn Ngữ",
        descriptorEn: "Fails to communicate any cohesive or organized thought.",
        descriptorVi: "Không truyền tải được bất kỳ tư duy liên kết hay tổ chức bài viết nào."
      },
      {
        band: 0,
        labelEn: "Band 0.0 - Did Not Attempt",
        labelVi: "Band 0.0 - Không Nộp Bài / Không Thực Hiện",
        descriptorEn: "Does not attend or fails to produce any writing. Does not attempt the task in any way or writes in another language.",
        descriptorVi: "Không tham gia làm bài hoặc không nộp bài viết. Không thực hiện bài thi hoặc viết bằng ngôn ngữ khác ngoài tiếng Anh."
      }
    ]
  },
  {
    id: "lexical_resource",
    code: "LR",
    nameEn: "Lexical Resource (LR)",
    nameVi: "Lexical Resource - Vốn Từ Vựng & Độ Chính Xác",
    descriptionEn: "Evaluates the range, precision, flexibility, style, collocation awareness, and accuracy of vocabulary used throughout the essay.",
    descriptionVi: "Đánh giá vốn từ vựng phong phú, mức độ dùng từ chính xác, linh hoạt, khả năng kết hợp từ (collocation) cũng như kiểm soát lỗi chính tả và cấu tạo từ.",
    descriptors: [
      {
        band: 9,
        labelEn: "Band 9.0 - Expert User",
        labelVi: "Band 9.0 - Xuất Sắc / Chuyên Gia",
        descriptorEn: "Uses a wide range of vocabulary with very natural and sophisticated control of lexical features; rare minor errors occur only as 'slips'.",
        descriptorVi: "Sử dụng từ vựng phong phú, tự nhiên và vô cùng tinh tế; chỉ có rất ít lỗi nhỏ do vô ý."
      },
      {
        band: 8,
        labelEn: "Band 8.0 - Very Good User",
        labelVi: "Band 8.0 - Rất Tốt",
        descriptorEn: "Uses a wide range of vocabulary fluently and flexibly to convey precise meanings. Skillfully uses uncommon lexical items, with occasional inaccuracies in word choice and collocation. Produces rare errors in spelling/word formation.",
        descriptorVi: "Sử dụng từ vựng đa dạng, trôi chảy và linh hoạt để diễn đạt ý nghĩa chính xác. Khéo léo dùng từ ít phổ biến, đôi khi có sai sót nhỏ về chọn từ/kết hợp từ. Rất hiếm lỗi chính tả/cấu tạo từ."
      },
      {
        band: 7,
        labelEn: "Band 7.0 - Good User",
        labelVi: "Band 7.0 - Khá Tốt",
        descriptorEn: "Uses a sufficient range of vocabulary to allow some flexibility and precision. Uses less common lexical items with some awareness of style and collocation. May produce occasional errors in word choice, spelling and/or word formation.",
        descriptorVi: "Sử dụng từ vựng đủ rộng tạo sự linh hoạt và chính xác. Có sử dụng từ ít phổ biến với sự làm chủ văn phong và kết hợp từ. Đôi khi mắc lỗi nhỏ về dùng từ hoặc chính tả."
      },
      {
        band: 6,
        labelEn: "Band 6.0 - Competent User",
        labelVi: "Band 6.0 - Đạt Yêu Cầu / Trung Bình Khá",
        descriptorEn: "Uses an adequate range of vocabulary for the task. Attempts to use less common vocabulary but with some inaccuracy. Makes some errors in spelling and/or word formation, but they do not impede communication.",
        descriptorVi: "Sử dụng từ vựng đủ dùng cho bài viết. Có cố gắng dùng từ vựng nâng cao nhưng chưa luôn chính xác. Có mắc một số lỗi chính tả/dạng từ nhưng không cản trở việc hiểu bài."
      },
      {
        band: 5,
        labelEn: "Band 5.0 - Modest User",
        labelVi: "Band 5.0 - Khá Yếu / Trung Bình",
        descriptorEn: "Uses a limited range of vocabulary. Attempts to use higher-level vocabulary but with noticeable errors in word choice and word formation. Spelling errors may cause some difficulty for the reader.",
        descriptorVi: "Vốn từ vựng hạn chế. Cố gắng dùng từ nâng cao nhưng còn nhiều lỗi chọn từ và dạng từ. Lỗi chính tả có thể gây khó khăn đôi chút cho người đọc."
      },
      {
        band: 4,
        labelEn: "Band 4.0 - Limited User",
        labelVi: "Band 4.0 - Yếu",
        descriptorEn: "Uses only basic vocabulary which may be repetitive or used inappropriately. Limited control of word formation and/or spelling; errors may cause severe strain for the reader.",
        descriptorVi: "Chỉ dùng từ vựng rất cơ bản, lặp đi lặp lại hoặc dùng sai ngữ cảnh. Khả năng kiểm soát cấu tạo từ và chính tả yếu; gây trở ngại lớn cho người đọc."
      },
      {
        band: 3,
        labelEn: "Band 3.0 - Extremely Limited User",
        labelVi: "Band 3.0 - Cực Kỳ Hạn Chế",
        descriptorEn: "Uses only a very limited range of words and expressions. Frequent errors in spelling and word formation severely distort meaning.",
        descriptorVi: "Chỉ sử dụng lượng từ và cụm từ cực kỳ hạn chế. Thường xuyên mắc lỗi chính tả và cấu tạo từ làm biến dạng nghiêm trọng ý nghĩa."
      },
      {
        band: 2,
        labelEn: "Band 2.0 - Intermittent User",
        labelVi: "Band 2.0 - Yếu Bậc Nặng",
        descriptorEn: "Extremely limited vocabulary; no control of word formation or spelling. Communication is virtually impossible.",
        descriptorVi: "Vốn từ vựng cực kỳ hạn chế; không kiểm soát được cấu tạo từ hoặc chính tả. Hầu như không thể giao tiếp."
      },
      {
        band: 1,
        labelEn: "Band 1.0 - Non User",
        labelVi: "Band 1.0 - Không Sử Dụng Được Ngôn Ngữ",
        descriptorEn: "Can only produce isolated words or illegible/unrecognizable vocabulary.",
        descriptorVi: "Chỉ viết được các từ rời rạc hoặc từ vựng không thể đọc/nhận biết được."
      },
      {
        band: 0,
        labelEn: "Band 0.0 - Did Not Attempt",
        labelVi: "Band 0.0 - Không Nộp Bài / Không Thực Hiện",
        descriptorEn: "Does not attend or fails to produce any writing. Does not attempt the task in any way or writes in another language.",
        descriptorVi: "Không tham gia làm bài hoặc không nộp bài viết. Không thực hiện bài thi hoặc viết bằng ngôn ngữ khác ngoài tiếng Anh."
      }
    ]
  },
  {
    id: "grammatical_range_accuracy",
    code: "GRA",
    nameEn: "Grammatical Range & Accuracy (GRA)",
    nameVi: "Grammatical Range & Accuracy - Đa Dạng & Chính Xác Ngữ Pháp",
    descriptionEn: "Evaluates the variety and complexity of sentence structures, accurate use of tense/aspect, clause coordination/subordination, and punctuation control.",
    descriptionVi: "Đánh giá mức độ phong phú và phức tạp của các cấu trúc câu, việc dùng thì/thể chính xác, mệnh đề phụ hợp lý và kiểm soát dấu câu.",
    descriptors: [
      {
        band: 9,
        labelEn: "Band 9.0 - Expert User",
        labelVi: "Band 9.0 - Xuất Sắc / Chuyên Gia",
        descriptorEn: "Uses a wide range of structures with full flexibility and accuracy; rare minor errors occur only as 'slips'.",
        descriptorVi: "Sử dụng đa dạng các cấu trúc câu với sự linh hoạt và chính xác tuyệt đối; rất hiếm lỗi nhỏ do vô ý."
      },
      {
        band: 8,
        labelEn: "Band 8.0 - Very Good User",
        labelVi: "Band 8.0 - Rất Tốt",
        descriptorEn: "Uses a wide range of structures. The majority of sentences are error-free. Makes only occasional errors or inappropriacies.",
        descriptorVi: "Sử dụng cấu trúc câu đa dạng. Phần lớn các câu hoàn toàn không có lỗi. Chỉ mắc một vài lỗi nhỏ không đáng kể."
      },
      {
        band: 7,
        labelEn: "Band 7.0 - Good User",
        labelVi: "Band 7.0 - Khá Tốt",
        descriptorEn: "Uses a variety of complex structures. Produces frequent error-free sentences. Has good control of grammar and punctuation but may make a few errors.",
        descriptorVi: "Sử dụng nhiều cấu trúc câu phức. Thường xuyên viết được các câu không mắc lỗi. Kiểm soát tốt ngữ pháp và dấu câu dù đôi khi có lỗi nhỏ."
      },
      {
        band: 6,
        labelEn: "Band 6.0 - Competent User",
        labelVi: "Band 6.0 - Đạt Yêu Cầu / Trung Bình Khá",
        descriptorEn: "Uses a mix of simple and complex sentence forms. Makes some errors in grammar and punctuation but they rarely reduce communication.",
        descriptorVi: "Kết hợp cả câu đơn và câu phức. Có mắc một số lỗi ngữ pháp và dấu câu nhưng hiếm khi ảnh hưởng đến việc truyền đạt ý nghĩa."
      },
      {
        band: 5,
        labelEn: "Band 5.0 - Modest User",
        labelVi: "Band 5.0 - Khá Yếu / Trung Bình",
        descriptorEn: "Uses only a limited range of structures. Attempts complex sentences but these tend to be less accurate than simple sentences. May make frequent grammatical and punctuation errors.",
        descriptorVi: "Sử dụng cấu trúc câu hạn chế. Cố gắng viết câu phức nhưng kém chính xác hơn câu đơn. Thường xuyên mắc lỗi ngữ pháp và dấu câu."
      },
      {
        band: 4,
        labelEn: "Band 4.0 - Limited User",
        labelVi: "Band 4.0 - Yếu",
        descriptorEn: "Uses only a limited range of structures with rare use of subordinate clauses. Errors predominate; punctuation may be faulty.",
        descriptorVi: "Chỉ dùng các cấu trúc câu hạn chế và rất hiếm khi dùng mệnh đề phụ. Lỗi chiếm ưu thế; dấu câu thường không chính xác."
      },
      {
        band: 3,
        labelEn: "Band 3.0 - Extremely Limited User",
        labelVi: "Band 3.0 - Cực Kỳ Hạn Chế",
        descriptorEn: "Attempts basic sentence forms but errors distort meaning. Almost no control of sentence structure or punctuation.",
        descriptorVi: "Cố gắng viết các dạng câu cơ bản nhưng lỗi làm biến dạng ý nghĩa. Hầu như không kiểm soát được cấu trúc câu hay dấu câu."
      },
      {
        band: 2,
        labelEn: "Band 2.0 - Intermittent User",
        labelVi: "Band 2.0 - Yếu Bậc Nặng",
        descriptorEn: "Cannot produce basic sentence forms. Pervasive grammatical and punctuation errors dominate throughout.",
        descriptorVi: "Không thể tạo được các dạng câu cơ bản. Lỗi ngữ pháp và dấu câu lan tràn, chi phối toàn bộ bài viết."
      },
      {
        band: 1,
        labelEn: "Band 1.0 - Non User",
        labelVi: "Band 1.0 - Không Sử Dụng Được Ngôn Ngữ",
        descriptorEn: "Fails to demonstrate any grammatical control or sentence structure.",
        descriptorVi: "Không thể hiện được bất kỳ sự kiểm soát ngữ pháp hay cấu trúc câu nào."
      },
      {
        band: 0,
        labelEn: "Band 0.0 - Did Not Attempt",
        labelVi: "Band 0.0 - Không Nộp Bài / Không Thực Hiện",
        descriptorEn: "Does not attend or fails to produce any writing. Does not attempt the task in any way or writes in another language.",
        descriptorVi: "Không tham gia làm bài hoặc không nộp bài viết. Không thực hiện bài thi hoặc viết bằng ngôn ngữ khác ngoài tiếng Anh."
      }
    ]
  }
];

export const OFFICIAL_IELTS_TASK1_RUBRIC: IeltsCriterionDefinition[] = [
  {
    id: "task_achievement",
    code: "TA",
    nameEn: "Task Achievement (TA)",
    nameVi: "Task Achievement - Hoàn Thành Yêu Cầu Đề Bài",
    descriptionEn: "Evaluates how accurately, appropriately, and relevantly the report describes key features, statistical trends, data comparisons, and provides a clear overview statement.",
    descriptionVi: "Đánh giá mức độ chính xác, đầy đủ và phù hợp khi mô tả các số liệu, xu hướng chính, so sánh dữ liệu và có đoạn tổng quan (overview) rõ ràng.",
    descriptors: [
      {
        band: 9,
        labelEn: "Band 9.0 - Expert User",
        labelVi: "Band 9.0 - Xuất Sắc / Chuyên Gia",
        descriptorEn: "Fully satisfies all requirements of the task. Clearly presents a fully developed overview with key features appropriately highlighted.",
        descriptorVi: "Đáp ứng hoàn hảo mọi yêu cầu của đề bài Task 1. Trình bày tổng quan sâu sắc và làm nổi bật đầy đủ các đặc điểm chính."
      },
      {
        band: 8,
        labelEn: "Band 8.0 - Very Good User",
        labelVi: "Band 8.0 - Rất Tốt",
        descriptorEn: "Covers the requirements of the task. Presents a clear overview of main trends, differences, or stages with well-selected key features.",
        descriptorVi: "Bao quát đầy đủ yêu cầu đề bài. Trình bày tổng quan rõ ràng về xu hướng chính, sự khác biệt hoặc các giai đoạn với thông tin chọn lọc."
      },
      {
        band: 7,
        labelEn: "Band 7.0 - Good User",
        labelVi: "Band 7.0 - Khá Tốt",
        descriptorEn: "Covers the requirements of the task. Presents a clear overview of main trends, differences, or stages. Clearly presents and highlights key features.",
        descriptorVi: "Đạt yêu cầu đề bài. Có đoạn tổng quan rõ ràng về xu hướng hoặc điểm khác biệt. Trình bày và làm nổi bật được các điểm chính."
      },
      {
        band: 6,
        labelEn: "Band 6.0 - Competent User",
        labelVi: "Band 6.0 - Đạt Yêu Cầu / Trung Bình Khá",
        descriptorEn: "Focuses on requirements of the task. Presents an overview with information appropriately selected. Highlights key features but detail may be inaccurate or inappropriate.",
        descriptorVi: "Tập trung vào yêu cầu đề bài. Có tổng quan với thông tin được chọn lọc phù hợp. Nêu được các đặc điểm chính dù số liệu mô tả đôi khi chưa hoàn toàn chính xác."
      },
      {
        band: 5,
        labelEn: "Band 5.0 - Modest User",
        labelVi: "Band 5.0 - Khá Yếu / Trung Bình",
        descriptorEn: "Generally addresses the task; the format may be inappropriate in places. Recounts detail mechanically with no clear overview; there may be no data to support the description.",
        descriptorVi: "Mô tả cơ bản đề bài. Liệt kê số liệu cơ học, thiếu tổng quan rõ ràng hoặc thiếu số liệu minh chứng."
      },
      {
        band: 4,
        labelEn: "Band 4.0 - Limited User",
        labelVi: "Band 4.0 - Yếu",
        descriptorEn: "Attempts to address the task but does not cover all key features. May confuse key features/data or present inaccurate information.",
        descriptorVi: "Cố gắng thực hiện đề bài nhưng chưa bao quát được các điểm chính. Dễ nhầm lẫn số liệu hoặc trình bày sai thông tin."
      },
      {
        band: 3,
        labelEn: "Band 3.0 - Extremely Limited User",
        labelVi: "Band 3.0 - Cực Kỳ Hạn Chế",
        descriptorEn: "Fails to address the task in any meaningful way. Presents very little data or irrelevant information with no clear overview.",
        descriptorVi: "Không giải quyết đề bài theo bất kỳ cách có ý nghĩa nào. Trình bày rất ít dữ liệu hoặc thông tin không liên quan và không có tổng quan."
      },
      {
        band: 2,
        labelEn: "Band 2.0 - Intermittent User",
        labelVi: "Band 2.0 - Yếu Bậc Nặng",
        descriptorEn: "Barely attempts the task. Fails to present any meaningful data description or overview. Content may be largely memorized.",
        descriptorVi: "Hầu như không thực hiện đề bài. Không trình bày được mô tả dữ liệu hoặc tổng quan có ý nghĩa nào."
      },
      {
        band: 1,
        labelEn: "Band 1.0 - Non User",
        labelVi: "Band 1.0 - Không Sử Dụng Được Ngôn Ngữ",
        descriptorEn: "Answer is completely unrelated to the Task 1 prompt and data. Fails to communicate any meaningful information.",
        descriptorVi: "Câu trả lời hoàn toàn không liên quan đến yêu cầu và dữ liệu của Task 1. Không truyền tải được thông tin có nghĩa nào."
      },
      {
        band: 0,
        labelEn: "Band 0.0 - Did Not Attempt",
        labelVi: "Band 0.0 - Không Nộp Bài / Không Thực Hiện",
        descriptorEn: "Does not attend or fails to produce any writing. Does not attempt the task in any way or writes in another language.",
        descriptorVi: "Không tham gia làm bài hoặc không nộp bài viết. Không thực hiện bài thi hoặc viết bằng ngôn ngữ khác ngoài tiếng Anh."
      }
    ]
  },
  OFFICIAL_IELTS_TASK2_RUBRIC[1], // Coherence & Cohesion
  OFFICIAL_IELTS_TASK2_RUBRIC[2], // Lexical Resource
  OFFICIAL_IELTS_TASK2_RUBRIC[3]  // Grammatical Range & Accuracy
];

export function getOfficialIeltsDescriptor(
  criterionName: string,
  score: number,
  taskType: "task1" | "task2" = "task2",
  lang: "vi" | "en" = "en"
): string {
  if (typeof score !== "number" || isNaN(score)) return "";
  const roundedBand = Math.round(score);
  const rubric = taskType === "task1" ? OFFICIAL_IELTS_TASK1_RUBRIC : OFFICIAL_IELTS_TASK2_RUBRIC;

  const normName = criterionName.toLowerCase().trim();
  const matchedCrit = rubric.find((c) => {
    const cName = c.nameEn.toLowerCase();
    return (
      cName.includes(normName) ||
      normName.includes(c.code.toLowerCase()) ||
      normName.includes(c.id.replace("_", " ")) ||
      (normName.includes("task") && (c.code === "TR" || c.code === "TA")) ||
      (normName.includes("coherence") && c.code === "CC") ||
      (normName.includes("lexical") && c.code === "LR") ||
      (normName.includes("grammar") && c.code === "GRA")
    );
  });

  if (!matchedCrit) return "";

  const matchedDesc = matchedCrit.descriptors.find((d) => d.band === roundedBand);
  if (!matchedDesc) return "";

  return lang === "vi" ? matchedDesc.descriptorVi : matchedDesc.descriptorEn;
}

export function getCleanIeltsDescriptor(
  text: string | undefined,
  criterionName: string,
  score: number,
  descriptorType: "selected" | "next" = "selected",
  taskType: "task1" | "task2" = "task2",
  lang: "vi" | "en" = "en"
): string {
  const targetScore = descriptorType === "next"
    ? Math.min(9.0, Math.floor(score) + 1)
    : score;

  const officialText = getOfficialIeltsDescriptor(criterionName, targetScore, taskType, lang);

  const hasViChar = (str: string) => /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(str);

  if (lang === "en" && text && hasViChar(text)) {
    return officialText || text;
  }

  if (lang === "vi" && text && !hasViChar(text) && officialText) {
    return officialText;
  }

  // If text is missing or overly long (> 220 chars) or contains meta-talking phrases, replace with official text
  if (!text || text.length > 220) {
    return officialText || text || "";
  }

  const lower = text.toLowerCase().trim();
  const metaPhrases = [
    "the student",
    "this criterion",
    "in task response",
    "in lexical resource",
    "dựa trên",
    "bài viết của",
    "học sinh",
    "khiến bài viết",
    "nhìn chung",
    "the essay"
  ];

  if (metaPhrases.some((p) => lower.startsWith(p))) {
    return officialText || text;
  }

  return text;
}

export const IeltsTask2RubricPreview: React.FC<IeltsTask2RubricPreviewProps> = ({
  lang = "en",
  taskType = "task2"
}) => {
  const currentRubric = taskType === "task1" ? OFFICIAL_IELTS_TASK1_RUBRIC : OFFICIAL_IELTS_TASK2_RUBRIC;
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  const toggleCriterion = (id: string) => {
    setExpandedKeys((prev) =>
      prev.includes(id) ? prev.filter((k) => k !== id) : [...prev, id]
    );
  };

  const expandAll = () => {
    setExpandedKeys(currentRubric.map((c) => c.id));
  };

  const collapseAll = () => {
    setExpandedKeys([]);
  };

  const titleText = taskType === "task1"
    ? (lang === "vi" ? "Khung Đánh Giá IELTS Academic Writing Task 1 Chuẩn Lập Trình" : "Official IELTS Academic Writing Task 1 Rubric & Band Descriptors")
    : (lang === "vi" ? "Khung Đánh Giá IELTS Academic Writing Task 2 Chuẩn Lập Trình" : "Official IELTS Academic Writing Task 2 Rubric & Band Descriptors");

  return (
    <div className="bg-amber-50/50 border border-amber-200/90 rounded-xl p-4 space-y-3.5 shadow-xs transition-all">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-amber-200/80">
        <div className="flex items-start gap-2.5">
          <div className="p-2 bg-amber-600 text-white rounded-lg shrink-0 shadow-xs">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-extrabold text-sm text-amber-950 tracking-tight">
                {titleText}
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300/80">
                <Lock className="h-2.5 w-2.5 text-amber-700" />
                {lang === "vi" ? "Thang Chuẩn (Bands 0.0 - 9.0)" : "Official IELTS Standard (Bands 0.0 - 9.0)"}
              </span>
            </div>
            <p className="text-[11px] text-amber-900/80 font-medium leading-snug mt-0.5">
              {lang === "vi"
                ? "Bộ 4 tiêu chí và đầy đủ 10 mức Band Descriptors chính thức (Band 9 down to Band 0) mà AI Gemini tuân thủ nghiêm ngặt khi chấm bài."
                : "Review all 4 official criteria and the complete 10-level Band Descriptors (Band 9 down to Band 0). The AI strictly evaluates against this framework."}
            </p>
          </div>
        </div>

        {/* Expand / Collapse Controls */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto shrink-0 pt-1 sm:pt-0">
          <button
            type="button"
            onClick={expandAll}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-amber-900 bg-white hover:bg-amber-100/80 border border-amber-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
          >
            <Maximize2 className="h-3 w-3 text-amber-700" />
            <span>{lang === "vi" ? "Mở Tất Cả" : "Expand All"}</span>
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
          >
            <Minimize2 className="h-3 w-3 text-slate-500" />
            <span>{lang === "vi" ? "Thu Gọn All" : "Collapse All"}</span>
          </button>
        </div>
      </div>

      {/* Notice Banner */}
      <div className="flex items-center gap-2 p-2.5 bg-white/90 border border-amber-200/60 rounded-lg text-xs text-amber-900/90 font-sans shadow-2xs">
        <Info className="h-4 w-4 text-amber-600 shrink-0" />
        <p className="leading-snug">
          {lang === "vi"
            ? "Mỗi tiêu chí được chấm độc lập từ Band 0.0 đến 9.0 (bao gồm lẻ 0.5 band). Điểm Overall IELTS Band score chính thức là trung bình cộng 4 tiêu chí (làm tròn .25/.75 lên .5/1.0)."
            : "Each criterion is scored independently from Band 0.0 to 9.0 (including 0.5-band increments). Overall IELTS Band score is the average of all 4 criteria rounded according to official IELTS rules."}
        </p>
      </div>

      {/* 4 Expandable Criteria Sections */}
      <div className="space-y-2">
        {currentRubric.map((criterion) => {
          const isExpanded = expandedKeys.includes(criterion.id);
          const criterionTitle = lang === "vi" ? criterion.nameVi : criterion.nameEn;
          const criterionDesc = lang === "vi" ? criterion.descriptionVi : criterion.descriptionEn;

          return (
            <div
              key={criterion.id}
              className={`border transition-all rounded-xl bg-white overflow-hidden shadow-2xs ${
                isExpanded ? "border-amber-400 ring-2 ring-amber-500/10" : "border-slate-200/80 hover:border-amber-300"
              }`}
            >
              {/* Criterion Section Header */}
              <button
                type="button"
                onClick={() => toggleCriterion(criterion.id)}
                className="w-full text-left p-3 flex items-center justify-between gap-3 bg-white hover:bg-amber-50/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-900 font-black text-[11px] rounded border border-amber-300/80 shrink-0">
                    {criterion.code}
                  </span>
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-xs text-slate-800 tracking-tight truncate">
                      {criterionTitle}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-sans truncate hidden sm:block">
                      {criterionDesc}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    {criterion.descriptors.length} Band Descriptors
                  </span>
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-amber-700" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  )}
                </div>
              </button>

              {/* Criterion Expanded Body: Descriptors in Descending Order */}
              {isExpanded && (
                <div className="p-3.5 pt-1.5 border-t border-slate-150 bg-slate-50/40 space-y-2.5 font-sans">
                  <p className="text-[11px] text-slate-600 font-medium italic sm:hidden">
                    {criterionDesc}
                  </p>

                  <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-400 uppercase tracking-wider pt-1">
                    <span>{lang === "vi" ? "Mô Tả Băng Điểm (Bands 9.0 ➔ 0.0)" : "Band Performance Descriptors (Bands 9.0 ➔ 0.0)"}</span>
                    <span>10 Official Bands</span>
                  </div>

                  <div className="space-y-2">
                    {criterion.descriptors.map((desc) => {
                      const descText = lang === "vi" ? desc.descriptorVi : desc.descriptorEn;
                      const bandLabel = lang === "vi" ? desc.labelVi : desc.labelEn;

                      // Badge coloring depending on band level
                      let badgeClass = "bg-amber-100 text-amber-900 border-amber-300";
                      if (desc.band >= 8) badgeClass = "bg-emerald-100 text-emerald-900 border-emerald-300";
                      else if (desc.band >= 6) badgeClass = "bg-amber-100 text-amber-900 border-amber-300";
                      else if (desc.band >= 4) badgeClass = "bg-sky-100 text-sky-900 border-sky-300";
                      else badgeClass = "bg-rose-100 text-rose-900 border-rose-300";

                      return (
                        <div
                          key={desc.band}
                          className="bg-white border border-slate-200/80 rounded-lg p-2.5 hover:border-slate-300 transition-colors space-y-1 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${badgeClass}`}>
                              {bandLabel}
                            </span>
                            <span className="text-[9px] font-bold text-slate-400 uppercase">
                              Official Descriptor
                            </span>
                          </div>
                          <p className="text-xs text-slate-800 leading-relaxed font-sans pt-0.5">
                            {descText}
                          </p>
                          {lang === "vi" && (
                            <p className="text-[11px] text-slate-500 italic border-t border-slate-100 pt-1 mt-1">
                              <strong>Original English:</strong> "{desc.descriptorEn}"
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
