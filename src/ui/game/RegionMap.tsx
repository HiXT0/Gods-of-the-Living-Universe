import { useEffect, useMemo, useRef, useState } from 'react';
import { ASSET_MANIFEST } from '../../assets/manifest';
import { BODY_SITES, HOME_COLORS, MAP_H, MAP_W, SITE_POS, siteLook } from './layout';
import type { PlayerView } from '../../rules/types';
import type { SiteLook } from './layout';

interface RegionMapProps {
  view: PlayerView;
  body: 'planet' | 'moon';
  selectedSiteId: string | null;
  focusSiteId: string | null;
  objectiveSiteId: string | null;
  targeting: boolean;
  reducedMotion: boolean;
  onSiteClick: (siteId: string) => void;
}

function SiteGlyph({ kind }: { kind: string }) {
  switch (kind) {
    case 'mountain':
      return <path d="M-7 6 L-1 -8 L3 -1 L5 -4 L9 6 Z" />;
    case 'forest':
      return (
        <>
          <path d="M-6 6 L-3 -6 L0 6 Z M0 6 L3.5 -9 L7 6 Z" />
          <rect x="-4" y="5" width="2" height="4" />
          <rect x="2.5" y="5" width="2" height="4" />
        </>
      );
    case 'volcano':
      return (
        <>
          <path d="M-9 7 L-3 -7 L2 -2 L4 -6 L9 7 Z" />
          <path d="M-2 -8 q3 -4 6 -1" fill="none" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'wetland':
      return (
        <>
          <path d="M-6 7 v-9 M0 7 v-12 M6 7 v-8" fill="none" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M-3 4 h7 M-6 1 h6" fill="none" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case 'ruins':
      return (
        <>
          <path d="M-7 7 v-10 h4 v10 M3 7 v-10 h4 v10 M-8 -4 h16" fill="none" strokeWidth="1.8" />
        </>
      );
    case 'village':
      return (
        <>
          <path d="M-8 0 L0 -8 L8 0 L6 0 L6 7 L-6 7 L-6 0 Z" />
          <rect x="-1.5" y="2" width="3" height="5" fill="#1b1930" />
        </>
      );
    case 'temple':
      return (
        <>
          <path d="M-8 -3 L0 -9 L8 -3 Z" />
          <path d="M-6 -2 v8 M-2 -2 v8 M2 -2 v8 M6 -2 v8 M-8 6 h16" fill="none" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'crater':
    default:
      return (
        <>
          <ellipse cx="0" cy="1" rx="8" ry="4.5" fill="none" strokeWidth="2" />
          <ellipse cx="0" cy="0" rx="3.2" ry="1.6" />
        </>
      );
  }
}

export function RegionMap({
  view,
  body,
  selectedSiteId,
  focusSiteId,
  objectiveSiteId,
  targeting,
  reducedMotion,
  onSiteClick,
}: RegionMapProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 960, h: 540 });
  const [zoom, setZoom] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 1024 ? 1.22 : 1));
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  const panRef = useRef({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragStart = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);
  const movedRef = useRef(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clampPan = (z: number, p: { x: number; y: number }) => {
    const vw = MAP_W / z;
    const vh = MAP_H / z;
    const cAspect = size.w / Math.max(1, size.h);
    const viewAspect = MAP_W / MAP_H;
    let visW = vw;
    let visH = vh;
    if (cAspect < viewAspect) visW = vh * cAspect;
    else visH = vw / cAspect;
    const maxX = Math.max(0, (MAP_W - visW) / 2);
    const maxY = Math.max(0, (MAP_H - visH) / 2);
    return { x: Math.max(-maxX, Math.min(maxX, p.x)), y: Math.max(-maxY, Math.min(maxY, p.y)) };
  };

  const commit = (nextZoom: number, nextPan: { x: number; y: number }) => {
    const z = Math.max(1, Math.min(3.4, nextZoom));
    const p = clampPan(z, nextPan);
    zoomRef.current = z;
    panRef.current = p;
    setZoom(z);
    setPan(p);
  };

  // Re-clamp when the container changes size or the body switches.
  useEffect(() => {
    commit(zoomRef.current, panRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h]);

  useEffect(() => {
    commit(window.innerWidth < 1024 ? 1.22 : 1, { x: 0, y: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body]);

  useEffect(() => {
    if (focusSiteId && SITE_POS[focusSiteId] && BODY_SITES[body].some((s) => s.id === focusSiteId)) {
      const pos = SITE_POS[focusSiteId];
      commit(1.55, { x: pos.x - MAP_W / 2, y: pos.y - MAP_H / 2 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSiteId]);

  const owners = useMemo(() => {
    const list: { godId: string; name: string; homeSiteId: string | null; isSelf: boolean }[] = [];
    if (view.self.people) {
      list.push({ godId: view.self.id, name: view.self.name, homeSiteId: view.self.homeSiteId, isSelf: true });
    }
    view.others.forEach((o) => {
      if (o.isCreator && o.homeSiteId) {
        list.push({ godId: o.id, name: o.name, homeSiteId: o.homeSiteId, isSelf: false });
      }
    });
    return list;
  }, [view.self.id, view.self.name, view.self.homeSiteId, view.self.people, view.others]);

  const homeColors = useMemo(() => {
    const map = new Map<string, string>();
    view.others.forEach((o, i) => map.set(o.id, HOME_COLORS[(i + 1) % HOME_COLORS.length]));
    return map;
  }, [view.others]);

  const warSiteIds = useMemo(() => {
    const ids: string[] = [];
    for (const w of view.wars) {
      if (!w.active) continue;
      for (const gid of [w.attackerId, w.defenderId]) {
        const o = view.others.find((g) => g.id === gid);
        if (o?.homeSiteId) ids.push(o.homeSiteId);
        if (gid === view.self.id) ids.push(view.self.homeSiteId);
      }
    }
    return ids;
  }, [view.wars, view.others, view.self.id, view.self.homeSiteId]);

  const looks = useMemo(() => {
    const map = new Map<string, SiteLook>();
    for (const site of BODY_SITES[body]) {
      map.set(
        site.id,
        siteLook(site, view.sites, view.orbs, owners, warSiteIds, objectiveSiteId, homeColors),
      );
    }
    return map;
  }, [body, view.self.id, view.sites, view.orbs, owners, warSiteIds, objectiveSiteId, homeColors]);

  const vw = MAP_W / zoom;
  const vh = MAP_H / zoom;
  const vbX = (MAP_W - vw) / 2 + pan.x;
  const vbY = (MAP_H - vh) / 2 + pan.y;
  const isMoon = body === 'moon';

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
    commit(zoomRef.current * factor, panRef.current);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    movedRef.current = false;
    if (pointers.current.size === 1) {
      dragStart.current = { x: e.clientX, y: e.clientY, panX: panRef.current.x, panY: panRef.current.y };
      pinchStart.current = null;
    } else if (pointers.current.size === 2) {
      const pts = Array.from(pointers.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStart.current = { dist: Math.max(1, dist), zoom: zoomRef.current };
      dragStart.current = null;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinchStart.current) {
      const pts = Array.from(pointers.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const factor = dist / pinchStart.current.dist;
      commit(pinchStart.current.zoom * factor, panRef.current);
      movedRef.current = true;
      return;
    }
    if (dragStart.current) {
      const dxPx = e.clientX - dragStart.current.x;
      const dyPx = e.clientY - dragStart.current.y;
      if (Math.hypot(dxPx, dyPx) > 5) movedRef.current = true;
      // Convert screen pixels to viewBox units using the active slice scale.
      const scale = Math.max(size.w / vw, size.h / vh);
      commit(zoomRef.current, {
        x: dragStart.current.panX - dxPx / scale,
        y: dragStart.current.panY - dyPx / scale,
      });
    }
  };

  const endPointer = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (pointers.current.size === 0) dragStart.current = null;
  };

  const handleSiteClick = (siteId: string) => {
    if (movedRef.current) return;
    onSiteClick(siteId);
  };

  return (
    <div
      ref={wrapRef}
      className={`g-map-wrap ${targeting ? 'targeting' : ''} ${reducedMotion ? 'reduced' : ''}`}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onPointerLeave={(e) => {
        if (e.buttons === 0) endPointer(e);
      }}
      data-testid="region-map"
    >
      <svg
        viewBox={`${vbX} ${vbY} ${vw} ${vh}`}
        preserveAspectRatio="xMidYMid slice"
        className="g-map-svg"
        role="application"
        aria-label={`${isMoon ? 'Selene moon' : 'Aurelia continent'} painted region map. Drag to pan, pinch or scroll to zoom, tap a site.`}
      >
        <defs>
          <radialGradient id="mapOrbGrad" cx="38%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#fff8d8" />
            <stop offset="42%" stopColor="#ffc46b" />
            <stop offset="78%" stopColor="#d88bb5" />
            <stop offset="100%" stopColor="#5d3f88" />
          </radialGradient>
          <radialGradient id="clueGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffc46b" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffc46b" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="villageGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffc46b" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#ffc46b" stopOpacity="0" />
          </radialGradient>
          <filter id="softGlow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="2.6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <image
          href={isMoon ? ASSET_MANIFEST.celestial.moonMap : ASSET_MANIFEST.celestial.regionMap}
          x="0"
          y="0"
          width={MAP_W}
          height={MAP_H}
          preserveAspectRatio="xMidYMid slice"
        />
        {isMoon && <rect x="0" y="0" width={MAP_W} height={MAP_H} fill="#141232" opacity="0.34" />}

        {/* Painted atmosphere layers over the terrain plate */}
        <g className="g-map-mist" opacity="0.28" aria-hidden="true">
          <ellipse cx="360" cy="300" rx="250" ry="34" fill="#A996C4" opacity="0.14" />
          <ellipse cx="700" cy="410" rx="220" ry="28" fill="#D88BB5" opacity="0.1" />
        </g>

        {BODY_SITES[body].map((site) => {
          const pos = SITE_POS[site.id];
          const look = looks.get(site.id);
          if (!pos || !look) return null;
          const isSelected = selectedSiteId === site.id;
          const orb = look.orb;
          const isBonded = orb?.status === 'bonded' || orb?.status === 'contested';
          const showOrb = Boolean(orb && (orb.status !== 'hidden' || orb.clueRevealed || orb.siteFound));
          const showLabel =
            isSelected ||
            Boolean(look.objective) ||
            Boolean(look.owner) ||
            look.inWar ||
            Boolean(showOrb) ||
            zoom >= Math.min(pos.minZoom, 1.3);
          const w = Math.max(28, look.label.length * (look.label.length > 15 ? 5.4 : 5.9) + 15);
          const lx = pos.x + pos.labelDx;
          const ly = pos.y + pos.labelDy;
          const rectX = pos.anchor === 'start' ? lx - 4 : pos.anchor === 'end' ? lx - w + 4 : lx - w / 2;
          const textX = pos.anchor === 'start' ? lx + 3 : pos.anchor === 'end' ? lx - 3 : lx;

          return (
            <g
              key={site.id}
              className={`g-site ${isSelected ? 'selected' : ''} ${look.objective ? 'objective' : ''} ${targeting ? 'targetable' : ''}`}
              transform={`translate(${pos.x} ${pos.y})`}
              onClick={() => handleSiteClick(site.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSiteClick(site.id);
                }
              }}
              role="button"
              tabIndex={0}
              aria-label={`${site.name}${look.objective ? ', current objective' : ''}${look.hasClue ? ', holds a clue' : ''}${orb ? `, Orb ${orb.name}` : ''}${look.owner ? `, settlement of ${look.owner.name}` : ''}`}
            >
              <title>{`${site.name} · ${site.wildLife}`}</title>
              <circle r="24" fill="transparent" className="g-site-hit" />

              {look.objective && <circle r="23" className="g-objective-ring" />}
              {look.inWar && (
                <g className="g-war-ring" aria-hidden="true">
                  <circle r="21" />
                  <path d="M-15 -15 L15 15 M15 -15 L-15 15" />
                </g>
              )}
              {look.owner && (
                <>
                  <circle r="30" fill="url(#villageGlow)" className="g-village-glow" />
                  <circle r="18" fill="none" stroke={look.owner.color} strokeWidth="1.5" strokeDasharray="3 3" opacity="0.85" />
                </>
              )}
              {look.hasClue && !isBonded && (
                <>
                  <circle r="22" fill="url(#clueGlow)" className="g-clue-glow" />
                  <path d="M0 -21 L4.5 -15 L0 -9 L-4.5 -15 Z" fill="#FFC46B" filter="url(#softGlow)" className="g-clue-diamond" />
                </>
              )}

              {look.owner ? (
                <g>
                  <circle r="13" fill="rgba(24,19,45,0.86)" stroke={look.owner.color} strokeWidth="1.8" />
                  <g fill={look.owner.color} stroke="#1b1930" strokeWidth="0.8" transform="scale(0.78)">
                    <SiteGlyph kind="village" />
                  </g>
                </g>
              ) : (
                <g>
                  <circle
                    r="10.5"
                    fill={look.explored ? 'rgba(28,62,68,0.9)' : 'rgba(24,20,44,0.82)'}
                    stroke={look.explored ? '#8AD7DE' : 'rgba(242,232,213,0.62)'}
                    strokeWidth={look.explored ? 1.6 : 1.1}
                  />
                  <g fill={look.explored ? '#CFF4F5' : '#F2E8D5'} stroke={look.explored ? '#CFF4F5' : '#F2E8D5'} transform="scale(0.62)">
                    <SiteGlyph kind={look.kind} />
                  </g>
                  {look.explored && (
                    <path d="M6 6 l2.6 2.6 l4.2 -5.2" fill="none" stroke="#9EE3E8" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  )}
                </g>
              )}

              {showOrb && (
                <g transform={`translate(${look.owner ? 11 : 8} ${look.owner ? -11 : -9})`}>
                  <circle r="9.5" fill="url(#mapOrbGrad)" stroke="#f5e2b7" strokeWidth="1.3" filter="url(#softGlow)" />
                  {isBonded && <path d="M0 -5 L1.3 -1.6 L4.7 -1.4 L2 0.9 L2.9 4.3 L0 2.3 L-2.9 4.3 L-2 0.9 L-4.7 -1.4 L-1.3 -1.6 Z" fill="#fff8e6" opacity="0.9" />}
                </g>
              )}
              {isSelected && <circle r="26" className="g-select-ring" />}

              {showLabel && (
                <g className="g-site-label" pointerEvents="none">
                  <rect x={rectX} y={ly - 10} width={w} height={19} rx="9.5" fill="rgba(18,14,36,0.82)" stroke={look.objective ? '#FFC46B' : 'rgba(217,178,106,0.42)'} strokeWidth={look.objective ? 1 : 0.7} />
                  <text x={textX} y={ly + 3.4} textAnchor={pos.anchor} fontSize="10.2" fontFamily="'Plus Jakarta Sans', system-ui, sans-serif" fontWeight="600" fill={look.objective ? '#FFE2A8' : '#F2E8D5'}>
                    {look.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {isMoon && (
          <g pointerEvents="none">
            <rect x="18" y="18" width="176" height="30" rx="15" fill="rgba(18,14,36,0.78)" stroke="rgba(217,178,106,0.4)" />
            <text x="34" y="37" fill="#F2E8D5" fontSize="12" fontFamily="'Plus Jakarta Sans', system-ui, sans-serif" fontWeight="600">
              Selene · the quiet moon
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
