import { AQI_CATEGORIES } from '@saans/core';
import type { Lang } from '../i18n';

export function Legend({ lang, title }: { lang: Lang; title: string }) {
  return (
    <div className="legend" role="list" aria-label={title}>
      {AQI_CATEGORIES.map((category) => (
        <div key={category.id} className="legend-item" role="listitem" title={category.label[lang]}>
          <span className="legend-swatch" style={{ background: category.color }} />
          <span className="legend-range" dir="ltr">
            {category.min}–{category.max}
          </span>
          <span className="legend-label">{category.label[lang]}</span>
        </div>
      ))}
    </div>
  );
}
