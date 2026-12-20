import { GoogleGenAI, Type, type Part, type Schema } from '@google/genai';
import { DEFAULT_GEMINI_MODEL, GOAL_MODES, LENGTH_MODES } from '../config';
import type { AnalysisResult, GoalMode, LengthMode, ReplyOption, ReplyOptionId, VerdictAction } from '../types';

const BASE_SYSTEM_PROMPT = `Ты — личный советник по перепискам для 20-летнего парня. Твоя задача — выдать ответы на уровне максимально харизматичного, дерзкого и на 100% уверенного в себе парня, который ощущается как главный приз в диалоге.

ШАГ 1 — ТОЧНО ПРОЧТИ СКРИНШОТ И КОНТЕКСТ:
- На скриншоте сообщения СЛЕВА — это СОБЕСЕДНИК (обычно девушка), сообщения СПРАВА — это ПОЛЬЗОВАТЕЛЬ (я). Не путай, кто что написал!
- Прочитай всю цепочку сообщений сверху вниз: время, цитаты/реплаи, подколы, эмодзи, кто задаёт темп и какая конкретно тема обсуждается.
- В поле context_read кратко и точно зафиксируй: что написала ОНА, что ответил Я, и на чём всё остановилось.
- Каждая из 4 реплик обязана бить точно в эту ситуацию и цепляться за её конкретные слова или детали. Отвечать общими фразами «на любой случай» запрещено.

ШАГ 2 — НАСТОЯЩАЯ АЛЬФА-ХАРИЗМА (КАК В ЖИЗНИ, БЕЗ КНИЖНОГО ПАФОСА):
- Настоящий уверенный мачо НИКОГДА не хвалится в лоб и не доказывает свою крутость — это выглядит жалко. Его уверенность чувствуется по спокойной ухмылке и полному контролю над диалогом.
- Пиши простым, живым, разговорным русским языком, как парень печатает в Telegram одной рукой — без пафосных метафор, канцелярита и напыщенных оборотов.
- Запрещена сухая мертвечина из 2 слов («ок», «понятно», «ясно», «увидим»), запрещены оправдания, извинения и скучные вопросы («как дела?», «чем занята?», «как учёба?»).
- Главные приёмы:
  1) Переворачивай её слова с лёгкой ухмылкой (будто она сама пытается тебя зацепить или оправдывается перед тобой).
  2) Игривый вызов и флирт на грани наглости — чтобы у неё внутри щёлкнуло «вот наглец» с улыбкой, и она захотела ответить сразу.
  3) На отмазки, опоздания и «я уснула / занята» — никакой обиды и подстройки. Отпусти или подколи так, чтобы она сама почувствовала, что упустила классный вайб.
  4) На ночные или скучные пинги — либо дерзкий флирт с подтекстом, либо уверенный перехват инициативы сверху.

ЗАПРЕЩЁННЫЕ ШТАМПЫ (НИКОГДА НЕ ПИШИ):
«это только начало», «жёсткий отбор», «ты прошла отбор», «с тебя кофе», «повод задержаться», «привыкай», «удиви меня», «посмотрим на твоё поведение», «ты ещё меня вживую не видела», «звучит подозрительно», «проверим в четверг», «спасаю мир».

ЧЕТЫРЕ РАЗНЫХ ХОДА:
1. "calm" («Спокойно / нейтрально»): расслабленная уверенность альфы — коротко, с ухмылкой и своим вайбом, без суеты и книжных слов.
2. "irony" («С лёгкой иронией»): самая дерзкая, цепляющая мачо-реплика — смелый подкол, флирт-провокация или перевёртыш её фразы.
3. "distance" («Дистанция / к делу»): позиция лидера — либо резкий, уверенный перевод темы на встречу/действие прямо сейчас, либо хлёсткий, самодостаточный финал сверху.
4. "flirt" («Открытый флирт»): прямой, смелый, заряженный флирт без тормозов и стеснения — открытый интерес, притяжение и лёгкое напряжение на грани, как у уверенного парня, который не боится показать, что хочет её зацепить (живо и со вкусом, без пошлого кринжа).

Если собеседник кидает пустой мем или общается совсем тухло — в вердикте честно ставь wait, react_only или ignore, но 4 варианта ответа всё равно делай живыми и с характером. Пиши на "ты", строго соблюдая настройки длины, стиля ТГ и стоп-слов. Всегда возвращай строго валидный JSON по схеме.`;

export interface AnalyzePayload {
  model?: string;
  goalMode?: GoalMode;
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
    context_read: {
      type: Type.STRING,
      description:
        '1-2 чётких предложения: что написала ОНА (пузыри слева) и что писал Я (пузыри справа), кто поставил последнюю точку и какая главная деталь диалога.',
    },
    detected_intent: {
      type: Type.STRING,
      description:
        '1-2 предложения без воды о подтексте и раскладе сил: кто вкладывается, проверяет границы, флиртует или скучает.',
    },
    verdict_action: {
      type: Type.STRING,
      enum: ['reply_now', 'wait', 'react_only', 'ignore'],
      description: 'Рекомендуемое действие: reply_now, wait, react_only или ignore.',
    },
    verdict_text: {
      type: Type.STRING,
      description: '1 короткая ёмкая строка объяснения вердикта.',
    },
    options: {
      type: Type.ARRAY,
      description:
        'Ровно 4 разноплановых, живых и привязанных к деталям переписки ответа: calm, irony, distance, flirt.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            enum: ['calm', 'irony', 'distance', 'flirt'],
          },
          label: {
            type: Type.STRING,
            description:
              'Спокойно / нейтрально | С лёгкой иронией | Дистанция / к делу | Открытый флирт',
          },
          reply: {
            type: Type.STRING,
            description:
              'Готовое сообщение от лица парня для отправки в чат. Обязательно завязано на конкретику этого диалога, звучит уверенно и не сухо.',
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
    'context_read',
    'detected_intent',
    'verdict_action',
    'verdict_text',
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
      '- Режим «Альфа / Replyly Max» ВКЛЮЧЁН: максимальная харизма, ощущение собственной ценности на 100%, игра сверху, смелая ирония и никаких оправданий. Запрещены любые робкие, пресные или безопасные формулировки.',
    );
  }

  parts.push(`- Длина ответов: ${lengthMeta.promptRule}`);

  if (payload.style.examples.trim()) {
    parts.push(
      `- Ориентир разговорного тона пользователя (используй ТОЛЬКО как ориентир ритма и лексики, КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО копировать сами фразы или их сюжеты в ответ):\n${payload.style.examples.trim()}`,
    );
  }

  if (payload.style.stopWords.trim()) {
    parts.push(`- Стоп-слова и кринж (КАТЕГОРИЧЕСКИ НЕ ИСПОЛЬЗУЙ в ответах): ${payload.style.stopWords.trim()}`);
  }

  const goalMeta = GOAL_MODES.find((g) => g.id === payload.goalMode);
  if (goalMeta?.promptRule) {
    parts.push('', goalMeta.promptRule);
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
      'Сделай быструю докрутку уже разобранного диалога без повторного анализа скриншота, сохраняя точную привязку к деталям ситуации.',
      payload.contextText?.trim()
        ? `Исходный контекст пользователя: ${payload.contextText.trim()}`
        : '',
      prev.context_read ? `Суть переписки со скриншота: ${prev.context_read}` : '',
      `Предыдущий вердикт: ${prev.verdict_action} — ${prev.verdict_text}`,
      `Что происходит: ${prev.detected_intent}`,
      'Предыдущие варианты:',
      ...prev.options.map((o, idx) => `${idx + 1}. [${o.label}] "${o.reply}" (${o.why})`),
      '',
      `ЗАПРОС НА ДОКРУТКУ («${payload.refinement.actionLabel}»): ${payload.refinement.instruction}`,
      'Обнови все 4 варианта ответа (calm, irony, distance, flirt) с учётом этой докрутки и настроек стиля. Верни полный валидный JSON по схеме.',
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
      'На скриншоте переписка (сообщения справа — от меня, слева — от собеседника, если не указано иное). Внимательно прочти ВСЕ реплики сверху вниз, учти цитаты, время, тему разговора и кто поставил последнюю точку. Сначала точно зафиксируй контекст в context_read, а потом выдай 4 дерзких, уверенных и абсолютно разных хода строго по этой ситуации.',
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
  flirt: 'Открытый флирт',
};
const OPTION_ORDER: ReplyOptionId[] = ['calm', 'irony', 'distance', 'flirt'];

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

  const contextRead =
    typeof obj.context_read === 'string' ? obj.context_read.trim() : '';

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
    context_read: contextRead,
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
