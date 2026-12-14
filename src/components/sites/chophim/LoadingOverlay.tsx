"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { withBasePath } from "@/lib/base-path";
import { useLiveReady } from "@/lib/live-data";
import {
  HOME_LOADER_ATTR,
  HOME_LOADER_MIN_MS,
  LIVE_READY_MAX_MS,
  SHOW_LOADING_EVENT,
} from "@/lib/overlay";

// Clone đúng overlay của chophim: giữ tới khi trang + dữ liệu sống sẵn sàng
// rồi mới mờ dần 300ms và gỡ hẳn.
const LOGO = withBasePath("/brand/nhotphim-logo.png");
const BACKGROUND = withBasePath("/sites/chophim/13533e9315d23bb7.jpg");

export function LoadingOverlay() {
  // Dữ liệu sống (Supabase) đã sẵn sàng: chỉ khi đó mới gỡ overlay, nếu không
  // người dùng sẽ thấy bản tĩnh lúc build (số tập/ảnh/tên phim cũ) rồi mới
  // "nhảy" sang dữ liệu thật.
  const liveReady = useLiveReady();
  const [visible, setVisible] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);
  const [run, setRun] = useState(0);
  const [pageLoaded, setPageLoaded] = useState(
    () => typeof document !== "undefined" && document.readyState === "complete"
  );
  // Bấm logo về trang chủ: head script gắn cờ này, giữ overlay đủ lâu cho ảnh hero.
  const [homeMode] = useState(
    () => typeof document !== "undefined" && document.documentElement.hasAttribute(HOME_LOADER_ATTR)
  );

  // Tab nằm lâu rồi quay lại: dữ liệu sống refresh, phát lại đúng overlay này.
  useEffect(() => {
    const onWake = () => setRun((v) => v + 1);
    window.addEventListener(SHOW_LOADING_EVENT, onWake);
    return () => window.removeEventListener(SHOW_LOADING_EVENT, onWake);
  }, []);

  // Chờ window.load để ảnh banner/logo kịp vẽ (trang có thể load xong trước khi
  // React hydrate nên phải kiểm tra cả readyState hiện tại).
  useEffect(() => {
    if (pageLoaded) return;
    if (typeof document !== "undefined" && document.readyState === "complete") {
      setPageLoaded(true);
      return;
    }
    const onLoad = () => setPageLoaded(true);
    window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, [pageLoaded]);

  useEffect(() => {
    setVisible(true);
    setFadingOut(false);
  }, [run]);

  useEffect(() => {
    if (!visible) return;
    const firstHome = homeMode && run === 0;
    const min = firstHome ? HOME_LOADER_MIN_MS : 400;
    let finished = false;
    let fadeTimer = 0;
    let hideTimer = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      // Không gỡ sớm hơn mốc tối thiểu (trang thường load xong trước khi hydrate).
      const wait = Math.max(0, min - performance.now());
      fadeTimer = window.setTimeout(() => setFadingOut(true), wait);
      hideTimer = window.setTimeout(() => setVisible(false), wait + 300);
      try {
        document.documentElement.removeAttribute(HOME_LOADER_ATTR);
      } catch {
        /* DOM đã bị gỡ */
      }
    };
    if (pageLoaded && liveReady) finish();
    // Mạng quá chậm/không phản hồi: đừng giữ overlay mãi.
    const guard = window.setTimeout(finish, LIVE_READY_MAX_MS);
    return () => {
      window.clearTimeout(guard);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [visible, pageLoaded, liveReady, homeMode, run]);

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
