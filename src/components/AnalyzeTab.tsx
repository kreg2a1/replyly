import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  RefreshCw,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { GEMINI_MODEL, GOAL_MODES, REFINE_ACTIONS, VERDICT_META } from '../config';
import { analyzeDialogue, type ProxyHealthStatus } from '../lib/geminiClient';
import { compressImageFile } from '../lib/imageUtils';
import type {
  AnalysisResult,
  CompressedImage,
  Contact,
  GoalMode,
  HistoryItem,
  RefineAction,
  StyleSettings,
} from '../types';

interface AnalyzeTabProps {
  isActive: boolean;
  contacts: Contact[];
  selectedContactId: string | null;
  onSelectContact: (contactId: string | null) => void;
  styleSettings: StyleSettings;
  proxyHealth: ProxyHealthStatus;
  onOpenStyleTab: () => void;
  onRecordHistory: (contactId: string, item: HistoryItem) => void;
  onMarkCopiedOption: (
    contactId: string,
    historyId: string,
    label: string,
    reply: string,
  ) => void;
  onUpdateContactMemory: (contactId: string, memorySnippet: string) => void;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function AnalyzeTab({
  isActive,
  contacts,
  selectedContactId,
  onSelectContact,
  styleSettings,
  proxyHealth,
  onOpenStyleTab,
  onRecordHistory,
  onMarkCopiedOption,
  onUpdateContactMemory,
}: AnalyzeTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [image, setImage] = useState<CompressedImage | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [contextText, setContextText] = useState('');
  const [goalMode, setGoalMode] = useState<GoalMode>('auto');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [refiningId, setRefiningId] = useState<RefineAction | null>(null);
  const [validationHint, setValidationHint] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedAction, setLastFailedAction] = useState<
    { type: 'analyze' } | { type: 'refine'; actionId: RefineAction } | null
  >(null);

  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [resultContactId, setResultContactId] = useState<string | null>(null);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [analyzedContextSnapshot, setAnalyzedContextSnapshot] = useState('');

  const [copiedOptionId, setCopiedOptionId] = useState<string | null>(null);
  const [memorySaved, setMemorySaved] = useState(false);

  const selectedContact =
    contacts.find((c) => c.id === selectedContactId) ?? null;

  const hasAnyKey =
    proxyHealth.hasServerKey || Boolean(styleSettings.localApiKey.trim());

  const handleImageBlob = useCallback(async (blob: Blob) => {
    setValidationHint(null);
    setErrorMsg(null);
    setIsCompressing(true);
    try {
      const compressed = await compressImageFile(blob);
      setImage(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Не удалось обработать изображение',
      );
    } finally {
      setIsCompressing(false);
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleImageBlob(file);
    }
    e.target.value = '';
  };

  const handleClipboardItems = useCallback(
    (items: DataTransferItemList | undefined | null) => {
      if (!items) return false;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            void handleImageBlob(blob);
            return true;
          }
        }
      }
      return false;
    },
    [handleImageBlob],
  );

  useEffect(() => {
    if (!isActive) return;
    const onPaste = (e: ClipboardEvent) => {
      const handled = handleClipboardItems(e.clipboardData?.items);
      if (handled) {
        e.preventDefault();
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isActive, handleClipboardItems]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void handleImageBlob(file);
    }
  };

  const buildContactPayload = (contact: Contact | null) => {
    if (!contact) return null;
    return {
      name: contact.name,
      relationship: contact.relationship,
      memory: contact.memory,
      history: contact.history.slice(0, 3).map((h) => ({
        date: h.date,
        summary: h.summary,
        copiedOptionLabel: h.copiedOptionLabel,
      })),
    };
  };

  const runAnalysis = async () => {
    const trimmedContext = contextText.trim();
    if (!image && !trimmedContext) {
      setValidationHint('Добавь скриншот переписки или опиши ситуацию текстом');
      return;
    }

    setValidationHint(null);
    setErrorMsg(null);
    setLastFailedAction(null);
    setIsAnalyzing(true);
    setCopiedOptionId(null);
    setMemorySaved(false);

    try {
      const response = await analyzeDialogue({
        localApiKey: styleSettings.localApiKey,
        proxyHealth,
        payload: {
          goalMode,
          contextText: trimmedContext,
          image: image
            ? { base64: image.base64, mimeType: image.mimeType }
            : null,
          contact: buildContactPayload(selectedContact),
          style: {
            tgStyle: styleSettings.tgStyle,
            boldMaxMode: styleSettings.boldMaxMode,
            examples: styleSettings.examples,
            stopWords: styleSettings.stopWords,
            lengthMode: styleSettings.lengthMode,
          },
        },
      });

      setResult(response);
      setResultContactId(selectedContact?.id ?? null);
      setAnalyzedContextSnapshot(trimmedContext);

      if (selectedContact) {
        const histId = `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const summaryText =
          trimmedContext.slice(0, 80) || response.detected_intent;
        onRecordHistory(selectedContact.id, {
          id: histId,
          date: new Date().toISOString(),
          summary: summaryText,
          verdictAction: response.verdict_action,
        });
        setActiveHistoryId(histId);
      } else {
        setActiveHistoryId(null);
      }
    } catch (err) {
      setLastFailedAction({ type: 'analyze' });
      setErrorMsg(
        err instanceof Error ? err.message : 'Не удалось выполнить разбор',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const runRefinement = async (actionId: RefineAction) => {
    if (!result || refiningId || isAnalyzing) return;
    const refineMeta = REFINE_ACTIONS.find((r) => r.id === actionId);
    if (!refineMeta) return;

    const targetContact =
      contacts.find((c) => c.id === resultContactId) ?? selectedContact;

    setErrorMsg(null);
    setLastFailedAction(null);
    setRefiningId(actionId);
    setCopiedOptionId(null);

    try {
      const updated = await analyzeDialogue({
        localApiKey: styleSettings.localApiKey,
        proxyHealth,
        payload: {
          goalMode,
          contextText: analyzedContextSnapshot,
          image: null, // Без повторной загрузки скриншота
          contact: buildContactPayload(targetContact),
          style: {
            tgStyle: styleSettings.tgStyle,
            boldMaxMode: styleSettings.boldMaxMode,
            examples: styleSettings.examples,
            stopWords: styleSettings.stopWords,
            lengthMode: styleSettings.lengthMode,
          },
          refinement: {
            actionLabel: refineMeta.label,
            instruction: refineMeta.instruction,
            previousResult: result,
          },
        },
      });

      setResult(updated);
      setMemorySaved(false);
    } catch (err) {
      setLastFailedAction({ type: 'refine', actionId });
      setErrorMsg(
        err instanceof Error ? err.message : 'Не удалось докрутить варианты',
      );
    } finally {
      setRefiningId(null);
    }
  };

  const handleRetry = () => {
    if (lastFailedAction?.type === 'refine') {
      void runRefinement(lastFailedAction.actionId);
    } else {
      void runAnalysis();
    }
  };

  const handleCopyReply = async (
    optionId: string,
    optionLabel: string,
    replyText: string,
  ) => {
    const ok = await copyTextToClipboard(replyText);
    if (!ok) return;
    setCopiedOptionId(optionId);
    setTimeout(() => {
      setCopiedOptionId((curr) => (curr === optionId ? null : curr));
    }, 2000);

    if (resultContactId && activeHistoryId) {
      onMarkCopiedOption(resultContactId, activeHistoryId, optionLabel, replyText);
    }
  };

  const handleSaveMemory = () => {
    if (!result?.memory_update || !resultContactId) return;
    onUpdateContactMemory(resultContactId, result.memory_update);
    setMemorySaved(true);
  };

  const verdictMeta = result ? VERDICT_META[result.verdict_action] : null;
  const activeContactForResult =
    contacts.find((c) => c.id === resultContactId) ?? null;

  return (
    <div className="space-y-4 pb-6">
      {/* Шапка в духе Replyly */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <img
            src="./icon.svg"
            alt=""
            className="h-9 w-9 shrink-0 rounded-xl border border-[#262A34]"
          />
          <div>
            <h1 className="text-lg font-semibold leading-tight tracking-tight text-white">
              Советник
            </h1>
            <p className="text-xs text-[#8B92A5]">
              Трезвый разбор и дерзкий точный ход
            </p>
          </div>
        </div>
        {proxyHealth.checked && !hasAnyKey ? (
          <button
            type="button"
            onClick={onOpenStyleTab}
            className="shrink-0 whitespace-nowrap rounded-xl border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300"
          >
            Нужен ключ
          </button>
        ) : (
          <span className="shrink-0 whitespace-nowrap rounded-xl border border-[#E5487B]/30 bg-[#E5487B]/10 px-2.5 py-1 font-mono text-[10px] font-medium text-[#F48FB1]">
            {styleSettings.boldMaxMode ? 'MAX · ' : ''}
            {GEMINI_MODEL}
          </span>
        )}
      </header>

      {/* 1. Выбор контакта (пилюли сверху) */}
      <section aria-label="Выбор контакта" className="space-y-2">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onSelectContact(null)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition active:scale-95 ${
              selectedContactId === null
                ? 'border-[#E5487B] bg-[#E5487B]/15 text-[#F48FB1]'
                : 'border-[#262A34] bg-[#17191F] text-[#9CA3AF] hover:text-white'
            }`}
          >
            Без контакта
          </button>

          {contacts.map((contact) => {
            const active = selectedContactId === contact.id;
            return (
              <button
                key={contact.id}
                type="button"
                onClick={() => onSelectContact(contact.id)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition active:scale-95 ${
                  active
                    ? 'border-[#E5487B] bg-[#E5487B]/15 text-[#F48FB1]'
                    : 'border-[#262A34] bg-[#17191F] text-[#9CA3AF] hover:text-white'
                }`}
              >
                {contact.name}
              </button>
            );
          })}
        </div>

        {selectedContact && (
          <div className="flex items-start gap-2 rounded-xl border border-[#262A34] bg-[#17191F]/80 px-3 py-2 text-xs text-[#9CA3AF]">
            <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5487B]" />
            <div className="min-w-0">
              <span className="font-medium text-[#D1D5DB]">
                {selectedContact.name}
              </span>
              <span className="mx-1.5 text-[#4B5563]">·</span>
              <span>{selectedContact.relationship}</span>
              {selectedContact.memory.trim() && (
                <p className="mt-0.5 line-clamp-2 text-[11px] text-[#8B92A5]">
                  {selectedContact.memory}
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 2. Гибкий блок ввода */}
      <section className="space-y-3 rounded-2xl border border-[#262A34] bg-[#17191F] p-3.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {image ? (
          <div className="relative overflow-hidden rounded-xl border border-[#262A34] bg-[#0E0F12]">
            <img
              src={image.previewUrl}
              alt="Скриншот переписки"
              className="max-h-64 w-full object-contain"
            />
            <button
              type="button"
              onClick={() => setImage(null)}
              aria-label="Удалить скриншот"
              className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#262A34] bg-[#0E0F12]/90 text-white shadow-lg transition active:scale-90 hover:bg-[#1F2430]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="border-t border-[#262A34] bg-[#0E0F12]/90 px-3 py-1.5 text-[11px] text-[#8B92A5]">
              Сжато для быстрой отправки: {image.width}×{image.height} · ~
              {image.sizeKb} КБ
            </div>
          </div>
        ) : (
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition active:scale-[0.99] ${
              isDragging
                ? 'border-[#E5487B] bg-[#E5487B]/10'
                : 'border-[#2E3440] bg-[#0E0F12]/70 hover:border-[#E5487B]/60'
            }`}
          >
            {isCompressing ? (
              <>
                <Loader2 className="h-7 w-7 animate-spin text-[#E5487B]" />
                <span className="text-xs font-medium text-[#D1D5DB]">
                  Сжимаем скриншот...
                </span>
              </>
            ) : (
              <>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#17191F] text-[#E5487B]">
                  <ImagePlus className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">
                    Загрузить скриншот чата
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#8B92A5]">
                    Галерея, камера или вставка из буфера (⌘V / Ctrl+V)
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="context-input"
            className="block text-xs font-medium text-[#9CA3AF]"
          >
            Контекст или текст сообщения (если без скрина)
          </label>
          <textarea
            id="context-input"
            rows={3}
            value={contextText}
            onChange={(e) => {
              setContextText(e.target.value);
              if (validationHint) setValidationHint(null);
            }}
            onPaste={(e) => {
              const handled = handleClipboardItems(e.clipboardData?.items);
              if (handled) e.preventDefault();
            }}
            placeholder="Например: «опять скинула тикток без текста» или «пора звать на кофе»"
            className="w-full resize-none rounded-xl border border-[#262A34] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-white placeholder-[#6B7280] focus:border-[#E5487B] focus:outline-none"
          />
        </div>

        {/* Режим «Выбор цели» перед разбором */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[#9CA3AF]">
            Цель хода
          </span>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {GOAL_MODES.map((mode) => {
              const active = goalMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setGoalMode(mode.id)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                    active
                      ? 'border-[#E5487B] bg-[#E5487B]/15 text-[#F48FB1]'
                      : 'border-[#262A34] bg-[#0E0F12] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        {validationHint && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{validationHint}</span>
          </div>
        )}

        {/* 3. Кнопка действия */}
        <button
          type="button"
          onClick={() => void runAnalysis()}
          disabled={isAnalyzing || isCompressing || Boolean(refiningId)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#CE3568] py-3.5 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(229,72,123,0.22)] transition active:scale-[0.98] hover:bg-[#AA254F] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Разбираем ход...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Разобрать ход</span>
            </>
          )}
        </button>
      </section>

      {/* Ошибка API */}
      {errorMsg && (
        <section
          role="alert"
          className="space-y-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <p className="text-xs leading-relaxed text-rose-200">{errorMsg}</p>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            disabled={isAnalyzing || Boolean(refiningId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-[#0E0F12]/70 px-3.5 py-2 text-xs font-semibold text-rose-200 transition active:scale-95 hover:bg-[#0E0F12]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Повторить
          </button>
        </section>
      )}

      {/* 4. Блок результата */}
      {result && verdictMeta && (
        <section className="space-y-3">
          {/* Бейдж-вердикт сверху */}
          <div className="rounded-2xl border border-[#262A34] bg-[#17191F] p-4">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${verdictMeta.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${verdictMeta.dotClass}`} />
                {verdictMeta.label}
              </span>
            </div>
            <p className="mt-2.5 text-sm font-medium leading-snug text-white">
              {result.verdict_text}
            </p>
          </div>

          {/* Карточка «Что происходит» */}
          <div className="rounded-2xl border border-[#262A34] bg-[#17191F] p-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#8B92A5]">
              Что происходит
            </h2>
            {result.context_read && (
              <p className="mt-1.5 border-l-2 border-[#E5487B]/50 pl-2.5 text-xs leading-relaxed text-[#9CA3AF]">
                {result.context_read}
              </p>
            )}
            <p className="mt-2 text-sm leading-relaxed text-[#E5E7EB]">
              {result.detected_intent}
            </p>
          </div>

          {/* 3 карточки вариантов ответа в стиле Replyly */}
          <div className="space-y-2.5">
            {result.options.map((option, idx) => {
              const isCopied = copiedOptionId === option.id;
              const isFeatured = option.id === 'irony';
              return (
                <article
                  key={option.id}
                  className={`rounded-2xl border bg-[#17191F] p-4 transition ${
                    isFeatured ? 'border-[#E5487B]/35' : 'border-[#262A34]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F48FB1]">
                      {idx + 1}. {option.label}
                    </span>
                    <span className="text-[11px] font-medium text-[#8B92A5]">
                      Твой ход ↗
                    </span>
                  </div>

                  <p className="mt-2 text-[17px] font-semibold leading-snug text-white">
                    {option.reply}
                  </p>

                  <p className="mt-2 text-xs text-[#8B92A5]">{option.why}</p>

                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyReply(option.id, option.label, option.reply)
                    }
                    className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition active:scale-[0.98] ${
                      isCopied
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-[#262A34] bg-[#0E0F12] text-[#E5E7EB] hover:border-[#E5487B]/50 hover:text-white'
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Скопировано ✓</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>Копировать</span>
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>

          {/* Быстрая докрутка под результатом */}
          <div className="rounded-2xl border border-[#262A34] bg-[#17191F] p-3.5">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#8B92A5]">
              Быстрая докрутка
            </p>
            <div className="flex flex-wrap gap-2">
              {REFINE_ACTIONS.map((action) => {
                const isThisRefining = refiningId === action.id;
                return (
                  <button
                    key={action.id}
                    type="button"
                    disabled={Boolean(refiningId) || isAnalyzing}
                    onClick={() => void runRefinement(action.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#262A34] bg-[#0E0F12] px-3.5 py-1.5 text-xs font-medium text-[#D1D5DB] transition active:scale-95 hover:border-[#E5487B]/50 hover:text-white disabled:opacity-50"
                  >
                    {isThisRefining && <Loader2 className="h-3 w-3 animate-spin" />}
                    <span>{action.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Обновить память контакта */}
          {activeContactForResult && result.memory_update.trim() && (
            <div className="space-y-2.5 rounded-2xl border border-[#E5487B]/30 bg-[#17191F] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F48FB1]">
                  Память · {activeContactForResult.name}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#D1D5DB]">
                {result.memory_update}
              </p>
              <button
                type="button"
                disabled={memorySaved}
                onClick={handleSaveMemory}
                className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition active:scale-[0.98] ${
                  memorySaved
                    ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                    : 'bg-[#E5487B]/15 text-[#F48FB1] hover:bg-[#E5487B]/25'
                }`}
              >
                {memorySaved ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Память обновлена ✓</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="h-4 w-4" />
                    <span>Обновить память контакта</span>
                  </>
                )}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
