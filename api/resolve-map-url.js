const ALLOWED_SHORT_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl', 'g.co']);

function isAllowedGoogleHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (ALLOWED_SHORT_HOSTS.has(host)) return true;
  return /^(?:www\.|maps\.)?google\.(?:com|co\.jp|com\.tw|co\.kr|co\.th|com\.vn|com\.hk)$/i.test(
    host
  );
}

const COORD_ONLY_REGEX = /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/;

function decodePlaceText(raw) {
  try {
    const plusRestored = String(raw || '').replace(/\+/g, ' ');
    return decodeURIComponent(plusRestored).trim();
  } catch {
    return String(raw || '').replace(/\+/g, ' ').trim();
  }
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .trim();
}

function cleanCandidateTitle(candidate) {
  const text = String(candidate || '').trim();
  if (!text || text.startsWith('@') || COORD_ONLY_REGEX.test(text)) return '';
  // 處理 "35.6585,139.7454 (東京鐵塔)" 格式
  const coordLabelMatch = text.match(/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*\(([^)]+)\)$/);
  if (coordLabelMatch && coordLabelMatch[1]) {
    return coordLabelMatch[1].trim();
  }
  return text;
}

function extractTitleFromGoogleMapsUrl(urlStr) {
  let parsed;
  try {
    parsed = new URL(urlStr);
  } catch {
    return '';
  }

  const placeMatch = parsed.pathname.match(/\/place\/([^/]+)/i);
  if (placeMatch && placeMatch[1]) {
    const title = cleanCandidateTitle(decodePlaceText(placeMatch[1]));
    if (title) return title;
  }

  const searchMatch = parsed.pathname.match(/\/maps\/search\/([^/]+)/i);
  if (searchMatch && searchMatch[1]) {
    const decoded = decodePlaceText(searchMatch[1]);
    if (decoded.toLowerCase() !== 'api=1') {
      const title = cleanCandidateTitle(decoded);
      if (title) return title;
    }
  }

  for (const key of ['q', 'query', 'destination', 'daddr']) {
    const val = parsed.searchParams.get(key);
    if (val) {
      const title = cleanCandidateTitle(val);
      if (title) return title;
    }
  }

  return '';
}

function extractTitleFromOgHtml(html) {
  if (!html) return '';
  const ogMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
  const rawOg = ogMatch?.[1] ? decodeHtmlEntities(ogMatch[1]) : '';
  if (rawOg) {
    const primary = rawOg
      .split(/\s*[·｜|]\s*/)[0]
      .replace(/\s*-\s*Google\s*(?:地圖|Maps).*$/i, '')
      .trim();
    if (
      primary &&
      !/^Google\s*(?:地圖|Maps|マップ)?$/i.test(primary) &&
      !COORD_ONLY_REGEX.test(primary)
    ) {
      return primary;
    }
  }
  return '';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');

  const reqUrl = new URL(req?.url || '/api/resolve-map-url', 'http://localhost');
  const inputUrl = (reqUrl.searchParams.get('url') || '').trim();

  let currentUrl;
  try {
    currentUrl = new URL(inputUrl);
  } catch {
    return res.status(400).json({ ok: false, error: 'invalid_url' });
  }

  if (currentUrl.protocol !== 'https:' || !isAllowedGoogleHost(currentUrl.hostname)) {
    return res.status(400).json({ ok: false, error: 'unsupported_host' });
  }

  let resolvedUrl = currentUrl.toString();
  let title = extractTitleFromGoogleMapsUrl(resolvedUrl);

  try {
    // 1. 追蹤最多 4 層 301/302 轉址（以精簡 UA 讓 maps.app.goo.gl 直接回傳 302 Location）
    if (!title) {
      for (let hop = 0; hop < 4; hop += 1) {
        const resp = await fetch(resolvedUrl, {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent': 'curl/8.5.0',
            'Accept-Language': 'zh-TW,zh;q=0.9,ja;q=0.8,en;q=0.7',
          },
          signal: AbortSignal.timeout(4500),
        });

        const locationHeader = resp.headers.get('location');
        if (!locationHeader) break;

        const nextUrl = new URL(locationHeader, resolvedUrl);
        if (nextUrl.protocol !== 'https:' || !isAllowedGoogleHost(nextUrl.hostname)) {
          break;
        }

        resolvedUrl = nextUrl.toString();
        title = extractTitleFromGoogleMapsUrl(resolvedUrl);
        if (title) break;
      }
    }

    // 2. 若展開後為 ?cid= 或 ?ftid= 等無路徑店名格式，讀取 Google Maps 公開 Open Graph 標題
    if (!title) {
      const parsedFinal = new URL(resolvedUrl);
      if (isAllowedGoogleHost(parsedFinal.hostname) && !ALLOWED_SHORT_HOSTS.has(parsedFinal.hostname.toLowerCase())) {
        if (!parsedFinal.searchParams.has('hl')) {
          parsedFinal.searchParams.set('hl', 'zh-TW');
        }
        const ogResp = await fetch(parsedFinal.toString(), {
          method: 'GET',
          headers: {
            'User-Agent': 'facebookexternalhit/1.1',
            'Accept-Language': 'zh-TW,zh;q=0.9,ja;q=0.8,en;q=0.7',
          },
          signal: AbortSignal.timeout(4500),
        });
        if (ogResp.ok) {
          const html = await ogResp.text();
          title = extractTitleFromOgHtml(html);
        }
      }
    }
  } catch {
    // 逾時或連線異常時安全退回目前已解析到的網址
  }

  return res.status(200).json({
    ok: Boolean(title),
    title: title || null,
    resolvedUrl,
  });
}
