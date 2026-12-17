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
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8E2D9] bg-[#F3EFE9] text-[#111111] transition hover:border-[#111111] hover:bg-[#FFE59A] hover:text-[#111111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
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
