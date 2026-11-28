interface EduConnectLogoProps {
  subtitle?: string;
  compact?: boolean;
}

export function EduConnectLogo({ subtitle, compact = false }: EduConnectLogoProps) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B58A6] text-white shadow-sm">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 4 3 8.5 12 13l9-4.5L12 4Z" />
          <path d="M6 10.5v5c0 1.8 2.7 3.5 6 3.5s6-1.7 6-3.5v-5" />
          <path d="M21 9v5" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="text-[19px] font-bold leading-tight tracking-tight text-[#0F2742]">
            Edu<span className="text-[#0B58A6]">Connect</span>
          </div>
          {subtitle && (
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
