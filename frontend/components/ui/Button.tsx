"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold tracking-[0.01em] cursor-pointer select-none transition-all duration-200 ease-out motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-[2px] disabled:opacity-50 disabled:pointer-events-none disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-parchment focus-visible:ring-terracotta",
  {
    variants: {
      variant: {
        primary:
          "bg-terracotta text-ivory hover:bg-terracotta-dark shadow-[0_3px_0_#B84420,0_8px_18px_-8px_rgba(217,91,50,0.45)] active:shadow-[0_1px_0_#B84420] focus-visible:ring-terracotta",
        secondary:
          "bg-ivory text-indigo border-[1.5px] border-indigo/80 hover:bg-sand-wash/70 hover:border-indigo shadow-[0_2px_0_rgba(28,31,74,0.16)] active:shadow-[0_0px_0_rgba(28,31,74,0.16)] focus-visible:ring-terracotta",
        accept:
          "bg-peacock text-ivory hover:bg-peacock-dark shadow-[0_3px_0_#156B61,0_8px_18px_-8px_rgba(30,140,127,0.45)] active:shadow-[0_1px_0_#156B61] focus-visible:ring-peacock",
        ghost:
          "bg-transparent text-terracotta hover:bg-terracotta-soft/70 hover:text-terracotta-dark focus-visible:ring-terracotta",
      },
      size: {
        default: "min-h-[48px] px-5 text-[15px]",
        sm: "min-h-[40px] px-3.5 text-sm",
        lg: "min-h-[54px] px-6 text-base",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
