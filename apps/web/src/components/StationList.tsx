import { categoryById, type City, type StationReading } from '@saans/core';
import { useState } from 'react';
import { cityName, observedHour, relativeTime, stationName, type Lang, type Strings } from '../i18n';

const COLLAPSED_COUNT = 5;

const SHORT_STATUS = { stale: 'shortStale', insufficient: 'shortInsufficient', suspect: 'shortSuspect' } as const;
const LONG_STATUS = { stale: 'stationStale', insufficient: 'stationInsufficient', suspect: 'stationSuspect' } as const;

/** A city's stations: the ones with an AQI first, worst first, then the rest by name. */
export function stationsInCity(readings: readonly StationReading[], cityId: string): StationReading[] {
  return readings
    .filter((r) => r.station.cityId === cityId)
    .sort((a, b) => (b.aqi ?? -1) - (a.aqi ?? -1) || a.station.name.localeCompare(b.station.name));
}

interface RowProps {
  reading: StationReading;
  lang: Lang;
  t: Strings;
}

export function StationRow({ reading, lang, t }: RowProps) {
  const { station, status } = reading;
  const category = reading.categoryId && categoryById(reading.categoryId);

  return (
    <details className="station">
      <summary className="station-summary">
        <span className="city-text">
          <span className="station-name">
            <bdi>{stationName(station, lang)}</bdi>
          </span>
          <span className="muted small">{relativeTime(reading.observedAt, lang)}</span>
        </span>
        {category ? (
          <span
            className="city-aqi"
            dir="ltr"
            style={{ background: category.color, color: category.textColor }}
            aria-label={`AQI ${reading.aqi}`}
          >
            {reading.exceedsScale ? '500+' : reading.aqi}
          </span>
        ) : (
          status !== 'current' && <span className="station-no-aqi muted small">{t[SHORT_STATUS[status]]}</span>
        )}
      </summary>

      <div className="station-details small">
        {category ? (
          <p>
            <strong>{category.label[lang]}</strong>
            {reading.pm25 !== null && (
              <>
                {' · '}
                <bdi dir="ltr">PM2.5 {Math.round(reading.pm25)} µg/m³</bdi>
              </>
            )}
          </p>
        ) : (
          status !== 'current' && <p>{t[LONG_STATUS[status]]}</p>
        )}
        <p>
          <time dateTime={reading.observedAt}>
            {t.observed} <bdi>{observedHour(reading.observedAt, lang)}</bdi>
          </time>
        </p>
        <p className="muted">
          {t.dataFrom}{' '}
          <a href={station.url} target="_blank" rel="noreferrer">
            <bdi>{station.attribution}</bdi>
          </a>
        </p>
      </div>
    </details>
  );
}

interface Props {
  city: City;
  /** From `stationsInCity`. */
  readings: StationReading[];
  lang: Lang;
  t: Strings;
}

/** Measurements at single spots. Kept visually apart from the modelled city card. */
export function StationList({ city, readings, lang, t }: Props) {
  const [showAll, setShowAll] = useState(false);
  if (readings.length === 0) return null;

  const visible = showAll ? readings : readings.slice(0, COLLAPSED_COUNT);
  const hasLowCost = readings.some((r) => !r.station.isReferenceMonitor);

  return (
    <section className="card station-card">
      <p className="card-kind">{t.stationKind}</p>
      <h2 className="section-title">{t.sensorsIn.replace('{city}', cityName(city, lang))}</h2>
      <p className="muted small">{hasLowCost ? t.stationNoteLowCost : t.stationNote}</p>
      <div className="station-list">
        {visible.map((reading) => (
          <StationRow key={reading.station.id} reading={reading} lang={lang} t={t} />
        ))}
      </div>
      {readings.length > COLLAPSED_COUNT && (
        <button type="button" className="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? t.showFewer : t.showAll.replace('{count}', String(readings.length))}
        </button>
      )}
    </section>
  );
}
