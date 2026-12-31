export type StepStatus = 'must' | 'backup';

export type StepCategory = 'spot' | 'food' | 'transit' | 'shop';

export interface StepExpense {
  estimatedAmount?: number;
  actualAmount?: number;
  currency: string;
  paidBy: string;
  splitAmong: string[];
}

export interface Step {
  id: string;
  status: StepStatus;
  category: StepCategory;
  title: string;
  startTime: string; // "HH:mm"
  durationMin: number;
  mapUrl: string;
  memo: string;
  travelMode?: string;
  travelAfterMin: number;
  bufferAfterMin: number;
  expense?: StepExpense;
}

export interface ReminderItem {
  id: string;
  text: string;
  done: boolean;
}

export interface DayNote {
  hotelName: string;
  checkInOut: string;
  hotelMapUrl: string;
  reminders: ReminderItem[];
}

export interface Day {
  dayNumber: number;
  subtitle: string;
  note: DayNote;
  steps: Step[];
}

export interface StandaloneExpense {
  id: string;
  title: string;
  dayNumber?: number; // undefined 代表行前／共通花費
  actualAmount: number;
  currency: string;
  paidBy: string;
  splitAmong: string[];
  memo?: string;
  createdAt: string;
}

export interface PackingItem {
  id: string;
  text: string;
  done: boolean;
}

export const DEFAULT_PACKING_ITEMS: string[] = [
  '護照與個人證件影本',
  'eSIM ／ 海外漫遊開通',
  '行動電源與充電線',
  '個人常備藥品',
  '日幣／外幣現鈔與信用卡',
];

export type CountryId = 'jp' | 'kr' | 'th' | 'vn' | 'us' | 'cn';

export interface Trip {
  id: string;
  title: string;
  country?: CountryId; // 目的地國家（選填，未設定時依幣別推斷）
  startDate: string; // "YYYY-MM-DD"
  daysCount: number; // 1 ~ 30
  members: string[]; // 1 ~ 4 人
  currency: string; // 當地消費幣別，如 "JPY"
  baseCurrency: string; // 結算主幣別，如 "TWD"
  exchangeRate: number; // 1 currency = exchangeRate baseCurrency
  days: Day[];
  standaloneExpenses: StandaloneExpense[];
  packingList?: PackingItem[];
  settledTransfers?: string[]; // 格式: "付款人->收款人:金額"
  ownerId?: string; // 雲端同步建立者 UID
  memberUids?: string[]; // 雲端同步共編成員 UID 清單（1～4 人）
  inviteCode?: string; // 旅伴共編邀請碼（未開啟時為空字串或 undefined）
  createdAt?: string;
  updatedAt?: string;
}

export interface UnifiedExpenseItem {
  id: string;
  sourceType: 'step' | 'standalone';
  dayNumber?: number;
  title: string;
  category?: StepCategory;
  actualAmount: number;
  currency: string;
  amountInBase: number;
  paidBy: string;
  splitAmong: string[];
  memo?: string;
}

export interface MemberBalance {
  member: string;
  paidBase: number;
  owedBase: number;
  netBase: number;
}

export interface TransferItem {
  key: string;
  from: string;
  to: string;
  amount: number;
  settled: boolean;
}

export const CURRENCY_META: Record<string, { symbol: string; label: string; defaultRateToTwd: number }> = {
  JPY: { symbol: '¥', label: '日圓 JPY', defaultRateToTwd: 0.21 },
  KRW: { symbol: '₩', label: '韓元 KRW', defaultRateToTwd: 0.024 },
  THB: { symbol: '฿', label: '泰銖 THB', defaultRateToTwd: 0.95 },
  VND: { symbol: '₫', label: '越南盾 VND', defaultRateToTwd: 0.00125 },
  USD: { symbol: 'US$', label: '美金 USD', defaultRateToTwd: 32.0 },
  CNY: { symbol: 'CN¥', label: '人民幣 CNY', defaultRateToTwd: 4.4 },
  EUR: { symbol: '€', label: '歐元 EUR', defaultRateToTwd: 34.5 },
  HKD: { symbol: 'HK$', label: '港幣 HKD', defaultRateToTwd: 4.1 },
  TWD: { symbol: 'NT$', label: '新台幣 TWD', defaultRateToTwd: 1.0 },
};

export const STEP_CATEGORY_META: Record<StepCategory, { label: string }> = {
  spot: { label: '景點' },
  food: { label: '美食' },
  transit: { label: '交通' },
  shop: { label: '購物' },
};

export type JournalMood = 'chill' | 'surprise' | 'yummy' | 'moved' | 'tired' | 'rainy';

export type JournalPhotoFilter = 'color' | 'mono';

export interface JournalEntry {
  id: string;
  tripId: string;
  dayNumber: number;
  time: string; // "HH:mm"
  locationTitle: string;
  stepId?: string;
  mood: JournalMood;
  author: string;
  authorUid?: string; // 雲端同步建立者 UID
  content: string;
  photos: string[]; // 0 ~ 3 張壓縮後 Data URL
  photoFilter: JournalPhotoFilter;
  createdAt: string;
  updatedAt: string;
}

export const JOURNAL_MOODS: JournalMood[] = [
  'chill',
  'surprise',
  'yummy',
  'moved',
  'tired',
  'rainy',
];

export const JOURNAL_MOOD_META: Record<
  JournalMood,
  { label: string; stamp: string; desc: string }
> = {
  chill: { label: '愜意', stamp: '印・愜意', desc: '慢步調的舒服時光' },
  surprise: { label: '驚喜', stamp: '印・驚喜', desc: '意料之外的小發現' },
  yummy: { label: '美味', stamp: '印・美味', desc: '令人難忘的一餐' },
  moved: { label: '感動', stamp: '印・感動', desc: '想一直記住的風景' },
  tired: { label: '微累', stamp: '印・微累', desc: '走了好多路的充實' },
  rainy: { label: '雨天浪漫', stamp: '印・雨景', desc: '雨中散步的獨特氣氛' },
};

