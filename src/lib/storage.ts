import { DEFAULT_STYLE_SETTINGS } from '../config';
import type { Contact, HistoryItem, StyleSettings } from '../types';

const CONTACTS_KEY = 'replyly_contacts_v1';
const STYLE_KEY = 'replyly_style_v1';
const INITIALIZED_KEY = 'replyly_initialized_v1';
const MAX_HISTORY_PER_CONTACT = 10;

const DEMO_CONTACT: Contact = {
  id: 'demo-twinby-1',
  name: 'Алина (Twinby)',
  relationship: 'Дейтинг',
  memory:
    'Познакомились пару дней назад, общается легко, но иногда пропадает на весь вечер. Цель — спокойно позвать на кофе на этой неделе.',
  history: [
    {
      id: 'demo-hist-1',
      date: new Date().toISOString(),
      summary: 'Скинула короткое видео без текста поздно вечером',
      verdictAction: 'react_only',
      copiedOptionLabel: 'С лёгкой иронией',
      copiedReply: 'это намек или просто алгоритм закинул',
    },
  ],
  updatedAt: new Date().toISOString(),
};

export function loadContacts(): Contact[] {
  try {
    const initialized = localStorage.getItem(INITIALIZED_KEY);
    const raw = localStorage.getItem(CONTACTS_KEY);

    if (!initialized && !raw) {
      const initial = [DEMO_CONTACT];
      localStorage.setItem(INITIALIZED_KEY, '1');
      localStorage.setItem(CONTACTS_KEY, JSON.stringify(initial));
      return initial;
    }

    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveContacts(contacts: Contact[]): void {
  localStorage.setItem(INITIALIZED_KEY, '1');
  localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
}

export function addHistoryToContact(
  contacts: Contact[],
  contactId: string,
  item: HistoryItem,
): Contact[] {
  const updated = contacts.map((contact) => {
    if (contact.id !== contactId) return contact;
    const nextHistory = [item, ...contact.history].slice(0, MAX_HISTORY_PER_CONTACT);
    return {
      ...contact,
      history: nextHistory,
      updatedAt: new Date().toISOString(),
    };
  });
  saveContacts(updated);
  return updated;
}

export function updateHistoryCopiedOption(
  contacts: Contact[],
  contactId: string,
  historyId: string,
  copiedOptionLabel: string,
  copiedReply: string,
): Contact[] {
  const updated = contacts.map((contact) => {
    if (contact.id !== contactId) return contact;
    return {
      ...contact,
      history: contact.history.map((h) =>
        h.id === historyId ? { ...h, copiedOptionLabel, copiedReply } : h,
      ),
      updatedAt: new Date().toISOString(),
    };
  });
  saveContacts(updated);
  return updated;
}

export function loadStyleSettings(): StyleSettings {
  try {
    const raw = localStorage.getItem(STYLE_KEY);
    if (!raw) return { ...DEFAULT_STYLE_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<StyleSettings>;
    return {
      tgStyle:
        typeof parsed.tgStyle === 'boolean'
          ? parsed.tgStyle
          : DEFAULT_STYLE_SETTINGS.tgStyle,
      boldMaxMode:
        typeof parsed.boldMaxMode === 'boolean'
          ? parsed.boldMaxMode
          : DEFAULT_STYLE_SETTINGS.boldMaxMode,
      examples:
        typeof parsed.examples === 'string'
          ? parsed.examples
          : DEFAULT_STYLE_SETTINGS.examples,
      stopWords:
        typeof parsed.stopWords === 'string'
          ? parsed.stopWords
          : DEFAULT_STYLE_SETTINGS.stopWords,
      lengthMode:
        parsed.lengthMode === 'ultra_short' ||
        parsed.lengthMode === 'normal' ||
        parsed.lengthMode === 'free'
          ? parsed.lengthMode
          : DEFAULT_STYLE_SETTINGS.lengthMode,
      localApiKey:
        typeof parsed.localApiKey === 'string' ? parsed.localApiKey : '',
    };
  } catch {
    return { ...DEFAULT_STYLE_SETTINGS };
  }
}

export function saveStyleSettings(settings: StyleSettings): void {
  localStorage.setItem(STYLE_KEY, JSON.stringify(settings));
}

export function resetAllLocalData(): {
  contacts: Contact[];
  style: StyleSettings;
} {
  localStorage.removeItem(CONTACTS_KEY);
  localStorage.removeItem(STYLE_KEY);
  localStorage.setItem(INITIALIZED_KEY, '1');
  const style = { ...DEFAULT_STYLE_SETTINGS, localApiKey: '' };
  localStorage.setItem(STYLE_KEY, JSON.stringify(style));
  localStorage.setItem(CONTACTS_KEY, JSON.stringify([]));
  return { contacts: [], style };
}
