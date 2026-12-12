export function BrandLogo({
  darkText = true,
  size = "md",
}: {
  darkText?: boolean;
  size?: "sm" | "md";
}) {
  const iconSize = size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const textSize = size === "sm" ? "text-sm" : "text-base";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`inline-flex ${iconSize} items-center justify-center rounded-xl bg-[#172554] text-white shadow-sm ring-1 ring-indigo-400/30`}
      >
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="8" height="8" rx="2.2" fill="#6366F1" />
          <rect x="13" y="3" width="8" height="8" rx="2.2" fill="#22D3EE" fillOpacity="0.85" />
          <rect x="3" y="13" width="8" height="8" rx="2.2" fill="#60A5FA" fillOpacity="0.8" />
          <path
            d="M17 12.5L18.2 15.8L21.5 17L18.2 18.2L17 21.5L15.8 18.2L12.5 17L15.8 15.8L17 12.5Z"
            fill="#A78BFA"
          />
        </svg>
      </span>
      <span
        className={`${textSize} font-semibold tracking-tight ${
          darkText ? "text-[#111827]" : "text-white"
        }`}
      >
        TeamMind
      </span>
    </span>
  );
}
