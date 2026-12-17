interface EduConnectLogoProps {
  subtitle?: string;
  compact?: boolean;
}

export function EduConnectLogo({ subtitle, compact = false }: EduConnectLogoProps) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8E3DA] bg-white shadow-2xs">
        <svg
          width="26"
          height="26"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          {/* Language speech bubble above the book */}
          <path
            d="M11 5.5C11 4.119 12.119 3 13.5 3H24.5C25.881 3 27 4.119 27 5.5V11.5C27 12.881 25.881 14 24.5 14H17.5L14 16.8V14H13.5C12.119 14 11 12.881 11 11.5V5.5Z"
            fill="#FFE59A"
            stroke="#111111"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Sound / speaking lines inside bubble */}
          <path d="M15.5 8.5h7" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M15.5 11h4.5" stroke="#036F65" strokeWidth="1.8" strokeLinecap="round" />
          {/* Open book (education) */}
          <path
            d="M4.5 16.5C4.5 15.672 5.172 15 6 15H13.5C14.881 15 16 16.119 16 17.5V27.5C16 26.672 14.881 26 13.5 26H6C5.172 26 4.5 25.328 4.5 24.5V16.5Z"
            fill="#A9D3FF"
            stroke="#111111"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M27.5 16.5C27.5 15.672 26.828 15 26 15H18.5C17.119 15 16 16.119 16 17.5V27.5C16 26.672 17.119 26 18.5 26H26C26.828 26 27.5 25.328 27.5 24.5V16.5Z"
            fill="#B7E1D1"
            stroke="#111111"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Book lines */}
          <path d="M7.5 19.5h5M7.5 22.5h4" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M19.5 19.5h5M20.5 22.5h4" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="logo text-[20px] font-extrabold leading-tight tracking-tight text-[#111111]">
            educonnect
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
