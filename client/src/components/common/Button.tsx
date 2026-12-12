import { Loader2 } from "lucide-react";
import { type ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ai" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-[#6366F1] text-white hover:bg-[#4F46E5] shadow-sm shadow-indigo-500/20 focus-visible:ring-[#6366F1]",
  secondary:
    "bg-white text-[#111827] border border-[#E2E8F0] hover:bg-slate-50 hover:border-slate-300 shadow-xs focus-visible:ring-slate-400",
  ai: "bg-[#7C3AED] text-white hover:bg-[#6D28D9] shadow-sm shadow-violet-500/25 focus-visible:ring-[#7C3AED]",
  ghost:
    "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-[#111827] focus-visible:ring-slate-400",
  danger:
    "bg-rose-600 text-white hover:bg-rose-500 shadow-xs focus-visible:ring-rose-500",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "px-3 py-1.5 text-xs rounded-lg gap-1.5",
  md: "px-4 py-2 text-sm rounded-xl gap-2",
  lg: "px-5 py-2.5 text-sm rounded-xl gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}
