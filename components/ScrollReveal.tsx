"use client";

import { ReactNode, useEffect, useRef, useState } from "react";

type Delay = "d1" | "d2" | "d3" | "d4";
type TagName = "div" | "section" | "span" | "p" | "li" | "article";

export function ScrollReveal({
  children,
  className = "",
  delay,
  as: Tag = "div"
}: {
  children: ReactNode;
  className?: string;
  delay?: Delay;
  as?: TagName;
}) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setVisible(true);
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            obs.disconnect();
            break;
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={`rv ${delay ? `rv-${delay}` : ""} ${visible ? "v" : ""} ${className}`}
    >
      {children}
    </Tag>
  );
}
