// Nhận diện/cắt quảng cáo KK từ playlist M3U8 theo đúng dấu hiệu của chophim.wtf:
// cặp #EXT-X-DISCONTINUITY bao quanh khối có #EXT-X-KEY:METHOD=NONE và segment /vN/...

export type AdRange = { start: number; end: number };

const DISC = "#EXT-X-DISCONTINUITY";
const NONE_KEY = /^#EXT-X-KEY:(?:[^,]*,)*METHOD=NONE(?:,|$)/i;
const V_SEGMENT = /^\/v\d+\//i;
const EXTINF = /^#EXTINF:([\d.]+)/i;

const isSegment = (line: string) => {
  const t = line.trim();
  return !!t && !t.startsWith("#");
};

function adBlocks(lines: string[]): Array<{ start: number; end: number }> {
  const blocks: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== DISC) continue;
    let end = -1;
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j].trim() === DISC) {
        end = j;
        break;
      }
    }
    if (end < 0) continue;
    let hasNoneKey = false;
    let hasVSegment = false;
    for (let k = i + 1; k < end; k++) {
      const t = lines[k].trim();
      if (NONE_KEY.test(t)) hasNoneKey = true;
      else if (isSegment(t) && V_SEGMENT.test(t)) hasVSegment = true;
    }
    if (hasNoneKey && hasVSegment) blocks.push({ start: i, end });
  }
  return blocks;
}

/** Trả về playlist đã bỏ hẳn dòng quảng cáo, hoặc null nếu không có QC. */
export function stripKkAds(text: string): string | null {
  if (!text.includes("#EXTINF") || !text.includes(DISC)) return null;
  const lines = text.split(/\r?\n/);
  const blocks = adBlocks(lines);
  if (!blocks.length) return null;
  const remove = new Set<number>();
  for (const b of blocks) for (let i = b.start; i < b.end; i++) remove.add(i);
  return lines.filter((_, i) => !remove.has(i)).join("\n");
}

/** Chọn variant chất lượng cao nhất trong master playlist. */
function pickVariant(text: string, base: string): string | null {
  const lines = text.split(/\r?\n/);
  let best: { bw: number; url: string } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith("#EXT-X-STREAM-INF")) continue;
    const bw = Number((line.match(/BANDWIDTH=(\d+)/i) || [])[1] || 0);
    for (let j = i + 1; j < lines.length; j++) {
      const t = lines[j].trim();
      if (!t) continue;
      if (t.startsWith("#")) break;
      try {
        const url = new URL(t, base).toString();
        if (!best || bw > best.bw) best = { bw, url };
      } catch {
        /* dòng lạ thì bỏ qua */
      }
      break;
    }
  }
  return best ? best.url : null;
}

const URI_ATTR = /URI="([^"]*)"/gi;

/** Đổi mọi URI tương đối trong playlist thành tuyệt đối — bắt buộc khi phát
 *  playlist từ data: URL vì không còn gốc để resolve tương đối. */
function absolutizeLines(lines: string[], base: string): string[] {
  return lines.map((line) => {
    const t = line.trim();
    if (!t) return line;
    try {
      if (!t.startsWith("#")) return new URL(t, base).toString();
      if (!/^#EXT-X-(KEY|MAP|MEDIA|I-FRAME-STREAM-INF|SESSION-KEY|PART|PRELOAD-HINT)/i.test(t)) {
        return line;
      }
      return line.replace(URI_ATTR, (whole, uri: string) => {
        try {
          return `URI="${new URL(uri, base).toString()}"`;
        } catch {
          return whole;
        }
      });
    } catch {
      return line;
    }
  });
}

export type NativePlaylist = { text: string | null; ranges: AdRange[] };

/**
 * Dựng playlist đã cắt hẳn QC để phát bằng native HLS (Safari/iOS không có
 * MediaSource nên không dùng được hls.js). Trả về cả khoảng QC của playlist
 * gốc để còn phương án tua dự phòng.
 */
export async function loadNativePlaylist(url: string, signal?: AbortSignal): Promise<NativePlaylist> {
  try {
    const res = await fetch(url, { cache: "no-store", signal });
    if (!res.ok) return { text: null, ranges: [] };
    const master = await res.text();
    const masterHasSeparateAudio = /#EXT-X-MEDIA:/i.test(master);
    let text = master;
    let base = url;
    if (!/#EXTINF/i.test(text)) {
      const variant = pickVariant(text, url);
      if (!variant) return { text: null, ranges: [] };
      const vres = await fetch(variant, { cache: "no-store", signal });
      if (!vres.ok) return { text: null, ranges: [] };
      text = await vres.text();
      base = variant;
    }
    const ranges = detectKkAdRanges(text);
    // Audio track tách rời chỉ được khai báo ở master, cắt variant ra khỏi
    // master là mất tiếng — để nguyên cho chế độ tua dự phòng.
    if (masterHasSeparateAudio) return { text: null, ranges };
    const cleaned = stripKkAds(text);
    if (!cleaned || !ranges.length) return { text: null, ranges };
    return { text: absolutizeLines(cleaned.split(/\r?\n/), base).join("\n"), ranges };
  } catch {
    return { text: null, ranges: [] };
  }
}

/**
 * Tính khoảng thời gian quảng cáo tính từ đầu video (dùng cho Safari/native HLS).
 */
export function detectKkAdRanges(text: string): AdRange[] {
  if (!text.includes("#EXTINF") || !text.includes(DISC)) return [];
  const lines = text.split(/\r?\n/);
  const blocks = adBlocks(lines);
  if (!blocks.length) return [];

  const marked = new Set<number>();
  for (const b of blocks) for (let i = b.start; i <= b.end; i++) marked.add(i);

  const found: AdRange[] = [];
  let time = 0;
  let duration = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const match = line.match(EXTINF);
    if (match) {
      duration = Number(match[1]);
      continue;
    }
    if (isSegment(line)) {
      if (marked.has(i) && duration > 0) found.push({ start: time, end: time + duration });
      time += duration;
      duration = 0;
    }
  }

  const sorted = found.filter((r) => r.end > r.start).sort((a, b) => a.start - b.start);
  const merged: AdRange[] = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end + 0.05) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  return merged;
}
