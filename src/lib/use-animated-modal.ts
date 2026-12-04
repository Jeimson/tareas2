"use client";

import { useEffect, useState } from "react";

export function useAnimatedOpen(isOpen: boolean, durationMs = 200) {
  const [mounted, setMounted] = useState(isOpen);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      let frame2 = 0;
      const frame1 = window.requestAnimationFrame(() => {
        frame2 = window.requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(frame1);
        window.cancelAnimationFrame(frame2);
      };
    }

    setVisible(false);
    const timer = window.setTimeout(() => {
      setMounted(false);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [isOpen, durationMs]);

  return { mounted, visible };
}

export function useAnimatedValue<T>(value: T | null, durationMs = 200) {
  const [rendered, setRendered] = useState<T | null>(value);
  const { mounted, visible } = useAnimatedOpen(Boolean(value), durationMs);

  useEffect(() => {
    if (value) {
      setRendered(value);
    } else if (!mounted) {
      setRendered(null);
    }
  }, [value, mounted]);

  return {
    mounted: mounted && Boolean(rendered),
    visible,
    value: rendered,
  };
}
