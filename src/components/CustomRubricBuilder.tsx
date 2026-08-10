import React, { useState, useEffect } from "react";
import { 
  Plus, Trash2, ChevronDown, ChevronUp, MoveUp, MoveDown, 
  Sparkles, Save, BookOpen, Download, Copy, Check, Info, Layers
} from "lucide-react";
import { CustomRubricCriterion, CustomRubricDescriptor, RubricTemplate } from "../types";
import { generateDefaultDescriptorsForName, PRESET_RUBRIC_TEMPLATES } from "../utils/rubricPresets";

interface CustomRubricBuilderProps {
  customRubric: CustomRubricCriterion[];
  onChange: (rubric: CustomRubricCriterion[]) => void;
  lang?: "vi" | "en";
}

const STORAGE_KEY_CUSTOM_TEMPLATES = "fwrite_saved_rubric_templates_v2";

export const CustomRubricBuilder: React.FC<CustomRubricBuilderProps> = ({
  customRubric,
  onChange,
  lang = "vi"
}) => {
  const [expandedCriteria, setExpandedCriteria] = useState<Record<string, boolean>>({});
  const [savedTemplates, setSavedTemplates] = useState<RubricTemplate[]>([]);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Load saved templates from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_CUSTOM_TEMPLATES);
      if (stored) {
        setSavedTemplates(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Failed to load saved rubric templates", e);
    }
  }, []);

  // Ensure all criteria are initially expanded
  useEffect(() => {
    if (customRubric.length > 0 && Object.keys(expandedCriteria).length === 0) {
      const initialMap: Record<string, boolean> = {};
      customRubric.forEach(c => { initialMap[c.id] = true; });
      setExpandedCriteria(initialMap);
    }
  }, [customRubric]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Helper to calculate criterion max score from descriptors
  const getCriterionMaxScore = (criterion: CustomRubricCriterion): number => {
    if (criterion.descriptors && criterion.descriptors.length > 0) {
      return Math.max(...criterion.descriptors.map(d => Number(d.score) || 0));
    }
    return Number(criterion.maxScore) || 0;
  };

  // Calculate total rubric max score
  const totalRubricMaxScore = customRubric.reduce((acc, c) => acc + getCriterionMaxScore(c), 0);

  const toggleExpand = (id: string) => {
    setExpandedCriteria(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // 1. Add Major Criterion with auto-generated descriptors
  const handleAddCriterion = () => {
    const defaultName = lang === "vi" ? "Tiêu chí mới (vd: Nội dung, Ngữ pháp)" : "New Criterion (e.g., Content, Grammar)";
    const autoDescriptors = generateDefaultDescriptorsForName(defaultName);
    const newId = `crit_${Date.now()}`;
    const newMax = Math.max(...autoDescriptors.map(d => d.score));

    const newCriterion: CustomRubricCriterion = {
      id: newId,
      name: defaultName,
      maxScore: newMax,
      descriptors: autoDescriptors
    };

    const updated = [...customRubric, newCriterion];
    onChange(updated);
    setExpandedCriteria(prev => ({ ...prev, [newId]: true }));
  };

  // 2. Remove Major Criterion
  const handleRemoveCriterion = (id: string) => {
    if (customRubric.length <= 1) return;
    onChange(customRubric.filter(c => c.id !== id));
  };

  // 3. Update Major Criterion Name
  const handleUpdateCriterionName = (id: string, name: string) => {
    onChange(
      customRubric.map(c => c.id === id ? { ...c, name } : c)
    );
  };

  // 4. Regenerate Descriptors for Criterion based on its name
  const handleRegenerateDescriptors = (criterionId: string) => {
    const criterion = customRubric.find(c => c.id === criterionId);
    if (!criterion) return;

    const freshDescriptors = generateDefaultDescriptorsForName(criterion.name);
    const freshMax = Math.max(...freshDescriptors.map(d => d.score));

    onChange(
      customRubric.map(c => c.id === criterionId ? {
        ...c,
        descriptors: freshDescriptors,
        maxScore: freshMax
      } : c)
    );
    showToast(lang === "vi" ? "Đã tự động tạo bộ mô tả tiêu chí mới!" : "Auto-generated default descriptors!");
  };

  // 5. Descriptor Operations inside a Criterion
  const handleAddDescriptor = (criterionId: string) => {
    onChange(
      customRubric.map(c => {
        if (c.id !== criterionId) return c;
        const currentDescriptors = c.descriptors || [];
        const lowestScore = currentDescriptors.length > 0 
          ? Math.min(...currentDescriptors.map(d => d.score)) 
          : 1.0;
        const newScore = Math.max(0, Math.round((lowestScore - 0.5) * 10) / 10);
        
        const newDescriptor: CustomRubricDescriptor = {
          id: `desc_${Date.now()}`,
          score: newScore,
          description: lang === "vi" ? "Mô tả mức độ thực hiện..." : "Performance level description..."
        };

        const updatedDescriptors = [...currentDescriptors, newDescriptor].sort((a, b) => b.score - a.score);
        return {
          ...c,
          descriptors: updatedDescriptors,
          maxScore: Math.max(...updatedDescriptors.map(d => d.score))
        };
      })
    );
  };

  const handleUpdateDescriptor = (criterionId: string, descriptorId: string, field: "score" | "description", val: any) => {
    onChange(
      customRubric.map(c => {
        if (c.id !== criterionId) return c;
        const updatedDescriptors = (c.descriptors || []).map(d => {
          if (d.id !== descriptorId) return d;
          return {
            ...d,
            [field]: field === "score" ? (parseFloat(val) || 0) : val
          };
        });

        return {
          ...c,
          descriptors: updatedDescriptors,
          maxScore: updatedDescriptors.length > 0 ? Math.max(...updatedDescriptors.map(d => d.score)) : c.maxScore
        };
      })
    );
  };

  const handleRemoveDescriptor = (criterionId: string, descriptorId: string) => {
    onChange(
      customRubric.map(c => {
        if (c.id !== criterionId) return c;
        const updatedDescriptors = (c.descriptors || []).filter(d => d.id !== descriptorId);
        return {
          ...c,
          descriptors: updatedDescriptors,
          maxScore: updatedDescriptors.length > 0 ? Math.max(...updatedDescriptors.map(d => d.score)) : 1.0
        };
      })
    );
  };

  // Move Major Criterion Up/Down
  const handleMoveCriterion = (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= customRubric.length) return;
    const newRubric = [...customRubric];
    const temp = newRubric[index];
    newRubric[index] = newRubric[targetIdx];
    newRubric[targetIdx] = temp;
    onChange(newRubric);
  };

  // Load Template (Presets or Saved)
  const handleLoadTemplate = (template: RubricTemplate) => {
    // Clone template criteria with fresh IDs
    const clonedCriteria: CustomRubricCriterion[] = template.criteria.map((c, i) => ({
      ...c,
      id: `crit_loaded_${Date.now()}_${i}`,
      descriptors: (c.descriptors || []).map((d, j) => ({
        ...d,
        id: `desc_loaded_${Date.now()}_${i}_${j}`
      }))
    }));

    onChange(clonedCriteria);
    const expandMap: Record<string, boolean> = {};
    clonedCriteria.forEach(c => { expandMap[c.id] = true; });
    setExpandedCriteria(expandMap);
    showToast(lang === "vi" ? `Đã tải thang điểm mẫu: "${template.title || template.name}"` : `Loaded template: "${template.title || template.name}"`);
  };

  // Save current rubric as custom template
  const handleSaveAsTemplate = () => {
    if (!newTemplateName.trim()) return;
    const newTpl: RubricTemplate = {
      id: `saved_tpl_${Date.now()}`,
      title: newTemplateName.trim(),
      name: newTemplateName.trim(),
      criteria: customRubric
    };

    const updatedTemplates = [...savedTemplates, newTpl];
    setSavedTemplates(updatedTemplates);
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM_TEMPLATES, JSON.stringify(updatedTemplates));
    } catch (e) {
      console.error(e);
    }

    setNewTemplateName("");
    setShowSaveModal(false);
    showToast(lang === "vi" ? "Đã lưu rubric vào danh sách mẫu của bạn!" : "Saved rubric template successfully!");
  };

  // Delete saved template
  const handleDeleteSavedTemplate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = savedTemplates.filter(t => t.id !== id);
    setSavedTemplates(updated);
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM_TEMPLATES, JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 md:p-5 space-y-4 shadow-xs">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="bg-emerald-600 text-white text-xs font-bold py-1.5 px-3 rounded-lg shadow-md flex items-center gap-2 animate-fade-in">
          <Check className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header & Template Manager */}
      <div className="bg-white border border-slate-200 p-3.5 rounded-xl space-y-3 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                {lang === "vi" ? "Thiết Lập Thang Điểm Tự Định Nghĩa (Custom Rubric Builder)" : "Custom Rubric Builder"}
              </h4>
              <p className="text-[11px] text-slate-500">
                {lang === "vi" ? "Xây dựng tiêu chí chính & các mức độ thực hiện (Performance Descriptors) chi tiết." : "Build major criteria & detailed performance level descriptors."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSaveModal(true)}
            className="self-start sm:self-auto py-1.5 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg border border-indigo-200 transition-colors flex items-center space-x-1.5 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{lang === "vi" ? "Lưu Làm Mẫu (Save Template)" : "Save as Template"}</span>
          </button>
        </div>

        {/* Template Selector Bar */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            {lang === "vi" ? "Tải Thang Điểm Mẫu Có Sẵn (Preset & Saved Templates):" : "Load Preset / Saved Templates:"}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_RUBRIC_TEMPLATES.map(tpl => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleLoadTemplate(tpl)}
                className="py-1 px-2.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 text-[11px] font-semibold rounded-md border border-slate-200 transition-colors cursor-pointer flex items-center space-x-1"
                title={tpl.description}
              >
                <BookOpen className="h-3 w-3 text-slate-400 hover:text-indigo-600" />
                <span>{tpl.title || tpl.name}</span>
              </button>
            ))}

            {savedTemplates.map(tpl => (
              <div
                key={tpl.id}
                className="inline-flex items-center bg-indigo-50 border border-indigo-200 rounded-md text-[11px] font-semibold text-indigo-800"
              >
                <button
                  type="button"
                  onClick={() => handleLoadTemplate(tpl)}
                  className="py-1 px-2 hover:underline cursor-pointer flex items-center space-x-1"
                >
                  <Sparkles className="h-3 w-3 text-indigo-600" />
                  <span>{tpl.title || tpl.name}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => handleDeleteSavedTemplate(tpl.id, e)}
                  className="px-1.5 py-1 text-indigo-400 hover:text-rose-600 border-l border-indigo-200 cursor-pointer"
                  title="Delete Template"
                >
                  &times;
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Save Template Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-xl border border-slate-200 animate-scale-in">
            <h3 className="text-sm font-extrabold text-slate-900">
              {lang === "vi" ? "Lưu Thang Điểm Làm Mẫu" : "Save Custom Rubric Template"}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === "vi" ? "Nhập tên mẫu rubric để tái sử dụng nhanh chóng cho các lớp học sau:" : "Enter a template name to quickly reuse in future writing assessments:"}
            </p>
            <input
              type="text"
              value={newTemplateName}
              onChange={(e) => setNewTemplateName(e.target.value)}
              placeholder={lang === "vi" ? "Ví dụ: Rubric Viết Đoạn Lớp 6" : "e.g., Grade 6 Paragraph Rubric"}
              className="w-full py-2 px-3 border border-slate-200 rounded-lg text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="py-1.5 px-3 bg-slate-100 text-slate-600 text-xs font-semibold rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                {lang === "vi" ? "Hủy" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleSaveAsTemplate}
                disabled={!newTemplateName.trim()}
                className="py-1.5 px-3 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
              >
                {lang === "vi" ? "Lưu Mẫu" : "Save Template"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Total Rubric Summary Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 text-white p-3.5 rounded-xl flex items-center justify-between shadow-xs">
        <div>
          <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-300 block">
            {lang === "vi" ? "TỔNG ĐIỂM THANG RUBRIC (TOTAL MAX SCORE)" : "TOTAL RUBRIC MAXIMUM SCORE"}
          </span>
          <span className="text-xl font-black text-white">
            {totalRubricMaxScore.toFixed(1)} {lang === "vi" ? "điểm" : "pts"}
          </span>
        </div>
        <div className="text-right">
          <span className="text-xs font-extrabold text-indigo-200 block">
            {customRubric.length} {lang === "vi" ? "Tiêu chí chính" : "Major Criteria"}
          </span>
          <span className="text-[10px] text-slate-300">
            {customRubric.reduce((acc, c) => acc + (c.descriptors?.length || 0), 0)} {lang === "vi" ? "Mức độ mô tả (Descriptors)" : "Descriptors"}
          </span>
        </div>
      </div>

      {/* List of Major Criteria Accordions */}
      <div className="space-y-3">
        {customRubric.map((criterion, idx) => {
          const isExpanded = expandedCriteria[criterion.id] !== false;
          const criterionMax = getCriterionMaxScore(criterion);
          const descriptors = criterion.descriptors || [];

          return (
            <div
              key={criterion.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs transition-all"
            >
              {/* Accordion Header Bar */}
              <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center space-x-2 flex-1 min-w-0">
                  {/* Reorder Buttons */}
                  <div className="flex flex-col shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMoveCriterion(idx, "up")}
                      disabled={idx === 0}
                      className="p-0.5 text-slate-400 hover:text-indigo-600 disabled:opacity-20 cursor-pointer"
                      title="Move Up"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveCriterion(idx, "down")}
                      disabled={idx === customRubric.length - 1}
                      className="p-0.5 text-slate-400 hover:text-indigo-600 disabled:opacity-20 cursor-pointer"
                      title="Move Down"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="text-xs font-black text-indigo-600 font-mono shrink-0">
                    #{idx + 1}
                  </span>

                  {/* Major Criterion Name Input */}
                  <input
                    type="text"
                    value={criterion.name}
                    onChange={(e) => handleUpdateCriterionName(criterion.id, e.target.value)}
                    placeholder={lang === "vi" ? "Tên tiêu chí chính (vd: Ngữ pháp, Từ vựng)" : "Major Criterion Name"}
                    className="flex-1 py-1.5 px-2.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-2xs"
                  />
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  {/* Auto Calculated Max Score Badge */}
                  <div className="bg-indigo-100 text-indigo-900 border border-indigo-200 text-[11px] font-extrabold px-2.5 py-1 rounded-lg">
                    {lang === "vi" ? "Tối đa" : "Max"}: {criterionMax.toFixed(1)} {lang === "vi" ? "đ" : "pts"}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleExpand(criterion.id)}
                    className="p-1 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-200 cursor-pointer"
                    title={isExpanded ? "Collapse" : "Expand"}
                  >
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRemoveCriterion(criterion.id)}
                    disabled={customRubric.length <= 1}
                    className="p-1 text-slate-300 hover:text-rose-600 disabled:opacity-20 cursor-pointer"
                    title="Delete Major Criterion"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Accordion Body (Performance Descriptors) */}
              {isExpanded && (
                <div className="p-3.5 space-y-3 bg-white">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider flex items-center space-x-1">
                      <span>{lang === "vi" ? "Các Mức Độ Mô Tả (Performance Descriptors):" : "Performance Level Descriptors:"}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => handleRegenerateDescriptors(criterion.id)}
                      className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center space-x-1 bg-indigo-50 px-2 py-0.5 rounded cursor-pointer"
                      title="Auto generate descriptors matching criterion name"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>{lang === "vi" ? "Tự Động Tạo Bộ Mô Tả" : "Auto-Generate Descriptors"}</span>
                    </button>
                  </div>

                  {/* Descriptors Table / Card List */}
                  <div className="space-y-2">
                    {descriptors.map((desc, dIdx) => (
                      <div
                        key={desc.id}
                        className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row items-start sm:items-center gap-2"
                      >
                        {/* Score Input Pill */}
                        <div className="flex items-center space-x-1 shrink-0 bg-white border border-slate-200 px-2 py-1 rounded-md shadow-2xs">
                          <span className="text-[10px] font-bold text-slate-400">{lang === "vi" ? "Điểm:" : "Score:"}</span>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max="100"
                            value={desc.score}
                            onChange={(e) => handleUpdateDescriptor(criterion.id, desc.id, "score", e.target.value)}
                            className="w-12 py-0.5 px-1 font-bold text-indigo-700 text-xs text-center border-b border-indigo-200 focus:outline-none focus:border-indigo-600"
                          />
                          <span className="text-[10px] font-bold text-indigo-600">{lang === "vi" ? "đ" : "pts"}</span>
                        </div>

                        {/* Description Text Input */}
                        <textarea
                          rows={2}
                          value={desc.description}
                          onChange={(e) => handleUpdateDescriptor(criterion.id, desc.id, "description", e.target.value)}
                          placeholder={lang === "vi" ? "Nhập mô tả mức độ thực hiện..." : "Enter performance level descriptor..."}
                          className="flex-1 w-full py-1.5 px-2.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-y"
                        />

                        {/* Delete Descriptor Button */}
                        <button
                          type="button"
                          onClick={() => handleRemoveDescriptor(criterion.id, desc.id)}
                          disabled={descriptors.length <= 1}
                          className="p-1 text-slate-300 hover:text-rose-600 disabled:opacity-20 cursor-pointer self-end sm:self-center"
                          title="Delete Descriptor"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add Descriptor Button */}
                  <button
                    type="button"
                    onClick={() => handleAddDescriptor(criterion.id)}
                    className="w-full py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg border border-slate-200/80 transition-colors flex items-center justify-center space-x-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-slate-500" />
                    <span>{lang === "vi" ? "+ Thêm Mức Độ Mô Tả (Add Performance Descriptor)" : "+ Add Performance Descriptor"}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Major Criterion Button */}
      <button
        type="button"
        onClick={handleAddCriterion}
        className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center space-x-2 cursor-pointer"
      >
        <Plus className="h-4 w-4" />
        <span>{lang === "vi" ? "+ Thêm Tiêu Chí Chính Mới (Add Major Criterion)" : "+ Add Major Criterion"}</span>
      </button>
    </div>
  );
};
