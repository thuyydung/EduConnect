export function BackButton({
  onClick,
  disabled = false,
  label = 'Quay lại',
}: {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  if (disabled) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DCE9E7] bg-[#F8FAFC] text-[#334155] transition hover:border-[#267B75]/40 hover:bg-[#E7F2F0] hover:text-[#267B75] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#267B75]"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>
  );
}
