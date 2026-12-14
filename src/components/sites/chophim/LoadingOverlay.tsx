"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { withBasePath } from "@/lib/base-path";
import {
  HOME_LOADER_ATTR,
  HOME_LOADER_MAX_MS,
  HOME_LOADER_MIN_MS,
  SHOW_LOADING_EVENT,
} from "@/lib/overlay";

// Clone đúng overlay của chophim: hiện 500ms → mờ dần 300ms → gỡ hẳn ở 1000ms.
// Chỉ thay logo/tagline; không dựng thêm màn hình load mới.
const LOGO = withBasePath("/brand/nhotphim-logo.png");
const BACKGROUND = withBasePath("/sites/chophim/13533e9315d23bb7.jpg");

export function LoadingOverlay() {
  const [visible, setVisible] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);
  const [run, setRun] = useState(0);
  // Bấm logo về trang chủ: head script gắn cờ này, giữ overlay tới khi ảnh hero load xong.
  const [homeMode] = useState(
    () => typeof document !== "undefined" && document.documentElement.hasAttribute(HOME_LOADER_ATTR)
  );

  // Tab nằm lâu rồi quay lại: dữ liệu sống refresh, phát lại đúng overlay này.
  useEffect(() => {
    const onWake = () => setRun((v) => v + 1);
    window.addEventListener(SHOW_LOADING_EVENT, onWake);
    return () => window.removeEventListener(SHOW_LOADING_EVENT, onWake);
  }, []);

  useEffect(() => {
    setVisible(true);
    setFadingOut(false);
    let fadeTimer = 0;
    let hideTimer = 0;
    let onLoaded: (() => void) | null = null;

    if (homeMode && run === 0) {
      // Bấm link về trang chủ: chờ window.load để ảnh hero (backdrop/logo) kịp vẽ,
      // nhưng phải hiện đủ lâu (HOME_LOADER_MIN_MS) vì trang thường load xong TRƯỚC
      // khi React hydrate — không có mốc tối thiểu thì overlay biến mất ngay lập tức.
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(hideTimer); // bỏ mốc timeout tối đa
        document.documentElement.removeAttribute(HOME_LOADER_ATTR);
        const wait = Math.max(0, HOME_LOADER_MIN_MS - performance.now());
        fadeTimer = window.setTimeout(() => setFadingOut(true), wait);
        hideTimer = window.setTimeout(() => setVisible(false), wait + 300);
      };
      if (document.readyState === "complete") finish();
      else {
        onLoaded = finish;
        window.addEventListener("load", onLoaded, { once: true });
      }
      hideTimer = window.setTimeout(finish, HOME_LOADER_MAX_MS);
    } else {
      fadeTimer = window.setTimeout(() => setFadingOut(true), 500);
      hideTimer = window.setTimeout(() => setVisible(false), 1000);
    }

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
      if (onLoaded) window.removeEventListener("load", onLoaded);
    };
  }, [run, homeMode]);

  if (!visible) return null;

  return (
    <div
      className={`nhot-loading-overlay fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden transition-opacity duration-300 ease-in-out ${
        fadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="absolute inset-0 bg-bg-primary overflow-hidden">
        <div className="hidden md:block w-full h-full">
          <Image
            src={BACKGROUND}
            alt="Home Background"
            fill
            sizes="100vw"
            priority
            className="object-cover object-left-top origin-top-left scale-110"
          />
        </div>
      </div>
      <div className="relative z-10 flex flex-col items-center animate-[gentlePulse_2s_ease-in-out_infinite]">
        <div className="relative w-80 h-40 md:w-[520px] md:h-[200px] mb-2">
          <Image src={LOGO} alt="Nhót Phim" fill sizes="100vw" priority className="object-contain" />
        </div>
        <p className="hidden md:block text-white/30 font-medium text-[clamp(1rem,2.2vw,1.5rem)] text-center max-w-2xl md:max-w-3xl leading-relaxed drop-shadow-md px-6">
          <span className="block">Trang xem phim online chất lượng cao miễn phí</span>
          <span className="block">Vietsub, thuyết minh, lồng tiếng full HD</span>
        </p>
      </div>
    </div>
  );
}
