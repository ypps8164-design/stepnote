import type { Step } from '../types/stepnote';
import { parseTimeToMinutes } from './time';

export type MapsParseResult =
  | { kind: 'empty' }
  | { kind: 'short'; mapUrl: string }
  | { kind: 'parsed'; title: string; mapUrl: string }
  | { kind: 'url_only'; mapUrl: string }
  | { kind: 'invalid' };

const SHORT_MAP_HOSTS = [
  'maps.app.goo.gl',
  'goo.gl',
  'g.co',
  'bit.ly',
  'tinyurl.com',
];

const COORD_ONLY_REGEX = /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/;

function decodePlaceText(raw: string): string {
  try {
    const plusRestored = raw.replace(/\+/g, ' ');
    return decodeURIComponent(plusRestored).trim();
  } catch {
    return raw.replace(/\+/g, ' ').trim();
  }
}

/**
 * 解析使用者貼上的 Google Maps 網址：
 * - 完整網址（含 /place/店名/、/search/店名 或 ?q=店名 / ?query=店名）：自動抽出店名與導航網址
 * - 短網址（如 maps.app.goo.gl/... 或 goo.gl/maps/...）：保留導航網址並回傳 kind: 'short'
 */
export function parseGoogleMapsUrlInput(rawInput: string): MapsParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) return { kind: 'empty' };

  // 若使用者從 Google Maps App「分享」貼上「店名\nhttps://maps.app.goo.gl/...」也能智慧提取
  const urlMatch = trimmed.match(/https?:\/\/[^\s]+/i);
  if (!urlMatch) {
    return { kind: 'invalid' };
  }

  const extractedUrl = urlMatch[0];
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(extractedUrl);
  } catch {
    return { kind: 'invalid' };
  }

  const host = parsedUrl.hostname.toLowerCase();

  // 1. 檢查是否為短網址
  const isShortHost = SHORT_MAP_HOSTS.some(
    (h) => host === h || host.endsWith(`.${h}`)
  );
  if (isShortHost) {
    return {
      kind: 'short',
      mapUrl: extractedUrl,
    };
  }

  // 2. 檢查是否為標準 Google Maps 完整網址
  const isGoogleMaps =
    host.includes('google.') &&
    (parsedUrl.pathname.includes('/maps') ||
      host.startsWith('maps.google.') ||
      parsedUrl.searchParams.has('q') ||
      parsedUrl.searchParams.has('query'));

  if (!isGoogleMaps) {
    return {
      kind: 'url_only',
      mapUrl: extractedUrl,
    };
  }

  // 2a. 解析 /maps/place/{店名}/... 或 /place/{店名}/...
  const placeMatch = parsedUrl.pathname.match(/\/place\/([^/]+)/i);
  if (placeMatch && placeMatch[1]) {
    const candidate = decodePlaceText(placeMatch[1]);
    if (candidate && !candidate.startsWith('@') && !COORD_ONLY_REGEX.test(candidate)) {
      return {
        kind: 'parsed',
        title: candidate,
        mapUrl: extractedUrl,
      };
    }
  }

  // 2b. 解析 /maps/search/{查詢詞}/...
  const searchMatch = parsedUrl.pathname.match(/\/maps\/search\/([^/]+)/i);
  if (searchMatch && searchMatch[1]) {
    const candidate = decodePlaceText(searchMatch[1]);
    if (
      candidate &&
      candidate.toLowerCase() !== 'api=1' &&
      !candidate.startsWith('@') &&
      !COORD_ONLY_REGEX.test(candidate)
    ) {
      return {
        kind: 'parsed',
        title: candidate,
        mapUrl: extractedUrl,
      };
    }
  }

  // 2c. 解析 Query 參數 (?q=店名, ?query=店名, ?destination=店名, ?daddr=店名)
  const queryKeys = ['q', 'query', 'destination', 'daddr'];
  for (const key of queryKeys) {
    const val = parsedUrl.searchParams.get(key);
    if (val) {
      const candidate = val.trim();
      if (candidate && !COORD_ONLY_REGEX.test(candidate)) {
        return {
          kind: 'parsed',
          title: candidate,
          mapUrl: extractedUrl,
        };
      }
    }
  }

  return {
    kind: 'url_only',
    mapUrl: extractedUrl,
  };
}

function extractCoordinateFromText(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (COORD_ONLY_REGEX.test(trimmed)) {
    return trimmed.replace(/\s+/g, '');
  }
  // 精確圖釘座標 !3d{lat}!4d{lng}
  const pinMatch = trimmed.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (pinMatch) {
    return `${pinMatch[1]},${pinMatch[2]}`;
  }
  // 網址路徑座標 /@{lat},{lng}
  const atMatch = trimmed.match(/\/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) {
    return `${atMatch[1]},${atMatch[2]}`;
  }
  return null;
}

/**
 * 依當日時間順序抓取所有「必去（must）」行程，組合 Google Maps 多點路線導航網址
 */
export function buildDailyGoogleMapsDirUrl(
  steps: Step[]
): { ok: true; url: string; count: number } | { ok: false; count: number } {
  const mustSteps = steps
    .map((step, idx) => ({ step, idx }))
    .filter(({ step }) => step.status === 'must')
    .sort((a, b) => {
      const diff = parseTimeToMinutes(a.step.startTime) - parseTimeToMinutes(b.step.startTime);
      return diff !== 0 ? diff : a.idx - b.idx;
    })
    .map(({ step }) => step);

  const waypoints: string[] = [];

  for (const step of mustSteps) {
    const cleanTitle = step.title.trim();
    const coord = extractCoordinateFromText(step.mapUrl || '');

    if (cleanTitle) {
      waypoints.push(cleanTitle);
    } else if (coord) {
      waypoints.push(coord);
    } else if (step.mapUrl && !/^https?:\/\//i.test(step.mapUrl.trim())) {
      const addr = step.mapUrl.trim();
      if (addr) waypoints.push(addr);
    }
  }

  if (waypoints.length < 2) {
    return { ok: false, count: waypoints.length };
  }

  const encodedPath = waypoints.map((wp) => encodeURIComponent(wp)).join('/');
  return {
    ok: true,
    count: waypoints.length,
    url: `https://www.google.com/maps/dir/${encodedPath}`,
  };
}
