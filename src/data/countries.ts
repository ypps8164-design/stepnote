import type { CountryId, Trip } from '../types/stepnote';

export interface LiveNewsArticle {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt?: string;
  tag?: string;
}

export interface PolicyDigestItem {
  id: string;
  badge: string;
  title: string;
  summary: string;
  reminderText: string;
  shareText: string;
  detailUrl: string;
}

export interface OfficialLinkItem {
  id: string;
  title: string;
  desc: string;
  url: string;
}

export interface GlobalCityPreset {
  id: string;
  name: string;
  subLabel: string;
  lat: number;
  lon: number;
  keywords: string[];
}

export interface CountryConfig {
  id: CountryId;
  label: string;
  enLabel: string;
  iso2: string;
  currency: string;
  rateUnit: number;
  weatherProvider: 'jma' | 'open-meteo';
  weatherSourceLabel: string;
  cities: GlobalCityPreset[];
  defaultPinnedCityIds: string[];
  policyDigest: PolicyDigestItem[];
  officialLinks: OfficialLinkItem[];
  fallbackNews: LiveNewsArticle[];
}

export const COUNTRY_IDS: CountryId[] = ['jp', 'kr', 'th', 'vn', 'us', 'cn'];

export const FEED_COUNTRY_STORAGE_KEY = 'stepnote_feed_country_v1';

export function isCountryId(value: unknown): value is CountryId {
  return typeof value === 'string' && COUNTRY_IDS.includes(value as CountryId);
}

export const COUNTRIES: Record<CountryId, CountryConfig> = {
  jp: {
    id: 'jp',
    label: '日本',
    enLabel: 'JAPAN',
    iso2: 'JP',
    currency: 'JPY',
    rateUnit: 1,
    weatherProvider: 'jma',
    weatherSourceLabel: '日本氣象廳 JMA 預報',
    cities: [],
    defaultPinnedCityIds: [],
    policyDigest: [
      {
        id: 'policy_taxfree',
        badge: '2026/11 新制實施中',
        title: '購物退稅改為「先付含稅價、機場離境退稅」',
        summary:
          '門市結帳先付含稅金額，出境時於機場確認後退還消費稅；好處是不再封死消耗品透明袋、取消單店 50 萬日圓上限，可放入託運行李（建議提早抵達機場辦理）。',
        reminderText: '回程提早抵達成田／羽田／關西機場辦理「先付後退」退稅手續',
        shareText:
          '【日本退稅新制提醒】現在去日本買免稅是「門市先付含稅價、出境在機場統一退稅」，消耗品不用封袋也不用怕超過50萬日圓，記得回程機場要多留一點時間喔！',
        detailUrl: 'https://www.japan.travel/tw/plan/japans-tax-exemption/',
      },
      {
        id: 'policy_vjw',
        badge: '入境必備',
        title: 'Visit Japan Web 整合入境與海關 QR Code',
        summary:
          '台灣護照短期觀光享 90 天免簽。出發前先於官網填妥航班與飯店地址，截圖或開啟單一 QR Code 即可自助通關（JESTA 電子授權預計 2028 年才實施，目前免申請）。',
        reminderText: '出發前完成 Visit Japan Web 入境與海關申報 QR Code',
        shareText:
          '【日本入境提醒】出發前別忘了先填好 Visit Japan Web 產生入境＋海關 QR Code：https://services.digital.go.jp/zh-cmn-hant/visit-japan-web',
        detailUrl: 'https://services.digital.go.jp/zh-cmn-hant/visit-japan-web',
      },
      {
        id: 'policy_hotel_tax',
        badge: '旅費預算',
        title: '京都、東京、大阪、北海道「住宿稅」現場收取',
        summary:
          '京都已於 2026 年調升分級住宿稅（一般商旅每晚約 ¥200～¥1,000，頂級旅宿最高 ¥10,000）；多數訂房網房價不含住宿稅，Check-in 時需於櫃檯另外支付。',
        reminderText: '準備日圓現鈔或卡片於飯店 Check-in 現場支付日本住宿稅',
        shareText:
          '【日本住宿稅提醒】京都與日本多個城市入住飯店時會在櫃檯另外收「宿泊稅」（依房價每晚約 ¥200～¥1,000 不等），記得預留一點零錢或刷卡額度！',
        detailUrl: 'https://tw.trip.com/guide/info/%E6%97%A5%E6%9C%AC%E4%BD%8F%E5%AE%BF%E7%A8%85.html',
      },
      {
        id: 'policy_transit_luggage',
        badge: '交通與搭機',
        title: '搭機行動電源隨身規範 ＆ 新幹線特大行李席',
        summary:
          '搭機行動電源嚴禁託運，航程中請勿放置於頭頂行李櫃或充電；搭乘東海道・山陽・九州新幹線若行李三邊總和逾 160 公分，須事先預訂「特大行李放置處附帶席」。',
        reminderText: '確認行動電源隨身攜帶不放頭頂櫃；大行李搭乘新幹線先預約特大行李席',
        shareText:
          '【日本交通提醒】飛日本行動電源要隨身放在看得到的地方（不能放頭頂行李櫃充電）；如果有帶 28–29 吋大行李箱搭東海道/山陽新幹線，要先訂特大行李附帶席！',
        detailUrl: 'https://global.jr-central.co.jp/zh-TW/info/oversized-baggage/',
      },
    ],
    officialLinks: [
      {
        id: 'off_vjw',
        title: 'Visit Japan Web 官方登錄（繁中）',
        desc: '日本數位廳官方入境審查、海關申報與免稅 QR Code 服務',
        url: 'https://services.digital.go.jp/zh-cmn-hant/visit-japan-web',
      },
      {
        id: 'off_jnto',
        title: 'JNTO 日本政府觀光局（台灣官網）',
        desc: '最新季節祭典、地區交通攻略、退稅指南與緊急旅遊協助',
        url: 'https://www.japan.travel/tw/tw/',
      },
      {
        id: 'off_jma',
        title: '日本氣象廳 JMA 天氣與防災速報',
        desc: '即時查詢日本全國都道府縣一週天氣、降雪與颱風地震資訊',
        url: 'https://www.jma.go.jp/bosai/',
      },
      {
        id: 'off_jorudan',
        title: '乘換案內 Jorudan 鐵道地鐵查詢',
        desc: '查詢 JR、新幹線、私鐵與地鐵轉乘時刻表、票價與月台號碼',
        url: 'https://world.jorudan.co.jp/mln/zh-tw/',
      },
    ],
    fallbackNews: [
      {
        id: 'curated_tax_2026',
        tag: '退稅新制',
        title: '日本退稅改採「先付後退」上路：門市先付含稅價、取消消耗品密封袋與 50 萬上限',
        source: 'TVBS 食尚玩家・日本新制整理',
        url: 'https://supertaste.tvbs.com.tw/pack/362310',
        publishedAt: '2026-11-05T08:00:00.000Z',
      },
      {
        id: 'curated_vjw_2026',
        tag: '入境通關',
        title: 'Visit Japan Web 最新填寫指南：入境審查與海關申報整合 QR Code 快速通關教學',
        source: '樂吃購！日本',
        url: 'https://www.letsgojp.com/archives/535150/',
        publishedAt: '2026-11-06T08:00:00.000Z',
      },
      {
        id: 'curated_kyoto_tax',
        tag: '住宿預算',
        title: '2026 日本各城市住宿稅整理：京都分級調升最高每晚 1 萬日圓、入住現場繳納須知',
        source: 'Trip.com 日本旅遊指南',
        url: 'https://tw.trip.com/guide/info/%E6%97%A5%E6%9C%AC%E4%BD%8F%E5%AE%BF%E7%A8%85.html',
        publishedAt: '2026-11-27T08:00:00.000Z',
      },
      {
        id: 'curated_jesta_battery',
        tag: '搭機與法規',
        title: '赴日搭機行動電源隨身攜帶規範，與日本線上入境審查 JESTA（預計 2028 上路）進度',
        source: 'KKday 旅遊情報',
        url: 'https://www.kkday.com/zh-tw/blog/116743/asia-japan-covid19-entry-restrictions',
        publishedAt: '2026-12-23T08:00:00.000Z',
      },
      {
        id: 'curated_vjw_notice',
        tag: '官方公告',
        title: '日本數位廳 Visit Japan Web 官方公告與退稅手續登錄說明（繁體中文）',
        source: '日本數位廳 Digital Agency',
        url: 'https://services.digital.go.jp/zh-cmn-hant/visit-japan-web',
        publishedAt: '2026-12-21T08:00:00.000Z',
      },
    ],
  },

  kr: {
    id: 'kr',
    label: '韓國',
    enLabel: 'KOREA',
    iso2: 'KR',
    currency: 'KRW',
    rateUnit: 1000,
    weatherProvider: 'open-meteo',
    weatherSourceLabel: 'Open-Meteo 氣象預報',
    defaultPinnedCityIds: ['kr_seoul', 'kr_busan', 'kr_jeju', 'kr_daegu', 'kr_gangneung'],
    cities: [
      { id: 'kr_seoul', name: '首爾', subLabel: '首爾特別市・明洞／弘大／聖水', lat: 37.5665, lon: 126.978, keywords: ['首爾', '明洞', '弘大', '聖水', '江南', 'seoul'] },
      { id: 'kr_busan', name: '釜山', subLabel: '釜山廣域市・海雲台／西面', lat: 35.1796, lon: 129.0756, keywords: ['釜山', '海雲台', '西面', '廣安里', 'busan'] },
      { id: 'kr_jeju', name: '濟州', subLabel: '濟州特別自治道', lat: 33.4996, lon: 126.5312, keywords: ['濟州', '濟州島', '西歸浦', 'jeju'] },
      { id: 'kr_daegu', name: '大邱', subLabel: '大邱廣域市', lat: 35.8714, lon: 128.6014, keywords: ['大邱', '東城路', 'daegu'] },
      { id: 'kr_gangneung', name: '江陵', subLabel: '江原道・東海沿岸', lat: 37.7519, lon: 128.8761, keywords: ['江陵', '束草', '江原道', 'gangneung'] },
      { id: 'kr_incheon', name: '仁川', subLabel: '仁川廣域市・仁川機場／松島', lat: 37.4563, lon: 126.7052, keywords: ['仁川', '松島', '月尾島', 'incheon'] },
      { id: 'kr_gyeongju', name: '慶州', subLabel: '慶尚北道・佛國寺／皇理團路', lat: 35.8562, lon: 129.2247, keywords: ['慶州', '佛國寺', '皇理團路', 'gyeongju'] },
    ],
    policyDigest: [
      {
        id: 'kr_earrival',
        badge: '入境必備',
        title: 'K-ETA 豁免延至 2027/12/31，入境前 72 小時填寫 e-Arrival Card',
        summary:
          '台灣護照享 90 天免簽並持續豁免 K-ETA；入境前 72 小時內請先上韓國官方電子入境卡網站免費填寫 e-Arrival Card，免排紙本填單。',
        reminderText: '出發前 72 小時內於官網完成韓國 e-Arrival Card 電子入境卡填報',
        shareText:
          '【韓國入境提醒】台灣人目前免辦 K-ETA（豁免至 2027/12/31），但記得在出發前 72 小時內上網填好免費的韓國電子入境卡 e-Arrival Card：https://www.e-arrivalcard.go.kr/',
        detailUrl: 'https://www.e-arrivalcard.go.kr/',
      },
      {
        id: 'kr_transit_card',
        badge: '交通支付',
        title: '準備 T-money / WOWPASS 與氣候同行卡，儲值以韓元現金為主',
        summary:
          '地鐵與公車刷 T-money 或首爾氣候同行卡最方便，但便利商店加值多半僅收韓元現金；在韓國導航建議搭配 Naver Map 或 KakaoMap 查步行與公車動線。',
        reminderText: '備妥韓元現鈔儲值 T-money／氣候同行卡，並下載 Naver Map',
        shareText:
          '【韓國交通提醒】去韓國搭地鐵公車記得備一點韓元現金幫 T-money 儲值，手機也先裝好 Naver Map 查路線比較準喔！',
        detailUrl: 'https://www.boca.gov.tw/sp-foof-countrycp-03-1-6256a-02-1.html',
      },
      {
        id: 'kr_taxfree',
        badge: '購物退稅',
        title: '隨身攜帶護照享現場即退稅（Tax Free）',
        summary:
          '在 Olive Young、百貨或免稅合作門市消費達門檻可憑實體護照現場直接扣稅，或索取退稅單於離境機場機台掃描領退，逛街時請務必帶護照正本。',
        reminderText: '逛街購物隨身攜帶護照正本以辦理韓國現場退稅',
        shareText:
          '【韓國購物提醒】去韓國逛美妝跟百貨記得隨身帶護照正本，達標可以直接現場 Tax Free 扣稅超省事！',
        detailUrl: 'https://www.boca.gov.tw/sp-foof-countrycp-03-1-6256a-02-1.html',
      },
    ],
    officialLinks: [
      {
        id: 'off_kr_earrival',
        title: '韓國電子入境卡 e-Arrival Card 官網',
        desc: '入境前 72 小時內線上免費申報，通關更快速',
        url: 'https://www.e-arrivalcard.go.kr/',
      },
      {
        id: 'off_kr_keta',
        title: 'K-ETA 韓國電子旅行許可官網',
        desc: '查詢最新免簽與 K-ETA 豁免公告及政策更新',
        url: 'https://www.k-eta.go.kr/',
      },
      {
        id: 'off_kr_kma',
        title: '韓國氣象廳 KMA 天氣預報',
        desc: '查詢韓國各地即時氣溫、降雪與細懸浮微粒預報',
        url: 'https://www.weather.go.kr/',
      },
      {
        id: 'off_kr_boca',
        title: '外交部領事事務局・韓國旅遊須知',
        desc: '最新免簽停留天數、入境規定與急難救助電話',
        url: 'https://www.boca.gov.tw/sp-foof-countrycp-03-1-6256a-02-1.html',
      },
    ],
    fallbackNews: [
      {
        id: 'kr_fb_earrival',
        tag: '入境通關',
        title: '韓國電子入境卡 e-Arrival Card 免費線上申報：入境前 72 小時內填妥免排隊',
        source: '韓國法務部官方公告',
        url: 'https://www.e-arrivalcard.go.kr/',
      },
      {
        id: 'kr_fb_keta',
        tag: '免簽資訊',
        title: '台灣旅客赴韓 90 天免簽與 K-ETA 臨時豁免延長至 2027 年底官方說明',
        source: 'K-ETA 官方網站',
        url: 'https://www.k-eta.go.kr/',
      },
      {
        id: 'kr_fb_boca',
        tag: '旅遊須知',
        title: '外交部領事事務局：韓國簽證、海關申報與旅外安全最新資訊',
        source: '外交部領事事務局',
        url: 'https://www.boca.gov.tw/sp-foof-countrycp-03-1-6256a-02-1.html',
      },
    ],
  },

  th: {
    id: 'th',
    label: '泰國',
    enLabel: 'THAILAND',
    iso2: 'TH',
    currency: 'THB',
    rateUnit: 1,
    weatherProvider: 'open-meteo',
    weatherSourceLabel: 'Open-Meteo 氣象預報',
    defaultPinnedCityIds: ['th_bangkok', 'th_chiangmai', 'th_phuket', 'th_pattaya', 'th_huahin'],
    cities: [
      { id: 'th_bangkok', name: '曼谷', subLabel: '曼谷都會區・暹羅／阿索克', lat: 13.7563, lon: 100.5018, keywords: ['曼谷', '暹羅', '恰圖恰', 'bangkok'] },
      { id: 'th_chiangmai', name: '清邁', subLabel: '泰北・古城／尼曼路', lat: 18.7883, lon: 98.9853, keywords: ['清邁', '尼曼路', 'chiang mai', 'chiangmai'] },
      { id: 'th_phuket', name: '普吉', subLabel: '安達曼海・芭東／普吉鎮', lat: 7.8804, lon: 98.3923, keywords: ['普吉', '普吉島', '芭東', 'phuket'] },
      { id: 'th_pattaya', name: '芭達雅', subLabel: '春武里府・海濱度假區', lat: 12.9236, lon: 100.8825, keywords: ['芭達雅', '春武里', 'pattaya'] },
      { id: 'th_huahin', name: '華欣', subLabel: '巴蜀府・海濱小鎮', lat: 12.5684, lon: 99.9577, keywords: ['華欣', 'hua hin', 'huahin'] },
      { id: 'th_krabi', name: '喀比', subLabel: '泰南・奧南／皮皮島', lat: 8.0863, lon: 98.9063, keywords: ['喀比', '奧南', '甲米', 'krabi'] },
      { id: 'th_samui', name: '蘇美島', subLabel: '素叻他尼府・查汶海灘', lat: 9.512, lon: 100.0136, keywords: ['蘇美島', '蘇梅島', 'samui', 'koh samui'] },
    ],
    policyDigest: [
      {
        id: 'th_tdac',
        badge: '入境必備',
        title: '抵達前 72 小時內填寫泰國數位入境卡（TDAC）',
        summary:
          '所有外籍旅客須於抵泰前 72 小時內在移民局官網免費填寫 TDAC 並存下確認信；請認明 .go.th 官方網址，切勿誤入收費代辦假網站。',
        reminderText: '出發前 72 小時內至移民局官網免費填寫泰國 TDAC 數位入境卡',
        shareText:
          '【泰國入境提醒】出發前 72 小時內要填好免費的泰國數位入境卡 TDAC，認明官方網址才不會被騙錢喔：https://tdac.immigration.go.th/',
        detailUrl: 'https://tdac.immigration.go.th/',
      },
      {
        id: 'th_visa_cash',
        badge: '2026/09 新制',
        title: '免簽停留天數調整為 30 天，備妥回程機票與等值現金',
        summary:
          '2026 年 9 月 15 日起台灣免簽入境泰國停留天數調整為 30 天；海關可能抽查回程機票、飯店訂房證明，以及每人等值 20,000 泰銖現金（家庭 40,000 泰銖）。',
        reminderText: '準備回程機票、住宿憑證與入境抽查用現金（每人等值 20,000 泰銖）',
        shareText:
          '【泰國入境提醒】現在台灣免簽去泰國是 30 天，記得把回程機票跟飯店訂房存起來，身上也備妥足夠現金以防海關抽查！',
        detailUrl: 'https://www.boca.gov.tw/sp-foof-countrycp-01-24-dec45-02-1.html',
      },
      {
        id: 'th_ride',
        badge: '當地交通',
        title: '叫車預裝 Grab ／ Bolt，路邊搭計程車確認跳表',
        summary:
          '曼谷、清邁與度假區建議出發前先完成 Grab 或 Bolt 帳號綁定與實名驗證；市區尖峰時段易塞車，短程可搭配 BTS ／ MRT 空鐵地鐵避開車潮。',
        reminderText: '出發前下載並完成 Grab／Bolt 叫車 App 註冊與信用卡綁定',
        shareText:
          '【泰國交通提醒】去泰國叫車用 Grab 或 Bolt 最透明，記得在台灣先註冊綁卡，收驗證碼比較不會卡關！',
        detailUrl: 'https://www.boca.gov.tw/sp-foof-countrycp-01-24-dec45-02-1.html',
      },
    ],
    officialLinks: [
      {
        id: 'off_th_tdac',
        title: '泰國移民局 TDAC 數位入境卡官網（免費）',
        desc: '抵泰前 72 小時內線上申報，請認明 .go.th 官方網域',
        url: 'https://tdac.immigration.go.th/',
      },
      {
        id: 'off_th_boca',
        title: '外交部領事事務局・泰國入境與簽證須知',
        desc: '查詢最新免簽天數、現金抽查標準與駐泰代表處急難電話',
        url: 'https://www.boca.gov.tw/sp-foof-countrycp-01-24-dec45-02-1.html',
      },
    ],
    fallbackNews: [
      {
        id: 'th_fb_tdac',
        tag: '入境通關',
        title: '泰國數位入境卡 TDAC 全面上線：抵達前 72 小時免費申報教學與防詐提醒',
        source: '泰國移民局官方系統',
        url: 'https://tdac.immigration.go.th/',
      },
      {
        id: 'th_fb_boca',
        tag: '免簽新制',
        title: '台灣旅客赴泰免簽停留調整為 30 天，入境攜帶現金與機票憑證規範',
        source: '外交部領事事務局',
        url: 'https://www.boca.gov.tw/sp-foof-countrycp-01-24-dec45-02-1.html',
      },
    ],
  },

  vn: {
    id: 'vn',
    label: '越南',
    enLabel: 'VIETNAM',
    iso2: 'VN',
    currency: 'VND',
    rateUnit: 1000,
    weatherProvider: 'open-meteo',
    weatherSourceLabel: 'Open-Meteo 氣象預報',
    defaultPinnedCityIds: ['vn_hcmc', 'vn_hanoi', 'vn_danang', 'vn_hoian', 'vn_phuquoc'],
    cities: [
      { id: 'vn_hcmc', name: '胡志明市', subLabel: '南越・第一郡／范五老街', lat: 10.8231, lon: 106.6297, keywords: ['胡志明', '胡志明市', '西貢', 'ho chi minh', 'saigon'] },
      { id: 'vn_hanoi', name: '河內', subLabel: '北越・還劍湖／三十六古街', lat: 21.0278, lon: 105.8342, keywords: ['河內', '還劍湖', '下龍灣', 'hanoi'] },
      { id: 'vn_danang', name: '峴港', subLabel: '中越・美溪沙灘／巴拿山', lat: 16.0544, lon: 108.2022, keywords: ['峴港', '巴拿山', '美溪', 'da nang', 'danang'] },
      { id: 'vn_hoian', name: '會安', subLabel: '中越・燈籠古鎮', lat: 15.8801, lon: 108.338, keywords: ['會安', '古鎮', 'hoi an', 'hoian'] },
      { id: 'vn_phuquoc', name: '富國島', subLabel: '堅江省・離島度假區', lat: 10.2899, lon: 103.984, keywords: ['富國島', 'phu quoc', 'phuquoc'] },
      { id: 'vn_nhatrang', name: '芽莊', subLabel: '慶和省・海濱城市', lat: 12.2388, lon: 109.1967, keywords: ['芽莊', 'nha trang', 'nhatrang'] },
      { id: 'vn_dalat', name: '大叻', subLabel: '林同省・高原避暑山城', lat: 11.9404, lon: 108.4583, keywords: ['大叻', 'da lat', 'dalat'] },
    ],
    policyDigest: [
      {
        id: 'vn_evisa',
        badge: '簽證必備',
        title: '赴越須事先申請電子簽證（e-Visa），富國島直飛另有免簽',
        summary:
          '除直飛富國島享 30 天免簽外，前往胡志明市、河內、峴港等城市皆須先於官方網站申請 e-Visa（單次 US$25 ／ 多次 US$50，建議出發前至少 2 週辦理並印出紙本備查）。',
        reminderText: '出發前 2 週申請越南官方 e-Visa 電子簽證並影印紙本隨身攜帶',
        shareText:
          '【越南簽證提醒】去越南（除直飛富國島外）要提前上官網辦 e-Visa（單次 US$25），記得預留審核時間並印出紙本喔：https://evisa.gov.vn/',
        detailUrl: 'https://evisa.gov.vn/',
      },
      {
        id: 'vn_currency',
        badge: '換匯零錢',
        title: '越南盾面額尾數多，付款前留意鈔票零的數量',
        summary:
          '越南盾常用 10 萬、20 萬、50 萬大鈔，且 2 萬與 50 萬鈔票色系相近；建議小額與大額鈔票分開收納，換算台幣可先「去掉三個零再乘以 1.25」快速估算。',
        reminderText: '整理越南盾大小鈔分隔收納，並預留部分美金或台幣至當地換匯',
        shareText:
          '【越南換匯提醒】越南盾 20,000 跟 500,000 顏色很像，付錢時多看一眼零的數量！台幣速算法是「去三個零 × 1.25」。',
        detailUrl: 'https://vietnam.travel/',
      },
      {
        id: 'vn_grab',
        badge: '當地交通',
        title: '市區移動以 Grab 叫車為主，機場接送先核對車牌',
        summary:
          '越南主要城市皆支援 Grab 汽車與機車叫車，綁定信用卡免找零也避免議價糾紛；機場出口切勿搭無標示攬客車，上車前核對 App 車牌號碼。',
        reminderText: '出發前完成 Grab 帳號設定與信用卡綁定，方便越南機場與市區叫車',
        shareText:
          '【越南交通提醒】在越南叫車用 Grab 綁卡最安心，機場上車前記得核對 App 顯示的車牌號碼！',
        detailUrl: 'https://vietnam.travel/',
      },
    ],
    officialLinks: [
      {
        id: 'off_vn_evisa',
        title: '越南移民局官方電子簽證 e-Visa 網站',
        desc: '官方申請與進度查詢入口（請認明 .gov.vn 網域）',
        url: 'https://evisa.gov.vn/',
      },
      {
        id: 'off_vn_tourism',
        title: 'Vietnam Tourism 越南國家旅遊局官網',
        desc: '北中南越各地景點、季節氣候與官方旅遊資訊',
        url: 'https://vietnam.travel/',
      },
    ],
    fallbackNews: [
      {
        id: 'vn_fb_evisa',
        tag: '電子簽證',
        title: '越南官方 e-Visa 線上申請入口：單次／多次入境費用與審核注意事項',
        source: '越南移民局官方系統',
        url: 'https://evisa.gov.vn/',
      },
      {
        id: 'vn_fb_tourism',
        tag: '旅遊指南',
        title: '越南國家旅遊局：河內、峴港、會安、胡志明市與富國島最新觀光情報',
        source: 'Vietnam Tourism',
        url: 'https://vietnam.travel/',
      },
    ],
  },

  us: {
    id: 'us',
    label: '美國',
    enLabel: 'USA',
    iso2: 'US',
    currency: 'USD',
    rateUnit: 1,
    weatherProvider: 'open-meteo',
    weatherSourceLabel: 'Open-Meteo 氣象預報',
    defaultPinnedCityIds: ['us_nyc', 'us_la', 'us_sf', 'us_vegas', 'us_honolulu'],
    cities: [
      { id: 'us_nyc', name: '紐約', subLabel: '紐約州・曼哈頓／布魯克林', lat: 40.7128, lon: -74.006, keywords: ['紐約', '曼哈頓', '布魯克林', 'new york', 'nyc'] },
      { id: 'us_la', name: '洛杉磯', subLabel: '加州・好萊塢／聖塔莫尼卡', lat: 34.0522, lon: -118.2437, keywords: ['洛杉磯', '好萊塢', '安納罕', 'los angeles', 'la'] },
      { id: 'us_sf', name: '舊金山', subLabel: '加州・金門大橋／漁人碼頭', lat: 37.7749, lon: -122.4194, keywords: ['舊金山', '三藩市', '矽谷', 'san francisco', 'sf'] },
      { id: 'us_vegas', name: '拉斯維加斯', subLabel: '內華達州・大道／大峽谷門戶', lat: 36.1699, lon: -115.1398, keywords: ['拉斯維加斯', '大峽谷', 'las vegas', 'vegas'] },
      { id: 'us_honolulu', name: '檀香山', subLabel: '夏威夷・威基基海灘', lat: 21.3069, lon: -157.8583, keywords: ['檀香山', '夏威夷', '歐胡島', 'honolulu', 'hawaii'] },
      { id: 'us_seattle', name: '西雅圖', subLabel: '華盛頓州・派克市場', lat: 47.6062, lon: -122.3321, keywords: ['西雅圖', 'seattle'] },
      { id: 'us_chicago', name: '芝加哥', subLabel: '伊利諾州・千禧公園', lat: 41.8781, lon: -87.6298, keywords: ['芝加哥', 'chicago'] },
      { id: 'us_orlando', name: '奧蘭多', subLabel: '佛羅里達州・主題樂園群', lat: 28.5383, lon: -81.3792, keywords: ['奧蘭多', '佛州', '迪士尼世界', 'orlando'] },
    ],
    policyDigest: [
      {
        id: 'us_esta',
        badge: '2026/10 費用更新',
        title: '免簽入境 90 天須事先申請 ESTA（約 US$40，以官網為準）',
        summary:
          '持台灣晶片護照赴美觀光或商務 90 天內，須於登機前至少 72 小時在 CBP 官網申請 ESTA；申請費已於 2026/10 調整為約 US$40（實際金額以官網結帳為準）。',
        reminderText: '出發前至少 72 小時於官方網站申請美國 ESTA 並確認核准狀態',
        shareText:
          '【美國入境提醒】去美國記得至少提前 72 小時在官方網站申請 ESTA（費用約 US$40，以官網為準）：https://esta.cbp.dhs.gov/',
        detailUrl: 'https://esta.cbp.dhs.gov/',
      },
      {
        id: 'us_tipping',
        badge: '消費文化',
        title: '內用餐廳小費約 18%–22%，結帳留意是否已含服務費',
        summary:
          '美國坐下點餐的餐廳習慣給稅前金額 18%～22% 小費，多人聚餐帳單上可能已自動加收 Gratuity / Service Charge，簽單前先確認避免重複支付。',
        reminderText: '餐廳與叫車預算預留 18%～22% 小費，結帳前核對是否已收服務費',
        shareText:
          '【美國消費提醒】在美國內用餐廳小費大概 18%–22%，但有些店 4 人以上會直接加進帳單，刷卡前可以先看一下明細！',
        detailUrl: 'https://www.boca.gov.tw/sp-foof-countrycp-02-101-31730-02-1.html',
      },
      {
        id: 'us_sales_tax',
        badge: '旅費預算',
        title: '商品標價皆不含州銷售稅，結帳會依城市加計 0%–10%+',
        summary:
          '除了奧勒岡、德拉瓦等少數免稅州外，多數城市結帳時會另外加上州與地方銷售稅（如紐約約 8.875%、洛杉磯約 9.5%），抓預算與記帳時可先預留稅金空間。',
        reminderText: '購物與餐飲預算預留當地州銷售稅（標價未稅）',
        shareText:
          '【美國預算提醒】美國架上標價大多還沒加稅，結帳時會依各州稅率多加 7%–10% 左右，抓預算記得把稅算進去！',
        detailUrl: 'https://www.boca.gov.tw/sp-foof-countrycp-02-101-31730-02-1.html',
      },
    ],
    officialLinks: [
      {
        id: 'off_us_esta',
        title: '美國 CBP 官方 ESTA 申請系統',
        desc: '免簽證計畫電子旅行授權申請與狀態查詢（認明 .gov）',
        url: 'https://esta.cbp.dhs.gov/',
      },
      {
        id: 'off_us_boca',
        title: '外交部領事事務局・美國旅遊須知',
        desc: '免簽資格、海關規定、駕照與駐美辦事處急難資訊',
        url: 'https://www.boca.gov.tw/sp-foof-countrycp-02-101-31730-02-1.html',
      },
    ],
    fallbackNews: [
      {
        id: 'us_fb_esta',
        tag: '入境審查',
        title: '美國官方 ESTA 線上申請入口與最新費用說明（請認明 .gov 官網）',
        source: 'U.S. CBP 官方網站',
        url: 'https://esta.cbp.dhs.gov/',
      },
      {
        id: 'us_fb_boca',
        tag: '旅遊須知',
        title: '外交部領事事務局：赴美免簽 VWP、海關申報與旅外安全最新資訊',
        source: '外交部領事事務局',
        url: 'https://www.boca.gov.tw/sp-foof-countrycp-02-101-31730-02-1.html',
      },
    ],
  },

  cn: {
    id: 'cn',
    label: '中國',
    enLabel: 'CHINA',
    iso2: 'CN',
    currency: 'CNY',
    rateUnit: 1,
    weatherProvider: 'open-meteo',
    weatherSourceLabel: 'Open-Meteo 氣象預報',
    defaultPinnedCityIds: ['cn_shanghai', 'cn_beijing', 'cn_chengdu', 'cn_guangzhou', 'cn_xian'],
    cities: [
      { id: 'cn_shanghai', name: '上海', subLabel: '上海市・外灘／法租界／迪士尼', lat: 31.2304, lon: 121.4737, keywords: ['上海', '外灘', '浦東', 'shanghai'] },
      { id: 'cn_beijing', name: '北京', subLabel: '北京市・故宮／環球影城', lat: 39.9042, lon: 116.4074, keywords: ['北京', '故宮', '長城', 'beijing'] },
      { id: 'cn_chengdu', name: '成都', subLabel: '四川省・熊貓基地／太古里', lat: 30.5728, lon: 104.0668, keywords: ['成都', '四川', '九寨溝', 'chengdu'] },
      { id: 'cn_guangzhou', name: '廣州', subLabel: '廣東省・珠江新城／天河', lat: 23.1291, lon: 113.2644, keywords: ['廣州', '廣東', 'guangzhou'] },
      { id: 'cn_xian', name: '西安', subLabel: '陝西省・兵馬俑／大唐不夜城', lat: 34.3416, lon: 108.9398, keywords: ['西安', '兵馬俑', '陝西', 'xian', "xi'an"] },
      { id: 'cn_hangzhou', name: '杭州', subLabel: '浙江省・西湖／靈隱寺', lat: 30.2741, lon: 120.1551, keywords: ['杭州', '西湖', '浙江', 'hangzhou'] },
      { id: 'cn_shenzhen', name: '深圳', subLabel: '廣東省・福田／南山', lat: 22.5431, lon: 114.0579, keywords: ['深圳', 'shenzhen'] },
      { id: 'cn_chongqing', name: '重慶', subLabel: '重慶市・洪崖洞／解放碑', lat: 29.563, lon: 106.5516, keywords: ['重慶', '洪崖洞', 'chongqing'] },
    ],
    policyDigest: [
      {
        id: 'cn_mtp',
        badge: '證件入境',
        title: '確認台胞證效期，入境申報可用「移民局 12367」小程序',
        summary:
          '台灣旅客赴中國大陸須持有效台胞證入境；部分口岸與鐵路購票（12306）均需實名驗證，出發前確認證件未過期並先完成帳號認證。',
        reminderText: '檢查台胞證效期，並確認 12306／移民局 12367 實名資訊',
        shareText:
          '【中國大陸出發提醒】出發前先確認台胞證效期是否足夠，要搭高鐵的話建議在台灣先裝好鐵路 12306 完成台胞證實名！',
        detailUrl: 'https://www.nia.gov.cn/',
      },
      {
        id: 'cn_payment',
        badge: '行動支付',
        title: '提前完成支付寶 ／ 微信實名認證並綁定台灣信用卡',
        summary:
          '當地餐廳點餐、超商與地鐵高度依賴掃碼支付，建議在台灣先用台胞證完成支付寶與微信實名認證並綁定海外信用卡（單筆 200 人民幣以下多免手續費），同時少量備現鈔。',
        reminderText: '在台灣完成支付寶／微信台胞證實名認證並綁定台灣信用卡',
        shareText:
          '【中國大陸支付提醒】去之前一定要在台灣先用台胞證完成支付寶跟微信實名並綁台灣信用卡，落地搭車買東西才不會卡住！',
        detailUrl: 'https://www.12306.cn/',
      },
      {
        id: 'cn_network',
        badge: '網路與離線',
        title: '當地無法直連 Google 與雲端同步，步旅手帳離線仍可檢視',
        summary:
          '中國大陸網路環境會阻擋 Google 服務（含 Google Maps 與雲端同步）；建議出發前備妥漫遊 eSIM，當地導航可改用高德地圖（amap.com），步旅本機行程離線皆可正常閱讀與記帳。',
        reminderText: '出發前開通漫遊 eSIM、下載高德地圖，並先將步旅行程同步至本機離線備份',
        shareText:
          '【中國大陸網路提醒】當地直連不到 Google Maps 跟雲端同步，記得開通免翻牆漫遊 eSIM、先裝高德地圖，出發前也把步旅手帳先打開載入到手機裡離線看！',
        detailUrl: 'https://www.amap.com/',
      },
    ],
    officialLinks: [
      {
        id: 'off_cn_nia',
        title: '國家移民管理局 NIA（12367 服務）',
        desc: '出入境口岸公告、台胞證與通關相關官方資訊',
        url: 'https://www.nia.gov.cn/',
      },
      {
        id: 'off_cn_12306',
        title: '中國鐵路 12306 官方訂票網',
        desc: '查詢高鐵動車時刻表與台胞證實名線上購票',
        url: 'https://www.12306.cn/',
      },
      {
        id: 'off_cn_amap',
        title: '高德地圖 Amap（當地導航參考）',
        desc: '中國大陸境內步行、地鐵與景點定位常用圖資',
        url: 'https://www.amap.com/',
      },
    ],
    fallbackNews: [
      {
        id: 'cn_fb_nia',
        tag: '出入境資訊',
        title: '國家移民管理局 12367 服務入口：口岸通關與台胞證最新公告',
        source: '國家移民管理局 NIA',
        url: 'https://www.nia.gov.cn/',
      },
      {
        id: 'cn_fb_12306',
        tag: '交通鐵路',
        title: '中國鐵路 12306：高鐵班次查詢與台胞證實名乘車指南',
        source: '中國鐵路 12306',
        url: 'https://www.12306.cn/',
      },
    ],
  },
};

export function inferCountryFromCurrency(currency?: string): CountryId | undefined {
  const code = String(currency || '').toUpperCase();
  switch (code) {
    case 'JPY':
      return 'jp';
    case 'KRW':
      return 'kr';
    case 'THB':
      return 'th';
    case 'VND':
      return 'vn';
    case 'USD':
      return 'us';
    case 'CNY':
      return 'cn';
    default:
      return undefined;
  }
}

export function getTripCountry(
  trip?: Pick<Trip, 'country' | 'currency'> | null
): CountryId | undefined {
  if (!trip) return undefined;
  if (isCountryId(trip.country)) return trip.country;
  return inferCountryFromCurrency(trip.currency);
}

export function getCountryReminderTexts(countryId: CountryId): string[] {
  const config = COUNTRIES[countryId];
  return config ? config.policyDigest.map((item) => item.reminderText) : [];
}

/**
 * 將 1 單位外幣對 TWD 匯率格式化為易讀字串（韓元與越南盾以 1,000 單位顯示）
 */
export function formatCountryRateDisplay(countryId: CountryId, rateToTwd: number): string {
  const config = COUNTRIES[countryId];
  if (!config || !Number.isFinite(rateToTwd) || rateToTwd <= 0) return '';
  const unit = config.rateUnit;
  const converted = rateToTwd * unit;
  const unitLabel = unit === 1000 ? '1,000' : '1';
  let formattedConverted: string;
  if (converted >= 10) {
    formattedConverted = converted.toFixed(2);
  } else if (converted >= 1) {
    formattedConverted = converted.toFixed(2);
  } else {
    formattedConverted = converted.toFixed(3);
  }
  return `${unitLabel} ${config.currency} ≈ ${formattedConverted} TWD`;
}
