const COUNTRY_FEED_CONFIG = {
  jp: {
    newsUrl: 'https://news.google.com/rss/search?q=%E6%97%A5%E6%9C%AC%E6%97%85%E9%81%8A+OR+%E6%97%A5%E6%9C%AC%E8%87%AA%E7%94%B1%E8%A1%8C+OR+%E6%97%A5%E6%9C%AC%E9%80%80%E7%A8%85+OR+%E6%9D%B1%E4%BA%AC+%E4%BA%AC%E9%83%BD+%E6%97%85%E9%81%8A+when:21d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant',
    currency: 'JPY',
    fallbackSource: '日本旅遊快訊',
  },
  kr: {
    newsUrl: 'https://news.google.com/rss/search?q=%E9%9F%93%E5%9C%8B%E6%97%85%E9%81%8A+OR+%E9%9F%93%E5%9C%8B%E8%87%AA%E7%94%B1%E8%A1%8C+OR+%E9%A6%96%E7%88%BE+%E6%97%85%E9%81%8A+OR+%E9%87%9C%E5%B1%B1+%E6%97%85%E9%81%8A+OR+%E9%9F%93%E5%9C%8B%E5%85%A5%E5%A2%83+when:21d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant',
    currency: 'KRW',
    fallbackSource: '韓國旅遊快訊',
  },
  th: {
    newsUrl: 'https://news.google.com/rss/search?q=%E6%B3%B0%E5%9C%8B%E6%97%85%E9%81%8A+OR+%E6%B3%B0%E5%9C%8B%E8%87%AA%E7%94%B1%E8%A1%8C+OR+%E6%9B%BC%E8%B0%B7+%E6%97%85%E9%81%8A+OR+%E6%B8%85%E9%82%81+%E6%97%85%E9%81%8A+OR+%E6%B3%B0%E5%9C%8B%E5%85%A5%E5%A2%83+when:21d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant',
    currency: 'THB',
    fallbackSource: '泰國旅遊快訊',
  },
  vn: {
    newsUrl: 'https://news.google.com/rss/search?q=%E8%B6%8A%E5%8D%97%E6%97%85%E9%81%8A+OR+%E8%B6%8A%E5%8D%97%E8%87%AA%E7%94%B1%E8%A1%8C+OR+%E5%B3%B4%E6%B8%AF+%E6%97%85%E9%81%8A+OR+%E8%83%A1%E5%BF%97%E6%98%8E%E5%B8%82+%E6%97%85%E9%81%8A+OR+%E8%B6%8A%E5%8D%97%E7%B0%BD%E8%AD%89+when:21d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant',
    currency: 'VND',
    fallbackSource: '越南旅遊快訊',
  },
  us: {
    newsUrl: 'https://news.google.com/rss/search?q=%E7%BE%8E%E5%9C%8B%E6%97%85%E9%81%8A+OR+%E7%BE%8E%E5%9C%8B%E8%87%AA%E7%94%B1%E8%A1%8C+OR+%E7%B4%90%E7%B4%84+%E6%97%85%E9%81%8A+OR+%E6%B4%9B%E6%9D%89%E7%A3%AF+%E6%97%85%E9%81%8A+OR+ESTA+when:21d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant',
    currency: 'USD',
    fallbackSource: '美國旅遊快訊',
  },
  cn: {
    newsUrl: 'https://news.google.com/rss/search?q=%E4%B8%AD%E5%9C%8B%E6%97%85%E9%81%8A+OR+%E5%A4%A7%E9%99%B8%E8%87%AA%E7%94%B1%E8%A1%8C+OR+%E4%B8%8A%E6%B5%B7+%E6%97%85%E9%81%8A+OR+%E5%8F%B0%E8%83%9E%E8%AD%89+%E6%97%85%E9%81%8A+OR+%E5%A4%A7%E9%99%B8+%E5%85%A5%E5%A2%83+when:21d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant',
    currency: 'CNY',
    fallbackSource: '中國旅遊快訊',
  },
};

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

function parseRssItems(xmlText, maxItems = 6, fallbackSource = '旅遊快訊') {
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
      source: source || fallbackSource,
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

  const reqUrl = new URL(req?.url || '/api/travel-feed', 'http://localhost');
  const mode = reqUrl.searchParams.get('mode') || 'full';
  const rawCountry = (reqUrl.searchParams.get('country') || 'jp').toLowerCase();
  const country = Object.prototype.hasOwnProperty.call(COUNTRY_FEED_CONFIG, rawCountry) ? rawCountry : 'jp';
  const config = COUNTRY_FEED_CONFIG[country];
  const rawCode = reqUrl.searchParams.get('jmaCode') || '130000';
  const jmaCode = /^[0-9]{6}$/.test(rawCode) ? rawCode : '130000';

  // 快速切換自訂城市時僅抓取該地區 JMA 週間預報（僅日本）
  if (mode === 'weather') {
    let jmaRaw = null;
    try {
      jmaRaw = await fetchJmaRawJson(jmaCode);
    } catch {
      jmaRaw = null;
    }
    return res.status(200).json({ updatedAt: new Date().toISOString(), jmaCode, jmaRaw });
  }

  const [newsSettled, rateSettled, jmaSettled] = await Promise.allSettled([
    fetch(config.newsUrl, {
      headers: {
        'User-Agent': 'StepNoteTravelJournal/1.0 (+https://stepnote-sable.vercel.app)',
        'Accept-Language': 'zh-TW,zh;q=0.9',
      },
      signal: AbortSignal.timeout(6500),
    }).then((r) => (r.ok ? r.text() : '')),
    fetch(`https://open.er-api.com/v6/latest/${config.currency}`, {
      signal: AbortSignal.timeout(5000),
    }).then((r) => (r.ok ? r.json() : null)),
    country === 'jp' ? fetchJmaRawJson(jmaCode) : Promise.resolve(null),
  ]);

  const news =
    newsSettled.status === 'fulfilled' && newsSettled.value
      ? parseRssItems(newsSettled.value, 6, config.fallbackSource)
      : [];

  let rateToTwd = null;
  if (
    rateSettled.status === 'fulfilled' &&
    rateSettled.value &&
    rateSettled.value.rates &&
    typeof rateSettled.value.rates.TWD === 'number'
  ) {
    rateToTwd = Number(rateSettled.value.rates.TWD.toPrecision(6));
  }

  const jmaRaw = jmaSettled.status === 'fulfilled' ? jmaSettled.value : null;

  return res.status(200).json({
    updatedAt: new Date().toISOString(),
    country,
    currency: config.currency,
    rateToTwd,
    jpyToTwd: country === 'jp' ? rateToTwd : null,
    jmaCode,
    jmaRaw,
    news,
  });
}
