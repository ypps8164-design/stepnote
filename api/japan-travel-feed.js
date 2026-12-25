const GOOGLE_NEWS_JAPAN_RSS =
  'https://news.google.com/rss/search?q=%E6%97%A5%E6%9C%AC%E6%97%85%E9%81%8A+OR+%E6%97%A5%E6%9C%AC%E8%87%AA%E7%94%B1%E8%A1%8C+OR+%E6%97%A5%E6%9C%AC%E9%80%80%E7%A8%85+OR+%E6%9D%B1%E4%BA%AC+%E4%BA%AC%E9%83%BD+%E6%97%85%E9%81%8A+when:21d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant';

const EXCHANGE_RATE_URL = 'https://open.er-api.com/v6/latest/JPY';

// 日本氣象廳 (JMA) 官方公開預報區域代碼
const JMA_CITIES = [
  { id: 'tokyo', name: '東京', jmaCode: '130000' },
  { id: 'kyoto', name: '京都', jmaCode: '260000' },
  { id: 'osaka', name: '大阪', jmaCode: '270000' },
  { id: 'sapporo', name: '札幌', jmaCode: '016000' },
];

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

function jmaWeatherToZhTw(jpText) {
  const s = String(jpText || '');
  if (s.includes('雪')) return '降雪';
  if (s.includes('雷')) return '雷雨';
  if (s.includes('雨') && s.includes('晴')) return '晴偶雨';
  if (s.includes('雨')) return '有雨';
  if (s.includes('晴') && (s.includes('くもり') || s.includes('曇'))) return '晴多雲';
  if (s.includes('晴')) return '晴朗';
  if (s.includes('くもり') || s.includes('曇')) return '多雲';
  return '多雲';
}

async function fetchJmaCityWeather(city) {
  const url = `https://www.jma.go.jp/bosai/forecast/data/forecast/${city.jmaCode}.json`;
  const r = await fetch(url, { signal: AbortSignal.timeout(4500) });
  if (!r.ok) return null;
  const data = await r.json();
  const jpWeather = data?.[0]?.timeSeries?.[0]?.areas?.[0]?.weathers?.[0] || '';
  const shortTemps = (data?.[0]?.timeSeries?.[2]?.areas?.[0]?.temps || [])
    .map((v) => Number.parseInt(v, 10))
    .filter((n) => !Number.isNaN(n));
  const weekMax = (data?.[1]?.timeSeries?.[1]?.areas?.[0]?.tempsMax || [])
    .map((v) => Number.parseInt(v, 10))
    .filter((n) => !Number.isNaN(n));
  const tempC = shortTemps[shortTemps.length - 1] ?? weekMax[0] ?? null;
  if (tempC === null) return null;

  return {
    id: city.id,
    name: city.name,
    tempC,
    condition: jmaWeatherToZhTw(jpWeather),
  };
}

export default async function handler(_req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');

  const [newsSettled, rateSettled, ...weatherSettledList] = await Promise.allSettled([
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
    ...JMA_CITIES.map((city) => fetchJmaCityWeather(city)),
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

  const weather = weatherSettledList
    .map((s) => (s.status === 'fulfilled' ? s.value : null))
    .filter(Boolean);

  return res.status(200).json({
    updatedAt: new Date().toISOString(),
    jpyToTwd,
    weather,
    news,
  });
}
