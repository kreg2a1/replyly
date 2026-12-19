import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Eraser,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { RELATIONSHIP_TYPES, VERDICT_META } from '../config';
import type { Contact, RelationshipType } from '../types';

interface ContactsTabProps {
  contacts: Contact[];
  selectedContactId: string | null;
  onSelectContactForAnalyze: (contactId: string) => void;
  onSaveContact: (contact: Contact) => void;
  onClearMemory: (contactId: string) => void;
  onDeleteContact: (contactId: string) => void;
}

interface EditorState {
  id: string | null;
  name: string;
  relationship: RelationshipType;
  memory: string;
}

function formatHistoryDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function ContactsTab({
  contacts,
  selectedContactId,
  onSelectContactForAnalyze,
  onSaveContact,
  onClearMemory,
  onDeleteContact,
}: ContactsTabProps) {
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});
  const [confirmClearId, setConfirmClearId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sortedContacts = useMemo(
    () =>
      [...contacts].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      ),
    [contacts],
  );

  const openCreate = () => {
    setFormError(null);
    setEditor({
      id: null,
      name: '',
      relationship: 'Дейтинг',
      memory: '',
    });
  };

  const openEdit = (contact: Contact) => {
    setFormError(null);
    setEditor({
      id: contact.id,
      name: contact.name,
      relationship: contact.relationship,
      memory: contact.memory,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    const trimmedName = editor.name.trim();
    if (!trimmedName) {
      setFormError('Укажи имя или короткую метку контакта');
      return;
    }

    const existing = editor.id
      ? contacts.find((c) => c.id === editor.id)
      : undefined;

    const nextContact: Contact = {
      id: existing?.id ?? `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      relationship: editor.relationship,
      memory: editor.memory.trim(),
      history: existing?.history ?? [],
      updatedAt: new Date().toISOString(),
    };

    onSaveContact(nextContact);
    setEditor(null);
    setFormError(null);
  };

  const toggleHistory = (id: string) => {
    setExpandedHistoryIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-white">Контакты</h1>
          <p className="text-xs text-[#8B92A5]">
            Локальная память по каждому диалогу, без смешивания
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#CE3568] px-3.5 py-2 text-xs font-semibold text-white transition active:scale-95 hover:bg-[#AA254F]"
        >
          <Plus className="h-4 w-4" />
          Добавить
        </button>
      </div>

      {editor && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-2xl border border-[#E5487B]/40 bg-[#17191F] p-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              {editor.id ? 'Редактировать контакт' : 'Новый контакт'}
            </h2>
            <button
              type="button"
              onClick={() => setEditor(null)}
              aria-label="Закрыть форму"
              className="rounded-lg p-1 text-[#8B92A5] hover:bg-[#262A34] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#9CA3AF]">
              Имя или метка
            </label>
            <input
              type="text"
              value={editor.name}
              onChange={(e) => setEditor({ ...editor, name: e.target.value })}
              placeholder="Например: Маша, Twinby, Коллега"
              maxLength={48}
              className="w-full rounded-xl border border-[#262A34] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-white placeholder-[#6B7280] focus:border-[#E5487B] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#9CA3AF]">
              Тип отношений
            </label>
            <div className="flex flex-wrap gap-2">
              {RELATIONSHIP_TYPES.map((type) => {
                const active = editor.relationship === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setEditor({ ...editor, relationship: type })}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-[#E5487B] bg-[#E5487B]/15 text-[#F48FB1]'
                        : 'border-[#262A34] bg-[#0E0F12] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#9CA3AF]">
              Что важно помнить
            </label>
            <textarea
              rows={3}
              value={editor.memory}
              onChange={(e) => setEditor({ ...editor, memory: e.target.value })}
              placeholder="Предыстория, красные/зелёные флаги, цель (например: позвать на кофе)"
              className="w-full resize-none rounded-xl border border-[#262A34] bg-[#0E0F12] px-3.5 py-2.5 text-sm text-white placeholder-[#6B7280] focus:border-[#E5487B] focus:outline-none"
            />
          </div>

          {formError && <p className="text-xs text-rose-400">{formError}</p>}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[#CE3568] py-2.5 text-sm font-semibold text-white transition active:scale-[0.98] hover:bg-[#AA254F]"
            >
              Сохранить
            </button>
            <button
              type="button"
              onClick={() => setEditor(null)}
              className="rounded-xl border border-[#262A34] bg-[#0E0F12] px-4 py-2.5 text-sm font-medium text-[#9CA3AF] hover:text-white"
            >
              Отмена
            </button>
          </div>
        </form>
      )}

      {sortedContacts.length === 0 ? (
        <div className="rounded-2xl border border-[#262A34] bg-[#17191F] p-6 text-center">
          <UserPlus className="mx-auto mb-2.5 h-8 w-8 text-[#6B7280]" />
          <p className="text-sm font-medium text-white">Контактов пока нет</p>
          <p className="mt-1 text-xs text-[#8B92A5]">
            Добавь профиль, чтобы советник помнил предысторию и не смешивал диалоги.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#CE3568] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Создать первый контакт
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedContacts.map((contact) => {
            const isSelected = selectedContactId === contact.id;
            const isHistoryOpen =
              expandedHistoryIds[contact.id] ?? contact.history.length > 0;
            const hasMemoryOrHistory =
              Boolean(contact.memory.trim()) || contact.history.length > 0;

            return (
              <article
                key={contact.id}
                className={`rounded-2xl border bg-[#17191F] p-4 transition ${
                  isSelected ? 'border-[#E5487B]/60' : 'border-[#262A34]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-base font-semibold text-white">
                        {contact.name}
                      </h3>
                      <span className="rounded-lg border border-[#262A34] bg-[#0E0F12] px-2 py-0.5 text-[11px] font-medium text-[#9CA3AF]">
                        {contact.relationship}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectContactForAnalyze(contact.id)}
                    className={`shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-semibold transition ${
                      isSelected
                        ? 'bg-[#E5487B]/20 text-[#F48FB1]'
                        : 'bg-[#262A34]/70 text-[#D1D5DB] hover:bg-[#262A34]'
                    }`}
                  >
                    {isSelected ? 'Выбран' : 'В разбор'}
                  </button>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-[#D1D5DB]">
                  {contact.memory.trim() ? (
                    contact.memory
                  ) : (
                    <span className="text-[#6B7280]">Память пока пуста</span>
                  )}
                </p>

                {/* История последних 10 разборов */}
                <div className="mt-3 border-t border-[#262A34] pt-2.5">
                  <button
                    type="button"
                    onClick={() => toggleHistory(contact.id)}
                    className="flex w-full items-center justify-between text-xs font-medium text-[#8B92A5] hover:text-[#D1D5DB]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      История разборов ({contact.history.length}/10)
                    </span>
                    {contact.history.length > 0 &&
                      (isHistoryOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      ))}
                  </button>

                  {isHistoryOpen && contact.history.length > 0 && (
                    <ul className="mt-2.5 space-y-2">
                      {contact.history.slice(0, 10).map((item) => {
                        const meta = VERDICT_META[item.verdictAction];
                        return (
                          <li
                            key={item.id}
                            className="rounded-xl border border-[#262A34]/80 bg-[#0E0F12]/80 p-2.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-[#6B7280]">
                                {formatHistoryDate(item.date)}
                              </span>
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                              >
                                {meta.label}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-snug text-[#D1D5DB]">
                              {item.summary}
                            </p>
                            {item.copiedOptionLabel && (
                              <p className="mt-1 text-[11px] text-[#F48FB1]">
                                Скопировано: {item.copiedOptionLabel}
                                {item.copiedReply ? ` — «${item.copiedReply}»` : ''}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Действия карточки */}
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#262A34] pt-3">
                  <button
                    type="button"
                    onClick={() => openEdit(contact)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#262A34] bg-[#0E0F12] px-3 py-1.5 text-xs font-medium text-[#D1D5DB] transition hover:border-[#E5487B]/40 hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Редактировать
                  </button>

                  {hasMemoryOrHistory && (
                    confirmClearId === contact.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onClearMemory(contact.id);
                            setConfirmClearId(null);
                          }}
                          className="rounded-xl bg-amber-500/20 px-2.5 py-1.5 text-xs font-semibold text-amber-300"
                        >
                          Точно очистить?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearId(null)}
                          className="rounded-xl px-2 py-1.5 text-xs text-[#8B92A5]"
                        >
                          Нет
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setConfirmClearId(contact.id);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#262A34] bg-[#0E0F12] px-3 py-1.5 text-xs font-medium text-[#9CA3AF] transition hover:text-amber-300"
                      >
                        <Eraser className="h-3.5 w-3.5" />
                        Очистить память
                      </button>
                    )
                  )}

                  <div className="ml-auto">
                    {confirmDeleteId === contact.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteContact(contact.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-xl bg-rose-500/20 px-2.5 py-1.5 text-xs font-semibold text-rose-300"
                        >
                          Удалить
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-xl px-2 py-1.5 text-xs text-[#8B92A5]"
                        >
                          Отмена
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmClearId(null);
                          setConfirmDeleteId(contact.id);
                        }}
                        aria-label={`Удалить контакт ${contact.name}`}
                        className="rounded-xl p-1.5 text-[#6B7280] transition hover:bg-rose-500/10 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
