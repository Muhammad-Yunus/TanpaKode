import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateFresnelLink,
  evaluateSignalAtPoint,
  type PropagationModel,
  type RfPointEvaluation,
} from '../lib/rfPhysics.ts';
import type { RfSite } from '../types/tanpakode.ts';
import { Radio, Crosshair, Layers, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

interface RfCoverageMapProps {
  sites: RfSite[];
  heightPx?: number;
  defaultModel?: PropagationModel;
  showHeatmapDefault?: boolean;
  showSectorsDefault?: boolean;
  selectedSiteId?: string | null;
  onSelectSite?: (site: RfSite) => void;
}

// Jabodetabek geographic reference bounds
const BASE_LAT = -6.215;
const BASE_LNG = 106.835;

// Major arterial/corridor coordinates for crisp vector cartography
const ARTERIAL_ROADS: [number, number][][] = [
  // Sudirman - Thamrin - Monas N-S Spine
  [
    [-6.145, 106.824],
    [-6.175, 106.823],
    [-6.208, 106.822],
    [-6.228, 106.808],
    [-6.265, 106.798],
    [-6.305, 106.815],
  ],
  // Inner Ring Road (Semanggi - Cawang - Slipi)
  [
    [-6.152, 106.788],
    [-6.188, 106.796],
    [-6.222, 106.815],
    [-6.245, 106.868],
    [-6.205, 106.885],
    [-6.155, 106.875],
  ],
  // East-West Corridor (Kembangan - Slipi - Pondok Kopi)
  [
    [-6.192, 106.725],
    [-6.185, 106.785],
    [-6.198, 106.835],
    [-6.215, 106.895],
    [-6.228, 106.955],
  ],
  // TB Simatupang Southern Ring
  [
    [-6.285, 106.765],
    [-6.292, 106.824],
    [-6.298, 106.875],
    [-6.268, 106.920],
  ],
  // Northern Harbor & Kelapa Gading
  [
    [-6.122, 106.795],
    [-6.135, 106.855],
    [-6.157, 106.915],
    [-6.182, 106.948],
  ],
];

const WATERWAYS: [number, number][][] = [
  // Ciliwung / West Canal
  [
    [-6.115, 106.818],
    [-6.158, 106.821],
    [-6.202, 106.836],
    [-6.248, 106.855],
    [-6.310, 106.842],
  ],
  // Sunter / East Drain
  [
    [-6.120, 106.892],
    [-6.175, 106.901],
    [-6.235, 106.918],
  ],
];

const DISTRICTS: { name: string; lat: number; lng: number }[] = [
  { name: 'JAKARTA PUSAT', lat: -6.178, lng: 106.838 },
  { name: 'JAKARTA SELATAN', lat: -6.262, lng: 106.812 },
  { name: 'JAKARTA BARAT', lat: -6.170, lng: 106.755 },
  { name: 'JAKARTA UTARA', lat: -6.138, lng: 106.885 },
  { name: 'JAKARTA TIMUR', lat: -6.236, lng: 106.898 },
  { name: 'BEKASI BARAT', lat: -6.235, lng: 106.958 },
];

function hexToRgba(hex: string, alpha: number): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b, Math.round(alpha * 255)];
}

export function RfCoverageMap({
  sites,
  heightPx = 420,
  defaultModel = 'COST231_HATA',
  showHeatmapDefault = true,
  showSectorsDefault = true,
  selectedSiteId,
  onSelectSite,
}: RfCoverageMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [size, setSize] = useState({ width: 760, height: heightPx });
  const [model, setModel] = useState<PropagationModel>(defaultModel);
  const [showHeatmap, setShowHeatmap] = useState(showHeatmapDefault);
  const [showSectors, setShowSectors] = useState(showSectorsDefault);
  const [techFilter, setTechFilter] = useState<string>('All');
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const [probeEval, setProbeEval] = useState<{
    lat: number;
    lng: number;
    evalResult: RfPointEvaluation;
  } | null>(null);
  const [linkSiteAId, setLinkSiteAId] = useState<string | null>(null);
  const [linkSiteBId, setLinkSiteBId] = useState<string | null>(null);
  const [linkMode, setLinkMode] = useState(false);

  const filteredSites = useMemo(() => {
    if (techFilter === 'All') return sites;
    return sites.filter((s) => s.technology === techFilter);
  }, [sites, techFilter]);

  useEffect(() => {
    setModel(defaultModel);
  }, [defaultModel]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, Math.floor(entry.contentRect.width));
        setSize({ width: w, height: heightPx });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [heightPx]);

  // Coordinate transforms (1 deg lat ~ 110.57 km, 1 deg lng at -6.2 ~ 109.9 km)
  const pxPerDeg = 2600 * zoom;

  const latLngToPx = (lat: number, lng: number) => {
    const cx = size.width / 2 + panOffset.x;
    const cy = size.height / 2 + panOffset.y;
    const x = cx + (lng - BASE_LNG) * pxPerDeg;
    const y = cy - (lat - BASE_LAT) * pxPerDeg;
    return { x, y };
  };

  const pxToLatLng = (x: number, y: number) => {
    const cx = size.width / 2 + panOffset.x;
    const cy = size.height / 2 + panOffset.y;
    const lng = BASE_LNG + (x - cx) / pxPerDeg;
    const lat = BASE_LAT - (y - cy) / pxPerDeg;
    return { lat, lng };
  };

  // Draw base cartography + real RF propagation heatmap
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = size.width;
    const h = size.height;
    canvas.width = w;
    canvas.height = h;

    // 1. Clean Topographic Light Map Base
    ctx.fillStyle = '#EEF2F6';
    ctx.fillRect(0, 0, w, h);

    // Subtle urban block grid
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    const stepLat = 0.02;
    const stepLng = 0.02;
    for (let lng = 106.68; lng <= 107.02; lng += stepLng) {
      const p1 = latLngToPx(-6.08, lng);
      const p2 = latLngToPx(-6.34, lng);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    for (let lat = -6.34; lat <= -6.08; lat += stepLat) {
      const p1 = latLngToPx(lat, 106.68);
      const p2 = latLngToPx(lat, 107.02);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // Waterways
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 4 * Math.min(1.5, zoom);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const river of WATERWAYS) {
      ctx.beginPath();
      river.forEach(([lat, lng], idx) => {
        const pt = latLngToPx(lat, lng);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    }

    // Arterial Roads
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.5 * Math.min(1.5, zoom);
    for (const road of ARTERIAL_ROADS) {
      ctx.beginPath();
      road.forEach(([lat, lng], idx) => {
        const pt = latLngToPx(lat, lng);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5 * Math.min(1.5, zoom);
    }

    // 2. RF Signal Coverage Heatmap (sampled on crisp 5px physics grid, composited cleanly)
    if (showHeatmap && filteredSites.length > 0) {
      const cell = 6;
      const cols = Math.ceil(w / cell);
      const rows = Math.ceil(h / cell);
      const offCanvas = document.createElement('canvas');
      offCanvas.width = cols;
      offCanvas.height = rows;
      const offCtx = offCanvas.getContext('2d');
      if (offCtx) {
        const imgData = offCtx.createImageData(cols, rows);
        const data = imgData.data;

        for (let r = 0; r < rows; r++) {
          const py = r * cell + cell / 2;
          for (let c = 0; c < cols; c++) {
            const px = c * cell + cell / 2;
            const { lat, lng } = pxToLatLng(px, py);
            const ev = evaluateSignalAtPoint(lat, lng, filteredSites, model);
            const idx = (r * cols + c) * 4;
            if (ev.rsrpDbm < -115) {
              data[idx] = 220;
              data[idx + 1] = 38;
              data[idx + 2] = 38;
              data[idx + 3] = 26;
            } else {
              const [rr, gg, bb, aa] = hexToRgba(ev.colorHex, 0.34);
              data[idx] = rr;
              data[idx + 1] = gg;
              data[idx + 2] = bb;
              data[idx + 3] = aa;
            }
          }
        }
        offCtx.putImageData(imgData, 0, 0);
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(offCanvas, 0, 0, w, h);
        ctx.restore();
      }
    }

    // District labels
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(51, 65, 85, 0.55)';
    ctx.textAlign = 'center';
    for (const d of DISTRICTS) {
      const pt = latLngToPx(d.lat, d.lng);
      ctx.fillText(d.name, pt.x, pt.y);
    }

    // 3. Directional Sector Wedges (3GPP Beamwidth + Azimuth)
    if (showSectors) {
      for (const site of filteredSites) {
        const pt = latLngToPx(site.latitude, site.longitude);
        const radiusPx = Math.max(24, Math.min(95, (48 / Math.max(700, site.frequencyMhz)) * 1800 * zoom));
        if (site.beamwidthDeg >= 350) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, radiusPx * 0.7, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0, 82, 204, 0.08)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(0, 82, 204, 0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          // Convert azimuth (0 deg = North = -PI/2 in canvas)
          const centerRad = ((site.azimuthDeg - 90) * Math.PI) / 180;
          const halfBwRad = ((site.beamwidthDeg / 2) * Math.PI) / 180;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.arc(pt.x, pt.y, radiusPx, centerRad - halfBwRad, centerRad + halfBwRad);
          ctx.closePath();
          ctx.fillStyle =
            site.status === 'Active'
              ? 'rgba(0, 82, 204, 0.16)'
              : 'rgba(217, 119, 6, 0.16)';
          ctx.fill();
          ctx.strokeStyle =
            site.status === 'Active'
              ? 'rgba(0, 82, 204, 0.55)'
              : 'rgba(217, 119, 6, 0.65)';
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
      }
    }

    // 4. Fresnel Link Budget Line if 2 sites selected
    if (linkSiteAId && linkSiteBId) {
      const sA = filteredSites.find((s) => s.id === linkSiteAId);
      const sB = filteredSites.find((s) => s.id === linkSiteBId);
      if (sA && sB) {
        const pA = latLngToPx(sA.latitude, sA.longitude);
        const pB = latLngToPx(sB.latitude, sB.longitude);
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
        ctx.restore();
      }
    }
  }, [size, filteredSites, model, showHeatmap, showSectors, zoom, panOffset, linkSiteAId, linkSiteBId]);

  const linkAnalysis = useMemo(() => {
    if (!linkSiteAId || !linkSiteBId) return null;
    const sA = sites.find((s) => s.id === linkSiteAId);
    const sB = sites.find((s) => s.id === linkSiteBId);
    if (!sA || !sB || sA.id === sB.id) return null;
    return { sA, sB, analysis: calculateFresnelLink(sA, sB) };
  }, [sites, linkSiteAId, linkSiteBId]);

  // Scale bar length in pixels representing 2 km
  const kmPerDegLng = 110.5;
  const pxPerKm = pxPerDeg / kmPerDegLng;
  const scaleKm = zoom >= 1.6 ? 1 : zoom <= 0.7 ? 5 : 2;
  const scaleBarPx = Math.round(scaleKm * pxPerKm);

  return (
    <div className="border border-[#D1D5DB] rounded-[4px] bg-white overflow-hidden">
      {/* Map Engineering Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F8F9FA] border-b border-[#E5E7EB]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#111827]">
            <Radio className="w-3.5 h-3.5 text-[#0052CC]" />
            <span>RF Propagation Overlay</span>
          </div>

          <select
            aria-label="Propagation Model"
            value={model}
            onChange={(e) => setModel(e.target.value as PropagationModel)}
            className="h-7 px-2 text-[11.5px] font-medium bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] focus:outline-none focus:border-[#0052CC]"
          >
            <option value="COST231_HATA">COST-231 Hata (Urban/Suburban)</option>
            <option value="FSPL">Free-Space Path Loss (FSPL)</option>
          </select>

          <select
            aria-label="Technology Filter"
            value={techFilter}
            onChange={(e) => setTechFilter(e.target.value)}
            className="h-7 px-2 text-[11.5px] font-medium bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] focus:outline-none focus:border-[#0052CC]"
          >
            <option value="All">All Technologies ({sites.length})</option>
            <option value="5G NR">5G NR</option>
            <option value="4G LTE">4G LTE</option>
            <option value="LoRaWAN">LoRaWAN</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`h-7 px-2.5 text-[11.5px] font-medium rounded-[3px] border flex items-center gap-1 cursor-pointer transition-colors ${
              showHeatmap
                ? 'bg-[#0052CC] text-white border-[#0052CC]'
                : 'bg-white text-[#4B5563] border-[#D1D5DB] hover:bg-[#F3F4F6]'
            }`}
          >
            <Layers className="w-3 h-3" />
            RSRP Heatmap
          </button>

          <button
            type="button"
            onClick={() => setShowSectors((v) => !v)}
            className={`h-7 px-2.5 text-[11.5px] font-medium rounded-[3px] border cursor-pointer transition-colors ${
              showSectors
                ? 'bg-[#0052CC] text-white border-[#0052CC]'
                : 'bg-white text-[#4B5563] border-[#D1D5DB] hover:bg-[#F3F4F6]'
            }`}
          >
            Sectors
          </button>

          <button
            type="button"
            onClick={() => {
              setLinkMode((v) => !v);
              if (linkMode) {
                setLinkSiteAId(null);
                setLinkSiteBId(null);
              }
            }}
            className={`h-7 px-2.5 text-[11.5px] font-medium rounded-[3px] border flex items-center gap-1 cursor-pointer transition-colors ${
              linkMode
                ? 'bg-[#E07A22] text-white border-[#E07A22]'
                : 'bg-white text-[#4B5563] border-[#D1D5DB] hover:bg-[#F3F4F6]'
            }`}
          >
            <Crosshair className="w-3 h-3" />
            Fresnel Link
          </button>

          <div className="flex items-center border border-[#D1D5DB] rounded-[3px] bg-white overflow-hidden ml-1">
            <button
              type="button"
              title="Zoom In"
              onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.25).toFixed(2))))}
              className="h-7 w-7 flex items-center justify-center hover:bg-[#F3F4F6] text-[#374151] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Zoom Out"
              onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.25).toFixed(2))))}
              className="h-7 w-7 flex items-center justify-center hover:bg-[#F3F4F6] text-[#374151] border-l border-[#E5E7EB] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Reset Viewport"
              onClick={() => {
                setZoom(1);
                setPanOffset({ x: 0, y: 0 });
              }}
              className="h-7 w-7 flex items-center justify-center hover:bg-[#F3F4F6] text-[#374151] border-l border-[#E5E7EB] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Map Canvas Viewport */}
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden select-none bg-[#EEF2F6]"
        style={{ height: `${heightPx}px`, cursor: isPanning ? 'grabbing' : 'crosshair' }}
        onMouseDown={(e) => {
          setIsPanning(true);
          panStartRef.current = {
            x: e.clientX,
            y: e.clientY,
            px: panOffset.x,
            py: panOffset.y,
          };
        }}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;

          if (isPanning && panStartRef.current) {
            setPanOffset({
              x: panStartRef.current.px + (e.clientX - panStartRef.current.x),
              y: panStartRef.current.py + (e.clientY - panStartRef.current.y),
            });
          }

          const { lat, lng } = pxToLatLng(mx, my);
          const evalResult = evaluateSignalAtPoint(lat, lng, filteredSites, model);
          setProbeEval({ lat, lng, evalResult });
        }}
        onMouseUp={() => {
          setIsPanning(false);
          panStartRef.current = null;
        }}
        onMouseLeave={() => {
          setIsPanning(false);
          panStartRef.current = null;
        }}
      >
        <canvas ref={canvasRef} className="block w-full h-full" />

        {/* Tower Pins Layer */}
        {filteredSites.map((site) => {
          const pt = latLngToPx(site.latitude, site.longitude);
          if (pt.x < -30 || pt.x > size.width + 30 || pt.y < -30 || pt.y > size.height + 30) {
            return null;
          }
          const isSelected =
            selectedSiteId === site.id ||
            linkSiteAId === site.id ||
            linkSiteBId === site.id;
          return (
            <button
              key={site.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (linkMode) {
                  if (!linkSiteAId || (linkSiteAId && linkSiteBId)) {
                    setLinkSiteAId(site.id);
                    setLinkSiteBId(null);
                  } else {
                    setLinkSiteBId(site.id);
                  }
                }
                onSelectSite?.(site);
              }}
              style={{
                left: `${pt.x}px`,
                top: `${pt.y}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute group flex flex-col items-center cursor-pointer focus:outline-none"
            >
              <div
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shadow-sm transition-transform group-hover:scale-110 ${
                  isSelected
                    ? 'bg-[#E07A22] border-white text-white ring-2 ring-[#E07A22]'
                    : site.status === 'Active'
                    ? 'bg-[#0052CC] border-white text-white'
                    : site.status === 'Maintenance'
                    ? 'bg-[#D97706] border-white text-white'
                    : 'bg-[#6B7280] border-white text-white'
                }`}
              >
                <span className="text-[9px] font-bold leading-none">
                  {site.technology === '5G NR' ? '5G' : site.technology === '4G LTE' ? '4G' : 'LR'}
                </span>
              </div>
              <span className="mt-0.5 px-1.5 py-0.5 bg-white/95 border border-[#CBD5E1] rounded-[2px] text-[10px] font-mono font-semibold text-[#1E293B] whitespace-nowrap shadow-xs">
                {site.siteCode}
              </span>
            </button>
          );
        })}

        {/* RSRP Legend Card (Bottom Left) */}
        <div className="absolute left-3 bottom-3 bg-white/95 border border-[#D1D5DB] rounded-[3px] px-2.5 py-2 shadow-sm pointer-events-none">
          <div className="text-[10px] font-semibold text-[#374151] mb-1">
            RSRP Thresholds ({model === 'COST231_HATA' ? 'COST-231' : 'FSPL'})
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono text-[#4B5563]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#16A34A]" /> ≥ -80
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#65A30D]" /> -90
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#EAB308]" /> -100
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#F97316]" /> -110
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#DC2626]" /> &lt;-110 dBm
            </span>
          </div>
        </div>

        {/* Scale Bar (Bottom Right) */}
        <div className="absolute right-3 bottom-3 bg-white/95 border border-[#D1D5DB] rounded-[3px] px-2 py-1 text-[10px] font-mono text-[#374151] pointer-events-none">
          <div className="flex items-center gap-1.5">
            <span>{scaleKm} km</span>
            <div
              style={{ width: `${Math.max(24, scaleBarPx)}px` }}
              className="h-1.5 border-x border-b border-[#111827]"
            />
          </div>
        </div>

        {/* Real-time RF Cursor Probe (Top Left) */}
        {probeEval && (
          <div className="absolute left-3 top-3 bg-white/95 border border-[#D1D5DB] rounded-[3px] px-2.5 py-2 shadow-sm pointer-events-none max-w-[270px]">
            <div className="flex items-center justify-between gap-3 text-[10.5px] font-mono text-[#4B5563]">
              <span>
                {probeEval.lat.toFixed(4)}, {probeEval.lng.toFixed(4)}
              </span>
              <span
                className="font-semibold"
                style={{ color: probeEval.evalResult.colorHex }}
              >
                {probeEval.evalResult.tier}
              </span>
            </div>
            {probeEval.evalResult.bestSite ? (
              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10.5px] font-mono text-[#111827]">
                <span>Server: {probeEval.evalResult.bestSite.siteCode}</span>
                <span>RSRP: {probeEval.evalResult.rsrpDbm.toFixed(1)} dBm</span>
                <span>Dist: {probeEval.evalResult.distanceKm.toFixed(2)} km</span>
                <span>PathLoss: {probeEval.evalResult.pathLossDb.toFixed(1)} dB</span>
              </div>
            ) : (
              <div className="mt-1 text-[10.5px] text-[#6B7280]">No active sites</div>
            )}
          </div>
        )}

        {/* Fresnel Link Budget Overlay (Top Right) */}
        {linkMode && (
          <div className="absolute right-3 top-3 bg-white/95 border border-[#E07A22] rounded-[3px] px-3 py-2 shadow-sm max-w-[260px]">
            <div className="text-[11px] font-semibold text-[#9A3412]">
              Fresnel Zone Link Profiler
            </div>
            {!linkAnalysis ? (
              <p className="text-[11px] text-[#4B5563] mt-0.5">
                {linkSiteAId
                  ? 'Click a second tower pin to compute path loss & 1st Fresnel radius.'
                  : 'Click Site A tower pin on the map to begin link budget measurement.'}
              </p>
            ) : (
              <div className="mt-1.5 space-y-0.5 text-[11px] font-mono text-[#111827]">
                <div>
                  Link: {linkAnalysis.sA.siteCode} ↔ {linkAnalysis.sB.siteCode}
                </div>
                <div>Distance: {linkAnalysis.analysis.distanceKm.toFixed(2)} km</div>
                <div>Bearing: {linkAnalysis.analysis.bearingABDeg.toFixed(1)}°</div>
                <div>FSPL: {linkAnalysis.analysis.fsplDb.toFixed(1)} dB</div>
                <div>1st Fresnel r₁: {linkAnalysis.analysis.firstFresnelRadiusM.toFixed(1)} m</div>
                <div
                  className={
                    linkAnalysis.analysis.linkMarginDb >= 10
                      ? 'text-[#16A34A] font-semibold'
                      : 'text-[#DC2626] font-semibold'
                  }
                >
                  Link Margin: {linkAnalysis.analysis.linkMarginDb.toFixed(1)} dB
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
