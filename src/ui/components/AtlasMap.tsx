import { useRef, useState } from 'react';
import { SITES } from '../../rules/content';
import type { PlayerView } from '../../rules/types';

interface AtlasMapProps {
  view: PlayerView;
  selectedSiteId: string | null;
  targetingMode: boolean;
  targetingLabel?: string;
  rainActive: boolean;
  onSelectSite: (siteId: string) => void;
  onTargetSite?: (siteId: string) => void;
}

const RIVER = 'M196 102 C250 160 290 220 332 280 S250 320 230 324 C200 380 215 420 244 454 S250 520 300 540';

export function AtlasMap({ view, selectedSiteId, targetingMode, targetingLabel, rainActive, onSelectSite, onTargetSite }: AtlasMapProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));
  const w = 960 / zoom;
  const h = 540 / zoom;
  const filled = Boolean(view.sites.drying_riverbed?.riverRefilled);
  const homes = [
    ...(view.self.people ? [view.self.homeSiteId] : []),
    ...view.others.filter((o) => o.peopleName).map((o) => o.homeSiteId),
  ];

  return (
    <div className="celestial-map-shell">
      {targetingMode && <div className="celestial-target-banner" role="status">Tap a site: {targetingLabel}</div>}
      <svg
        className="celestial-map-svg wild-map"
        viewBox={`${(960 - w) / 2 + pan.x} ${(540 - h) / 2 + pan.y} ${w} ${h}`}
        preserveAspectRatio="xMidYMid slice"
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={() => { drag.current = null; }}
        onPointerLeave={() => { drag.current = null; }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const k = w / e.currentTarget.clientWidth;
          const dx = (drag.current.x - e.clientX) * k;
          const dy = (drag.current.y - e.clientY) * k;
          drag.current = { x: e.clientX, y: e.clientY };
          setPan((p) => ({ x: clamp(p.x + dx, 300), y: clamp(p.y + dy, 200) }));
        }}
      >
        <image href="./assets/wild-map.jpg" width="960" height="540" />
        <path d={RIVER} fill="none" stroke={filled ? '#6fd0e0' : '#8a6a45'} strokeWidth={filled ? 9 : 5} strokeLinecap="round" />
        {filled && <path d={RIVER} className="river-flow" fill="none" stroke="#e6fbff" strokeWidth="2" strokeDasharray="12 22" />}
        <circle cx="836" cy="136" r="96" fill="#1b1930" opacity="0.85" />
        <image href="./assets/selene.png" x="752" y="52" width="168" height="168" />
        <text x="836" y="248" textAnchor="middle" className="map-label">Selene, the moon</text>
        {[0, 1, 2].map((i) => (
          <ellipse key={i} className={i % 2 ? 'cloud-a' : 'cloud-b'} cx={150 + i * 290} cy={90 + i * 170} rx="90" ry="20" fill="#e9e2ff" opacity="0.14" pointerEvents="none" />
        ))}
        {homes.map((id) => {
          const s = SITES.find((x) => x.id === id);
          return s ? (
            <g key={id} transform={`translate(${s.x} ${s.y - 16})`} fill="#ffc46b" stroke="#3a2418">
              {[-18, 0, 18].map((x) => <path key={x} d={`M${x - 8} 0 l8 -10 l8 10 v8 h-16z`} />)}
            </g>
          ) : null;
        })}
        {SITES.map((s) => {
          const seen = view.sites[s.id]?.exploredBy.includes(view.viewerGodId);
          const clue = view.orbs.some((o) => o.status !== 'bonded' && (o.siteId === s.id || o.clueSiteIds.includes(s.id)));
          return (
            <g key={s.id} transform={`translate(${s.x} ${s.y})`} style={{ cursor: 'pointer' }} role="button" aria-label={s.name}
              onClick={() => (targetingMode && onTargetSite ? onTargetSite(s.id) : onSelectSite(s.id))}>
              <circle r="20" fill="transparent" />
              {(clue || selectedSiteId === s.id) && <circle r="13" fill="none" stroke="#ffc46b" strokeWidth="2.5" className="target-ring" />}
              <circle r="6" fill={clue ? '#ffc46b' : seen ? '#8ad4dc' : '#f2e8d5'} stroke="#1b1930" strokeWidth="2" />
              <text y="19" textAnchor="middle" className="map-label">{s.id === 'reed_village' && !homes.includes(s.id) ? 'Reed Shallows' : s.name}</text>
            </g>
          );
        })}
        {rainActive && Array.from({ length: 50 }, (_, i) => (
          <line key={i} className="rain-drop" x1={140 + ((i * 59) % 340)} y1={160 + ((i * 43) % 260)} x2={132 + ((i * 59) % 340)} y2={180 + ((i * 43) % 260)} stroke="#cdeffa" />
        ))}
      </svg>
      <div className="map-zoom">
        <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(3, z + 0.3))}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => { setZoom((z) => Math.max(1, z - 0.3)); setPan({ x: 0, y: 0 }); }}>−</button>
      </div>
    </div>
  );
}
