import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "default" | "small";
};

export function Button({
  className,
  variant = "primary",
  size = "default",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition duration-200 disabled:pointer-events-none disabled:opacity-60",
        size === "default" ? "min-h-12 px-5 text-sm" : "min-h-10 px-4 text-sm",
        variant === "primary" && "bg-emerald-950 text-white hover:bg-emerald-900",
        variant === "secondary" && "border border-slate-200 bg-white text-slate-800 hover:border-emerald-900/30 hover:bg-emerald-50",
        variant === "ghost" && "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
        className,
      )}
      {...props}
    />
  );
}
