import React, { useMemo, useState } from 'react';
import type {
  DeviceViewport,
  RfClutterType,
  RfSite,
  RfSiteStatus,
  RfTechnology,
  ScreenSlot,
  TkAction,
  TkApp,
  TkEntity,
  TkEntityRecord,
  TkQuery,
  TkScreen,
  TkStructure,
  UserProfile,
  WidgetNode,
  WidgetStyles,
  WidgetType,
} from '../types/tanpakode.ts';
import { RfCoverageMap } from './RfCoverageMap.tsx';
import type { PropagationModel } from '../lib/rfPhysics.ts';
import {
  Menu,
  LogOut,
  Search,
  Plus,
  Trash2,
  Play,
  Pencil,
  CheckCircle2,
  AlertTriangle,
  ArrowUpDown,
  UploadCloud,
  ChevronDown,
  Radio,
  GitBranch,
} from 'lucide-react';

function buildWidgetInlineStyle(styles: WidgetStyles = {}): React.CSSProperties {
  const out: React.CSSProperties = {};
  if (styles.display) out.display = styles.display as React.CSSProperties['display'];
  if (styles.flexDirection) out.flexDirection = styles.flexDirection as React.CSSProperties['flexDirection'];
  if (styles.justifyContent) out.justifyContent = styles.justifyContent;
  if (styles.alignItems) out.alignItems = styles.alignItems;
  if (styles.flexWrap) out.flexWrap = styles.flexWrap as React.CSSProperties['flexWrap'];
  if (styles.gap) out.gap = styles.gap;

  if (styles.width) out.width = styles.width;
  if (styles.minWidth) out.minWidth = styles.minWidth;
  if (styles.maxWidth) out.maxWidth = styles.maxWidth;
  if (styles.height) out.height = styles.height;
  if (styles.minHeight) out.minHeight = styles.minHeight;

  if (styles.marginTop) out.marginTop = styles.marginTop;
  if (styles.marginRight) out.marginRight = styles.marginRight;
  if (styles.marginBottom) out.marginBottom = styles.marginBottom;
  if (styles.marginLeft) out.marginLeft = styles.marginLeft;

  if (styles.padding) out.padding = styles.padding;
  if (styles.paddingTop) out.paddingTop = styles.paddingTop;
  if (styles.paddingRight) out.paddingRight = styles.paddingRight;
  if (styles.paddingBottom) out.paddingBottom = styles.paddingBottom;
  if (styles.paddingLeft) out.paddingLeft = styles.paddingLeft;

  if (styles.position) out.position = styles.position as React.CSSProperties['position'];
  if (styles.overflow) out.overflow = styles.overflow as React.CSSProperties['overflow'];
  if (styles.zIndex) out.zIndex = Number(styles.zIndex) || undefined;
  if (styles.opacity) out.opacity = Number(styles.opacity);
  if (styles.cursor) out.cursor = styles.cursor;

  if (styles.fontSize) out.fontSize = styles.fontSize;
  if (styles.fontWeight) out.fontWeight = styles.fontWeight;
  if (styles.lineHeight) out.lineHeight = styles.lineHeight;
  if (styles.letterSpacing) out.letterSpacing = styles.letterSpacing;
  if (styles.textAlign) out.textAlign = styles.textAlign as React.CSSProperties['textAlign'];
  if (styles.textColor) out.color = styles.textColor;

  if (styles.backgroundColor) out.backgroundColor = styles.backgroundColor;
  if (styles.backgroundImage && !/javascript:|expression\(/i.test(styles.backgroundImage)) {
    out.backgroundImage = styles.backgroundImage;
  }

  if (styles.borderWidth) out.borderWidth = styles.borderWidth;
  if (styles.borderStyle) out.borderStyle = styles.borderStyle as React.CSSProperties['borderStyle'];
  if (styles.borderColor) out.borderColor = styles.borderColor;
  if (styles.borderRadius) out.borderRadius = styles.borderRadius;
  if (styles.boxShadow) out.boxShadow = styles.boxShadow;

  // Safely parse simple prop: value declarations from customCss
  if (styles.customCss) {
    for (const decl of styles.customCss.split(';')) {
      const idx = decl.indexOf(':');
      if (idx === -1) continue;
      const rawProp = decl.slice(0, idx).trim();
      const rawVal = decl.slice(idx + 1).trim();
      if (!rawProp || !rawVal) continue;
      if (/url\(|expression\(|javascript:/i.test(rawVal)) continue;
      const camel = rawProp.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
      (out as Record<string, string>)[camel] = rawVal;
    }
  }
  return out;
}

interface ScreenCanvasProps {
  app: TkApp;
  user: UserProfile;
  screen: TkScreen;
  allScreens: TkScreen[];
  actions: TkAction[];
  entities: TkEntity[];
  structures?: TkStructure[];
  recordsByEntity: Record<string, TkEntityRecord[]>;
  queries?: TkQuery[];
  rfSites: RfSite[];
  screenDataScope?: Record<string, unknown>;
  fetchLoading?: boolean;
  onRefreshFetchData?: () => void;
  viewport: DeviceViewport;
  isLivePreview: boolean;
  selectedWidgetId: string | null;
  onSelectWidget: (widget: WidgetNode | null) => void;
  onDropNewWidget: (type: WidgetType, slot: ScreenSlot, parentId?: string) => void;
  onDeleteWidget: (widgetId: string) => void;
  onSwitchScreen: (screenId: string) => void;
  onRunClientAction: (actionId: string, contextVars?: Record<string, unknown>) => void;
  onOpenOrCreateButtonAction?: (widget: WidgetNode) => void;
  onSaveEntityRecord?: (
    entityId: string,
    data: Record<string, unknown>,
    recordId?: string
  ) => Promise<void>;
  onSaveRfSite: (site: Partial<RfSite> & { id?: string }) => Promise<void>;
  onDeleteRfSite: (siteId: string) => Promise<void>;
}

const DEFAULT_SITE_DRAFT: Omit<RfSite, 'id' | 'appId' | 'updatedAt'> = {
  siteCode: '',
  siteName: '',
  region: 'Jakarta Pusat',
  technology: '4G LTE',
  latitude: -6.2088,
  longitude: 106.8456,
  frequencyMhz: 1800,
  txPowerDbm: 43,
  antennaGainDbi: 17.5,
  cableLossDb: 2.0,
  antennaHeightM: 35,
  azimuthDeg: 0,
  beamwidthDeg: 120,
  clutterType: 'Urban',
  status: 'Active',
  trafficLoadPct: 55,
};

export function ScreenCanvas({
  app,
  user,
  screen,
  allScreens,
  actions,
  entities,
  structures = [],
  recordsByEntity,
  queries = [],
  rfSites,
  screenDataScope = {},
  fetchLoading = false,
  onRefreshFetchData,
  viewport,
  isLivePreview,
  selectedWidgetId,
  onSelectWidget,
  onDropNewWidget,
  onDeleteWidget,
  onSwitchScreen,
  onRunClientAction,
  onOpenOrCreateButtonAction,
  onSaveEntityRecord,
  onSaveRfSite,
  onDeleteRfSite,
}: ScreenCanvasProps) {
  const [tableSearch, setTableSearch] = useState('');
  const [tableTech, setTableTech] = useState('All');
  const [sortField, setSortField] = useState<'siteCode' | 'frequencyMhz' | 'trafficLoadPct'>('trafficLoadPct');
  const [sortAsc, setSortAsc] = useState(false);

  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [siteDraft, setSiteDraft] = useState<Omit<RfSite, 'id' | 'appId' | 'updatedAt'>>(DEFAULT_SITE_DRAFT);
  const [genericFormDrafts, setGenericFormDrafts] = useState<Record<string, Record<string, unknown>>>({});
  const [genericEditingIds, setGenericEditingIds] = useState<Record<string, string | null>>({});
  const [genericFormFeedback, setGenericFormFeedback] = useState<Record<string, { ok: boolean; text: string } | null>>({});
  const [formSaving, setFormSaving] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [dragOverSlot, setDragOverSlot] = useState<ScreenSlot | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const screenFetchActions = useMemo(
    () => actions.filter((a) => a.screenId === screen.id && a.scope === 'fetch_data'),
    [actions, screen.id]
  );

  function resolveScopePath(expr: string): unknown {
    const trimmed = expr.trim();
    if (!trimmed) return undefined;
    if (trimmed in screenDataScope) return screenDataScope[trimmed];
    const parts = trimmed.split('.');
    for (let i = parts.length; i >= 1; i--) {
      const prefix = parts.slice(0, i).join('.');
      if (prefix in screenDataScope) {
        let cur: unknown = screenDataScope[prefix];
        let ok = true;
        for (let j = i; j < parts.length; j++) {
          if (parts[j] === 'length' && Array.isArray(cur)) {
            cur = cur.length;
          } else if (cur && typeof cur === 'object' && parts[j] in (cur as Record<string, unknown>)) {
            cur = (cur as Record<string, unknown>)[parts[j]];
          } else {
            ok = false;
            break;
          }
        }
        if (ok) return cur;
      }
    }
    return undefined;
  }

  function resolveIterableSource(widget: WidgetNode): {
    items: unknown[];
    sourceLabel: string;
    isRfSiteShape: boolean;
  } {
    const srcExpr = String(
      widget.binding?.sourceExpression || widget.props.sourceExpression || ''
    ).trim();

    let rawItems: unknown[] | null = null;
    let sourceLabel = 'RfSite';

    if (srcExpr) {
      sourceLabel = srcExpr;
      if (srcExpr.startsWith('[')) {
        try {
          const parsed = JSON.parse(srcExpr);
          if (Array.isArray(parsed)) rawItems = parsed;
        } catch {
          // ignore malformed literal
        }
      } else if (srcExpr.startsWith('entity:')) {
        const entId = srcExpr.slice(7);
        const ent = entities.find((e) => e.id === entId || e.name === entId);
        if (ent) {
          sourceLabel = ent.name;
          if (ent.name === 'RfSite') {
            rawItems = rfSites;
          } else {
            rawItems = (recordsByEntity[ent.id] || []).map((r) => ({ Id: r.id, ...r.data }));
          }
        }
      } else {
        const resolved = resolveScopePath(srcExpr);
        if (Array.isArray(resolved)) {
          rawItems = resolved;
        } else if (resolved && typeof resolved === 'object') {
          const firstArr = Object.values(resolved as Record<string, unknown>).find((v) =>
            Array.isArray(v)
          );
          if (Array.isArray(firstArr)) rawItems = firstArr;
        } else {
          // Also check if srcExpr matches a screen variable default JSON array
          const sv = screen.variables.find((v) => v.name === srcExpr);
          if (sv?.defaultValue?.trim().startsWith('[')) {
            try {
              const parsed = JSON.parse(sv.defaultValue);
              if (Array.isArray(parsed)) rawItems = parsed;
            } catch {
              // ignore
            }
          }
          // Fallback if FetchData references RfSite and hasn't returned yet
          if (!rawItems && srcExpr.includes('RfSites')) {
            rawItems = rfSites;
          }
        }
      }
    } else if (widget.binding?.variableName) {
      sourceLabel = widget.binding.variableName;
      const val = resolveScopePath(widget.binding.variableName);
      if (Array.isArray(val)) rawItems = val;
    } else if (widget.binding?.entityId) {
      const ent = entities.find((e) => e.id === widget.binding?.entityId);
      if (ent) {
        sourceLabel = ent.name;
        rawItems =
          ent.name === 'RfSite'
            ? rfSites
            : (recordsByEntity[ent.id] || []).map((r) => ({ Id: r.id, ...r.data }));
      }
    } else if (widget.binding?.queryId) {
      const qObj = queries.find((q) => q.id === widget.binding?.queryId);
      if (qObj) {
        sourceLabel = qObj.name;
        const fromScope = resolveScopePath(`${qObj.name}.List`);
        if (Array.isArray(fromScope)) rawItems = fromScope;
      }
    }

    if (rawItems === null) {
      rawItems = srcExpr ? [] : rfSites;
    }

    const first = rawItems[0];
    const isRfSiteShape = Boolean(
      first &&
        typeof first === 'object' &&
        !Array.isArray(first) &&
        ('siteCode' in first || 'SiteCode' in first) &&
        ('txPowerDbm' in first || 'TxPowerDbm' in first || 'frequencyMhz' in first || 'FrequencyMhz' in first)
    );

    return { items: rawItems, sourceLabel, isRfSiteShape };
  }

  function toRfSiteNormalized(raw: Record<string, unknown>, idx: number): RfSite {
    return {
      id: String(raw.id ?? raw.Id ?? `row-${idx}`),
      appId: String(raw.appId ?? app.id),
      siteCode: String(raw.siteCode ?? raw.SiteCode ?? `SITE-${idx + 1}`),
      siteName: String(raw.siteName ?? raw.SiteName ?? ''),
      region: String(raw.region ?? raw.Region ?? ''),
      technology: (raw.technology ?? raw.Technology ?? '4G LTE') as RfTechnology,
      latitude: Number(raw.latitude ?? raw.Latitude ?? -6.2),
      longitude: Number(raw.longitude ?? raw.Longitude ?? 106.8),
      frequencyMhz: Number(raw.frequencyMhz ?? raw.FrequencyMhz ?? 1800),
      txPowerDbm: Number(raw.txPowerDbm ?? raw.TxPowerDbm ?? 43),
      antennaGainDbi: Number(raw.antennaGainDbi ?? raw.AntennaGainDbi ?? 17.5),
      cableLossDb: Number(raw.cableLossDb ?? raw.CableLossDb ?? 2),
      antennaHeightM: Number(raw.antennaHeightM ?? raw.AntennaHeightM ?? 35),
      azimuthDeg: Number(raw.azimuthDeg ?? raw.AzimuthDeg ?? 0),
      beamwidthDeg: Number(raw.beamwidthDeg ?? raw.BeamwidthDeg ?? 120),
      clutterType: (raw.clutterType ?? raw.ClutterType ?? 'Urban') as RfClutterType,
      status: (raw.status ?? raw.Status ?? 'Active') as RfSiteStatus,
      trafficLoadPct: Number(raw.trafficLoadPct ?? raw.TrafficLoadPct ?? 0),
      updatedAt: String(raw.updatedAt ?? ''),
    };
  }

  const frameWidthClass =
    viewport === 'mobile'
      ? 'w-[375px] max-w-full'
      : viewport === 'tablet'
      ? 'w-[768px] max-w-full'
      : 'w-full max-w-[1040px]';

  const navScreens = useMemo(
    () => allScreens.filter((s) => s.flowName === 'MainFlow' || s.flowName === 'TanpaKodeMaps'),
    [allScreens]
  );

  const openTicketCount = useMemo(() => {
    const ticketEntity = entities.find((e) => e.name === 'MaintenanceTicket');
    if (!ticketEntity) return 0;
    const rows = recordsByEntity[ticketEntity.id] || [];
    return rows.filter((r) => String(r.data.Status || '') !== 'Resolved').length;
  }, [entities, recordsByEntity]);

  const kpiMetrics = useMemo(() => {
    const active = rfSites.filter((s) => s.status === 'Active');
    const meanEirp =
      active.length > 0
        ? active.reduce((acc, s) => acc + (s.txPowerDbm + s.antennaGainDbi - s.cableLossDb), 0) /
          active.length
        : 0;
    const meanLoad =
      active.length > 0
        ? active.reduce((acc, s) => acc + s.trafficLoadPct, 0) / active.length
        : 0;
    return {
      sites_active: `${active.length} / ${rfSites.length}`,
      avg_eirp: meanEirp.toFixed(1),
      avg_load: meanLoad.toFixed(1),
      open_tickets: String(openTicketCount),
    };
  }, [rfSites, openTicketCount]);

  const filteredSortedSites = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return rfSites
      .filter((s) => {
        if (tableTech !== 'All' && s.technology !== tableTech) return false;
        if (!q) return true;
        return (
          s.siteCode.toLowerCase().includes(q) ||
          s.siteName.toLowerCase().includes(q) ||
          s.region.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'siteCode') cmp = a.siteCode.localeCompare(b.siteCode);
        else cmp = Number(a[sortField]) - Number(b[sortField]);
        return sortAsc ? cmp : -cmp;
      });
  }, [rfSites, tableSearch, tableTech, sortField, sortAsc]);

  function findWidgetPath(nodes: WidgetNode[], targetId: string | null, trail: WidgetNode[] = []): WidgetNode[] {
    if (!targetId) return [];
    for (const n of nodes) {
      if (n.id === targetId) return [...trail, n];
      if (n.children) {
        const sub = findWidgetPath(n.children, targetId, [...trail, n]);
        if (sub.length > 0) return sub;
      }
    }
    return [];
  }

  const selectedPath = useMemo(
    () => findWidgetPath(screen.widgets, selectedWidgetId),
    [screen.widgets, selectedWidgetId]
  );

  function handleSlotDrop(e: React.DragEvent, slot: ScreenSlot) {
    e.preventDefault();
    e.stopPropagation();
    setDragOverSlot(null);
    const widgetType = e.dataTransfer.getData('application/tanpakode-widget') as WidgetType;
    if (widgetType) {
      onDropNewWidget(widgetType, slot);
    }
  }

  function openSiteInForm(site: RfSite) {
    setEditingSiteId(site.id);
    setSiteDraft({
      siteCode: site.siteCode,
      siteName: site.siteName,
      region: site.region,
      technology: site.technology,
      latitude: site.latitude,
      longitude: site.longitude,
      frequencyMhz: site.frequencyMhz,
      txPowerDbm: site.txPowerDbm,
      antennaGainDbi: site.antennaGainDbi,
      cableLossDb: site.cableLossDb,
      antennaHeightM: site.antennaHeightM,
      azimuthDeg: site.azimuthDeg,
      beamwidthDeg: site.beamwidthDeg,
      clutterType: site.clutterType,
      status: site.status,
      trafficLoadPct: site.trafficLoadPct,
    });
    setFormFeedback(null);
    const detailScreen = allScreens.find((s) => s.screenType === 'detail');
    if (detailScreen) onSwitchScreen(detailScreen.id);
  }

  async function handleFormSubmit(e: React.FormEvent, onClickActionId?: string) {
    e.preventDefault();
    setFormFeedback(null);
    setFormSaving(true);
    try {
      if (onClickActionId) {
        onRunClientAction(onClickActionId, {
          TxPowerDbm: siteDraft.txPowerDbm,
          FrequencyMhz: siteDraft.frequencyMhz,
        });
      }
      await onSaveRfSite(editingSiteId ? { id: editingSiteId, ...siteDraft } : siteDraft);
      setFormFeedback({
        ok: true,
        text: editingSiteId
          ? `Updated ${siteDraft.siteCode} in PostgreSQL.`
          : `Created new RF site ${siteDraft.siteCode} in PostgreSQL.`,
      });
    } catch (err) {
      setFormFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to save RF site.',
      });
    } finally {
      setFormSaving(false);
    }
  }

  function renderWidget(widget: WidgetNode): React.ReactNode {
    const isSelected = !isLivePreview && selectedWidgetId === widget.id;
    const widgetStyle = buildWidgetInlineStyle(widget.styles);
    const customClass = widget.styles.styleClasses || '';

    const wrapSelectable = (content: React.ReactNode) => {
      if (isLivePreview) return content;
      const boundBtnAction = widget.onClickActionId
        ? actions.find((a) => a.id === widget.onClickActionId)
        : null;
      return (
        <div
          key={widget.id}
          onClick={(e) => {
            e.stopPropagation();
            onSelectWidget(widget);
          }}
          onDoubleClick={(e) => {
            if ((widget.type === 'button' || widget.type === 'link') && onOpenOrCreateButtonAction) {
              e.stopPropagation();
              onOpenOrCreateButtonAction(widget);
            }
          }}
          className={`relative group/w transition-all ${
            isSelected
              ? 'ring-2 ring-[#0066CC] ring-offset-1 rounded-[2px]'
              : 'hover:ring-1 hover:ring-[#93C5FD] rounded-[2px]'
          }`}
        >
          {isSelected && (
            <div className="absolute -top-5 left-0 z-20 flex items-center gap-1 bg-[#0066CC] text-white text-[10px] font-medium px-1.5 py-0.5 rounded-[2px] shadow-xs whitespace-nowrap">
              <span className="uppercase tracking-wider font-mono text-[9px]">{widget.type}</span>
              <span>{widget.name}</span>
              {(widget.type === 'button' || widget.type === 'link') && onOpenOrCreateButtonAction && (
                <button
                  type="button"
                  title={
                    boundBtnAction
                      ? `Open Screen Action ${boundBtnAction.name}`
                      : 'Create Screen Action for OnClick'
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenOrCreateButtonAction(widget);
                  }}
                  className="ml-1 px-1.5 py-0.2 bg-[#E07A22] hover:bg-[#C96715] text-white rounded-[2px] font-mono text-[9.5px] cursor-pointer"
                >
                  {boundBtnAction ? `⚡ ${boundBtnAction.name}` : '+ Screen Action'}
                </button>
              )}
              <button
                type="button"
                title="Remove widget"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteWidget(widget.id);
                }}
                className="ml-1 hover:text-red-200 cursor-pointer"
              >
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            </div>
          )}
          {content}
        </div>
      );
    };

    switch (widget.type) {
      case 'text': {
        const text = String(widget.props.text || widget.name);
        const variant = String(widget.props.variant || 'body');
        if (variant === 'h1') {
          return wrapSelectable(
            <h1
              className={`text-[20px] font-semibold tracking-tight text-[#111827] ${customClass}`}
              style={widgetStyle}
            >
              {text}
            </h1>
          );
        }
        return wrapSelectable(
          <p className={`text-[12.5px] text-[#4B5563] ${customClass}`} style={widgetStyle}>
            {text}
          </p>
        );
      }

      case 'label': {
        return wrapSelectable(
          <label
            className={`inline-block text-[12px] font-semibold text-[#374151] ${customClass}`}
            style={widgetStyle}
          >
            {String(widget.props.text || widget.props.label || widget.name)}
          </label>
        );
      }

      case 'link': {
        return wrapSelectable(
          <button
            type="button"
            onClick={(e) => {
              if (!isLivePreview) return;
              e.stopPropagation();
              if (widget.onClickActionId) {
                onRunClientAction(widget.onClickActionId, {});
              }
            }}
            style={widgetStyle}
            className={`text-[12.5px] font-medium text-[#0052CC] hover:underline cursor-pointer ${customClass}`}
          >
            {String(widget.props.text || widget.props.label || widget.name)}
          </button>
        );
      }

      case 'expression': {
        const expr = String(widget.props.expression || 'GetActiveRfSites.Count');
        const resolved = resolveScopePath(expr);
        const displayLive =
          resolved !== undefined
            ? Array.isArray(resolved)
              ? `${resolved.length} items`
              : typeof resolved === 'object' && resolved !== null
              ? JSON.stringify(resolved)
              : String(resolved)
            : `${rfSites.length} records`;
        return wrapSelectable(
          <span
            style={widgetStyle}
            className={`inline-block px-2 py-0.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-[2px] text-[12px] font-mono text-[#1D4ED8] ${customClass}`}
          >
            {isLivePreview || resolved !== undefined ? displayLive : `[${expr}]`}
          </span>
        );
      }

      case 'button': {
        const label = String(widget.props.label || 'Button');
        const variant = String(widget.props.variant || 'primary');
        const targetScreenName = widget.props.navigateToScreen
          ? String(widget.props.navigateToScreen)
          : '';
        return wrapSelectable(
          <button
            type="button"
            onClick={(e) => {
              if (!isLivePreview) return;
              e.stopPropagation();
              if (widget.onClickActionId) {
                onRunClientAction(widget.onClickActionId, { SessionId: '' });
              }
              if (targetScreenName) {
                const target = allScreens.find((s) => s.name === targetScreenName);
                if (target) {
                  if (target.screenType === 'detail' && label.toLowerCase().includes('register')) {
                    setEditingSiteId(null);
                    setSiteDraft(DEFAULT_SITE_DRAFT);
                  }
                  onSwitchScreen(target.id);
                }
              }
            }}
            style={widgetStyle}
            className={`px-3.5 py-1.5 text-[12.5px] font-medium rounded-[3px] whitespace-nowrap cursor-pointer transition-colors ${
              variant === 'secondary'
                ? 'bg-white text-[#0052CC] border border-[#0052CC] hover:bg-[#F3F4F6]'
                : 'bg-[#0052CC] text-white hover:bg-[#0747A6]'
            } ${customClass}`}
          >
            {label}
          </button>
        );
      }

      case 'button_group': {
        return wrapSelectable(
          <div
            style={widgetStyle}
            className={`inline-flex rounded-[3px] border border-[#D1D5DB] overflow-hidden divide-x divide-[#D1D5DB] bg-white ${customClass}`}
          >
            {['All', '5G NR', '4G LTE'].map((lbl, idx) => (
              <button
                key={lbl}
                type="button"
                onClick={(e) => {
                  if (!isLivePreview) return;
                  e.stopPropagation();
                  setTableTech(lbl);
                }}
                className={`px-3 py-1.5 text-[11.5px] font-medium cursor-pointer ${
                  (tableTech === lbl || (idx === 0 && tableTech === 'All'))
                    ? 'bg-[#EFF6FF] text-[#0052CC]'
                    : 'text-[#374151] hover:bg-[#F9FAFB]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        );
      }

      case 'container': {
        const cols = widget.styles.columns || 2;
        const gridCls =
          viewport === 'mobile'
            ? 'grid-cols-1'
            : cols === 4
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
            : cols === 3
            ? 'grid-cols-1 sm:grid-cols-3'
            : cols === 1
            ? 'grid-cols-1'
            : 'grid-cols-1 sm:grid-cols-2';
        return wrapSelectable(
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const wt = e.dataTransfer.getData('application/tanpakode-widget') as WidgetType;
              if (wt) onDropNewWidget(wt, widget.slot, widget.id);
            }}
            style={widgetStyle}
            className={`grid ${gridCls} gap-3 p-1 ${customClass}`}
          >
            {(widget.children || []).length === 0 ? (
              <div className="col-span-full border border-dashed border-[#CBD5E1] rounded-[3px] py-4 text-center text-[11.5px] text-[#9CA3AF]">
                Drop widgets inside {widget.name}
              </div>
            ) : (
              (widget.children || []).map((child) => renderWidget(child))
            )}
          </div>
        );
      }

      case 'kpi_card': {
        const metricKey = String(widget.props.metric || 'sites_active') as keyof typeof kpiMetrics;
        const value = kpiMetrics[metricKey] ?? '0';
        const unit = String(widget.props.unit || '');
        return wrapSelectable(
          <div
            style={widgetStyle}
            className={`bg-white border border-[#E5E7EB] rounded-[4px] p-3.5 ${customClass}`}
          >
            <div className="text-[11.5px] font-medium text-[#6B7280]">
              {String(widget.props.title || widget.name)}
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-[22px] font-semibold font-mono text-[#111827] tabular-nums">
                {value}
              </span>
              {unit && <span className="text-[11.5px] text-[#6B7280]">{unit}</span>}
            </div>
            {widget.props.subtitle && (
              <div className="mt-1 text-[11px] text-[#9CA3AF]">
                {String(widget.props.subtitle)}
              </div>
            )}
          </div>
        );
      }

      case 'chart': {
        const maxLoad = 100;
        return wrapSelectable(
          <div
            style={widgetStyle}
            className={`bg-white border border-[#E5E7EB] rounded-[4px] p-4 ${customClass}`}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[13.5px] font-semibold text-[#111827]">
                {String(widget.props.title || 'Traffic Load & EIRP by Site')}
              </h3>
              <span className="text-[11px] font-mono text-[#6B7280]">
                {rfSites.length} base stations
              </span>
            </div>
            <div className="space-y-2.5">
              {rfSites.slice(0, 6).map((site) => {
                const eirp = (site.txPowerDbm + site.antennaGainDbi - site.cableLossDb).toFixed(1);
                const pct = Math.min(100, Math.max(4, (site.trafficLoadPct / maxLoad) * 100));
                return (
                  <div key={site.id} className="grid grid-cols-12 items-center gap-2 text-[11.5px]">
                    <div className="col-span-4 sm:col-span-3 font-mono font-medium text-[#374151] truncate">
                      {site.siteCode}
                    </div>
                    <div className="col-span-5 sm:col-span-6 h-4 bg-[#F3F4F6] rounded-[2px] overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            site.trafficLoadPct >= 80
                              ? '#E07A22'
                              : site.status === 'Active'
                              ? '#0052CC'
                              : '#9CA3AF',
                        }}
                      />
                    </div>
                    <div className="col-span-3 text-right font-mono text-[#374151] tabular-nums">
                      {site.trafficLoadPct}% · {eirp} dBm
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      case 'rf_map': {
        return wrapSelectable(
          <RfCoverageMap
            sites={rfSites}
            heightPx={Number(widget.props.heightPx || 380)}
            defaultModel={(widget.props.propagationModel as PropagationModel) || 'COST231_HATA'}
            showHeatmapDefault={widget.props.showHeatmap !== false}
            showSectorsDefault={widget.props.showSectors !== false}
            selectedSiteId={editingSiteId}
            onSelectSite={(site) => {
              setEditingSiteId(site.id);
              setSiteDraft({
                siteCode: site.siteCode,
                siteName: site.siteName,
                region: site.region,
                technology: site.technology,
                latitude: site.latitude,
                longitude: site.longitude,
                frequencyMhz: site.frequencyMhz,
                txPowerDbm: site.txPowerDbm,
                antennaGainDbi: site.antennaGainDbi,
                cableLossDb: site.cableLossDb,
                antennaHeightM: site.antennaHeightM,
                azimuthDeg: site.azimuthDeg,
                beamwidthDeg: site.beamwidthDeg,
                clutterType: site.clutterType,
                status: site.status,
                trafficLoadPct: site.trafficLoadPct,
              });
            }}
          />
        );
      }

      case 'table': {
        const { items, sourceLabel, isRfSiteShape } = resolveIterableSource(widget);

        if (isRfSiteShape || (items.length === 0 && sourceLabel === 'RfSite')) {
          const normalizedSites = items.map((item, idx) =>
            toRfSiteNormalized((item || {}) as Record<string, unknown>, idx)
          );
          const q = tableSearch.trim().toLowerCase();
          const displayedSites = normalizedSites
            .filter((s) => {
              if (tableTech !== 'All' && s.technology !== tableTech) return false;
              if (!q) return true;
              return (
                s.siteCode.toLowerCase().includes(q) ||
                s.siteName.toLowerCase().includes(q) ||
                s.region.toLowerCase().includes(q)
              );
            })
            .sort((a, b) => {
              let cmp = 0;
              if (sortField === 'siteCode') cmp = a.siteCode.localeCompare(b.siteCode);
              else cmp = Number(a[sortField]) - Number(b[sortField]);
              return sortAsc ? cmp : -cmp;
            });

          return wrapSelectable(
            <div
              style={widgetStyle}
              className={`bg-white border border-[#E5E7EB] rounded-[4px] overflow-hidden ${customClass}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F8F9FA] border-b border-[#E5E7EB]">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <div className="relative flex-1 max-w-[260px]">
                    <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={tableSearch}
                      onChange={(e) => setTableSearch(e.target.value)}
                      placeholder="Filter by code, site, region..."
                      className="w-full h-8 pl-8 pr-2.5 text-[12px] bg-white border border-[#D1D5DB] rounded-[3px] focus:outline-none focus:border-[#0052CC]"
                    />
                  </div>
                  <span className="hidden md:inline text-[10.5px] font-mono text-[#0F766E]">
                    {fetchLoading ? 'Fetching...' : `${sourceLabel} (${displayedSites.length})`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={tableTech}
                    onChange={(e) => setTableTech(e.target.value)}
                    className="h-8 px-2.5 text-[12px] bg-white border border-[#D1D5DB] rounded-[3px] focus:outline-none focus:border-[#0052CC]"
                  >
                    <option value="All">All Tech</option>
                    <option value="5G NR">5G NR</option>
                    <option value="4G LTE">4G LTE</option>
                    <option value="LoRaWAN">LoRaWAN</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSiteId(null);
                      setSiteDraft(DEFAULT_SITE_DRAFT);
                      const detail = allScreens.find((s) => s.screenType === 'detail');
                      if (detail) onSwitchScreen(detail.id);
                    }}
                    className="h-8 px-2.5 text-[12px] font-medium bg-[#0052CC] text-white rounded-[3px] hover:bg-[#0747A6] flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Site
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[#4B5563]">
                      <th className="py-2 px-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            if (sortField === 'siteCode') setSortAsc((v) => !v);
                            else {
                              setSortField('siteCode');
                              setSortAsc(true);
                            }
                          }}
                          className="inline-flex items-center gap-1 cursor-pointer hover:text-[#111827]"
                        >
                          Site Code <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-2 px-3 font-semibold">Site Name</th>
                      <th className="py-2 px-3 font-semibold">Tech</th>
                      <th className="py-2 px-3 font-semibold text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (sortField === 'frequencyMhz') setSortAsc((v) => !v);
                            else {
                              setSortField('frequencyMhz');
                              setSortAsc(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 cursor-pointer hover:text-[#111827]"
                        >
                          Freq (MHz) <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-2 px-3 font-semibold text-right">EIRP (dBm)</th>
                      <th className="py-2 px-3 font-semibold text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (sortField === 'trafficLoadPct') setSortAsc((v) => !v);
                            else {
                              setSortField('trafficLoadPct');
                              setSortAsc(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 cursor-pointer hover:text-[#111827]"
                        >
                          Load <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-2 px-3 font-semibold">Status</th>
                      <th className="py-2 px-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {displayedSites.map((site) => {
                      const eirp = (
                        site.txPowerDbm +
                        site.antennaGainDbi -
                        site.cableLossDb
                      ).toFixed(1);
                      return (
                        <tr key={site.id} className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="py-2 px-3 font-mono font-semibold text-[#0052CC]">
                            {site.siteCode}
                          </td>
                          <td className="py-2 px-3 text-[#111827]">
                            <div>{site.siteName}</div>
                            <div className="text-[10.5px] text-[#6B7280]">{site.region}</div>
                          </td>
                          <td className="py-2 px-3 font-mono text-[#374151]">
                            {site.technology}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {site.frequencyMhz}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {eirp}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {site.trafficLoadPct}%
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`text-[11px] font-medium ${
                                site.status === 'Active'
                                  ? 'text-[#16A34A]'
                                  : site.status === 'Maintenance'
                                  ? 'text-[#D97706]'
                                  : 'text-[#6B7280]'
                              }`}
                            >
                              {site.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openSiteInForm(site)}
                                className="px-2 py-1 text-[11px] font-medium text-[#0052CC] hover:bg-[#EFF6FF] rounded-[2px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteRfSite(site.id)}
                                className="p-1 text-[#DC2626] hover:bg-[#FEF2F2] rounded-[2px] cursor-pointer"
                                title="Delete RF Site"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {displayedSites.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-[#6B7280]">
                          No RF sites match the current filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // Universal Iterable Table (works with any FetchData output, Screen List Variable, Entity, or Primitive Array)
        const q = tableSearch.trim().toLowerCase();
        const normalizedObjects = items.map((item, idx) =>
          item && typeof item === 'object' && !Array.isArray(item)
            ? (item as Record<string, unknown>)
            : { Index: idx + 1, Value: item }
        );
        const cols =
          normalizedObjects.length > 0
            ? Object.keys(normalizedObjects[0]).filter((k) => k !== 'Id' && k !== 'id').slice(0, 8)
            : ['Item'];
        const filteredRows = q
          ? normalizedObjects.filter((row) =>
              cols.some((c) => String(row[c] ?? '').toLowerCase().includes(q))
            )
          : normalizedObjects;

        return wrapSelectable(
          <div
            style={widgetStyle}
            className={`bg-white border border-[#E5E7EB] rounded-[4px] overflow-hidden ${customClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#F8F9FA] border-b border-[#E5E7EB]">
              <div className="text-[12.5px] font-semibold text-[#111827] flex items-center gap-2">
                <span>
                  {(() => {
                    const rawTitle = String(widget.props.title || '').trim();
                    if (!rawTitle || (rawTitle === 'RF Base Stations' && !isRfSiteShape)) {
                      return sourceLabel && sourceLabel !== 'No Source' ? sourceLabel : 'Data Table';
                    }
                    return rawTitle;
                  })()}
                </span>
                <span className="text-[10.5px] font-mono font-normal text-[#0F766E]">
                  {fetchLoading ? 'Fetching OnReady...' : `${sourceLabel} · ${filteredRows.length} rows`}
                </span>
              </div>
              <div className="relative w-48">
                <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Search iterable..."
                  className="w-full h-7 pl-7 pr-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[3px] focus:outline-none focus:border-[#0052CC]"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[#4B5563]">
                    {cols.map((col) => (
                      <th key={col} className="py-2 px-3 font-semibold whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {filteredRows.map((row, idx) => (
                    <tr key={String(row.Id ?? row.id ?? idx)} className="hover:bg-[#F8FAFC]">
                      {cols.map((col) => {
                        const val = row[col];
                        const formatted =
                          val === null || val === undefined
                            ? '—'
                            : typeof val === 'object'
                            ? JSON.stringify(val)
                            : String(val);
                        return (
                          <td key={col} className="py-2 px-3 text-[#111827] font-mono text-[11.5px]">
                            {formatted}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={Math.max(1, cols.length)} className="py-6 text-center text-[#6B7280]">
                        {fetchLoading
                          ? `Executing OnReady FetchData (${sourceLabel})...`
                          : `No iterable records in "${sourceLabel}".`}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      }

      case 'form': {
        if (widget.props.mode === 'auth-card') {
          return wrapSelectable(
            <div className="w-full min-h-[460px] bg-[#0052CC] flex items-center justify-center p-6 rounded-[2px]">
              <div className="w-full max-w-[360px] bg-white rounded-[3px] shadow-lg p-7">
                <div className="flex flex-col items-center mb-5">
                  <div className="w-10 h-10 rounded-lg bg-[#0052CC] flex items-center justify-center mb-2.5">
                    <span className="text-white font-bold text-[14px]">Tk</span>
                  </div>
                  <div className="text-[16px] font-semibold text-[#111827]">
                    {String(widget.props.title || 'Application Title')}
                  </div>
                </div>
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-[11.5px] text-[#6B7280] mb-1">Name</label>
                    <input
                      type="text"
                      readOnly
                      value={user.name}
                      className="w-full py-1.5 text-[13px] border-0 border-b border-[#D1D5DB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] text-[#6B7280] mb-1">Email</label>
                    <input
                      type="email"
                      readOnly
                      value={user.email}
                      className="w-full py-1.5 text-[13px] border-0 border-b border-[#D1D5DB] focus:outline-none"
                    />
                  </div>
                  <div className="pt-2 space-y-2">
                    <button
                      type="button"
                      className="w-full h-9 bg-[#0052CC] text-white text-[13px] font-medium rounded-[3px]"
                    >
                      {String(widget.props.submitLabel || 'Sign up')}
                    </button>
                    <button
                      type="button"
                      className="w-full h-9 bg-white text-[#0052CC] border border-[#0052CC] text-[13px] font-medium rounded-[3px]"
                    >
                      {String(widget.props.cancelLabel || 'Cancel')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // Check if bound specifically to RfSite entity or starter RfSiteDetailForm
        const srcExpr = String(
          widget.binding?.sourceExpression || widget.props.sourceExpression || ''
        ).trim();

        let boundEntity: TkEntity | undefined = widget.binding?.entityId
          ? entities.find((en) => en.id === widget.binding?.entityId)
          : undefined;
        let boundStructure: TkStructure | undefined = widget.binding?.structureId
          ? structures.find((st) => st.id === widget.binding?.structureId)
          : undefined;
        let boundVariable = widget.binding?.variableName
          ? screen.variables.find((v) => v.name === widget.binding?.variableName)
          : undefined;

        if (srcExpr.startsWith('entity:')) {
          const eid = srcExpr.slice(7);
          boundEntity = entities.find((en) => en.id === eid || en.name === eid) || boundEntity;
        } else if (srcExpr.startsWith('structure:')) {
          const sid = srcExpr.slice(10);
          boundStructure = structures.find((st) => st.id === sid || st.name === sid) || boundStructure;
        } else if (!boundEntity && !boundStructure && srcExpr) {
          const matchingVar = screen.variables.find((v) => v.name === srcExpr);
          if (matchingVar) {
            boundVariable = matchingVar;
          }
        }

        if (boundVariable?.typeSpec?.targetKind === 'entity' && boundVariable.typeSpec.targetId) {
          boundEntity =
            entities.find((en) => en.id === boundVariable!.typeSpec!.targetId) || boundEntity;
        } else if (
          boundVariable?.typeSpec?.targetKind === 'structure' &&
          boundVariable.typeSpec.targetId
        ) {
          boundStructure =
            structures.find((st) => st.id === boundVariable!.typeSpec!.targetId) || boundStructure;
        }

        const isRfSiteForm =
          widget.name === 'RfSiteDetailForm' || boundEntity?.name === 'RfSite';

        if (isRfSiteForm) {
          return wrapSelectable(
            <form
              onSubmit={(e) => handleFormSubmit(e, widget.onClickActionId)}
              style={widgetStyle}
              className={`bg-white border border-[#E5E7EB] rounded-[4px] p-4 space-y-4 ${customClass}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
                <div>
                  <h3 className="text-[14px] font-semibold text-[#111827]">
                    {editingSiteId ? `Edit RF Site: ${siteDraft.siteCode}` : 'Register New RF Site'}
                  </h3>
                  <p className="text-[11.5px] text-[#6B7280]">
                    Bound to PostgreSQL entity RfSite · Validates via Client Action ValidateRfSite
                  </p>
                </div>
                {rfSites.length > 0 && (
                  <select
                    aria-label="Load existing site"
                    value={editingSiteId || ''}
                    onChange={(e) => {
                      const found = rfSites.find((s) => s.id === e.target.value);
                      if (found) openSiteInForm(found);
                      else {
                        setEditingSiteId(null);
                        setSiteDraft(DEFAULT_SITE_DRAFT);
                      }
                    }}
                    className="h-8 px-2.5 text-[12px] bg-white border border-[#D1D5DB] rounded-[3px]"
                  >
                    <option value="">+ New RF Site</option>
                    {rfSites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.siteCode} — {s.siteName}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {formFeedback && (
                <div
                  className={`px-3 py-2 rounded-[3px] text-[12px] flex items-center gap-2 border ${
                    formFeedback.ok
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                      : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                  }`}
                >
                  {formFeedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{formFeedback.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-[12px]">
                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Site Code</span>
                  <input
                    type="text"
                    required
                    value={siteDraft.siteCode}
                    onChange={(e) => setSiteDraft({ ...siteDraft, siteCode: e.target.value })}
                    placeholder="e.g. JKT-CTR-009"
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Site Name</span>
                  <input
                    type="text"
                    required
                    value={siteDraft.siteName}
                    onChange={(e) => setSiteDraft({ ...siteDraft, siteName: e.target.value })}
                    placeholder="Tower name"
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Region</span>
                  <input
                    type="text"
                    required
                    value={siteDraft.region}
                    onChange={(e) => setSiteDraft({ ...siteDraft, region: e.target.value })}
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Technology</span>
                  <select
                    value={siteDraft.technology}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, technology: e.target.value as RfTechnology })
                    }
                    className="w-full h-8 px-2 border border-[#D1D5DB] rounded-[3px] bg-white focus:outline-none focus:border-[#0052CC]"
                  >
                    <option value="5G NR">5G NR</option>
                    <option value="4G LTE">4G LTE</option>
                    <option value="LoRaWAN">LoRaWAN</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Latitude</span>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={siteDraft.latitude}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, latitude: Number(e.target.value) })
                    }
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Longitude</span>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={siteDraft.longitude}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, longitude: Number(e.target.value) })
                    }
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Frequency (MHz)</span>
                  <input
                    type="number"
                    required
                    value={siteDraft.frequencyMhz}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, frequencyMhz: Number(e.target.value) })
                    }
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Tx Power (dBm)</span>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={siteDraft.txPowerDbm}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, txPowerDbm: Number(e.target.value) })
                    }
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Antenna Gain (dBi)</span>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={siteDraft.antennaGainDbi}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, antennaGainDbi: Number(e.target.value) })
                    }
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Tower Height (m)</span>
                  <input
                    type="number"
                    required
                    value={siteDraft.antennaHeightM}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, antennaHeightM: Number(e.target.value) })
                    }
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Azimuth (°)</span>
                  <input
                    type="number"
                    min="0"
                    max="360"
                    required
                    value={siteDraft.azimuthDeg}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, azimuthDeg: Number(e.target.value) })
                    }
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Beamwidth (°)</span>
                  <input
                    type="number"
                    min="15"
                    max="360"
                    required
                    value={siteDraft.beamwidthDeg}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, beamwidthDeg: Number(e.target.value) })
                    }
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Clutter Model</span>
                  <select
                    value={siteDraft.clutterType}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, clutterType: e.target.value as RfClutterType })
                    }
                    className="w-full h-8 px-2 border border-[#D1D5DB] rounded-[3px] bg-white focus:outline-none focus:border-[#0052CC]"
                  >
                    <option value="Urban">Urban</option>
                    <option value="Suburban">Suburban</option>
                    <option value="Rural">Rural</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Operational Status</span>
                  <select
                    value={siteDraft.status}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, status: e.target.value as RfSiteStatus })
                    }
                    className="w-full h-8 px-2 border border-[#D1D5DB] rounded-[3px] bg-white focus:outline-none focus:border-[#0052CC]"
                  >
                    <option value="Active">Active</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Planned">Planned</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block font-medium text-[#374151] mb-1">Traffic Load (%)</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={siteDraft.trafficLoadPct}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, trafficLoadPct: Number(e.target.value) })
                    }
                    className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                <button
                  type="submit"
                  disabled={formSaving}
                  className="h-9 px-4 bg-[#0052CC] hover:bg-[#0747A6] text-white text-[12.5px] font-semibold rounded-[3px] cursor-pointer disabled:opacity-60"
                >
                  {formSaving
                    ? 'Saving to PostgreSQL...'
                    : String(widget.props.submitLabel || 'Save RF Site')}
                </button>
              </div>
            </form>
          );
        }

        // Dynamic Record-Driven Form (Entity, Structure, Screen Variable, FetchData Record, or JSON)
        let suppliedRecord: Record<string, unknown> | null = null;
        if (srcExpr && !srcExpr.startsWith('entity:') && !srcExpr.startsWith('structure:')) {
          if (srcExpr.startsWith('{')) {
            try {
              const parsed = JSON.parse(srcExpr);
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                suppliedRecord = parsed as Record<string, unknown>;
              }
            } catch {
              // ignore malformed literal
            }
          } else {
            const resolved = resolveScopePath(srcExpr);
            if (Array.isArray(resolved) && resolved[0] && typeof resolved[0] === 'object') {
              suppliedRecord = resolved[0] as Record<string, unknown>;
            } else if (resolved && typeof resolved === 'object') {
              suppliedRecord = resolved as Record<string, unknown>;
            } else if (boundVariable?.defaultValue?.trim().startsWith('{')) {
              try {
                const parsed = JSON.parse(boundVariable.defaultValue);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                  suppliedRecord = parsed as Record<string, unknown>;
                }
              } catch {
                // ignore
              }
            }
          }
        } else if (widget.binding?.variableName) {
          const resolved = resolveScopePath(widget.binding.variableName);
          if (resolved && typeof resolved === 'object' && !Array.isArray(resolved)) {
            suppliedRecord = resolved as Record<string, unknown>;
          }
        }

        type DynamicFormField = {
          name: string;
          dataType: string;
          isMandatory?: boolean;
          defaultValue?: string;
        };

        let formFields: DynamicFormField[] = [];
        let sourceTitle = '';
        let sourceSub = 'Unbound Form · Select an Entity, Structure, or Record in Properties';

        if (boundEntity) {
          sourceTitle = boundEntity.name;
          sourceSub = `Bound to PostgreSQL Entity "${boundEntity.name}"`;
          formFields = boundEntity.attributes
            .filter((attr) => !(attr.isPrimaryKey && attr.name.toLowerCase() === 'id'))
            .map((attr) => ({
              name: attr.name,
              dataType: attr.dataType,
              isMandatory: attr.isMandatory,
              defaultValue: attr.defaultValue,
            }));
        } else if (boundStructure) {
          sourceTitle = boundStructure.name;
          sourceSub = `Bound to Structure DTO "${boundStructure.name}"`;
          formFields = boundStructure.attributes.map((attr) => ({
            name: attr.name,
            dataType: attr.dataType,
            isMandatory: attr.isMandatory,
            defaultValue: attr.defaultValue,
          }));
        } else if (suppliedRecord) {
          sourceTitle = srcExpr || widget.binding?.variableName || 'Record';
          sourceSub = `Bound to Record "${sourceTitle}"`;
          formFields = Object.entries(suppliedRecord)
            .filter(([k]) => k.toLowerCase() !== 'id')
            .map(([k, val]) => ({
              name: k,
              dataType:
                typeof val === 'boolean'
                  ? 'Boolean'
                  : typeof val === 'number'
                  ? Number.isInteger(val)
                    ? 'Integer'
                    : 'Decimal'
                  : 'Text',
            }));
        }

        const entityRecords = boundEntity ? recordsByEntity[boundEntity.id] || [] : [];
        const activeEditId = genericEditingIds[widget.id] ?? null;
        const currentDraft = genericFormDrafts[widget.id] || {};
        const currentFeedback = genericFormFeedback[widget.id] || null;
        const formAction = widget.onClickActionId
          ? actions.find((a) => a.id === widget.onClickActionId)
          : null;

        const getFieldValue = (field: DynamicFormField): unknown => {
          if (field.name in currentDraft) return currentDraft[field.name];
          if (suppliedRecord && field.name in suppliedRecord) return suppliedRecord[field.name];
          if (field.defaultValue !== undefined && field.defaultValue !== '') {
            if (field.dataType === 'Boolean') return field.defaultValue === 'true';
            return field.defaultValue;
          }
          return field.dataType === 'Boolean' ? false : '';
        };

        const setFieldValue = (fieldName: string, val: unknown) => {
          setGenericFormDrafts((prev) => ({
            ...prev,
            [widget.id]: {
              ...(suppliedRecord || {}),
              ...(prev[widget.id] || {}),
              [fieldName]: val,
            },
          }));
        };

        const handleGenericSubmit = async (e: React.FormEvent) => {
          e.preventDefault();
          setGenericFormFeedback((prev) => ({ ...prev, [widget.id]: null }));
          const payload: Record<string, unknown> = {};
          for (const field of formFields) {
            const raw = getFieldValue(field);
            if (field.dataType === 'Boolean') {
              payload[field.name] = Boolean(raw);
            } else if (
              field.dataType === 'Integer' ||
              field.dataType === 'LongInteger' ||
              field.dataType === 'Decimal' ||
              field.dataType === 'Currency'
            ) {
              payload[field.name] = raw === '' || raw === null ? null : Number(raw);
            } else {
              payload[field.name] = raw ?? '';
            }
          }

          setFormSaving(true);
          try {
            if (widget.onClickActionId) {
              onRunClientAction(widget.onClickActionId, {
                ...payload,
                FormRecord: payload,
              });
            }
            if (boundEntity && onSaveEntityRecord) {
              await onSaveEntityRecord(boundEntity.id, payload, activeEditId || undefined);
              setGenericFormFeedback((prev) => ({
                ...prev,
                [widget.id]: {
                  ok: true,
                  text: activeEditId
                    ? `Updated ${boundEntity!.name} record in PostgreSQL.`
                    : `Created new ${boundEntity!.name} record in PostgreSQL.`,
                },
              }));
              if (!activeEditId) {
                setGenericFormDrafts((prev) => ({ ...prev, [widget.id]: {} }));
              }
            } else if (widget.onClickActionId) {
              setGenericFormFeedback((prev) => ({
                ...prev,
                [widget.id]: {
                  ok: true,
                  text: `Submitted form to ${formAction?.name || 'Action'}.`,
                },
              }));
            } else {
              setGenericFormFeedback((prev) => ({
                ...prev,
                [widget.id]: {
                  ok: true,
                  text: 'Form record validated (bind an Entity or OnSubmit Action to persist).',
                },
              }));
            }
          } catch (err) {
            setGenericFormFeedback((prev) => ({
              ...prev,
              [widget.id]: {
                ok: false,
                text: err instanceof Error ? err.message : 'Failed to submit form.',
              },
            }));
          } finally {
            setFormSaving(false);
          }
        };

        const rawFormTitle = String(widget.props.title || '').trim();
        const resolvedTitle =
          rawFormTitle && rawFormTitle !== 'RF Site Form' && rawFormTitle !== 'Detail Form'
            ? rawFormTitle
            : sourceTitle
            ? activeEditId
              ? `Edit ${sourceTitle}`
              : `${sourceTitle} Form`
            : 'Record Form';

        return wrapSelectable(
          <form
            onSubmit={handleGenericSubmit}
            onDragOver={(e) => {
              if (!isLivePreview) e.preventDefault();
            }}
            onDrop={(e) => {
              if (isLivePreview) return;
              e.preventDefault();
              e.stopPropagation();
              const wt = e.dataTransfer.getData('application/tanpakode-widget') as WidgetType;
              if (wt) onDropNewWidget(wt, widget.slot, widget.id);
            }}
            style={widgetStyle}
            className={`bg-white border border-[#E5E7EB] rounded-[4px] p-4 space-y-4 ${customClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
              <div>
                <h3 className="text-[14px] font-semibold text-[#111827]">{resolvedTitle}</h3>
                <p className="text-[11.5px] text-[#6B7280]">
                  {sourceSub}
                  {formAction ? ` · OnSubmit: ${formAction.name}` : ''}
                </p>
              </div>
              {boundEntity && entityRecords.length > 0 && (
                <select
                  aria-label={`Load existing ${boundEntity.name}`}
                  value={activeEditId || ''}
                  onChange={(e) => {
                    const recId = e.target.value;
                    if (!recId) {
                      setGenericEditingIds((prev) => ({ ...prev, [widget.id]: null }));
                      setGenericFormDrafts((prev) => ({ ...prev, [widget.id]: {} }));
                    } else {
                      const rec = entityRecords.find((r) => r.id === recId);
                      if (rec) {
                        setGenericEditingIds((prev) => ({ ...prev, [widget.id]: rec.id }));
                        setGenericFormDrafts((prev) => ({
                          ...prev,
                          [widget.id]: { ...rec.data },
                        }));
                      }
                    }
                    setGenericFormFeedback((prev) => ({ ...prev, [widget.id]: null }));
                  }}
                  className="h-8 px-2.5 text-[12px] bg-white border border-[#D1D5DB] rounded-[3px]"
                >
                  <option value="">+ New {boundEntity.name}</option>
                  {entityRecords.map((rec, idx) => {
                    const firstVal = Object.values(rec.data).find(
                      (v) => v !== null && v !== undefined && String(v).trim() !== ''
                    );
                    return (
                      <option key={rec.id} value={rec.id}>
                        {firstVal ? String(firstVal) : `${boundEntity!.name} #${idx + 1}`}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            {currentFeedback && (
              <div
                className={`px-3 py-2 rounded-[3px] text-[12px] flex items-center gap-2 border ${
                  currentFeedback.ok
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                }`}
              >
                {currentFeedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{currentFeedback.text}</span>
              </div>
            )}

            {formFields.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-[12px]">
                {formFields.map((field) => {
                  const val = getFieldValue(field);
                  const dt = field.dataType;
                  if (dt === 'Boolean') {
                    return (
                      <label
                        key={field.name}
                        className="flex items-center gap-2 pt-5 text-[#374151] font-medium cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) => setFieldValue(field.name, e.target.checked)}
                          className="w-4 h-4 accent-[#0052CC]"
                        />
                        <span>
                          {field.name}
                          {field.isMandatory ? ' *' : ''}
                        </span>
                      </label>
                    );
                  }
                  const inputType =
                    dt === 'Integer' || dt === 'LongInteger' || dt === 'Decimal' || dt === 'Currency'
                      ? 'number'
                      : dt === 'Date'
                      ? 'date'
                      : dt === 'DateTime'
                      ? 'datetime-local'
                      : field.name.toLowerCase().includes('email')
                      ? 'email'
                      : 'text';
                  return (
                    <label key={field.name} className="block">
                      <span className="block font-medium text-[#374151] mb-1">
                        {field.name}
                        {field.isMandatory ? <span className="text-[#DC2626] ml-0.5">*</span> : null}
                      </span>
                      <input
                        type={inputType}
                        step={dt === 'Decimal' || dt === 'Currency' ? '0.01' : undefined}
                        required={Boolean(field.isMandatory)}
                        value={val === null || val === undefined ? '' : String(val)}
                        onChange={(e) => setFieldValue(field.name, e.target.value)}
                        placeholder={`Enter ${field.name}...`}
                        className="w-full h-8 px-2.5 border border-[#D1D5DB] rounded-[3px] focus:outline-none focus:border-[#0052CC]"
                      />
                    </label>
                  );
                })}
              </div>
            ) : (!widget.children || widget.children.length === 0) ? (
              <div className="border border-dashed border-[#D1D5DB] rounded-[3px] p-4 text-center text-[11.5px] text-[#6B7280] bg-[#FAFAFA]">
                Bind a Record source (Entity, Structure, Screen Variable, or FetchData output) in Properties → <strong>Record / Data Source</strong>, or drop Input widgets here.
              </div>
            ) : null}

            {widget.children && widget.children.length > 0 && (
              <div className="space-y-3">
                {widget.children.map((ch) => renderWidget(ch))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
              <button
                type="submit"
                disabled={formSaving}
                className="h-9 px-4 bg-[#0052CC] hover:bg-[#0747A6] text-white text-[12.5px] font-semibold rounded-[3px] cursor-pointer disabled:opacity-60"
              >
                {formSaving
                  ? 'Saving...'
                  : String(widget.props.submitLabel || (activeEditId ? 'Update Record' : 'Submit'))}
              </button>
            </div>
          </form>
        );
      }

      case 'input':
      case 'textarea':
      case 'dropdown': {
        return wrapSelectable(
          <div style={widgetStyle} className={`space-y-1 ${customClass}`}>
            <label className="block text-[11.5px] font-medium text-[#374151]">
              {String(widget.props.label || widget.name)}
            </label>
            {widget.type === 'textarea' ? (
              <textarea
                rows={2}
                placeholder={String(widget.props.placeholder || 'Enter value...')}
                className="w-full p-2 text-[12.5px] border border-[#D1D5DB] rounded-[3px] bg-white"
              />
            ) : widget.type === 'dropdown' ? (
              <select className="w-full h-8 px-2 text-[12.5px] border border-[#D1D5DB] rounded-[3px] bg-white">
                <option>4G LTE</option>
                <option>5G NR</option>
                <option>LoRaWAN</option>
              </select>
            ) : (
              <input
                type="text"
                placeholder={String(widget.props.placeholder || 'Enter value...')}
                className="w-full h-8 px-2.5 text-[12.5px] border border-[#D1D5DB] rounded-[3px] bg-white"
              />
            )}
          </div>
        );
      }

      case 'switch':
      case 'checkbox': {
        return wrapSelectable(
          <label
            style={widgetStyle}
            className={`inline-flex items-center gap-2 text-[12.5px] text-[#374151] cursor-pointer ${customClass}`}
          >
            <input type="checkbox" defaultChecked className="rounded border-[#D1D5DB]" />
            <span>{String(widget.props.label || widget.name)}</span>
          </label>
        );
      }

      case 'radio_group': {
        return wrapSelectable(
          <div style={widgetStyle} className={`space-y-1.5 ${customClass}`}>
            <div className="text-[11.5px] font-medium text-[#374151]">
              {String(widget.props.label || widget.name)}
            </div>
            <div className="flex flex-wrap gap-3 text-[12px] text-[#374151]">
              {['Urban', 'Suburban', 'Rural'].map((opt, idx) => (
                <label key={opt} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" name={widget.id} defaultChecked={idx === 0} />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>
        );
      }

      case 'upload': {
        return wrapSelectable(
          <div
            style={widgetStyle}
            className={`border border-dashed border-[#CBD5E1] bg-[#FAFAFA] rounded-[4px] p-4 flex flex-col items-center justify-center gap-1.5 text-center ${customClass}`}
          >
            <UploadCloud className="w-5 h-5 text-[#0052CC]" />
            <div className="text-[12px] font-medium text-[#374151]">
              {String(widget.props.label || 'Drop drive-test CSV or click to upload')}
            </div>
            <div className="text-[10.5px] text-[#6B7280]">Max 10 MB · UTF-8</div>
          </div>
        );
      }

      case 'list': {
        const { items, sourceLabel } = resolveIterableSource(widget);
        const titleKey = String(widget.props.itemTitleField || '').trim();
        const subKey = String(widget.props.itemSubtitleField || '').trim();
        const metaKey = String(widget.props.itemMetaField || '').trim();

        const pickField = (obj: Record<string, unknown>, candidates: string[]) => {
          for (const k of candidates) {
            if (k && k in obj && obj[k] !== undefined && obj[k] !== '') {
              return String(obj[k]);
            }
          }
          return '';
        };

        return wrapSelectable(
          <div
            style={widgetStyle}
            className={`bg-white border border-[#E5E7EB] rounded-[4px] overflow-hidden ${customClass}`}
          >
            <div className="px-3 py-1.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#374151]">
                {String(widget.props.title || (sourceLabel && sourceLabel !== 'No Source' ? sourceLabel : widget.name))}
              </span>
              <span className="font-mono text-[#0F766E]">
                {fetchLoading ? 'Loading OnReady...' : `${sourceLabel} (${items.length})`}
              </span>
            </div>
            <div className="divide-y divide-[#F3F4F6]">
              {items.map((item, idx) => {
                if (item === null || typeof item !== 'object' || Array.isArray(item)) {
                  return (
                    <div
                      key={idx}
                      className="px-3 py-2 flex items-center justify-between text-[12px]"
                    >
                      <span className="text-[#111827] font-medium">{String(item ?? '')}</span>
                      <span className="font-mono text-[10.5px] text-[#9CA3AF]">#{idx + 1}</span>
                    </div>
                  );
                }
                const rec = item as Record<string, unknown>;
                const keys = Object.keys(rec).filter((k) => k !== 'Id' && k !== 'id');
                const primary =
                  (titleKey && pickField(rec, [titleKey])) ||
                  pickField(rec, ['SiteCode', 'siteCode', 'TicketNumber', 'Name', 'name', 'Title', 'title', 'Label', 'label']) ||
                  (keys[0] ? String(rec[keys[0]] ?? '') : `Item #${idx + 1}`);
                const secondary =
                  (subKey && pickField(rec, [subKey])) ||
                  pickField(rec, ['SiteName', 'siteName', 'Summary', 'Description', 'Region', 'region']) ||
                  (keys[1] ? String(rec[keys[1]] ?? '') : '');
                const meta =
                  (metaKey && pickField(rec, [metaKey])) ||
                  pickField(rec, ['Technology', 'technology', 'Severity', 'Status', 'status']) ||
                  (keys[2] ? String(rec[keys[2]] ?? '') : '');
                const loadPct = rec.TrafficLoadPct ?? rec.trafficLoadPct;
                return (
                  <div
                    key={String(rec.Id ?? rec.id ?? idx)}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-[12px] hover:bg-[#F9FAFB]"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-mono font-semibold text-[#0052CC] mr-2">
                        {primary}
                      </span>
                      {secondary && <span className="text-[#111827]">{secondary}</span>}
                    </div>
                    {(meta || loadPct !== undefined) && (
                      <span className="font-mono text-[11px] text-[#6B7280] shrink-0">
                        {meta}
                        {loadPct !== undefined ? ` · ${loadPct}%` : ''}
                      </span>
                    )}
                  </div>
                );
              })}
              {items.length === 0 && (
                <div className="px-3 py-5 text-center text-[11.5px] text-[#6B7280]">
                  {fetchLoading
                    ? `Fetching OnReady data (${sourceLabel})...`
                    : `No iterable items in "${sourceLabel}".`}
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'list_item': {
        return wrapSelectable(
          <div
            style={widgetStyle}
            className={`px-3 py-2 bg-white border border-[#E5E7EB] rounded-[3px] flex items-center justify-between text-[12px] ${customClass}`}
          >
            <span className="font-medium text-[#111827]">
              {String(widget.props.text || widget.name)}
            </span>
            <span className="text-[11px] font-mono text-[#6B7280]">Item</span>
          </div>
        );
      }

      case 'popover': {
        return wrapSelectable(
          <div style={widgetStyle} className={`inline-block ${customClass}`}>
            <button
              type="button"
              className="px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] font-medium text-[#374151] inline-flex items-center gap-1.5"
            >
              <span>{String(widget.props.label || widget.name)}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
            </button>
          </div>
        );
      }

      case 'icon': {
        return wrapSelectable(
          <span
            style={widgetStyle}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-[3px] bg-[#EFF6FF] text-[#0052CC] ${customClass}`}
          >
            <Radio className="w-4 h-4" />
          </span>
        );
      }

      case 'if': {
        return wrapSelectable(
          <div
            style={widgetStyle}
            className={`border border-[#BFDBFE] bg-[#EFF6FF]/60 rounded-[3px] p-2.5 space-y-1.5 ${customClass}`}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#1D4ED8]">
              <GitBranch className="w-3.5 h-3.5" />
              <span>If: {String(widget.props.condition || 'IsAuthorized')}</span>
            </div>
            <div className="bg-white border border-[#E5E7EB] rounded-[2px] px-2.5 py-2 text-[11.5px] text-[#4B5563]">
              True branch content
            </div>
          </div>
        );
      }

      default: {
        return wrapSelectable(
          <div
            style={widgetStyle}
            className={`px-3 py-2 border border-[#E5E7EB] bg-[#F9FAFB] rounded-[3px] text-[12px] text-[#374151] ${customClass}`}
          >
            <span className="font-semibold">{widget.name}</span>{' '}
            <span className="text-[#6B7280] font-mono text-[11px]">({widget.type})</span>
          </div>
        );
      }
    }
  }

  const breadcrumbsWidgets = screen.widgets.filter((w) => w.slot === 'breadcrumbs');
  const titleWidgets = screen.widgets.filter((w) => w.slot === 'title');
  const actionWidgets = screen.widgets.filter((w) => w.slot === 'actions');
  const mainWidgets = screen.widgets.filter((w) => w.slot === 'main');

  const renderDropSlot = (
    slot: ScreenSlot,
    placeholderText: string,
    widgets: WidgetNode[],
    minHeightClass: string
  ) => {
    const isDragTarget = dragOverSlot === slot;
    if (widgets.length === 0 && isLivePreview) return null;

    if (widgets.length === 0) {
      return (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverSlot(slot);
          }}
          onDragLeave={() => setDragOverSlot(null)}
          onDrop={(e) => handleSlotDrop(e, slot)}
          className={`border border-dashed rounded-[2px] flex items-center justify-center text-[11.5px] transition-colors ${minHeightClass} ${
            isDragTarget
              ? 'border-[#0052CC] bg-[#EFF6FF] text-[#0052CC]'
              : 'border-[#D1D5DB] bg-[#FAFAFA] text-[#9CA3AF]'
          }`}
        >
          {placeholderText}
        </div>
      );
    }

    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverSlot(slot);
        }}
        onDragLeave={() => setDragOverSlot(null)}
        onDrop={(e) => handleSlotDrop(e, slot)}
        className={`space-y-3 rounded-[2px] ${
          isDragTarget ? 'ring-2 ring-dashed ring-[#0052CC] bg-[#EFF6FF]/40 p-1' : ''
        }`}
      >
        {widgets.map((w) => renderWidget(w))}
      </div>
    );
  };

  return (
    <div
      className="flex-1 flex flex-col bg-[#E5E7EB]/60 overflow-hidden"
      onClick={() => onSelectWidget(null)}
    >
      {/* Simulated Device Viewport Container */}
      <div className="flex-1 overflow-auto p-3 sm:p-5 flex justify-center items-start">
        <div
          className={`${frameWidthClass} bg-white border border-[#D1D5DB] shadow-xs rounded-[2px] transition-all duration-200 overflow-hidden`}
        >
          {/* App Top Menu Layout (matching screenshot 1) */}
          {screen.layoutBlock !== 'Blank' && (
            <div className="border-b border-[#E5E7EB] bg-white px-4 h-[52px] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMobileMenuOpen((v) => !v);
                  }}
                  className="p-1 text-[#374151] hover:bg-[#F3F4F6] rounded-[3px] cursor-pointer"
                  aria-label="Toggle app menu"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="w-7 h-7 rounded-[4px] bg-[#1E3A6D] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {app.iconCode || 'Tk'}
                </div>
                <span className="text-[14px] font-semibold text-[#111827] truncate">
                  {app.name}
                </span>

                {/* Desktop App Navigation Links */}
                {viewport !== 'mobile' && (
                  <nav className="hidden md:flex items-center gap-4 ml-4 text-[12.5px] font-medium text-[#4B5563]">
                    {navScreens.slice(0, 5).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSwitchScreen(s.id);
                        }}
                        className={`py-1 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                          s.id === screen.id
                            ? 'border-[#0052CC] text-[#0052CC]'
                            : 'border-transparent hover:text-[#111827]'
                        }`}
                      >
                        {s.name}
                      </button>
                    ))}
                  </nav>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="w-7 h-7 rounded-full bg-[#0052CC] text-white text-[11px] font-semibold flex items-center justify-center">
                  {user.avatarInitials}
                </div>
                {viewport !== 'mobile' && (
                  <span className="text-[12px] font-medium text-[#0052CC] whitespace-nowrap">
                    {user.name}
                  </span>
                )}
                <LogOut className="w-3.5 h-3.5 text-[#0052CC]" />
              </div>
            </div>
          )}

          {/* Collapsible Mobile App Drawer */}
          {mobileMenuOpen && screen.layoutBlock !== 'Blank' && (
            <div className="bg-[#F8FAFC] border-b border-[#E5E7EB] px-4 py-2 flex flex-wrap gap-2">
              {navScreens.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSwitchScreen(s.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`px-2.5 py-1 text-[12px] rounded-[3px] cursor-pointer ${
                    s.id === screen.id
                      ? 'bg-[#0052CC] text-white font-medium'
                      : 'bg-white border border-[#D1D5DB] text-[#374151]'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          {/* Simulated Screen Body */}
          <div className={screen.layoutBlock === 'Blank' ? '' : 'p-4 sm:p-6 space-y-4'}>
            {screen.layoutBlock !== 'Blank' && (
              <>
                {renderDropSlot(
                  'breadcrumbs',
                  'Click to add Breadcrumbs',
                  breadcrumbsWidgets,
                  'h-7'
                )}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div className="sm:col-span-7">
                    {renderDropSlot(
                      'title',
                      'Click to add Title',
                      titleWidgets,
                      'h-10'
                    )}
                  </div>
                  <div className="sm:col-span-5 flex sm:justify-end">
                    <div className="w-full sm:w-auto">
                      {renderDropSlot(
                        'actions',
                        'Click to add Actions',
                        actionWidgets,
                        'h-10 px-4'
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}

            {renderDropSlot(
              'main',
              'Click or drag widgets here to add MainContent',
              mainWidgets,
              'min-h-[340px]'
            )}
          </div>
        </div>
      </div>

      {/* Bottom Widget Path Breadcrumb Strip (matching screenshot 2) */}
      <div className="h-[28px] bg-[#F8F9FA] border-t border-[#E1E4E8] px-3 flex items-center justify-between text-[11px] text-[#4B5563] shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
          <span className="px-1.5 py-0.5 bg-[#E5E7EB] text-[#374151] rounded-[2px] font-mono text-[10px]">
            {screen.layoutBlock}
          </span>
          {selectedPath.map((node) => (
            <React.Fragment key={node.id}>
              <span className="text-[#9CA3AF]">&rsaquo;</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectWidget(node);
                }}
                className={`px-1.5 py-0.5 rounded-[2px] cursor-pointer ${
                  node.id === selectedWidgetId
                    ? 'bg-[#0052CC] text-white font-medium'
                    : 'hover:bg-[#E5E7EB]'
                }`}
              >
                {node.name}
              </button>
            </React.Fragment>
          ))}
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {screenFetchActions.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-[#0F766E]">
              <span className="font-mono">
                OnReady: {screenFetchActions.map((f) => f.name).join(', ')}
                {fetchLoading ? ' (loading...)' : ''}
              </span>
              {onRefreshFetchData && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRefreshFetchData();
                  }}
                  className="px-1.5 py-0.5 bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] rounded-[2px] hover:bg-[#D1FAE5] cursor-pointer text-[10.5px] font-medium"
                >
                  Re-run OnReady
                </button>
              )}
            </div>
          )}
          {isLivePreview && (
            <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
              <Play className="w-3 h-3" /> Live Runtime Active
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
