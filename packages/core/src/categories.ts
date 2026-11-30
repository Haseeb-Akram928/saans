export type AqiCategoryId =
  | 'good'
  | 'moderate'
  | 'usg'
  | 'unhealthy'
  | 'very-unhealthy'
  | 'hazardous';

export interface LocalizedText {
  en: string;
  ur: string;
}

export interface AqiCategory {
  id: AqiCategoryId;
  min: number;
  max: number;
  /** Official EPA colour for the band. */
  color: string;
  /** Text colour with enough contrast on top of `color`. */
  textColor: string;
  label: LocalizedText;
  advice: LocalizedText;
}

export const AQI_CATEGORIES: readonly AqiCategory[] = [
  {
    id: 'good',
    min: 0,
    max: 50,
    color: '#00e400',
    textColor: '#0b1a0b',
    label: { en: 'Good', ur: 'اچھا' },
    advice: {
      en: 'Air quality is good. A great day to be outside.',
      ur: 'ہوا کا معیار اچھا ہے۔ باہر وقت گزارنے کے لیے بہترین دن۔',
    },
  },
  {
    id: 'moderate',
    min: 51,
    max: 100,
    color: '#ffff00',
    textColor: '#1a1a00',
    label: { en: 'Moderate', ur: 'معتدل' },
    advice: {
      en: 'Acceptable. Unusually sensitive people should limit long or heavy outdoor exertion.',
      ur: 'قابلِ قبول۔ بہت حساس افراد باہر زیادہ دیر مشقت سے گریز کریں۔',
    },
  },
  {
    id: 'usg',
    min: 101,
    max: 150,
    color: '#ff7e00',
    textColor: '#1f0f00',
    label: { en: 'Unhealthy for sensitive groups', ur: 'حساس افراد کے لیے مضر' },
    advice: {
      en: 'Children, older adults and people with asthma or heart disease should reduce outdoor activity.',
      ur: 'بچے، بزرگ اور دمہ یا دل کے مریض باہر کی سرگرمیاں کم کریں۔',
    },
  },
  {
    id: 'unhealthy',
    min: 151,
    max: 200,
    color: '#ff0000',
    textColor: '#ffffff',
    label: { en: 'Unhealthy', ur: 'مضرِ صحت' },
    advice: {
      en: 'Everyone should cut down time outdoors. Wear a well-fitted N95 mask if you go out.',
      ur: 'سب لوگ باہر کم وقت گزاریں۔ باہر جائیں تو اچھی طرح فٹ N95 ماسک پہنیں۔',
    },
  },
  {
    id: 'very-unhealthy',
    min: 201,
    max: 300,
    color: '#8f3f97',
    textColor: '#ffffff',
    label: { en: 'Very unhealthy', ur: 'انتہائی مضرِ صحت' },
    advice: {
      en: 'Avoid outdoor activity. Keep windows closed and run an air purifier if you have one.',
      ur: 'باہر کی سرگرمیوں سے پرہیز کریں۔ کھڑکیاں بند رکھیں اور اگر ممکن ہو تو ایئر پیوریفائر چلائیں۔',
    },
  },
  {
    id: 'hazardous',
    min: 301,
    max: 500,
    color: '#7e0023',
    textColor: '#ffffff',
    label: { en: 'Hazardous', ur: 'خطرناک' },
    advice: {
      en: 'Health emergency. Stay indoors, keep children inside and follow official advisories.',
      ur: 'صحت کی ہنگامی صورتحال۔ گھر کے اندر رہیں، بچوں کو باہر نہ جانے دیں اور سرکاری ہدایات پر عمل کریں۔',
    },
  },
];

export function categoryFor(aqi: number): AqiCategory {
  if (!Number.isFinite(aqi) || aqi < 0) {
    throw new RangeError(`Invalid AQI: ${aqi}`);
  }
  return AQI_CATEGORIES.find((c) => aqi <= c.max) ?? AQI_CATEGORIES[AQI_CATEGORIES.length - 1]!;
}

export function categoryById(id: AqiCategoryId): AqiCategory {
  const category = AQI_CATEGORIES.find((c) => c.id === id);
  if (!category) throw new Error(`Unknown AQI category: ${id}`);
  return category;
}
