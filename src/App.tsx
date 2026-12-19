import { useCallback, useEffect, useState } from 'react';
import { AnalyzeTab } from './components/AnalyzeTab';
import { BottomNav } from './components/BottomNav';
import { ContactsTab } from './components/ContactsTab';
import { StyleTab } from './components/StyleTab';
import { checkProxyHealth, type ProxyHealthStatus } from './lib/geminiClient';
import {
  addHistoryToContact,
  loadContacts,
  loadStyleSettings,
  resetAllLocalData,
  saveContacts,
  saveStyleSettings,
  updateHistoryCopiedOption,
} from './lib/storage';
import type { Contact, HistoryItem, StyleSettings, TabId } from './types';

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('analyze');
  const [contacts, setContacts] = useState<Contact[]>(() => loadContacts());
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [styleSettings, setStyleSettings] = useState<StyleSettings>(() =>
    loadStyleSettings(),
  );
  const [proxyHealth, setProxyHealth] = useState<ProxyHealthStatus>({
    checked: false,
    proxyReachable: false,
    hasServerKey: false,
  });

  useEffect(() => {
    void checkProxyHealth().then(setProxyHealth);
  }, []);

  const handleStyleChange = useCallback((next: StyleSettings) => {
    setStyleSettings(next);
    saveStyleSettings(next);
  }, []);

  const handleSaveContact = useCallback((contact: Contact) => {
    setContacts((prev) => {
      const exists = prev.some((c) => c.id === contact.id);
      const next = exists
        ? prev.map((c) => (c.id === contact.id ? contact : c))
        : [contact, ...prev];
      saveContacts(next);
      return next;
    });
  }, []);

  const handleClearMemory = useCallback((contactId: string) => {
    setContacts((prev) => {
      const next = prev.map((c) =>
        c.id === contactId
          ? { ...c, memory: '', history: [], updatedAt: new Date().toISOString() }
          : c,
      );
      saveContacts(next);
      return next;
    });
  }, []);

  const handleDeleteContact = useCallback((contactId: string) => {
    setContacts((prev) => {
      const next = prev.filter((c) => c.id !== contactId);
      saveContacts(next);
      return next;
    });
    setSelectedContactId((curr) => (curr === contactId ? null : curr));
  }, []);

  const handleRecordHistory = useCallback(
    (contactId: string, item: HistoryItem) => {
      setContacts((prev) => addHistoryToContact(prev, contactId, item));
    },
    [],
  );

  const handleMarkCopiedOption = useCallback(
    (contactId: string, historyId: string, label: string, reply: string) => {
      setContacts((prev) =>
        updateHistoryCopiedOption(prev, contactId, historyId, label, reply),
      );
    },
    [],
  );

  const handleUpdateContactMemory = useCallback(
    (contactId: string, memorySnippet: string) => {
      const trimmed = memorySnippet.trim();
      if (!trimmed) return;
      setContacts((prev) => {
        const next = prev.map((c) => {
          if (c.id !== contactId) return c;
          const base = c.memory.trim();
          if (base.includes(trimmed)) return c;
          const combined = base ? `${base}\n• ${trimmed}` : trimmed;
          return {
            ...c,
            memory: combined,
            updatedAt: new Date().toISOString(),
          };
        });
        saveContacts(next);
        return next;
      });
    },
    [],
  );

  const handleResetAll = useCallback(() => {
    const reset = resetAllLocalData();
    setContacts(reset.contacts);
    setStyleSettings(reset.style);
    setSelectedContactId(null);
  }, []);

  return (
    <div className="min-h-dvh bg-[#0E0F12] text-[#F3F4F6]">
      <main
        className="mx-auto max-w-md px-4 pt-4"
        style={{
          paddingTop: 'max(1rem, env(safe-area-inset-top))',
          paddingBottom: 'calc(5.25rem + env(safe-area-inset-bottom))',
        }}
      >
        {activeTab === 'analyze' && (
          <AnalyzeTab
            isActive={activeTab === 'analyze'}
            contacts={contacts}
            selectedContactId={selectedContactId}
            onSelectContact={setSelectedContactId}
            styleSettings={styleSettings}
            proxyHealth={proxyHealth}
            onOpenStyleTab={() => setActiveTab('style')}
            onRecordHistory={handleRecordHistory}
            onMarkCopiedOption={handleMarkCopiedOption}
            onUpdateContactMemory={handleUpdateContactMemory}
          />
        )}

        {activeTab === 'contacts' && (
          <ContactsTab
            contacts={contacts}
            selectedContactId={selectedContactId}
            onSelectContactForAnalyze={(id) => {
              setSelectedContactId(id);
              setActiveTab('analyze');
            }}
            onSaveContact={handleSaveContact}
            onClearMemory={handleClearMemory}
            onDeleteContact={handleDeleteContact}
          />
        )}

        {activeTab === 'style' && (
          <StyleTab
            settings={styleSettings}
            onChange={handleStyleChange}
            onResetAll={handleResetAll}
            proxyHealth={proxyHealth}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onChange={setActiveTab}
        contactsCount={contacts.length}
      />
    </div>
  );
}

export default App;
