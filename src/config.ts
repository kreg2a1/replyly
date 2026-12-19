import type { LengthMode, RefineAction, RelationshipType, StyleSettings, VerdictAction } from './types';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const viteEnv = (
  import.meta as ImportMeta & { env?: Record<string, string | undefined> }
).env;

export const GEMINI_MODEL: string =
  viteEnv?.VITE_GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

export const RELATIONSHIP_TYPES: RelationshipType[] = [
  'Дейтинг',
  'Бывшая / знакомая',
  'Рабочее / другое',
];

export const LENGTH_MODES: {
  value: LengthMode;
  label: string;
  shortLabel: string;
  promptRule: string;
}[] = [
  {
    value: 'ultra_short',
    label: 'Ультракоротко (1–5 слов)',
    shortLabel: '1–5 слов',
    promptRule: 'Ответы строго ультракороткие: от 1 до 5 слов.',
  },
  {
    value: 'normal',
    label: 'Обычно (3–10 слов)',
    shortLabel: '3–10 слов',
    promptRule:
      'Живая ёмкая реплика (обычно 4–12 слов, допускаются 1–2 коротких ритмичных фразы). Не обрубай до сухих 2 слов, если нужен точный панч.',
  },
  {
    value: 'free',
    label: 'Свободно (до 15 слов)',
    shortLabel: 'до 15 слов',
    promptRule: 'Ответы свободной длины: до 15 слов, без лишней воды.',
  },
];

export const REFINE_ACTIONS: {
  id: RefineAction;
  label: string;
  instruction: string;
}[] = [
  {
    id: 'shorter',
    label: 'Короче',
    instruction: 'Сделай все 3 варианта ответа заметно короче и суше, без лишних слов.',
  },
  {
    id: 'bolder',
    label: 'Дерзче',
    instruction: 'Сделай все 3 варианта увереннее и чуть дерзче, с более чёткой позицией, но без хамства и кринжа.',
  },
  {
    id: 'simpler',
    label: 'Проще',
    instruction: 'Упрости формулировки до максимально разговорного, обыденного языка в Telegram.',
  },
  {
    id: 'invite_irl',
    label: 'Позвать вживую',
    instruction: 'Смести фокус вариантов ответа на спокойный перевод общения в реальную встречу (кофе/прогулка/дела) без навязчивости.',
  },
  {
    id: 'soft_exit',
    label: 'Мягко слить',
    instruction: 'Предложи варианты, как вежливо, спокойно и без драмы свернуть/закрыть этот диалог или не тратить на него ресурс.',
  },
];

export const VERDICT_META: Record<
  VerdictAction,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  reply_now: {
    label: 'Ответить сейчас',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
  },
  wait: {
    label: 'Выдержать паузу',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-400',
  },
  react_only: {
    label: 'Только реакция',
    badgeClass: 'bg-[#E5487B]/15 text-[#F48FB1] border-[#E5487B]/30',
    dotClass: 'bg-[#E5487B]',
  },
  ignore: {
    label: 'Не отвечать',
    badgeClass: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
    dotClass: 'bg-zinc-400',
  },
};

export const DEFAULT_STYLE_SETTINGS: StyleSettings = {
  tgStyle: true,
  boldMaxMode: true,
  examples:
    'да не, сегодня пас\nзавтра ближе к вечеру пересечёмся\nзвучит подозрительно\nладно, посмотрим на твоё поведение',
  stopWords:
    'привет, как дела?, круто!, расскажи о себе, восклицательные знаки, слащавость, пикап-шаблоны, оправдания, извинения без причины',
  lengthMode: 'normal',
  localApiKey: '',
};
