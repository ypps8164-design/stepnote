export type JapanRegionGroup =
  | '關東'
  | '關西'
  | '北海道・東北'
  | '中部・北陸'
  | '九州・沖繩'
  | '中國・四國';

export interface JapanDestination {
  id: string;
  name: string;
  subLabel: string;
  region: JapanRegionGroup;
  jmaCode: string;
  keywords: string[];
}

export type WeatherIconKind = 'sun' | 'cloud-sun' | 'cloud' | 'rain' | 'snow' | 'storm';

export interface DailyForecastItem {
  date: string; // "YYYY-MM-DD"
  shortDate: string; // "MM/DD"
  weekdayLabel: string; // "今日" | "週日" ...
  condition: string; // 繁中天氣描述
  icon: WeatherIconKind;
  pop: number | null; // 降雨/降雪機率 %
  tempMin: number | null;
  tempMax: number | null;
}

export const JAPAN_REGION_GROUPS: Array<'全部' | JapanRegionGroup> = [
  '全部',
  '關東',
  '關西',
  '北海道・東北',
  '中部・北陸',
  '九州・沖繩',
  '中國・四國',
];

/**
 * 涵蓋日本全國 47 都道府縣 ＋ 北海道／沖繩離島共 52 個日本氣象廳 (JMA) 官方預報區，
 * 並附帶台灣旅人常用景點關鍵字（如河口湖、富士山、由布院、箱根、迪士尼、合掌村等）。
 */
export const JAPAN_DESTINATIONS: JapanDestination[] = [
  // 關東
  {
    id: 'tokyo',
    name: '東京',
    subLabel: '東京都・新宿／淺草／銀座',
    region: '關東',
    jmaCode: '130000',
    keywords: ['東京', '新宿', '澀谷', '淺草', '上野', '銀座', '晴空塔', '羽田', 'tokyo'],
  },
  {
    id: 'kanagawa',
    name: '橫濱・箱根・鎌倉',
    subLabel: '神奈川縣',
    region: '關東',
    jmaCode: '140000',
    keywords: ['橫濱', '箱根', '鎌倉', '江之島', '神奈川', 'hakone', 'kamakura', 'yokohama'],
  },
  {
    id: 'chiba',
    name: '成田・舞濱迪士尼',
    subLabel: '千葉縣',
    region: '關東',
    jmaCode: '120000',
    keywords: ['千葉', '成田', '迪士尼', '舞濱', 'disney', 'narita'],
  },
  {
    id: 'tochigi',
    name: '日光・鬼怒川',
    subLabel: '栃木縣',
    region: '關東',
    jmaCode: '090000',
    keywords: ['日光', '鬼怒川', '宇都宮', '栃木', 'nikko'],
  },
  {
    id: 'gunma',
    name: '草津溫泉・前橋',
    subLabel: '群馬縣',
    region: '關東',
    jmaCode: '100000',
    keywords: ['草津', '伊香保', '群馬', '前橋', '水上'],
  },
  {
    id: 'saitama',
    name: '川越・埼玉',
    subLabel: '埼玉縣',
    region: '關東',
    jmaCode: '110000',
    keywords: ['川越', '埼玉', '大宮', '秩父'],
  },
  {
    id: 'ibaraki',
    name: '水戶・日立海濱',
    subLabel: '茨城縣',
    region: '關東',
    jmaCode: '080000',
    keywords: ['茨城', '水戶', '國營常陸海濱公園', '粉蝶花'],
  },

  // 關西
  {
    id: 'kyoto',
    name: '京都',
    subLabel: '京都府・嵐山／祇園／宇治',
    region: '關西',
    jmaCode: '260000',
    keywords: ['京都', '嵐山', '清水寺', '祇園', '宇治', '天橋立', 'kyoto'],
  },
  {
    id: 'osaka',
    name: '大阪',
    subLabel: '大阪府・難波／梅田／USJ',
    region: '關西',
    jmaCode: '270000',
    keywords: ['大阪', '難波', '心齋橋', '梅田', '環球影城', 'usj', '關西機場', 'osaka'],
  },
  {
    id: 'nara',
    name: '奈良',
    subLabel: '奈良縣・奈良公園',
    region: '關西',
    jmaCode: '290000',
    keywords: ['奈良', '東大寺', '春日大社', 'nara'],
  },
  {
    id: 'hyogo',
    name: '神戶・有馬・姬路',
    subLabel: '兵庫縣',
    region: '關西',
    jmaCode: '280000',
    keywords: ['神戶', '有馬溫泉', '姬路城', '兵庫', '淡路島', '城崎溫泉', 'kobe'],
  },
  {
    id: 'wakayama',
    name: '和歌山・白濱・高野山',
    subLabel: '和歌山縣',
    region: '關西',
    jmaCode: '300000',
    keywords: ['和歌山', '白濱', '高野山', '熊野古道', '那智'],
  },
  {
    id: 'shiga',
    name: '琵琶湖・大津',
    subLabel: '滋賀縣',
    region: '關西',
    jmaCode: '250000',
    keywords: ['滋賀', '琵琶湖', '大津', '彥根', '近江八幡'],
  },

  // 北海道・東北
  {
    id: 'sapporo',
    name: '札幌・小樽',
    subLabel: '北海道道央・新千歲',
    region: '北海道・東北',
    jmaCode: '016000',
    keywords: ['札幌', '小樽', '北海道', '新千歲', '定山溪', '登別', '洞爺湖', 'sapporo', 'otaru'],
  },
  {
    id: 'hakodate',
    name: '函館',
    subLabel: '北海道道南',
    region: '北海道・東北',
    jmaCode: '017000',
    keywords: ['函館', '五稜郭', '道南', 'hakodate'],
  },
  {
    id: 'asahikawa',
    name: '富良野・美瑛・旭川',
    subLabel: '北海道道北',
    region: '北海道・東北',
    jmaCode: '012000',
    keywords: ['富良野', '美瑛', '旭川', '層雲峽', 'furano', 'biei'],
  },
  {
    id: 'kushiro',
    name: '釧路・阿寒湖・帶廣',
    subLabel: '北海道道東',
    region: '北海道・東北',
    jmaCode: '013000',
    keywords: ['釧路', '阿寒', '帶廣', '道東', '知床'],
  },
  {
    id: 'sendai',
    name: '仙台・松島',
    subLabel: '宮城縣',
    region: '北海道・東北',
    jmaCode: '040000',
    keywords: ['仙台', '松島', '宮城', '藏王狐狸村', 'sendai'],
  },
  {
    id: 'yamagata',
    name: '銀山溫泉・藏王',
    subLabel: '山形縣',
    region: '北海道・東北',
    jmaCode: '060000',
    keywords: ['山形', '銀山溫泉', '藏王樹冰', '山寺'],
  },
  {
    id: 'aomori',
    name: '青森・奧入瀨・弘前',
    subLabel: '青森縣',
    region: '北海道・東北',
    jmaCode: '020000',
    keywords: ['青森', '奧入瀨', '十和田', '弘前', '八戶', 'aomori'],
  },
  {
    id: 'iwate',
    name: '盛岡・平泉',
    subLabel: '岩手縣',
    region: '北海道・東北',
    jmaCode: '030000',
    keywords: ['岩手', '盛岡', '平泉', '花卷'],
  },
  {
    id: 'akita',
    name: '角館・田澤湖',
    subLabel: '秋田縣',
    region: '北海道・東北',
    jmaCode: '050000',
    keywords: ['秋田', '角館', '田澤湖', '乳頭溫泉'],
  },
  {
    id: 'fukushima',
    name: '會津若松・大內宿',
    subLabel: '福島縣',
    region: '北海道・東北',
    jmaCode: '070000',
    keywords: ['福島', '會津若松', '大內宿', '五色沼', '只見線'],
  },

  // 中部・北陸
  {
    id: 'yamanashi',
    name: '河口湖・富士山',
    subLabel: '山梨縣',
    region: '中部・北陸',
    jmaCode: '190000',
    keywords: ['河口湖', '富士山', '山中湖', '忍野八海', '甲府', '山梨', 'fuji', 'kawaguchiko'],
  },
  {
    id: 'nagano',
    name: '輕井澤・松本・上高地',
    subLabel: '長野縣',
    region: '中部・北陸',
    jmaCode: '200000',
    keywords: ['輕井澤', '長野', '松本', '上高地', '白馬', '野澤溫泉', 'karuizawa', 'nagano'],
  },
  {
    id: 'aichi',
    name: '名古屋',
    subLabel: '愛知縣・吉卜力公園',
    region: '中部・北陸',
    jmaCode: '230000',
    keywords: ['名古屋', '愛知', '吉卜力', '犬山城', 'nagoya'],
  },
  {
    id: 'gifu',
    name: '高山・白川鄉合掌村',
    subLabel: '岐阜縣',
    region: '中部・北陸',
    jmaCode: '210000',
    keywords: ['高山', '白川鄉', '合掌村', '下呂溫泉', '岐阜', '飛驒', 'takayama', 'shirakawago'],
  },
  {
    id: 'ishikawa',
    name: '金澤',
    subLabel: '石川縣・兼六園',
    region: '中部・北陸',
    jmaCode: '170000',
    keywords: ['金澤', '兼六園', '石川', '加賀溫泉', '能登', 'kanazawa'],
  },
  {
    id: 'toyama',
    name: '立山黑部・富山',
    subLabel: '富山縣・黑部峽谷',
    region: '中部・北陸',
    jmaCode: '160000',
    keywords: ['立山黑部', '富山', '宇奈月', '五箇山'],
  },
  {
    id: 'shizuoka',
    name: '熱海・伊豆・靜岡',
    subLabel: '靜岡縣',
    region: '中部・北陸',
    jmaCode: '220000',
    keywords: ['熱海', '伊豆', '修善寺', '靜岡', '濱松', 'atami', 'izu'],
  },
  {
    id: 'niigata',
    name: '越後湯澤・新潟',
    subLabel: '新潟縣',
    region: '中部・北陸',
    jmaCode: '150000',
    keywords: ['新潟', '越後湯澤', '苗場', '佐渡島', '滑雪'],
  },
  {
    id: 'fukui',
    name: '福井・東尋坊',
    subLabel: '福井縣',
    region: '中部・北陸',
    jmaCode: '180000',
    keywords: ['福井', '東尋坊', '恐龍博物館', '永平寺'],
  },
  {
    id: 'mie',
    name: '伊勢神宮・鳥羽',
    subLabel: '三重縣',
    region: '中部・北陸',
    jmaCode: '240000',
    keywords: ['三重', '伊勢', '鳥羽', '鈴鹿', '名花之里'],
  },

  // 九州・沖繩
  {
    id: 'fukuoka',
    name: '福岡・博多',
    subLabel: '福岡縣・太宰府／門司港',
    region: '九州・沖繩',
    jmaCode: '400000',
    keywords: ['福岡', '博多', '天神', '太宰府', '門司港', '小倉', '柳川', 'fukuoka', 'hakata'],
  },
  {
    id: 'oita',
    name: '由布院・別府',
    subLabel: '大分縣',
    region: '九州・沖繩',
    jmaCode: '440000',
    keywords: ['由布院', '湯布院', '別府', '大分', 'yufuin', 'beppu'],
  },
  {
    id: 'kumamoto',
    name: '熊本・阿蘇・黑川溫泉',
    subLabel: '熊本縣',
    region: '九州・沖繩',
    jmaCode: '430000',
    keywords: ['熊本', '阿蘇', '黑川溫泉', '天草', 'kumamoto', 'aso'],
  },
  {
    id: 'nagasaki',
    name: '長崎・豪斯登堡',
    subLabel: '長崎縣',
    region: '九州・沖繩',
    jmaCode: '420000',
    keywords: ['長崎', '豪斯登堡', '佐世保', '稻佐山', 'nagasaki'],
  },
  {
    id: 'kagoshima',
    name: '鹿兒島・櫻島・指宿',
    subLabel: '鹿兒島縣',
    region: '九州・沖繩',
    jmaCode: '460100',
    keywords: ['鹿兒島', '櫻島', '指宿', '霧島', '屋久島', 'kagoshima'],
  },
  {
    id: 'saga',
    name: '佐賀・嬉野武雄溫泉',
    subLabel: '佐賀縣',
    region: '九州・沖繩',
    jmaCode: '410000',
    keywords: ['佐賀', '嬉野', '武雄', '有田'],
  },
  {
    id: 'miyazaki',
    name: '宮崎・高千穗',
    subLabel: '宮崎縣',
    region: '九州・沖繩',
    jmaCode: '450000',
    keywords: ['宮崎', '高千穗', '日南', '青島'],
  },
  {
    id: 'okinawa',
    name: '沖繩那霸',
    subLabel: '沖繩本島・美國村／美麗海',
    region: '九州・沖繩',
    jmaCode: '471000',
    keywords: ['沖繩', '那霸', '國際通', '美國村', '美麗海水族館', '恩納', '名護', 'okinawa', 'naha'],
  },
  {
    id: 'ishigaki',
    name: '石垣島',
    subLabel: '沖繩八重山群島',
    region: '九州・沖繩',
    jmaCode: '474000',
    keywords: ['石垣島', '竹富島', '西表島', 'ishigaki'],
  },
  {
    id: 'miyako',
    name: '宮古島',
    subLabel: '沖繩宮古群島',
    region: '九州・沖繩',
    jmaCode: '473000',
    keywords: ['宮古島', '伊良部島', 'miyakojima'],
  },

  // 中國・四國
  {
    id: 'hiroshima',
    name: '廣島・宮島・尾道',
    subLabel: '廣島縣',
    region: '中國・四國',
    jmaCode: '340000',
    keywords: ['廣島', '宮島', '嚴島神社', '尾道', 'hiroshima'],
  },
  {
    id: 'okayama',
    name: '岡山・倉敷',
    subLabel: '岡山縣',
    region: '中國・四國',
    jmaCode: '330000',
    keywords: ['岡山', '倉敷', '後樂園', 'okayama'],
  },
  {
    id: 'kagawa',
    name: '高松・小豆島・直島',
    subLabel: '香川縣',
    region: '中國・四國',
    jmaCode: '370000',
    keywords: ['高松', '香川', '小豆島', '直島', '金刀比羅宮', '瀨戶內海', 'takamatsu'],
  },
  {
    id: 'ehime',
    name: '松山・道後溫泉',
    subLabel: '愛媛縣',
    region: '中國・四國',
    jmaCode: '380000',
    keywords: ['松山', '道後溫泉', '愛媛', '今治', '下灘'],
  },
  {
    id: 'tokushima',
    name: '德島・鳴門・祖谷',
    subLabel: '德島縣',
    region: '中國・四國',
    jmaCode: '360000',
    keywords: ['德島', '鳴門漩渦', '大步危', '祖谷'],
  },
  {
    id: 'kochi',
    name: '高知・四萬十川',
    subLabel: '高知縣',
    region: '中國・四國',
    jmaCode: '390000',
    keywords: ['高知', '四萬十', '桂濱'],
  },
  {
    id: 'tottori',
    name: '鳥取砂丘・米子',
    subLabel: '鳥取縣',
    region: '中國・四國',
    jmaCode: '310000',
    keywords: ['鳥取', '鳥取砂丘', '米子', '境港', '柯南'],
  },
  {
    id: 'shimane',
    name: '出雲大社・松江',
    subLabel: '島根縣',
    region: '中國・四國',
    jmaCode: '320000',
    keywords: ['島根', '出雲大社', '松江', '足立美術館'],
  },
  {
    id: 'yamaguchi',
    name: '下關・角島大橋',
    subLabel: '山口縣',
    region: '中國・四國',
    jmaCode: '350000',
    keywords: ['山口', '下關', '唐戶市場', '角島', '元乃隅'],
  },
];

export const DEFAULT_PINNED_DESTINATION_IDS = ['tokyo', 'kyoto', 'osaka', 'sapporo'];

export function getDestinationById(id: string): JapanDestination {
  return JAPAN_DESTINATIONS.find((d) => d.id === id) || JAPAN_DESTINATIONS[0];
}

export function matchDestinationFromText(text?: string): JapanDestination | null {
  if (!text) return null;
  const normalized = text.trim().toLowerCase();
  if (!normalized) return null;
  for (const dest of JAPAN_DESTINATIONS) {
    if (
      normalized.includes(dest.name.toLowerCase()) ||
      dest.keywords.some((kw) => normalized.includes(kw.toLowerCase()))
    ) {
      return dest;
    }
  }
  return null;
}

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

export function jmaCodeToWeatherInfo(
  weatherCode?: string,
  jpText?: string
): { condition: string; icon: WeatherIconKind } {
  const code = Number.parseInt(String(weatherCode || ''), 10);
  const text = String(jpText || '');

  if (text.includes('雷') || code === 306 || code === 350) {
    return { condition: '雷陣雨', icon: 'storm' };
  }

  if (!Number.isNaN(code)) {
    if (code >= 400 || [105, 115, 116, 117, 204, 205, 207, 215, 303, 304, 309, 314, 315].includes(code)) {
      if (code === 401 || code === 411) return { condition: '雪時晴', icon: 'snow' };
      if (code === 303 || code === 314 || code === 403 || code === 413) return { condition: '雨夾雪', icon: 'snow' };
      return { condition: '降雪', icon: 'snow' };
    }
    if (code >= 300) {
      if (code === 301 || code === 311) return { condition: '雨轉晴', icon: 'rain' };
      if (code === 308) return { condition: '大雨', icon: 'rain' };
      return { condition: '有雨', icon: 'rain' };
    }
    if (code >= 200) {
      if ([202, 203, 206, 212, 213, 214, 224].includes(code)) {
        return { condition: '多雲偶雨', icon: 'rain' };
      }
      if ([201, 210, 211].includes(code)) {
        return { condition: '多雲時晴', icon: 'cloud-sun' };
      }
      return { condition: '多雲', icon: 'cloud' };
    }
    if (code >= 100) {
      if ([102, 103, 104, 112, 113, 114].includes(code)) {
        return { condition: '晴偶陣雨', icon: 'rain' };
      }
      if (code === 100) {
        return { condition: '晴朗', icon: 'sun' };
      }
      return { condition: '晴時多雲', icon: 'cloud-sun' };
    }
  }

  if (text.includes('雪')) return { condition: '降雪', icon: 'snow' };
  if (text.includes('雨') && text.includes('晴')) return { condition: '晴偶雨', icon: 'rain' };
  if (text.includes('雨')) return { condition: '有雨', icon: 'rain' };
  if (text.includes('晴') && (text.includes('くもり') || text.includes('曇'))) {
    return { condition: '晴時多雲', icon: 'cloud-sun' };
  }
  if (text.includes('晴')) return { condition: '晴朗', icon: 'sun' };
  return { condition: '多雲', icon: 'cloud' };
}

export function formatDateLabels(dateStr: string, isFirst: boolean): { shortDate: string; weekdayLabel: string } {
  const [y, m, d] = dateStr.split('-').map((v) => Number.parseInt(v, 10));
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const wd = WEEKDAYS_ZH[dt.getUTCDay()] || '';
  const shortDate = `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`;
  return {
    shortDate,
    weekdayLabel: isFirst ? `(${wd}) 今日` : `(${wd})`,
  };
}

/**
 * 解析日本氣象廳 (JMA) forecast/{jmaCode}.json，合併短期 (d[0]) 與週間 (d[1]) 成為完整連續 7 日預報
 */
export function parseJmaWeeklyForecast(rawJmaData: unknown): DailyForecastItem[] {
  if (!Array.isArray(rawJmaData) || rawJmaData.length === 0) return [];

  const dayMap = new Map<
    string,
    {
      weatherCode?: string;
      jpWeather?: string;
      pops: number[];
      temps: number[];
      tempMin?: number;
      tempMax?: number;
    }
  >();

  const ensureDay = (dateKey: string) => {
    let entry = dayMap.get(dateKey);
    if (!entry) {
      entry = { pops: [], temps: [] };
      dayMap.set(dateKey, entry);
    }
    return entry;
  };

  // 1. 先讀 d[1] 週間預報（涵蓋明日至第 7 日）
  const weekly = rawJmaData[1] as
    | {
        timeSeries?: Array<{
          timeDefines?: string[];
          areas?: Array<{
            weatherCodes?: string[];
            pops?: string[];
            tempsMin?: string[];
            tempsMax?: string[];
          }>;
        }>;
      }
    | undefined;

  const wSeries0 = weekly?.timeSeries?.[0];
  const wArea0 = wSeries0?.areas?.[0];
  if (wSeries0?.timeDefines && wArea0) {
    wSeries0.timeDefines.forEach((iso, idx) => {
      const dateKey = String(iso).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
      const entry = ensureDay(dateKey);
      if (wArea0.weatherCodes?.[idx]) entry.weatherCode = wArea0.weatherCodes[idx];
      const popVal = Number.parseInt(String(wArea0.pops?.[idx] ?? ''), 10);
      if (!Number.isNaN(popVal)) entry.pops.push(popVal);
    });
  }

  const wSeries1 = weekly?.timeSeries?.[1];
  const wArea1 = wSeries1?.areas?.[0];
  if (wSeries1?.timeDefines && wArea1) {
    wSeries1.timeDefines.forEach((iso, idx) => {
      const dateKey = String(iso).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
      const entry = ensureDay(dateKey);
      const minVal = Number.parseInt(String(wArea1.tempsMin?.[idx] ?? ''), 10);
      const maxVal = Number.parseInt(String(wArea1.tempsMax?.[idx] ?? ''), 10);
      if (!Number.isNaN(minVal)) entry.tempMin = minVal;
      if (!Number.isNaN(maxVal)) entry.tempMax = maxVal;
    });
  }

  // 2. 再用 d[0] 短期詳細預報補齊今日、明日與後日的天氣描述、降雨機率與氣溫
  const shortTerm = rawJmaData[0] as
    | {
        timeSeries?: Array<{
          timeDefines?: string[];
          areas?: Array<{
            weathers?: string[];
            weatherCodes?: string[];
            pops?: string[];
            temps?: string[];
          }>;
        }>;
      }
    | undefined;

  const sSeries0 = shortTerm?.timeSeries?.[0];
  const sArea0 = sSeries0?.areas?.[0];
  if (sSeries0?.timeDefines && sArea0) {
    sSeries0.timeDefines.forEach((iso, idx) => {
      const dateKey = String(iso).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
      const entry = ensureDay(dateKey);
      if (sArea0.weatherCodes?.[idx]) entry.weatherCode = sArea0.weatherCodes[idx];
      if (sArea0.weathers?.[idx]) entry.jpWeather = sArea0.weathers[idx];
    });
  }

  const sSeries1 = shortTerm?.timeSeries?.[1];
  const sArea1 = sSeries1?.areas?.[0];
  if (sSeries1?.timeDefines && sArea1) {
    sSeries1.timeDefines.forEach((iso, idx) => {
      const dateKey = String(iso).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
      const popVal = Number.parseInt(String(sArea1.pops?.[idx] ?? ''), 10);
      if (!Number.isNaN(popVal)) ensureDay(dateKey).pops.push(popVal);
    });
  }

  const sSeries2 = shortTerm?.timeSeries?.[2];
  const sArea2 = sSeries2?.areas?.[0];
  if (sSeries2?.timeDefines && sArea2) {
    sSeries2.timeDefines.forEach((iso, idx) => {
      const dateKey = String(iso).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
      const tVal = Number.parseInt(String(sArea2.temps?.[idx] ?? ''), 10);
      if (!Number.isNaN(tVal)) ensureDay(dateKey).temps.push(tVal);
    });
  }

  const sortedDates = Array.from(dayMap.keys()).sort().slice(0, 7);

  return sortedDates.map((dateKey, idx) => {
    const entry = dayMap.get(dateKey)!;
    const { condition, icon } = jmaCodeToWeatherInfo(entry.weatherCode, entry.jpWeather);
    const { shortDate, weekdayLabel } = formatDateLabels(dateKey, idx === 0);

    const pop = entry.pops.length > 0 ? Math.max(...entry.pops) : null;

    let tempMin = entry.tempMin ?? null;
    let tempMax = entry.tempMax ?? null;
    if (entry.temps.length > 0) {
      const minFromShort = Math.min(...entry.temps);
      const maxFromShort = Math.max(...entry.temps);
      if (tempMax === null) tempMax = maxFromShort;
      // 若當日短期預報包含清晨低溫與日間高溫（兩者不同），補上低溫
      if (tempMin === null && entry.temps.length >= 2 && minFromShort !== maxFromShort) {
        tempMin = minFromShort;
      }
    }

    return {
      date: dateKey,
      shortDate,
      weekdayLabel,
      condition,
      icon,
      pop,
      tempMin,
      tempMax,
    };
  });
}

/**
 * 查詢任一日本地區的一週 7 日天氣預報（優先走同源 API，備援直接連日本氣象廳 JMA 公開 JSON）
 */
export async function fetchDestinationWeeklyForecast(
  jmaCode: string
): Promise<DailyForecastItem[]> {
  if (!/^[0-9]{6}$/.test(jmaCode)) return [];

  try {
    const apiRes = await fetch(`/api/japan-travel-feed?mode=weather&jmaCode=${jmaCode}`, {
      headers: { Accept: 'application/json' },
    });
    const ct = apiRes.headers.get('content-type') || '';
    if (apiRes.ok && ct.includes('application/json')) {
      const body = (await apiRes.json()) as { jmaRaw?: unknown };
      if (body.jmaRaw) {
        const parsed = parseJmaWeeklyForecast(body.jmaRaw);
        if (parsed.length > 0) return parsed;
      }
    }
  } catch {
    // fall back to direct JMA JSON endpoint
  }

  const directRes = await fetch(
    `https://www.jma.go.jp/bosai/forecast/data/forecast/${jmaCode}.json`
  );
  if (!directRes.ok) return [];
  const raw = await directRes.json();
  return parseJmaWeeklyForecast(raw);
}
