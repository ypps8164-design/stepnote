const GOOGLE_NEWS_JAPAN_RSS =
  'https://news.google.com/rss/search?q=%E6%97%A5%E6%9C%AC%E6%97%85%E9%81%8A+OR+%E6%97%A5%E6%9C%AC%E8%87%AA%E7%94%B1%E8%A1%8C+OR+%E6%97%A5%E6%9C%AC%E9%80%80%E7%A8%85+OR+%E6%9D%B1%E4%BA%AC+%E4%BA%AC%E9%83%BD+%E6%97%85%E9%81%8A+when:21d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant';

const EXCHANGE_RATE_URL = 'https://open.er-api.com/v6/latest/JPY';

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

function extractTag(xmlBlock, tagName) {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = xmlBlock.match(regex);
  return match ? decodeXmlEntities(match[1]) : '';
}

function parseRssItems(xmlText, maxItems = 6) {
  const itemBlocks = xmlText.match(/<item>[\s\S]*?<\/item>/gi) || [];
  const results = [];
  const seenTitles = new Set();

  for (const block of itemBlocks) {
    if (results.length >= maxItems) break;
    const rawTitle = extractTag(block, 'title');
    const link = extractTag(block, 'link');
    const pubDateRaw = extractTag(block, 'pubDate');
    let source = extractTag(block, 'source');

    if (!rawTitle || !link) continue;

    let cleanTitle = rawTitle;
    const dashIdx = rawTitle.lastIndexOf(' - ');
    if (dashIdx > 8) {
      if (!source) {
        source = rawTitle.slice(dashIdx + 3).trim();
      }
      cleanTitle = rawTitle.slice(0, dashIdx).trim();
    }

    const dedupeKey = cleanTitle.slice(0, 18);
    if (seenTitles.has(dedupeKey)) continue;
    seenTitles.add(dedupeKey);

    let publishedAt = '';
    const parsedTime = Date.parse(pubDateRaw);
    if (!Number.isNaN(parsedTime)) {
      publishedAt = new Date(parsedTime).toISOString();
    }

    results.push({
      id: `live_${results.length + 1}_${Math.abs(parsedTime || results.length)}`,
      title: cleanTitle,
      source: source || '日本旅遊快訊',
      url: link,
      publishedAt,
    });
  }

  return results;
}

async function fetchJmaRawJson(jmaCode) {
  if (!/^[0-9]{6}$/.test(String(jmaCode || ''))) return null;
  const url = `https://www.jma.go.jp/bosai/forecast/data/forecast/${jmaCode}.json`;
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  return r.json();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');

  const reqUrl = new URL(req?.url || '/api/japan-travel-feed', 'http://localhost');
  const mode = reqUrl.searchParams.get('mode') || 'full';
  const rawCode = reqUrl.searchParams.get('jmaCode') || '130000';
  const jmaCode = /^[0-9]{6}$/.test(rawCode) ? rawCode : '130000';

  // 快速切換自訂城市時僅抓取該地區 JMA 週間預報
  if (mode === 'weather') {
    try {
      const jmaRaw = await fetchJmaRawJson(jmaCode);
      return res.status(200).json({
        updatedAt: new Date().toISOString(),
        jmaCode,
        jmaRaw,
      });
    } catch {
      return res.status(200).json({
        updatedAt: new Date().toISOString(),
        jmaCode,
        jmaRaw: null,
      });
    }
  }

  const [newsSettled, rateSettled, jmaSettled] = await Promise.allSettled([
    fetch(GOOGLE_NEWS_JAPAN_RSS, {
      headers: {
        'User-Agent': 'StepNoteTravelJournal/1.0 (+https://stepnote-sable.vercel.app)',
        'Accept-Language': 'zh-TW,zh;q=0.9',
      },
      signal: AbortSignal.timeout(6500),
    }).then((r) => (r.ok ? r.text() : '')),
    fetch(EXCHANGE_RATE_URL, {
      signal: AbortSignal.timeout(5000),
    }).then((r) => (r.ok ? r.json() : null)),
    fetchJmaRawJson(jmaCode),
  ]);

  const news =
    newsSettled.status === 'fulfilled' && newsSettled.value
      ? parseRssItems(newsSettled.value, 6)
      : [];

  let jpyToTwd = null;
  if (
    rateSettled.status === 'fulfilled' &&
    rateSettled.value &&
    rateSettled.value.rates &&
    typeof rateSettled.value.rates.TWD === 'number'
  ) {
    jpyToTwd = Number(rateSettled.value.rates.TWD.toFixed(4));
  }

  const jmaRaw = jmaSettled.status === 'fulfilled' ? jmaSettled.value : null;

  return res.status(200).json({
    updatedAt: new Date().toISOString(),
    jpyToTwd,
    jmaCode,
    jmaRaw,
    news,
  });
}
