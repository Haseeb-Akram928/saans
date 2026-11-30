import { categoryById, type CityReading } from '@saans/core';
import { cityName, type Lang } from '../i18n';

interface Props {
  readings: CityReading[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  lang: Lang;
  title: string;
}

export function CityList({ readings, selectedId, onSelect, lang, title }: Props) {
  return (
    <section className="ranking">
      <h2 className="section-title">{title}</h2>
      <ol className="city-list">
        {readings.map((reading, index) => {
          const category = categoryById(reading.categoryId);
          const selected = reading.city.id === selectedId;
          return (
            <li key={reading.city.id}>
              <button
                type="button"
                className={`city-row${selected ? ' is-selected' : ''}`}
                aria-pressed={selected}
                onClick={() => onSelect(reading.city.id)}
              >
                <span className="city-rank">{index + 1}</span>
                <span className="city-text">
                  <span className="city-name">{cityName(reading.city, lang)}</span>
                  <span className="city-category muted small">{category.label[lang]}</span>
                </span>
                <span className="city-aqi" dir="ltr" style={{ background: category.color, color: category.textColor }}>
                  {reading.exceedsScale ? '500+' : reading.aqi}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
