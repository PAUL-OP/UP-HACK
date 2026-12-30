"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-xl font-semibold transition-all duration-100 motion-safe:active:translate-y-px disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-terracotta",
  {
    variants: {
      variant: {
        primary:
          "bg-terracotta text-white hover:bg-terracotta-dark active:shadow-md focus-visible:ring-terracotta",
        secondary:
          "bg-ivory text-indigo border border-indigo hover:bg-ivory focus-visible:ring-terracotta",
        accept:
          "bg-peacock text-white hover:bg-[#158C71] active:shadow-md focus-visible:ring-peacock",
        ghost:
          "bg-transparent text-terracotta hover:bg-sand-wash focus-visible:ring-terracotta",
      },
      size: {
        default: "h-[48px] px-4",
        sm: "h-[40px] px-3 text-sm",
        lg: "h-[56px] px-6 text-lg",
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