import React, { useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';
import { ProjectFileFormat } from '../utils/projectExcel';

interface SaveAsModalProps {
  isOpen: boolean;
  defaultBaseName: string;
  defaultFormat: ProjectFileFormat;
  onConfirm: (filename: string, format: ProjectFileFormat) => void;
  onClose: () => void;
}

export const SaveAsModal: React.FC<SaveAsModalProps> = ({
  isOpen,
  defaultBaseName,
  defaultFormat,
  onConfirm,
  onClose,
}) => {
  const [baseName, setBaseName] = useState(defaultBaseName);
  const [format, setFormat] = useState<ProjectFileFormat>(defaultFormat);

  useEffect(() => {
    if (isOpen) {
      setBaseName(defaultBaseName.replace(/\.(xlsx|json)$/i, ''));
      setFormat(defaultFormat);
    }
  }, [isOpen, defaultBaseName, defaultFormat]);

  if (!isOpen) return null;

  const trimmed = baseName.trim().replace(/[<>:"/\\|?*]/g, '_');
  const safeBase = trimmed || 'HydroDrop_Project';
  const finalFilename = `${safeBase}.${format}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(finalFilename, format);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-as-modal-title"
      data-testid="save-as-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white border-2 border-[#121212] shadow-2xl text-[#121212]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-[#eeeeee] border-b border-[#121212] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Save className="w-4 h-4 shrink-0" />
            <h3
              id="save-as-modal-title"
              className="font-display text-xs font-bold uppercase tracking-[0.08em]"
            >
              Save Project As
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Save As dialog"
            className="w-7 h-7 inline-flex items-center justify-center bg-white border border-[#cccccc] hover:border-[#121212] text-[#555555] hover:text-[#121212] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          <div>
            <label
              htmlFor="save-as-filename"
              className="block font-display text-[10px] font-bold uppercase tracking-wider text-[#555555] mb-1"
            >
              File Name
            </label>
            <input
              id="save-as-filename"
              data-testid="save-as-filename-input"
              type="text"
              autoFocus
              value={baseName}
              onChange={(e) => setBaseName(e.target.value)}
              placeholder="HydroDrop_Project"
              className="w-full h-9 px-2.5 font-mono text-xs bg-white border border-[#121212] text-[#121212] focus:outline-none focus:ring-1 focus:ring-[#121212]"
            />
          </div>

          <div>
            <label
              htmlFor="save-as-format"
              className="block font-display text-[10px] font-bold uppercase tracking-wider text-[#555555] mb-1"
            >
              Save As Type
            </label>
            <select
              id="save-as-format"
              data-testid="save-as-format-select"
              value={format}
              onChange={(e) => setFormat(e.target.value as ProjectFileFormat)}
              className="w-full h-9 px-2.5 font-mono text-xs bg-white border border-[#121212] text-[#121212] focus:outline-none focus:ring-1 focus:ring-[#121212]"
            >
              <option value="xlsx">Excel Workbook (*.xlsx)</option>
              <option value="json">JSON Project Template (*.json)</option>
            </select>
          </div>

          <div className="bg-[#f8f8f8] border border-[#e0e0e0] px-3 py-2 font-mono text-[10px] text-[#555555]">
            Output file:{' '}
            <strong className="text-[#121212] break-all">{finalFilename}</strong>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 bg-white hover:bg-[#f4f4f4] text-[#121212] border border-[#cccccc] hover:border-[#121212] font-display text-[11px] font-bold uppercase tracking-[0.06em]"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="save-as-confirm-btn"
              className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
