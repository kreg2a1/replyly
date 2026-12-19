import { MessageSquareText, SlidersHorizontal, Users } from 'lucide-react';
import type { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onChange: (tab: TabId) => void;
  contactsCount: number;
}

const TABS: {
  id: TabId;
  label: string;
  Icon: typeof MessageSquareText;
}[] = [
  { id: 'analyze', label: 'Разбор', Icon: MessageSquareText },
  { id: 'contacts', label: 'Контакты', Icon: Users },
  { id: 'style', label: 'Стиль', Icon: SlidersHorizontal },
];

export function BottomNav({ activeTab, onChange, contactsCount }: BottomNavProps) {
  return (
    <nav
      aria-label="Основная навигация"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#262A34] bg-[#0E0F12]/92 backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto grid max-w-md grid-cols-3">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors active:scale-95 ${
                isActive ? 'text-[#E5487B]' : 'text-[#8B92A5] hover:text-[#D1D5DB]'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                {id === 'contacts' && contactsCount > 0 && (
                  <span className="absolute -right-2.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#262A34] px-1 text-[9px] font-semibold text-[#D1D5DB]">
                    {contactsCount}
                  </span>
                )}
              </div>
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
