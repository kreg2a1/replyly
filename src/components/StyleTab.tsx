import { useState } from 'react';
import { Eye, EyeOff, KeyRound, RotateCcw, ShieldCheck, AlertTriangle } from 'lucide-react';
import { GEMINI_MODEL, LENGTH_MODES } from '../config';
import type { ProxyHealthStatus } from '../lib/geminiClient';
import type { LengthMode, StyleSettings } from '../types';

interface StyleTabProps {
  settings: StyleSettings;
  onChange: (next: StyleSettings) => void;
  onResetAll: () => void;
  proxyHealth: ProxyHealthStatus;
}

export function StyleTab({
  settings,
  onChange,
  onResetAll,
  proxyHealth,
}: StyleTabProps) {
  const [showKey, setShowKey] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const lengthIndex = Math.max(
    0,
    LENGTH_MODES.findIndex((m) => m.value === settings.lengthMode),
  );

  const handleLengthIndexChange = (idx: number) => {
    const mode: LengthMode = LENGTH_MODES[idx]?.value ?? 'normal';
    onChange({ ...settings, lengthMode: mode });
  };

  const handleReset = () => {
    onResetAll();
    setConfirmReset(false);
    setResetDone(true);
    setTimeout(() => setResetDone(false), 2500);
  };

  return (
    <div className="space-y-4 pb-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-white">Стиль и голос</h1>
        <p className="text-xs text-[#8B92A5]">
          Подставляется в системный промпт при каждом разборе
        </p>
      </div>

      {/* Переключатель Стиль ТГ и Дерзкая подача */}
      <section className="divide-y divide-[#262A34] rounded-2xl border border-[#262A34] bg-[#17191F]">
        <div className="flex items-center justify-between gap-4 p-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Стиль ТГ</h2>
            <p className="mt-0.5 text-xs text-[#8B92A5]">
              Писать с маленькой буквы и без точки в конце, как в живом чате
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.tgStyle}
            aria-label="Переключить стиль ТГ"
            onClick={() => onChange({ ...settings, tgStyle: !settings.tgStyle })}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              settings.tgStyle ? 'bg-[#E5487B]' : 'bg-[#262A34]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                settings.tgStyle ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-white">Дерзость Replyly Max</h2>
              <span className="rounded-md bg-[#E5487B]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F48FB1]">
                100% уверенность
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#8B92A5]">
              Отвечать харизматично и уверенно, без оправданий и суетливых вопросов
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.boldMaxMode}
            aria-label="Переключить дерзость Replyly Max"
            onClick={() =>
              onChange({ ...settings, boldMaxMode: !settings.boldMaxMode })
            }
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              settings.boldMaxMode ? 'bg-[#E5487B]' : 'bg-[#262A34]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                settings.boldMaxMode ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Слайдер длины ответа */}
      <section className="space-y-3 rounded-2xl border border-[#262A34] bg-[#17191F] p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Длина ответа</h2>
          <span className="text-xs font-medium text-[#F48FB1]">
            {LENGTH_MODES[lengthIndex]?.label}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={LENGTH_MODES.length - 1}
          step={1}
          value={lengthIndex}
          onChange={(e) => handleLengthIndexChange(Number(e.target.value))}
          aria-label="Длина ответа"
          className="replyly-range w-full"
        />

        <div className="grid grid-cols-3 gap-1.5 text-center">
          {LENGTH_MODES.map((mode, idx) => {
            const active = idx === lengthIndex;
            return (
              <button
                key={mode.value}
                type="button"
                onClick={() => handleLengthIndexChange(idx)}
                className={`rounded-lg py-1 text-[11px] font-medium transition ${
                  active
                    ? 'bg-[#E5487B]/15 text-[#F48FB1]'
                    : 'text-[#8B92A5] hover:text-white'
                }`}
              >
                {mode.shortLabel}
              </button>
            );
          })}
        </div>
      </section>

      {/* Примеры моих фраз */}
      <section className="space-y-2 rounded-2xl border border-[#262A34] bg-[#17191F] p-4">
        <label htmlFor="style-examples" className="block text-sm font-semibold text-white">
          Примеры моих фраз
        </label>
        <p className="text-xs text-[#8B92A5]">
          Модель ориентируется на твою подачу, сленг и ритм
        </p>
        <textarea
          id="style-examples"
          rows={3}
          value={settings.examples}
          onChange={(e) => onChange({ ...settings, examples: e.target.value })}
          placeholder="Например: да го вечером / не, сегодня пас / звучит нормально"
          className="w-full resize-none rounded-xl border border-[#262A34] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-white placeholder-[#6B7280] focus:border-[#E5487B] focus:outline-none"
        />
      </section>

      {/* Стоп-слова и кринж */}
      <section className="space-y-2 rounded-2xl border border-[#262A34] bg-[#17191F] p-4">
        <label htmlFor="style-stopwords" className="block text-sm font-semibold text-white">
          Стоп-слова и кринж
        </label>
        <p className="text-xs text-[#8B92A5]">
          Чего точно не должно быть в предложенных ответах
        </p>
        <textarea
          id="style-stopwords"
          rows={3}
          value={settings.stopWords}
          onChange={(e) => onChange({ ...settings, stopWords: e.target.value })}
          placeholder="привет, как дела?, круто!, восклицательные знаки..."
          className="w-full resize-none rounded-xl border border-[#262A34] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-white placeholder-[#6B7280] focus:border-[#E5487B] focus:outline-none"
        />
      </section>

      {/* Статус API и локальный фолбэк-ключ */}
      <section className="space-y-3 rounded-2xl border border-[#262A34] bg-[#17191F] p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#E5487B]" />
            <h2 className="text-sm font-semibold text-white">Подключение Gemini</h2>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-lg border border-[#262A34] bg-[#0E0F12] px-2 py-0.5 font-mono text-[10px] text-[#9CA3AF]">
            {GEMINI_MODEL}
          </span>
        </div>

        {proxyHealth.checked && proxyHealth.hasServerKey ? (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Серверный прокси активен (<code className="font-mono">GEMINI_API_KEY</code>{' '}
              берётся из окружения сервера и не попадает в браузер).
            </span>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Серверный ключ не обнаружен. Можно задать{' '}
              <code className="font-mono">GEMINI_API_KEY</code> в{' '}
              <code className="font-mono">.env.local</code> или ввести фолбэк-ключ ниже.
            </span>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="local-api-key" className="block text-xs font-medium text-[#9CA3AF]">
            Локальный фолбэк-ключ Gemini API
          </label>
          <div className="relative">
            <input
              id="local-api-key"
              type={showKey ? 'text' : 'password'}
              value={settings.localApiKey}
              onChange={(e) => onChange({ ...settings, localApiKey: e.target.value })}
              placeholder="AIza..."
              autoComplete="off"
              className="w-full rounded-xl border border-[#262A34] bg-[#0E0F12] py-2.5 pl-3.5 pr-10 font-mono text-xs text-white placeholder-[#6B7280] focus:border-[#E5487B] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? 'Скрыть ключ' : 'Показать ключ'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#8B92A5] hover:text-white"
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-[#8B92A5]">
            Хранится только в <code className="font-mono text-[#D1D5DB]">localStorage</code>{' '}
            этого браузера и используется как запасной вариант, если нет серверного прокси.
          </p>
        </div>
      </section>

      {/* Сброс локальных данных */}
      <section className="rounded-2xl border border-[#262A34] bg-[#17191F] p-4">
        {confirmReset ? (
          <div className="space-y-2.5">
            <p className="text-xs text-[#D1D5DB]">
              Удалить все контакты, историю разборов, стиль и локальный ключ?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="flex-1 rounded-xl bg-rose-500/20 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/30"
              >
                Да, сбросить всё
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-[#262A34] bg-[#0E0F12] px-4 py-2.5 text-xs font-medium text-[#9CA3AF]"
              >
                Отмена
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2.5 text-sm font-medium text-rose-300 transition active:scale-[0.98] hover:bg-rose-500/15"
          >
            <RotateCcw className="h-4 w-4" />
            {resetDone ? 'Локальные данные сброшены ✓' : 'Сбросить все локальные данные'}
          </button>
        )}
      </section>
    </div>
  );
}
