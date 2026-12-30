import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  FileText,
  FolderOpen,
  Info,
  Keyboard,
  Printer,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  DesignParameters,
  FloorInputRow,
  SystemCalculationResult,
} from '../types/hydraulics';
import {
  DesktopEditAction,
  UpdateStatusEvent,
  UpdateStatusState,
  getDesktopBridge,
} from '../types/desktop';
import { UpdateModal } from './UpdateModal';
import { SaveAsModal } from './SaveAsModal';
import {
  ImportedProjectState,
  ProjectFileFormat,
  downloadProjectFile,
  exportProjectToCsv,
  getDefaultProjectBaseName,
  importProjectFromExcel,
  serializeProjectToExcelBytes,
  serializeProjectToJsonText,
} from '../utils/projectExcel';
import {
  exportCalculationToExcel,
  exportCalculationToPdf,
} from '../utils/exportReport';

export type WorkspaceView = 'inputs' | 'schematic' | 'pressure' | 'schedule';

export interface ActiveProjectFile {
  path?: string;
  handle?: FileSystemFileHandle;
  name: string;
  format: ProjectFileFormat;
}

interface MenuItemAction {
  type: 'item';
  id: string;
  label: string;
  shortcut?: string;
  icon?: React.ReactNode;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  desktopOnly?: boolean;
  onSelect: () => void;
}

interface MenuItemSeparator {
  type: 'separator';
  id: string;
  desktopOnly?: boolean;
}

type MenuEntry = MenuItemAction | MenuItemSeparator;

interface MenuDefinition {
  id: 'file' | 'edit' | 'view' | 'help';
  label: string;
  entries: MenuEntry[];
}

export interface DesktopMenuBarProps {
  activeView: WorkspaceView;
  parameters: DesignParameters;
  floors: FloorInputRow[];
  calcResult: SystemCalculationResult;
  currentFile: ActiveProjectFile | null;
  isDirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onChangeView: (view: WorkspaceView) => void;
  onNewProject: () => void;
  onOpenTemplates: () => void;
  onImportProject: (
    imported: ImportedProjectState,
    fileMeta: ActiveProjectFile | null
  ) => void;
  onMarkFileSaved: (fileMeta: ActiveProjectFile) => void;
  onClearFloors: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenReportPreview: () => void;
  onOpenDisclaimer: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

interface BrowserSavePickerOptions {
  suggestedName?: string;
  types?: Array<{
    description?: string;
    accept: Record<string, string[]>;
  }>;
}

type WindowWithSavePicker = Window & {
  showSaveFilePicker?: (
    options?: BrowserSavePickerOptions
  ) => Promise<FileSystemFileHandle>;
};

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<{ keys: string; desc: string }>;
}> = [
  {
    title: 'Project & Files',
    items: [
      { keys: 'Ctrl + N', desc: 'New blank project' },
      { keys: 'Ctrl + O', desc: 'Open project file (.xlsx / .json / .csv)' },
      { keys: 'Ctrl + S', desc: 'Save project' },
      { keys: 'Ctrl + Shift + S', desc: 'Save project as…' },
      { keys: 'Ctrl + P', desc: 'Print active view' },
      { keys: 'Ctrl + Shift + P', desc: 'Preview calculation report' },
    ],
  },
  {
    title: 'Editing',
    items: [
      { keys: 'Ctrl + Z', desc: 'Undo last project change' },
      { keys: 'Ctrl + Y', desc: 'Redo last undone change' },
      { keys: 'Ctrl + X / C / V', desc: 'Cut / Copy / Paste' },
      { keys: 'Ctrl + A', desc: 'Select all text' },
    ],
  },
  {
    title: 'Views & Window',
    items: [
      { keys: 'Alt + 1', desc: 'Floor Data view' },
      { keys: 'Alt + 2', desc: 'Riser Schematic view' },
      { keys: 'Alt + 3', desc: 'Pressure Profile view' },
      { keys: 'Alt + 4', desc: 'Calc Schedule view' },
      { keys: 'F11', desc: 'Toggle fullscreen' },
      { keys: 'Ctrl + + / - / 0', desc: 'Zoom in / out / reset' },
    ],
  },
];

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

function getFormatFromFilename(name: string): ProjectFileFormat | null {
  const lower = name.toLowerCase();
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.xlsx')) return 'xlsx';
  return null;
}

function ensureExtension(filename: string, format: ProjectFileFormat): string {
  const stripped = filename.trim().replace(/\.(xlsx|json)$/i, '');
  return `${stripped || 'HydroDrop_Project'}.${format}`;
}

export const DesktopMenuBar: React.FC<DesktopMenuBarProps> = ({
  activeView,
  parameters,
  floors,
  calcResult,
  currentFile,
  isDirty,
  canUndo,
  canRedo,
  onChangeView,
  onNewProject,
  onOpenTemplates,
  onImportProject,
  onMarkFileSaved,
  onClearFloors,
  onUndo,
  onRedo,
  onOpenReportPreview,
  onOpenDisclaimer,
  onNotify,
}) => {
  const bridge = getDesktopBridge();
  const isDesktop = bridge?.isDesktopApp === true;

  const [openMenuId, setOpenMenuId] = useState<MenuDefinition['id'] | null>(null);
  const [showAbout, setShowAbout] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showUpdates, setShowUpdates] = useState(false);
  const [showSaveAsModal, setShowSaveAsModal] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusState>('idle');
  const [updateInfo, setUpdateInfo] = useState<UpdateStatusEvent | null>(null);
  const [appVersion, setAppVersion] = useState('1.0.1');

  const barRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isDesktop && bridge?.getVersion) {
      bridge
        .getVersion()
        .then((v) => {
          if (v) setAppVersion(v);
        })
        .catch(() => {});
    }
  }, [isDesktop, bridge]);

  useEffect(() => {
    if (!isDesktop || !bridge?.onUpdateStatus) return;
    return bridge.onUpdateStatus((payload) => {
      setUpdateStatus(payload.status);
      setUpdateInfo(payload);
      if (payload.currentVersion) {
        setAppVersion(payload.currentVersion);
      }
      if (payload.status === 'downloaded') {
        onNotify(
          `Update v${payload.version || ''} downloaded — ready to install.`,
          'success'
        );
      }
    });
  }, [isDesktop, bridge, onNotify]);

  const handleCheckForUpdates = useCallback(() => {
    setShowUpdates(true);
    if (!isDesktop || !bridge?.checkForUpdates) return;
    setUpdateStatus('checking');
    bridge.checkForUpdates().catch(() => {});
  }, [isDesktop, bridge]);

  const handleDownloadUpdate = useCallback(() => {
    if (!isDesktop || !bridge?.downloadUpdate) return;
    setUpdateStatus('downloading');
    bridge.downloadUpdate().catch(() => {});
  }, [isDesktop, bridge]);

  const handleInstallUpdate = useCallback(() => {
    bridge?.installUpdate?.();
  }, [bridge]);

  const handleOpenReleases = useCallback(() => {
    bridge?.openReleasesPage?.();
  }, [bridge]);

  const writeToBrowserHandle = useCallback(
    async (
      handle: FileSystemFileHandle,
      format: ProjectFileFormat
    ): Promise<void> => {
      const writable = await handle.createWritable();
      if (format === 'xlsx') {
        const bytes = serializeProjectToExcelBytes(parameters, floors, calcResult);
        const copy = bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength
        ) as ArrayBuffer;
        await writable.write(copy);
      } else {
        const text = serializeProjectToJsonText(parameters, floors);
        await writable.write(text);
      }
      await writable.close();
    },
    [parameters, floors, calcResult]
  );

  const writeToDesktopPath = useCallback(
    async (filePath: string, format: ProjectFileFormat): Promise<boolean> => {
      if (!bridge?.writeFile) return false;
      const payload =
        format === 'xlsx'
          ? serializeProjectToExcelBytes(parameters, floors, calcResult)
          : serializeProjectToJsonText(parameters, floors);
      const res = await bridge.writeFile(filePath, payload);
      if (!res.ok) {
        onNotify(`Save failed: ${res.error || 'Unknown error'}`, 'error');
        return false;
      }
      return true;
    },
    [bridge, parameters, floors, calcResult, onNotify]
  );

  const handleSaveAs = useCallback(async () => {
    const defaultFormat: ProjectFileFormat = currentFile?.format ?? 'xlsx';
    const baseName = currentFile
      ? currentFile.name.replace(/\.(xlsx|json)$/i, '')
      : getDefaultProjectBaseName(parameters);
    const defaultFullName = `${baseName}.${defaultFormat}`;

    // 1. Installed Windows Desktop App (Electron native Save Project As dialog)
    if (isDesktop && bridge?.showSaveDialog && bridge?.writeFile) {
      const res = await bridge.showSaveDialog(defaultFullName);
      if (res.canceled || !res.filePath) return;
      const format: ProjectFileFormat =
        res.format ?? getFormatFromFilename(res.filePath) ?? 'xlsx';
      const ok = await writeToDesktopPath(res.filePath, format);
      if (ok) {
        const name = res.name || res.filePath.split(/[/\\]/).pop() || defaultFullName;
        onMarkFileSaved({ path: res.filePath, name, format });
        onNotify(`Saved ${name}`, 'success');
      }
      return;
    }

    // 2. Chromium File System Access API (native browser Save dialog when allowed)
    const picker = (window as WindowWithSavePicker).showSaveFilePicker;
    if (typeof picker === 'function') {
      try {
        const handle = await picker({
          suggestedName: defaultFullName,
          types:
            defaultFormat === 'json'
              ? [
                  {
                    description: 'JSON Project Template (*.json)',
                    accept: { 'application/json': ['.json'] },
                  },
                  {
                    description: 'Excel Workbook (*.xlsx)',
                    accept: {
                      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
                        ['.xlsx'],
                    },
                  },
                ]
              : [
                  {
                    description: 'Excel Workbook (*.xlsx)',
                    accept: {
                      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
                        ['.xlsx'],
                    },
                  },
                  {
                    description: 'JSON Project Template (*.json)',
                    accept: { 'application/json': ['.json'] },
                  },
                ],
        });
        const format: ProjectFileFormat =
          getFormatFromFilename(handle.name) ?? defaultFormat;
        await writeToBrowserHandle(handle, format);
        onMarkFileSaved({ handle, name: handle.name, format });
        onNotify(`Saved ${handle.name}`, 'success');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Blocked in cross-origin preview iframe or unsupported context — fall through to modal
      }
    }

    // 3. Clean in-app Save Project As modal fallback
    setShowSaveAsModal(true);
  }, [
    bridge,
    currentFile,
    isDesktop,
    onMarkFileSaved,
    onNotify,
    parameters,
    writeToBrowserHandle,
    writeToDesktopPath,
  ]);

  const handleSaveAsModalConfirm = useCallback(
    (filename: string, format: ProjectFileFormat) => {
      const normalized = ensureExtension(filename, format);
      downloadProjectFile(parameters, floors, calcResult, normalized, format);
      setShowSaveAsModal(false);
      onMarkFileSaved({ name: normalized, format });
      onNotify(`Saved ${normalized}`, 'success');
    },
    [parameters, floors, calcResult, onMarkFileSaved, onNotify]
  );

  const handleSave = useCallback(async () => {
    // New/unsaved project: behave like Microsoft Word and open Save As
    if (!currentFile) {
      await handleSaveAs();
      return;
    }

    // Existing desktop file path
    if (isDesktop && currentFile.path && bridge?.writeFile) {
      const ok = await writeToDesktopPath(currentFile.path, currentFile.format);
      if (ok) {
        onMarkFileSaved(currentFile);
        onNotify(`Saved ${currentFile.name}`, 'success');
      }
      return;
    }

    // Existing browser File System Access handle
    if (currentFile.handle) {
      try {
        await writeToBrowserHandle(currentFile.handle, currentFile.format);
        onMarkFileSaved(currentFile);
        onNotify(`Saved ${currentFile.name}`, 'success');
        return;
      } catch {
        // Permission lost or handle invalidated — prompt Save As
        await handleSaveAs();
        return;
      }
    }

    // Browser modal-fallback file: re-download using remembered name & format
    downloadProjectFile(
      parameters,
      floors,
      calcResult,
      currentFile.name,
      currentFile.format
    );
    onMarkFileSaved(currentFile);
    onNotify(`Saved ${currentFile.name}`, 'success');
  }, [
    bridge,
    calcResult,
    currentFile,
    floors,
    handleSaveAs,
    isDesktop,
    onMarkFileSaved,
    onNotify,
    parameters,
    writeToBrowserHandle,
    writeToDesktopPath,
  ]);

  const handleTriggerOpenFile = useCallback(async () => {
    if (isDesktop && bridge?.showOpenDialog) {
      try {
        const res = await bridge.showOpenDialog();
        if (res.canceled || !res.bytes || !res.name) return;
        const rawBytes = res.bytes;
        const arrayBuf = rawBytes.buffer.slice(
          rawBytes.byteOffset,
          rawBytes.byteOffset + rawBytes.byteLength
        ) as ArrayBuffer;
        const file = new File([arrayBuf], res.name);
        const imported = await importProjectFromExcel(file, parameters);
        const fmt = getFormatFromFilename(res.name);
        onImportProject(
          imported,
          fmt && res.filePath
            ? { path: res.filePath, name: res.name, format: fmt }
            : null
        );
        onNotify(
          `Opened ${res.name} (${imported.floors.length} floors)`,
          'success'
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to parse project file.';
        onNotify(`Import failed: ${msg}`, 'error');
      }
      return;
    }

    fileInputRef.current?.click();
  }, [bridge, isDesktop, onImportProject, onNotify, parameters]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imported = await importProjectFromExcel(file, parameters);
      const fmt = getFormatFromFilename(file.name);
      onImportProject(
        imported,
        fmt ? { name: file.name, format: fmt } : null
      );
      onNotify(
        `Opened ${file.name} (${imported.floors.length} floors)`,
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to parse project file.';
      onNotify(`Import failed: ${msg}`, 'error');
    }
  };

  const handlePrint = useCallback(() => {
    if (isDesktop && bridge?.print) {
      bridge.print();
    } else {
      window.print();
    }
  }, [isDesktop, bridge]);

  const handleEditAction = useCallback(
    (action: DesktopEditAction) => {
      if (isDesktop && bridge?.editAction) {
        bridge.editAction(action);
        return;
      }
      try {
        document.execCommand(action);
      } catch {
        onNotify('Use keyboard shortcut for clipboard action in browser.', 'info');
      }
    },
    [isDesktop, bridge, onNotify]
  );

  const handleZoom = useCallback(
    (direction: 'in' | 'out' | 'reset') => {
      if (isDesktop && bridge?.zoom) {
        bridge.zoom(direction);
        return;
      }
      onNotify(
        'Use browser zoom shortcuts (Ctrl + / - / 0) to adjust scale.',
        'info'
      );
    },
    [isDesktop, bridge, onNotify]
  );

  const handleToggleFullscreen = useCallback(() => {
    if (isDesktop && bridge?.toggleFullscreen) {
      bridge.toggleFullscreen();
      return;
    }
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [isDesktop, bridge]);

  const handleExportCsv = useCallback(() => {
    exportProjectToCsv(parameters, floors, calcResult);
    onNotify('Exported floor data (.csv).', 'success');
  }, [parameters, floors, calcResult, onNotify]);

  const handleExportPdf = useCallback(() => {
    if (floors.length === 0) {
      onNotify('Add floor rows before exporting a PDF report.', 'info');
      return;
    }
    exportCalculationToPdf(calcResult);
    onNotify('Exported calculation report (.pdf).', 'success');
  }, [floors.length, calcResult, onNotify]);

  const handleExportCalcExcel = useCallback(() => {
    if (floors.length === 0) {
      onNotify('Add floor rows before exporting a calculation schedule.', 'info');
      return;
    }
    exportCalculationToExcel(calcResult);
    onNotify('Exported calculation schedule (.xlsx).', 'success');
  }, [floors.length, calcResult, onNotify]);

  // Declarative menu definition — easy to extend with new features in AI Studio
  const menus = useMemo<MenuDefinition[]>(
    () => [
      {
        id: 'file',
        label: 'File',
        entries: [
          {
            type: 'item',
            id: 'new-project',
            label: 'New Blank Project',
            shortcut: 'Ctrl+N',
            onSelect: onNewProject,
          },
          {
            type: 'item',
            id: 'open-templates',
            label: 'Templates & Presets…',
            icon: <FolderOpen className="w-3.5 h-3.5" />,
            onSelect: onOpenTemplates,
          },
          {
            type: 'item',
            id: 'open-file',
            label: 'Open Project File…',
            shortcut: 'Ctrl+O',
            onSelect: handleTriggerOpenFile,
          },
          { type: 'separator', id: 'sep-file-1' },
          {
            type: 'item',
            id: 'save',
            label: 'Save',
            shortcut: 'Ctrl+S',
            icon: <Save className="w-3.5 h-3.5" />,
            onSelect: () => {
              void handleSave();
            },
          },
          {
            type: 'item',
            id: 'save-as',
            label: 'Save As…',
            shortcut: 'Ctrl+Shift+S',
            onSelect: () => {
              void handleSaveAs();
            },
          },
          {
            type: 'item',
            id: 'export-csv',
            label: 'Export Floor Data (.csv)',
            onSelect: handleExportCsv,
          },
          { type: 'separator', id: 'sep-file-2' },
          {
            type: 'item',
            id: 'preview-report',
            label: 'Preview Calculation Report…',
            shortcut: 'Ctrl+Shift+P',
            icon: <FileText className="w-3.5 h-3.5" />,
            onSelect: onOpenReportPreview,
          },
          {
            type: 'item',
            id: 'export-pdf',
            label: 'Export Calculation PDF',
            onSelect: handleExportPdf,
          },
          {
            type: 'item',
            id: 'export-calc-xlsx',
            label: 'Export Calculation Excel',
            onSelect: handleExportCalcExcel,
          },
          { type: 'separator', id: 'sep-file-3' },
          {
            type: 'item',
            id: 'print',
            label: 'Print',
            shortcut: 'Ctrl+P',
            icon: <Printer className="w-3.5 h-3.5" />,
            onSelect: handlePrint,
          },
          { type: 'separator', id: 'sep-file-exit', desktopOnly: true },
          {
            type: 'item',
            id: 'exit',
            label: 'Exit',
            shortcut: 'Alt+F4',
            desktopOnly: true,
            onSelect: () => bridge?.quit?.(),
          },
        ],
      },
      {
        id: 'edit',
        label: 'Edit',
        entries: [
          {
            type: 'item',
            id: 'undo',
            label: 'Undo',
            shortcut: 'Ctrl+Z',
            icon: <Undo2 className="w-3.5 h-3.5" />,
            disabled: !canUndo,
            onSelect: onUndo,
          },
          {
            type: 'item',
            id: 'redo',
            label: 'Redo',
            shortcut: 'Ctrl+Y',
            icon: <Redo2 className="w-3.5 h-3.5" />,
            disabled: !canRedo,
            onSelect: onRedo,
          },
          { type: 'separator', id: 'sep-edit-1' },
          {
            type: 'item',
            id: 'cut',
            label: 'Cut',
            shortcut: 'Ctrl+X',
            onSelect: () => handleEditAction('cut'),
          },
          {
            type: 'item',
            id: 'copy',
            label: 'Copy',
            shortcut: 'Ctrl+C',
            onSelect: () => handleEditAction('copy'),
          },
          {
            type: 'item',
            id: 'paste',
            label: 'Paste',
            shortcut: 'Ctrl+V',
            onSelect: () => handleEditAction('paste'),
          },
          {
            type: 'item',
            id: 'select-all',
            label: 'Select All',
            shortcut: 'Ctrl+A',
            onSelect: () => handleEditAction('selectAll'),
          },
          { type: 'separator', id: 'sep-edit-2' },
          {
            type: 'item',
            id: 'clear-floors',
            label: 'Clear All Floors',
            icon: <Trash2 className="w-3.5 h-3.5" />,
            disabled: floors.length === 0,
            danger: true,
            onSelect: onClearFloors,
          },
        ],
      },
      {
        id: 'view',
        label: 'View',
        entries: [
          {
            type: 'item',
            id: 'view-inputs',
            label: 'Floor Data',
            shortcut: 'Alt+1',
            checked: activeView === 'inputs',
            onSelect: () => onChangeView('inputs'),
          },
          {
            type: 'item',
            id: 'view-schematic',
            label: 'Riser Schematic',
            shortcut: 'Alt+2',
            checked: activeView === 'schematic',
            onSelect: () => onChangeView('schematic'),
          },
          {
            type: 'item',
            id: 'view-pressure',
            label: 'Pressure Profile',
            shortcut: 'Alt+3',
            checked: activeView === 'pressure',
            onSelect: () => onChangeView('pressure'),
          },
          {
            type: 'item',
            id: 'view-schedule',
            label: 'Calc Schedule',
            shortcut: 'Alt+4',
            checked: activeView === 'schedule',
            onSelect: () => onChangeView('schedule'),
          },
          { type: 'separator', id: 'sep-view-1' },
          {
            type: 'item',
            id: 'zoom-in',
            label: 'Zoom In',
            shortcut: 'Ctrl++',
            onSelect: () => handleZoom('in'),
          },
          {
            type: 'item',
            id: 'zoom-out',
            label: 'Zoom Out',
            shortcut: 'Ctrl+-',
            onSelect: () => handleZoom('out'),
          },
          {
            type: 'item',
            id: 'zoom-reset',
            label: 'Reset Zoom',
            shortcut: 'Ctrl+0',
            onSelect: () => handleZoom('reset'),
          },
          {
            type: 'item',
            id: 'toggle-fullscreen',
            label: 'Toggle Fullscreen',
            shortcut: 'F11',
            onSelect: handleToggleFullscreen,
          },
          { type: 'separator', id: 'sep-view-desktop', desktopOnly: true },
          {
            type: 'item',
            id: 'reload',
            label: 'Reload Window',
            shortcut: 'Ctrl+Shift+R',
            icon: <RotateCcw className="w-3.5 h-3.5" />,
            desktopOnly: true,
            onSelect: () => bridge?.reload?.(),
          },
          {
            type: 'item',
            id: 'devtools',
            label: 'Toggle Developer Tools',
            shortcut: 'F12',
            desktopOnly: true,
            onSelect: () => bridge?.toggleDevTools?.(),
          },
        ],
      },
      {
        id: 'help',
        label: 'Help',
        entries: [
          {
            type: 'item',
            id: 'shortcuts',
            label: 'Keyboard Shortcuts…',
            icon: <Keyboard className="w-3.5 h-3.5" />,
            onSelect: () => setShowShortcuts(true),
          },
          {
            type: 'item',
            id: 'disclaimer',
            label: 'Engineering Notice & Disclaimer…',
            onSelect: onOpenDisclaimer,
          },
          { type: 'separator', id: 'sep-help-1' },
          {
            type: 'item',
            id: 'check-updates',
            label:
              updateStatus === 'downloaded'
                ? 'Restart to Install Update…'
                : 'Check for Updates…',
            icon: <RefreshCw className="w-3.5 h-3.5" />,
            onSelect: handleCheckForUpdates,
          },
          {
            type: 'item',
            id: 'about',
            label: 'About HydroDrop Calc…',
            icon: <Info className="w-3.5 h-3.5" />,
            onSelect: () => setShowAbout(true),
          },
        ],
      },
    ],
    [
      activeView,
      bridge,
      canRedo,
      canUndo,
      floors.length,
      handleCheckForUpdates,
      handleEditAction,
      handleExportCalcExcel,
      handleExportCsv,
      handleExportPdf,
      handlePrint,
      handleSave,
      handleSaveAs,
      handleToggleFullscreen,
      handleTriggerOpenFile,
      handleZoom,
      onChangeView,
      onClearFloors,
      onNewProject,
      onOpenDisclaimer,
      onOpenReportPreview,
      onOpenTemplates,
      onRedo,
      onUndo,
      updateStatus,
    ]
  );

  // Close menu on outside click or Escape
  useEffect(() => {
    if (!openMenuId) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const idx = menus.findIndex((m) => m.id === openMenuId);
        if (idx === -1) return;
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        const nextIdx = (idx + delta + menus.length) % menus.length;
        setOpenMenuId(menus[nextIdx].id);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [openMenuId, menus]);

  // Global desktop keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const inField = isEditableElement(e.target);

      if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullscreen();
        return;
      }

      if (e.key === 'F12' && isDesktop && bridge?.toggleDevTools) {
        e.preventDefault();
        bridge.toggleDevTools();
        return;
      }

      if (e.altKey && !mod) {
        if (key === '1') {
          e.preventDefault();
          onChangeView('inputs');
        } else if (key === '2') {
          e.preventDefault();
          onChangeView('schematic');
        } else if (key === '3') {
          e.preventDefault();
          onChangeView('pressure');
        } else if (key === '4') {
          e.preventDefault();
          onChangeView('schedule');
        }
        return;
      }

      if (!mod) return;

      if (key === 's' && e.shiftKey) {
        e.preventDefault();
        void handleSaveAs();
      } else if (key === 's' && !e.shiftKey) {
        e.preventDefault();
        void handleSave();
      } else if (key === 'o' && !e.shiftKey) {
        e.preventDefault();
        void handleTriggerOpenFile();
      } else if (key === 'n' && !e.shiftKey) {
        e.preventDefault();
        onNewProject();
      } else if (key === 'p' && e.shiftKey) {
        e.preventDefault();
        onOpenReportPreview();
      } else if (key === 'p' && !e.shiftKey && isDesktop && bridge?.print) {
        e.preventDefault();
        bridge.print();
      } else if (key === 'z' && !e.shiftKey && !inField) {
        if (canUndo) {
          e.preventDefault();
          onUndo();
        }
      } else if (
        ((key === 'y' && !e.shiftKey) || (key === 'z' && e.shiftKey)) &&
        !inField
      ) {
        if (canRedo) {
          e.preventDefault();
          onRedo();
        }
      } else if (isDesktop && (key === '=' || key === '+')) {
        e.preventDefault();
        handleZoom('in');
      } else if (isDesktop && key === '-') {
        e.preventDefault();
        handleZoom('out');
      } else if (isDesktop && key === '0') {
        e.preventDefault();
        handleZoom('reset');
      } else if (isDesktop && key === 'r' && e.shiftKey) {
        e.preventDefault();
        bridge?.reload?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    bridge,
    canRedo,
    canUndo,
    handleSave,
    handleSaveAs,
    handleToggleFullscreen,
    handleTriggerOpenFile,
    handleZoom,
    isDesktop,
    onChangeView,
    onNewProject,
    onOpenReportPreview,
    onRedo,
    onUndo,
  ]);

  // Close dialogs on Escape
  useEffect(() => {
    if (!showAbout && !showShortcuts && !showUpdates && !showSaveAsModal) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAbout(false);
        setShowShortcuts(false);
        setShowUpdates(false);
        setShowSaveAsModal(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [showAbout, showShortcuts, showUpdates, showSaveAsModal]);

  const activeFileLabel = currentFile?.name ?? parameters.projectName;

  return (
    <>
      <div
        ref={barRef}
        role="menubar"
        aria-label="Application Menu Bar"
        data-testid="desktop-menu-bar"
        className="relative z-40 h-7 bg-[#1a1a1a] text-[#ededed] border-b border-[#0d0d0d] px-2 flex items-center justify-between gap-4 select-none shrink-0 font-sans text-[12px]"
      >
        <div className="flex items-center gap-0.5 shrink-0">
          {menus.map((menu) => {
            const isOpen = openMenuId === menu.id;
            const visibleEntries = menu.entries.filter(
              (entry) => !entry.desktopOnly || isDesktop
            );
            return (
              <div key={menu.id} className="relative">
                <button
                  type="button"
                  role="menuitem"
                  aria-haspopup="menu"
                  aria-expanded={isOpen}
                  data-testid={`menubar-${menu.id}`}
                  onClick={() => setOpenMenuId(isOpen ? null : menu.id)}
                  onMouseEnter={() => {
                    if (openMenuId && openMenuId !== menu.id) {
                      setOpenMenuId(menu.id);
                    }
                  }}
                  className={`h-6 px-2.5 text-[12px] leading-none flex items-center transition-colors focus-visible:outline-1 focus-visible:outline-white ${
                    isOpen
                      ? 'bg-[#333333] text-white'
                      : 'text-[#e5e5e5] hover:bg-[#2c2c2c] hover:text-white'
                  }`}
                >
                  {menu.label}
                </button>

                {isOpen && (
                  <div
                    role="menu"
                    aria-label={`${menu.label} Menu`}
                    className="absolute left-0 top-full mt-px min-w-[260px] bg-white text-[#121212] border border-[#121212] shadow-2xl py-1 z-50"
                  >
                    {visibleEntries.map((entry) => {
                      if (entry.type === 'separator') {
                        return (
                          <div
                            key={entry.id}
                            role="separator"
                            className="my-1 h-px bg-[#e0e0e0]"
                          />
                        );
                      }
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          role="menuitem"
                          disabled={entry.disabled}
                          data-testid={`menuitem-${entry.id}`}
                          onClick={() => {
                            setOpenMenuId(null);
                            entry.onSelect();
                          }}
                          className={`w-full px-2.5 py-1.5 text-left text-[12px] flex items-center justify-between gap-6 transition-colors ${
                            entry.disabled
                              ? 'text-[#a3a3a3] cursor-not-allowed'
                              : entry.danger
                              ? 'text-[#b91c1c] hover:bg-[#d90000] hover:text-white'
                              : 'text-[#121212] hover:bg-[#121212] hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="w-4 h-4 inline-flex items-center justify-center shrink-0">
                              {entry.checked ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                entry.icon ?? null
                              )}
                            </span>
                            <span className="truncate">{entry.label}</span>
                          </span>
                          {entry.shortcut && (
                            <span className="font-mono text-[10px] opacity-65 whitespace-nowrap shrink-0">
                              {entry.shortcut}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Active document name (Microsoft Word-style indicator) */}
        <div
          title={currentFile?.path || activeFileLabel}
          data-testid="active-file-indicator"
          className="hidden sm:flex items-center gap-1.5 font-mono text-[10px] text-[#a3a3a3] truncate min-w-0 pr-1"
        >
          <span className="truncate">{activeFileLabel}</span>
          {isDirty && (
            <span
              title="Unsaved changes"
              className="text-white font-bold shrink-0"
            >
              •
            </span>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.json,.csv"
          onChange={handleFileChange}
          className="hidden"
          aria-hidden="true"
        />
      </div>

      {/* Save As Fallback Modal (for sandboxed browser preview) */}
      <SaveAsModal
        isOpen={showSaveAsModal}
        defaultBaseName={
          currentFile
            ? currentFile.name.replace(/\.(xlsx|json)$/i, '')
            : getDefaultProjectBaseName(parameters)
        }
        defaultFormat={currentFile?.format ?? 'xlsx'}
        onConfirm={handleSaveAsModalConfirm}
        onClose={() => setShowSaveAsModal(false)}
      />

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            className="w-full max-w-lg bg-white border-2 border-[#121212] shadow-2xl text-[#121212]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#eeeeee] border-b border-[#121212] flex items-center justify-between gap-2">
              <h3
                id="shortcuts-modal-title"
                className="font-display text-xs font-bold uppercase tracking-[0.08em]"
              >
                Keyboard Shortcuts
              </h3>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                aria-label="Close shortcuts dialog"
                className="w-7 h-7 inline-flex items-center justify-center bg-white border border-[#cccccc] hover:border-[#121212] text-[#555555] hover:text-[#121212] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
              {SHORTCUT_GROUPS.map((group) => (
                <div key={group.title}>
                  <div className="font-display text-[10px] font-bold uppercase tracking-wider text-[#555555] mb-1.5 pb-1 border-b border-[#e0e0e0]">
                    {group.title}
                  </div>
                  <div className="space-y-1">
                    {group.items.map((item) => (
                      <div
                        key={item.keys}
                        className="flex items-center justify-between gap-4 text-xs py-1"
                      >
                        <span className="text-[#333333]">{item.desc}</span>
                        <kbd className="font-mono text-[10px] bg-[#f4f4f4] border border-[#cccccc] px-1.5 py-0.5 text-[#121212] whitespace-nowrap">
                          {item.keys}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <div className="flex justify-end pt-2 border-t border-[#e0e0e0]">
                <button
                  type="button"
                  onClick={() => setShowShortcuts(false)}
                  className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* About HydroDrop Calc Modal */}
      {showAbout && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowAbout(false)}
        >
          <div
            className="w-full max-w-md bg-white border-2 border-[#121212] shadow-2xl text-[#121212]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#eeeeee] border-b border-[#121212] flex items-center justify-between gap-2">
              <h3
                id="about-modal-title"
                className="font-display text-xs font-bold uppercase tracking-[0.08em]"
              >
                About HydroDrop Calc
              </h3>
              <button
                type="button"
                onClick={() => setShowAbout(false)}
                aria-label="Close about dialog"
                className="w-7 h-7 inline-flex items-center justify-center bg-white border border-[#cccccc] hover:border-[#121212] text-[#555555] hover:text-[#121212] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs leading-relaxed">
              <div className="flex items-center gap-3">
                <img
                  src="./icon.svg"
                  alt="HydroDrop Calc"
                  className="w-12 h-12 shrink-0 border border-[#121212]"
                />
                <div>
                  <div className="font-display text-sm font-bold uppercase tracking-[-0.02em]">
                    HydroDrop Calc
                  </div>
                  <div className="font-mono text-[11px] text-[#555555]">
                    Version {appVersion} ·{' '}
                    {isDesktop ? 'Windows Desktop App' : 'Web Preview'}
                  </div>
                </div>
              </div>
              <p className="text-[#333333]">
                High-rise domestic cold water (DCW) dropper sizing, cumulative
                loading unit flow conversion (BS 6700 &amp; BS EN 806-3), and
                static pressure PRV zoning calculator.
              </p>
              <div className="bg-[#f8f8f8] border border-[#e0e0e0] px-3 py-2 font-mono text-[10px] text-[#555555]">
                Calculations, riser schematics, PDF reports, and Excel/JSON
                import &amp; export run locally with offline support.
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowAbout(false)}
                  className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Check for Updates Modal */}
      <UpdateModal
        isOpen={showUpdates}
        isDesktop={isDesktop}
        currentVersion={appVersion}
        status={updateStatus}
        info={updateInfo}
        onCheck={handleCheckForUpdates}
        onDownload={handleDownloadUpdate}
        onInstall={handleInstallUpdate}
        onOpenReleases={handleOpenReleases}
        onClose={() => setShowUpdates(false)}
      />
    </>
  );
};
