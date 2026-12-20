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
    label: 'Обычно (5–14 слов)',
    shortLabel: '5–14 слов',
    promptRule:
      'Живая сочная реплика: 5–14 слов (можно 1–2 ритмичных предложения), чтобы успеть зацепить деталь из её сообщения и выдать сильный панч. Никаких сухих обрубков из 2–3 слов.',
  },
  {
    value: 'free',
    label: 'Свободно (до 20 слов)',
    shortLabel: 'до 20 слов',
    promptRule: 'Свободная живая реплика: до 20 слов, с характером и зацепкой за контекст, без воды.',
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
    instruction:
      'Выкрути альфа-харизму и наглость на максимум: жёстче и смелее подколи, перехвати контроль, добавь уверенного флирта и игры сверху (без оскорблений и банальных клише), строго по теме их переписки.',
  },
  {
    id: 'simpler',
    label: 'Проще',
    instruction: 'Упрости формулировки до максимально естественного, уличного разговорного языка в Telegram, сохранив уверенность.',
  },
  {
    id: 'invite_irl',
    label: 'Позвать вживую',
    instruction:
      'Уверенно, без просительных интонаций переведи именно эту тему разговора во встречу вживую — как факт и приглашение в свой ритм, а не «может сходим куда-нибудь».',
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
    'звучит слишком опасно для вечера вторника\nне, я так дёшево не ведусь\nну и кто тебя этому научил',
  stopWords:
    'привет, как дела?, круто!, расскажи о себе, восклицательные знаки, слащавость, пикап-шаблоны, оправдания, извинения без причины, это только начало, жёсткий отбор',
  lengthMode: 'normal',
  localApiKey: '',
};
