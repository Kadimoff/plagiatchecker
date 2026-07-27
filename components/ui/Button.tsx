"use client";

import Link from "next/link";
import { forwardRef, useRef } from "react";

type Variant = "primary" | "outline" | "ghost";

const variants: Record<Variant, string> = {
  primary:
    "bg-gradient-to-br from-accent-dark to-accent text-bg font-semibold shadow-glow hover:from-accent hover:to-accent-light hover:-translate-y-0.5",
  outline:
    "border border-borderh text-fg2 hover:border-accent hover:text-accent hover:bg-accent/5",
  ghost: "text-muted hover:text-fg hover:bg-bg3"
};

const base =
  "relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl px-5 py-2.5 text-sm font-display transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-60";

type CommonProps = {
  variant?: Variant;
  className?: string;
  children: React.ReactNode;
};

type ButtonAsButton = CommonProps & {
  href?: undefined;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;

type ButtonAsLink = CommonProps & {
  href: string;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "children">;

export type ButtonProps = ButtonAsButton | ButtonAsLink;

function useRipple() {
  const hostRef = useRef<HTMLElement | null>(null);
  const spawn = (clientX: number, clientY: number) => {
    const host = hostRef.current;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const span = document.createElement("span");
    span.className = "pointer-events-none absolute rounded-full bg-white/30 animate-ripple";
    span.style.width = `${size}px`;
    span.style.height = `${size}px`;
    span.style.left = `${clientX - rect.left - size / 2}px`;
    span.style.top = `${clientY - rect.top - size / 2}px`;
    host.appendChild(span);
    window.setTimeout(() => span.remove(), 600);
  };
  return { hostRef, spawn };
}

export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(
  function Button(props, _ref) {
    const { hostRef, spawn } = useRipple();
    const onPointerDown = (e: React.PointerEvent) => spawn(e.clientX, e.clientY);

    if ("href" in props && props.href !== undefined) {
      const { href, variant = "primary", className = "", children, ...rest } = props;
      return (
        <Link
          ref={hostRef as React.Ref<HTMLAnchorElement>}
          href={href}
          className={`${base} ${variants[variant]} ${className}`}
          onPointerDown={onPointerDown}
          {...rest}
        >
          {children}
        </Link>
      );
    }

    const { variant = "primary", className = "", children, ...rest } =
      props as ButtonAsButton;
    return (
      <button
        ref={hostRef as React.Ref<HTMLButtonElement>}
        className={`${base} ${variants[variant]} ${className}`}
        onPointerDown={onPointerDown}
        {...rest}
      >
        {children}
      </button>
    );
  }
);
