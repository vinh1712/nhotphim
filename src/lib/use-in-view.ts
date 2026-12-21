"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * true khi phần tử đang nằm trong viewport.
 * Phần tử bị ẩn bằng CSS (vd Hero desktop `hidden md:block` trên điện thoại,
 * MobileHero `md:hidden` trên desktop) có intersectionRatio = 0 -> false, nên
 * ảnh của bản không hiển thị sẽ không bị tải.
 */
export function useInView(ref: RefObject<Element | null>, rootMargin = "0px"): boolean {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        setInView(!!entry && entry.isIntersecting);
      },
      { rootMargin, threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);

  return inView;
}
