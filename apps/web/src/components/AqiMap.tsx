import { categoryById, type CityReading } from '@saans/core';
import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { cityName, type Lang } from '../i18n';

const PAKISTAN_CENTER: L.LatLngTuple = [30.4, 69.6];

function pinIcon(reading: CityReading, selected: boolean): L.DivIcon {
  const category = categoryById(reading.categoryId);
  const label = reading.exceedsScale ? '500+' : String(reading.aqi);
  return L.divIcon({
    className: 'aqi-pin-anchor',
    html: `<span dir="ltr" class="aqi-pin${selected ? ' is-selected' : ''}" style="background:${category.color};color:${category.textColor}">${label}</span>`,
    iconSize: [48, 28],
    iconAnchor: [24, 14],
  });
}

function KeepSelectedInView({ reading }: { reading: CityReading | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (!reading) return;
    const point = L.latLng(reading.city.lat, reading.city.lon);
    if (!map.getBounds().pad(-0.1).contains(point)) map.panTo(point);
  }, [map, reading]);
  return null;
}

/** Zooms to fit every city once, the first time readings arrive. */
function FitToCities({ readings }: { readings: CityReading[] }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || readings.length === 0) return;
    fitted.current = true;
    const bounds = L.latLngBounds(readings.map((r) => [r.city.lat, r.city.lon] as L.LatLngTuple));
    map.fitBounds(bounds, { padding: [32, 32] });
  }, [map, readings]);
  return null;
}

interface Props {
  readings: CityReading[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  lang: Lang;
}

export function AqiMap({ readings, selectedId, onSelect, lang }: Props) {
  const selected = readings.find((r) => r.city.id === selectedId);
  // Draw the worst cities last so they sit on top where pins overlap (e.g. Islamabad/Rawalpindi).
  const drawOrder = [...readings].sort((a, b) => a.aqi - b.aqi);

  return (
    <MapContainer center={PAKISTAN_CENTER} zoom={5} minZoom={4} maxZoom={11} className="map" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitToCities readings={readings} />
      {drawOrder.map((reading) => (
        <Marker
          key={reading.city.id}
          position={[reading.city.lat, reading.city.lon]}
          icon={pinIcon(reading, reading.city.id === selectedId)}
          zIndexOffset={reading.city.id === selectedId ? 1000 : 0}
          eventHandlers={{ click: () => onSelect(reading.city.id) }}
          keyboard
          title={`${cityName(reading.city, lang)}: AQI ${reading.aqi}`}
        >
          <Tooltip direction="top" offset={[0, -14]}>
            {cityName(reading.city, lang)}
          </Tooltip>
        </Marker>
      ))}
      <KeepSelectedInView reading={selected} />
    </MapContainer>
  );
}
