import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold select-none [-webkit-tap-highlight-color:transparent] will-change-transform transition-[transform,background-color,border-color,color,box-shadow,filter] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:duration-[35ms] active:translate-y-[1.5px] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63EC] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#1D63EC] text-white hover:bg-[#1552CC] shadow-[inset_0_-2px_0_0_rgba(0,0,0,0.2)] hover:brightness-105 active:shadow-none",
        navy:
          "bg-[#0A2558] text-white hover:bg-[#081d46] shadow-[inset_0_-2px_0_0_rgba(0,0,0,0.25)] hover:brightness-105 active:shadow-none",
        destructive:
          "bg-red-600 text-white hover:bg-red-700 shadow-[inset_0_-2px_0_0_rgba(0,0,0,0.2)] hover:brightness-105 active:shadow-none",
        outline:
          "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-[inset_0_-1.5px_0_0_rgba(0,0,0,0.08)] active:shadow-none",
        secondary:
          "bg-slate-100 text-slate-800 hover:bg-slate-200 shadow-[inset_0_-1.5px_0_0_rgba(0,0,0,0.08)] active:shadow-none",
        ghost: "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
        whatsapp:
          "bg-[#16A34A] text-white hover:bg-[#15803D] shadow-[inset_0_-2px_0_0_rgba(0,0,0,0.2)] hover:brightness-105 active:shadow-none",
        link: "text-[#1D63EC] underline-offset-4 hover:underline active:translate-y-0 active:scale-100",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-lg px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
