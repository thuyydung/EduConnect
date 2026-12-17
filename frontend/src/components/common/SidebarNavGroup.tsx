import { useState, type ReactNode } from 'react';

export function SidebarNavGroup({
  icon,
  label,
  active = false,
  defaultOpen = true,
  badge,
  children,
}: {
  icon: ReactNode;
  label: string;
  active?: boolean;
  defaultOpen?: boolean;
  badge?: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-semibold transition-colors ${
          active
            ? 'bg-[#FFE59A] text-[#111111]'
            : 'text-[#64748B] hover:bg-[#F3EFE9] hover:text-[#111111]'
        }`}
      >
        <span className="shrink-0">{icon}</span>
        <span className="truncate max-lg:hidden">{label}</span>
        <span className="ml-auto flex items-center gap-1.5 max-lg:hidden">
          {badge != null && badge > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
              {badge}
            </span>
          )}
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>
      {open && (
        <div className="ml-4 mt-1 space-y-1 border-l border-[#E8E2D9] pl-3 max-lg:hidden">
          {children}
        </div>
      )}
    </div>
  );
}

export function SidebarSubItem({
  label,
  active,
  badge,
  onClick,
}: {
  label: string;
  active: boolean;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-[12.5px] font-medium transition-colors ${
        active
          ? 'bg-[#FFE59A]/75 font-semibold text-[#111111]'
          : 'text-[#64748B] hover:bg-[#F3EFE9] hover:text-[#111111]'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
          active ? 'bg-[#111111]' : 'bg-slate-300'
        }`}
      />
      <span className="truncate">{label}</span>
      {badge != null && badge > 0 && (
        <span className="ml-auto rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
          {badge}
        </span>
      )}
    </button>
  );
}
