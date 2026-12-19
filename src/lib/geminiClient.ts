import { GEMINI_MODEL } from '../config';
import { runGeminiAnalysis, type AnalyzePayload } from './geminiCore';
import type { AnalysisResult } from '../types';

export interface ProxyHealthStatus {
  checked: boolean;
  proxyReachable: boolean;
  hasServerKey: boolean;
  serverModel?: string;
}

export async function checkProxyHealth(): Promise<ProxyHealthStatus> {
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    if (!res.ok) {
      return { checked: true, proxyReachable: false, hasServerKey: false };
    }
    const data = (await res.json()) as {
      hasServerKey?: boolean;
      model?: string;
    };
    return {
      checked: true,
      proxyReachable: true,
      hasServerKey: Boolean(data.hasServerKey),
      serverModel: data.model,
    };
  } catch {
    return { checked: true, proxyReachable: false, hasServerKey: false };
  }
}

function formatReadableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (/API key not valid|API_KEY_INVALID|invalid.*key/i.test(raw)) {
    return 'Неверный API-ключ Gemini. Проверь GEMINI_API_KEY или локальный ключ во вкладке «Стиль».';
  }
  if (/429|quota|RESOURCE_EXHAUSTED/i.test(raw)) {
    return 'Превышен лимит запросов к Gemini API. Подожди немного и повтори.';
  }
  if (/model.*not found|404.*models/i.test(raw)) {
    return `Модель «${GEMINI_MODEL}» недоступна для этого ключа. Проверь VITE_GEMINI_MODEL в .env.local.`;
  }
  if (/Failed to fetch|NetworkError|fetch/i.test(raw)) {
    return 'Нет связи с сервером или Gemini API. Проверь интернет и повтори.';
  }
  return raw || 'Не удалось выполнить разбор. Попробуй ещё раз.';
}

export async function analyzeDialogue(params: {
  payload: Omit<AnalyzePayload, 'model'>;
  localApiKey: string;
  proxyHealth?: ProxyHealthStatus;
}): Promise<AnalysisResult> {
  const fullPayload: AnalyzePayload = {
    ...params.payload,
    model: GEMINI_MODEL,
  };

  const trimmedLocalKey = params.localApiKey.trim();
  const skipProxy = Boolean(
    params.proxyHealth?.checked &&
      !params.proxyHealth.hasServerKey &&
      trimmedLocalKey,
  );
  let shouldUseFallback = skipProxy;

  if (!shouldUseFallback) {
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fullPayload),
      });

      if (res.ok) {
        return (await res.json()) as AnalysisResult;
      }

      const errBody = (await res.json().catch(() => null)) as {
        code?: string;
        message?: string;
      } | null;

      if (
        res.status === 404 ||
        res.status === 405 ||
        res.status === 501 ||
        errBody?.code === 'NO_SERVER_KEY'
      ) {
        shouldUseFallback = true;
      } else {
        throw new Error(errBody?.message || `Ошибка сервера (${res.status})`);
      }
    } catch (err) {
      if (err instanceof TypeError) {
        // Network/proxy unreachable (e.g., static deploy without backend)
        shouldUseFallback = true;
      } else if (!shouldUseFallback) {
        throw new Error(formatReadableError(err));
      }
    }
  }

  if (!trimmedLocalKey) {
    throw new Error(
      'Серверный GEMINI_API_KEY не настроен. Добавь ключ в .env.local или укажи локальный ключ во вкладке «Стиль».',
    );
  }

  try {
    return await runGeminiAnalysis({
      apiKey: trimmedLocalKey,
      payload: fullPayload,
    });
  } catch (err) {
    throw new Error(formatReadableError(err));
  }
}
