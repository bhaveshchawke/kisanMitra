import { MapContainer, TileLayer, CircleMarker, Circle, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

export default function OutbreakMap({ cases = [], clusters = [] }) {
  const defaultCenter = clusters[0]?.center || [23.18, 76.55];

  return (
    <div className="h-[460px] w-full overflow-hidden border border-[#132211]/30 bg-[#EAECE4]">
      <MapContainer
        center={defaultCenter}
        zoom={7}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* 15km Outbreak Radius Halos */}
        {clusters
          .filter((cl) => cl.isOutbreak && Array.isArray(cl.center))
          .map((cl) => (
            <Circle
              key={cl.clusterId}
              center={cl.center}
              radius={15000}
              pathOptions={{
                color: '#132211',
                weight: 1.5,
                fillColor: '#C7EC6B',
                fillOpacity: 0.35,
              }}
            />
          ))}

        {/* Individual Geo-Tagged Crop Cases */}
        {cases.map((c) => {
          const coords = c.location?.coordinates;
          if (!Array.isArray(coords) || coords.length !== 2) return null;
          const [lng, lat] = coords;
          const isHigh = c.severity === 'high' || c.outbreakClusterFlagged;
          const isResolved = c.status === 'followed_up' || c.status === 'expert_resolved';

          const color = isHigh ? '#B91C1C' : isResolved ? '#15803D' : '#D97706';

          return (
            <CircleMarker
              key={c._id}
              center={[lat, lng]}
              radius={isHigh ? 9 : 7}
              pathOptions={{
                color: '#132211',
                weight: 1.5,
                fillColor: color,
                fillOpacity: 0.9,
              }}
            >
              <Popup>
                <div className="text-xs text-[#132211] space-y-1">
                  <p className="font-bold text-sm">
                    {c.cropName} — {c.diseaseName}
                  </p>
                  <p>Region: {c.regionLabel || c.farmerId?.villageOrDistrict || 'Geo-Tagged'}</p>
                  <p>Farmer: {c.farmerId?.name || 'Farmer'}</p>
                  <p className="uppercase font-semibold">
                    Severity: {c.severity} | Status: {c.status.replace('_', ' ')}
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
