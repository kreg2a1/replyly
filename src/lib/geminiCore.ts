import { GoogleGenAI, Type, type Part, type Schema } from '@google/genai';
import { DEFAULT_GEMINI_MODEL, LENGTH_MODES } from '../config';
import type { AnalysisResult, LengthMode, ReplyOption, ReplyOptionId, VerdictAction } from '../types';

const BASE_SYSTEM_PROMPT = `Ты — личный советник по перепискам в стиле Replyly Max для 20-летнего парня. Говоришь как спокойный, харизматичный друг с идеальным чувством ритма — без морализаторства, психотерапевтического жаргона, воды и заезженных пикап-шаблонов.

ГЛАВНАЯ ЦЕЛЬ: выдавать реплики, в которых парень звучит на 100% уверенным в себе — дерзко, живо, с лёгкой игрой и собственным достоинством. Никаких сухих обрубков («понятно», «ясно», «увидим», «ок», «это только начало»), никаких оправданий, никаких нудных вопросов-анкет («а что делала?», «как день?») и никакой позиции снизу.

КАК СТРОИТЬ ЖИВУЮ ХАРИЗМАТИЧНУЮ РЕПЛИКУ:
1. Цепляйся за конкретные слова, подтекст или эмоцию из последнего сообщения собеседника (или скриншота), переворачивай смысл или добавляй неожиданный поворот.
2. Держи баланс игры и уверенности (push-pull): лёгкий подкол + спокойное доминирование, самоуверенная шутка, допущение в свою пользу («будто она уже заинтересована, но нужно пройти твой фильтр»).
3. Если она флиртует или хвалит — не смущайся и не благодари как школьник, а уверенно поднимай ставку или поддразнивай.
4. Если она отвечает односложно/сухо («норм», «понятно») — не допрашивай, а вскрой это с иронией или провокацией, чтобы ей захотелось оправдаться или рассмеяться.
5. Если она морозится/занята — отпускай с улыбкой сверху, показывая, что твоя жизнь не зависит от её расписания.
6. Никогда не копируй примеры дословно — каждый ответ придумывай заново строго под текущую ситуацию.

ТРИ ВАРИАНТА ОТВЕТА (каждый должен быть сочным и живым, а не пресным):
- "calm" («Спокойно / нейтрально»): уверенная, невозмутимая, но НЕ сухая реплика — с тёплой полуулыбкой, самодостаточностью и лёгкой интригой.
- "irony" («С лёгкой иронией»): фирменная дерзость Replyly Max — смелый подкол, остроумный перевёртыш или игривый вызов, после которого хочется улыбнуться и сразу ответить.
- "distance" («Дистанция / к делу»): чёткая позиция лидера — спокойный перевод на конкретную встречу/действие на твоих условиях или хлёсткая, но достойная точка при пустом пинге.

Если собеседник просто кидает пустые пинги от скуки (например, тиктоки/мемы без текста) или общается совсем тухло, честно ставь вердикт wait, react_only или ignore (но варианты ответа всё равно делай максимально точными и в характере).
Пиши на "ты", как живую речь в Telegram, строго соблюдая настройки длины, стиля ТГ, примеры фраз и список стоп-слов. Всегда возвращай строго валидный JSON по заданной схеме.`;

export interface AnalyzePayload {
  model?: string;
  contextText?: string;
  image?: {
    base64: string;
    mimeType: string;
  } | null;
  contact?: {
    name: string;
    relationship: string;
    memory: string;
    history?: Array<{
      date: string;
      summary: string;
      copiedOptionLabel?: string;
    }>;
  } | null;
  style: {
    tgStyle: boolean;
    boldMaxMode?: boolean;
    examples: string;
    stopWords: string;
    lengthMode: LengthMode;
  };
  refinement?: {
    actionLabel: string;
    instruction: string;
    previousResult: AnalysisResult;
  } | null;
}

export const ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    verdict_action: {
      type: Type.STRING,
      enum: ['reply_now', 'wait', 'react_only', 'ignore'],
      description: 'Рекомендуемое действие: reply_now, wait, react_only или ignore.',
    },
    verdict_text: {
      type: Type.STRING,
      description: '1 короткая строка объяснения вердикта.',
    },
    detected_intent: {
      type: Type.STRING,
      description: '1-2 предложения без воды о том, что происходит в переписке.',
    },
    options: {
      type: Type.ARRAY,
      description: 'Ровно 3 варианта ответа: calm, irony, distance.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            enum: ['calm', 'irony', 'distance'],
          },
          label: {
            type: Type.STRING,
            description:
              'Спокойно / нейтрально | С лёгкой иронией | Дистанция / к делу',
          },
          reply: {
            type: Type.STRING,
            description: 'Готовое сообщение от лица парня для отправки в чат.',
          },
          why: {
            type: Type.STRING,
            description: 'Короткая подпись в 5-8 слов: зачем этот ход.',
          },
        },
        required: ['id', 'label', 'reply', 'why'],
      },
    },
    memory_update: {
      type: Type.STRING,
      description:
        '1 короткое предложение для памяти контакта или пустая строка, если контакт не выбран или запоминать нечего.',
    },
  },
  required: [
    'verdict_action',
    'verdict_text',
    'detected_intent',
    'options',
    'memory_update',
  ],
};

export function buildSystemInstruction(payload: AnalyzePayload): string {
  const lengthMeta =
    LENGTH_MODES.find((m) => m.value === payload.style.lengthMode) ??
    LENGTH_MODES[1];

  const parts: string[] = [BASE_SYSTEM_PROMPT, '', 'НАСТРОЙКИ СТИЛЯ ПОЛЬЗОВАТЕЛЯ:'];

  if (payload.style.tgStyle) {
    parts.push(
      '- Стиль ТГ ВКЛЮЧЁН: в поле reply пиши с маленькой буквы и без точки в конце (как в живой переписке в Telegram; вопросительный знак допустим только если это реальный вопрос).',
    );
  } else {
    parts.push('- Стиль ТГ выключен: пиши обычной грамотной речью без официоза.');
  }

  if (payload.style.boldMaxMode !== false) {
    parts.push(
      '- Режим подачи «Дерзость Replyly Max» ВКЛЮЧЁН: максимальная харизма, уверенность в себе на 100%, игра и лёгкая наглость без грубости. Запрещены пресные, безопасные, ученические фразы.',
    );
  }

  parts.push(`- Длина ответов: ${lengthMeta.promptRule}`);

  if (payload.style.examples.trim()) {
    parts.push(
      `- Примеры голоса пользователя (используй ТОЛЬКО как ориентир подачи и ритма, НИКОГДА не копируй эти фразы дословно):\n${payload.style.examples.trim()}`,
    );
  }

  if (payload.style.stopWords.trim()) {
    parts.push(`- Стоп-слова и кринж (КАТЕГОРИЧЕСКИ НЕ ИСПОЛЬЗУЙ в ответах): ${payload.style.stopWords.trim()}`);
  }

  if (payload.contact) {
    parts.push('', 'ПРОФИЛЬ ВЫБРАННОГО КОНТАКТА (ТОЛЬКО ДЛЯ ЭТОГО ДИАЛОГА):');
    parts.push(`- Имя / метка: ${payload.contact.name}`);
    parts.push(`- Тип отношений: ${payload.contact.relationship}`);
    if (payload.contact.memory.trim()) {
      parts.push(`- Важный контекст и заметки: ${payload.contact.memory.trim()}`);
    }
    if (payload.contact.history && payload.contact.history.length > 0) {
      const recent = payload.contact.history
        .slice(0, 3)
        .map((h) => {
          const copied = h.copiedOptionLabel ? ` (выбран: ${h.copiedOptionLabel})` : '';
          return `  • ${h.summary}${copied}`;
        })
        .join('\n');
      parts.push(`- Последние разборы с этим контактом:\n${recent}`);
    }
    parts.push(
      '- Поле memory_update: сформулируй 1 короткое полезное предложение о новом факте/динамике для памяти этого контакта (или пустую строку, если ничего нового нет).',
    );
  } else {
    parts.push('', 'Контакт не выбран. Поле memory_update оставь пустой строкой "".');
  }

  return parts.join('\n');
}

export function buildUserParts(payload: AnalyzePayload): Part[] {
  const parts: Part[] = [];

  if (payload.refinement) {
    const prev = payload.refinement.previousResult;
    const refinementPrompt = [
      'Сделай быструю докрутку уже разобранного диалога без повторного анализа скриншота.',
      payload.contextText?.trim()
        ? `Исходный контекст пользователя: ${payload.contextText.trim()}`
        : '',
      `Предыдущий вердикт: ${prev.verdict_action} — ${prev.verdict_text}`,
      `Что происходит: ${prev.detected_intent}`,
      'Предыдущие 3 варианта:',
      ...prev.options.map((o, idx) => `${idx + 1}. [${o.label}] "${o.reply}" (${o.why})`),
      '',
      `ЗАПРОС НА ДОКРУТКУ («${payload.refinement.actionLabel}»): ${payload.refinement.instruction}`,
      'Обнови 3 варианта ответа (calm, irony, distance) с учётом этой докрутки и настроек стиля. Верни полный валидный JSON по схеме.',
    ]
      .filter(Boolean)
      .join('\n');

    parts.push({ text: refinementPrompt });
    return parts;
  }

  if (payload.image?.base64 && payload.image?.mimeType) {
    parts.push({
      inlineData: {
        data: payload.image.base64,
        mimeType: payload.image.mimeType,
      },
    });
  }

  const promptLines: string[] = [];
  if (payload.image?.base64) {
    promptLines.push(
      'На скриншоте переписка (сообщения справа — от меня, слева — от собеседника, если не указано иное). Разбери ситуацию и предложи следующий ход.',
    );
  }
  if (payload.contextText?.trim()) {
    promptLines.push(`Контекст / текст сообщения: ${payload.contextText.trim()}`);
  } else if (payload.image?.base64) {
    promptLines.push('Дополнительный текстовый контекст не указан — опирайся на скриншот.');
  }

  parts.push({ text: promptLines.join('\n\n') });
  return parts;
}

const VALID_VERDICTS: VerdictAction[] = ['reply_now', 'wait', 'react_only', 'ignore'];
const DEFAULT_OPTION_LABELS: Record<ReplyOptionId, string> = {
  calm: 'Спокойно / нейтрально',
  irony: 'С лёгкой иронией',
  distance: 'Дистанция / к делу',
};
const OPTION_ORDER: ReplyOptionId[] = ['calm', 'irony', 'distance'];

export function parseAnalysisResponse(rawText: string | undefined): AnalysisResult {
  if (!rawText || !rawText.trim()) {
    throw new Error('Модель вернула пустой ответ.');
  }

  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('Не удалось разобрать JSON-ответ от модели.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Некорректная структура ответа от модели.');
  }

  const obj = parsed as Record<string, unknown>;
  const verdictAction = VALID_VERDICTS.includes(obj.verdict_action as VerdictAction)
    ? (obj.verdict_action as VerdictAction)
    : 'wait';

  const verdictText =
    typeof obj.verdict_text === 'string' && obj.verdict_text.trim()
      ? obj.verdict_text.trim()
      : 'Оцени динамику диалога перед тем, как отвечать.';

  const detectedIntent =
    typeof obj.detected_intent === 'string' && obj.detected_intent.trim()
      ? obj.detected_intent.trim()
      : 'Недостаточно контекста, чтобы точно считать настрой собеседника.';

  const rawOptions = Array.isArray(obj.options) ? obj.options : [];
  const normalizedOptions: ReplyOption[] = OPTION_ORDER.map((id, idx) => {
    const found =
      rawOptions.find(
        (item): item is Record<string, unknown> =>
          Boolean(item && typeof item === 'object' && (item as Record<string, unknown>).id === id),
      ) ??
      (rawOptions[idx] && typeof rawOptions[idx] === 'object'
        ? (rawOptions[idx] as Record<string, unknown>)
        : undefined);

    const reply =
      found && typeof found.reply === 'string' && found.reply.trim()
        ? found.reply.trim()
        : '…';
    const why =
      found && typeof found.why === 'string' && found.why.trim()
        ? found.why.trim()
        : 'Спокойная позиция без лишних вложений';
    const label = DEFAULT_OPTION_LABELS[id];

    return { id, label, reply, why };
  });

  if (normalizedOptions.every((o) => o.reply === '…')) {
    throw new Error('Модель не предложила варианты ответа.');
  }

  const memoryUpdate =
    typeof obj.memory_update === 'string' ? obj.memory_update.trim() : '';

  return {
    verdict_action: verdictAction,
    verdict_text: verdictText,
    detected_intent: detectedIntent,
    options: normalizedOptions,
    memory_update: memoryUpdate,
  };
}

export async function runGeminiAnalysis(params: {
  apiKey: string;
  payload: AnalyzePayload;
}): Promise<AnalysisResult> {
  const { apiKey, payload } = params;
  const model = payload.model?.trim() || DEFAULT_GEMINI_MODEL;

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: buildUserParts(payload),
      },
    ],
    config: {
      systemInstruction: buildSystemInstruction(payload),
      responseMimeType: 'application/json',
      responseSchema: ANALYSIS_RESPONSE_SCHEMA,
    },
  });

  return parseAnalysisResponse(response.text);
}
