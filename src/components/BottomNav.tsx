import { CheckSquare, MessageSquare, Radar, Search, Sparkles } from 'lucide-react';
import { TabId } from '../types/jee';

interface BottomNavProps {
  activeTab: TabId;
  overdueCount: number;
  onSelectTab: (tab: TabId) => void;
}

export function BottomNav({ activeTab, overdueCount, onSelectTab }: BottomNavProps) {
  const tabs: Array<{
    id: TabId;
    label: string;
    icon: typeof Sparkles;
    badge?: number;
  }> = [
    { id: 'autopilot', label: 'Autopilot', icon: Sparkles },
    { id: 'lookup', label: 'Lookup', icon: Search },
    { id: 'revision', label: 'Revision', icon: Radar, badge: overdueCount },
    { id: 'syllabus', label: 'Syllabus', icon: CheckSquare },
    { id: 'doubts', label: 'Doubts', icon: MessageSquare },
  ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface-lowest/95 backdrop-blur-xl border-t border-outline-variant/50 shadow-[0_-4px_20px_rgba(11,28,48,0.08)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.4)]"
    >
      <div className="max-w-lg mx-auto grid grid-cols-5 h-16 px-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 relative transition-colors active:scale-95 ${
                isActive
                  ? 'text-primary font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <div
                className={`relative flex items-center justify-center w-11 h-7 rounded-xl transition-colors ${
                  isActive ? 'bg-primary-fixed text-on-primary-fixed-variant' : ''
                }`}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={isActive ? 2.4 : 1.9} />
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="absolute -top-1 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-error text-on-error text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] leading-none whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
