import { categoryById, type CityReading } from '@saans/core';
import { cityName, relativeTime, type Lang, type Strings } from '../i18n';

interface Props {
  reading: CityReading;
  lang: Lang;
  t: Strings;
}

const POLLUTANT_LABEL = { pm25: 'PM2.5', pm10: 'PM10' } as const;

function formatConcentration(value: number | null): string {
  return value === null ? '—' : `${Math.round(value)} µg/m³`;
}

export function CityCard({ reading, lang, t }: Props) {
  const category = categoryById(reading.categoryId);

  return (
    <section className="card" aria-live="polite">
      <p className="card-kind">{t.cityKind}</p>
      <div className="card-head">
        <div>
          <h2 className="card-city">{cityName(reading.city, lang)}</h2>
          <p className="muted small">
            {t.updated} {relativeTime(reading.observedAt, lang)}
          </p>
        </div>
        <div
          className="card-aqi"
          dir="ltr"
          style={{ background: category.color, color: category.textColor }}
          aria-label={`AQI ${reading.aqi}`}
        >
          <span className="card-aqi-value">{reading.exceedsScale ? '500+' : reading.aqi}</span>
          <span className="card-aqi-unit">AQI</span>
        </div>
      </div>

      <p className="card-category" style={{ borderColor: category.color }}>
        {category.label[lang]}
        {reading.exceedsScale && <span className="muted"> · {t.beyondScale}</span>}
      </p>
      <p className="card-advice">{category.advice[lang]}</p>

      <dl className="card-stats">
        <div>
          <dt>PM2.5</dt>
          <dd dir="ltr">{formatConcentration(reading.pm25)}</dd>
        </div>
        <div>
          <dt>PM10</dt>
          <dd dir="ltr">{formatConcentration(reading.pm10)}</dd>
        </div>
        <div>
          <dt>{t.dominant}</dt>
          <dd dir="ltr">{POLLUTANT_LABEL[reading.dominantPollutant]}</dd>
        </div>
      </dl>
    </section>
  );
}
