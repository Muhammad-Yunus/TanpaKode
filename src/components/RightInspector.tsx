import React, { useState } from 'react';
import type {
  ActionParameter,
  InspectorTab,
  LogicNode,
  PillarTab,
  RightSubTab,
  ScreenVariable,
  TkAction,
  TkApp,
  TkEntity,
  TkQuery,
  TkScreen,
  TkStructure,
  WidgetNode,
  WidgetStyles,
} from '../types/tanpakode.ts';
import type { DataCanvasMode } from './DataModelCanvas.tsx';
import { PillarIcon } from './StudioIcons.tsx';
import { DataTypePicker, formatDataTypeLabel } from './DataTypePicker.tsx';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  Monitor,
  Database,
  Plus,
  Wrench,
  Paintbrush,
  Table2,
  GitFork,
  Code2,
  KeyRound,
  Braces,
  Trash2,
  ArrowDownToLine,
  ArrowUpFromLine,
  Box,
  RotateCcw,
} from 'lucide-react';

interface RightInspectorProps {
  app: TkApp;
  activePillar: PillarTab;
  onChangePillar: (pillar: PillarTab) => void;
  screens: TkScreen[];
  activeScreenId: string | null;
  onSelectScreen: (screenId: string) => void;
  onCreateScreen: (name: string, flowName: string) => void;
  onUpdateScreenMeta: (screenId: string, patch: Partial<TkScreen>) => void;
  selectedWidget: WidgetNode | null;
  onSelectWidget: (w: WidgetNode | null) => void;
  onUpdateWidget: (widget: WidgetNode) => void;
  actions: TkAction[];
  activeActionId: string | null;
  onSelectAction: (actionId: string) => void;
  onCreateAction: (
    name: string,
    scope: TkAction['scope'],
    screenId?: string | null
  ) => void;
  onOpenOrCreateButtonAction?: (widget: WidgetNode) => void;
  selectedLogicNode: LogicNode | null;
  onUpdateLogicNode: (node: LogicNode) => void;
  onUpdateActionMeta: (actionId: string, patch: Partial<TkAction>) => void;
  entities: TkEntity[];
  selectedEntityId: string | null;
  onSelectEntity: (entityId: string) => void;
  onCreateEntity: (name: string) => void;
  structures: TkStructure[];
  selectedStructureId: string | null;
  onSelectStructure: (structureId: string) => void;
  onCreateStructure: (name: string) => void;
  queries: TkQuery[];
  selectedQueryId: string | null;
  onSelectQuery: (queryId: string) => void;
  onCreateQuery: (name: string, entityId: string) => void;
  onSetDataMode: (mode: DataCanvasMode) => void;
}

type SelectedParamTarget =
  | { kind: 'action_param'; actionId: string; paramId: string }
  | { kind: 'screen_var'; screenId: string; varId: string }
  | null;

export function RightInspector({
  app,
  activePillar,
  onChangePillar,
  screens,
  activeScreenId,
  onSelectScreen,
  onCreateScreen,
  onUpdateScreenMeta,
  selectedWidget,
  onSelectWidget,
  onUpdateWidget,
  actions,
  activeActionId,
  onSelectAction,
  onCreateAction,
  onOpenOrCreateButtonAction,
  selectedLogicNode,
  onUpdateLogicNode,
  onUpdateActionMeta,
  entities,
  selectedEntityId,
  onSelectEntity,
  onCreateEntity,
  structures,
  selectedStructureId,
  onSelectStructure,
  onCreateStructure,
  queries,
  selectedQueryId,
  onSelectQuery,
  onCreateQuery,
  onSetDataMode,
}: RightInspectorProps) {
  const [subTab, setSubTab] = useState<RightSubTab>('elements');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('properties');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    ui_flows: true,
    MainFlow: true,
    Common: true,
    TanpaKodeMaps: true,
    client_actions: true,
    server_actions: true,
    fetch_data_actions: true,
    entities: true,
    structures: true,
    queries: true,
    processes: true,
  });

  const [cssSections, setCssSections] = useState<Record<string, boolean>>({
    layout: true,
    dimensions: true,
    spacing: false,
    typography: true,
    background: true,
    border: false,
    effects: false,
  });

  const [creatingType, setCreatingType] = useState<
    | null
    | 'screen'
    | 'client_action'
    | 'server_action'
    | 'screen_action'
    | 'fetch_data'
    | 'entity'
    | 'structure'
    | 'query'
  >(null);
  const [createName, setCreateName] = useState('');
  const [entityContextId, setEntityContextId] = useState<string | null>(null);
  const [selectedParam, setSelectedParam] = useState<SelectedParamTarget>(null);

  const toggleGroup = (key: string) =>
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  const toggleCssSection = (key: string) =>
    setCssSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const activeScreen = screens.find((s) => s.id === activeScreenId) || null;
  const activeAction = actions.find((a) => a.id === activeActionId) || null;
  const activeEntity = entities.find((e) => e.id === selectedEntityId) || null;
  const activeStructure = structures.find((s) => s.id === selectedStructureId) || null;

  const flowGroups = Array.from(new Set(screens.map((s) => s.flowName)));
  const clientActions = actions.filter((a) => a.scope === 'client');
  const serverActions = actions.filter((a) => a.scope === 'server');
  const fetchDataActions = actions.filter((a) => a.scope === 'fetch_data');
  const processActions = actions.filter((a) => a.scope === 'process');

  const resolvedActionParam =
    selectedParam?.kind === 'action_param'
      ? actions
          .find((a) => a.id === selectedParam.actionId)
          ?.parameters.find((p) => p.id === selectedParam.paramId) || null
      : null;

  const resolvedScreenVar =
    selectedParam?.kind === 'screen_var'
      ? screens
          .find((s) => s.id === selectedParam.screenId)
          ?.variables.find((v) => v.id === selectedParam.varId) || null
      : null;

  function handleQuickCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = createName.trim();
    if (!trimmed) return;
    if (creatingType === 'screen') onCreateScreen(trimmed, 'MainFlow');
    if (creatingType === 'client_action') onCreateAction(trimmed, 'client', null);
    if (creatingType === 'server_action') onCreateAction(trimmed, 'server', null);
    if (creatingType === 'screen_action') onCreateAction(trimmed, 'client', activeScreenId);
    if (creatingType === 'fetch_data') onCreateAction(trimmed, 'fetch_data', activeScreenId);
    if (creatingType === 'entity') onCreateEntity(trimmed);
    if (creatingType === 'structure') onCreateStructure(trimmed);
    if (creatingType === 'query' && (selectedEntityId || entities[0]?.id)) {
      onCreateQuery(trimmed, selectedEntityId || entities[0].id);
    }
    setCreateName('');
    setCreatingType(null);
  }

  function addActionParam(
    action: TkAction,
    direction: ActionParameter['direction']
  ) {
    const existingCount = action.parameters.filter((p) => p.direction === direction).length;
    const prefix =
      direction === 'input' ? 'InputParam' : direction === 'output' ? 'OutputParam' : 'LocalVar';
    const newParam: ActionParameter = {
      id: `ap-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: `${prefix}${existingCount + 1}`,
      direction,
      dataType: 'Text',
      typeSpec: { kind: 'primitive', primitive: 'Text' },
      isMandatory: direction === 'input',
      defaultValue: '',
    };
    onUpdateActionMeta(action.id, { parameters: [...action.parameters, newParam] });
    onSelectAction(action.id);
    setSelectedParam({ kind: 'action_param', actionId: action.id, paramId: newParam.id });
    setInspectorTab('properties');
  }

  function addScreenVariable(screen: TkScreen, isInput: boolean) {
    const existingCount = screen.variables.filter((v) => Boolean(v.isInput) === isInput).length;
    const newVar: ScreenVariable = {
      id: `sv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: isInput ? `InputParam${existingCount + 1}` : `LocalVar${existingCount + 1}`,
      dataType: 'Text',
      typeSpec: { kind: 'primitive', primitive: 'Text' },
      defaultValue: '',
      isInput,
      isMandatory: isInput,
    };
    onUpdateScreenMeta(screen.id, { variables: [...screen.variables, newVar] });
    onSelectWidget(null);
    setSelectedParam({ kind: 'screen_var', screenId: screen.id, varId: newVar.id });
    setInspectorTab('properties');
  }

  function updateWidgetStyle(patch: Partial<WidgetStyles>) {
    if (!selectedWidget) return;
    onUpdateWidget({
      ...selectedWidget,
      styles: { ...selectedWidget.styles, ...patch },
    });
  }

  function renderWidgetTreeItem(node: WidgetNode, depth = 0): React.ReactNode {
    const isSel = selectedWidget?.id === node.id;
    return (
      <div key={node.id}>
        <button
          type="button"
          onClick={() => {
            setSelectedParam(null);
            onSelectWidget(node);
          }}
          style={{ paddingLeft: `${12 + depth * 14}px` }}
          className={`w-full py-1 pr-2 text-left text-[12px] flex items-center gap-1.5 cursor-pointer ${
            isSel ? 'bg-[#E5E7EB] font-medium text-[#111827]' : 'text-[#374151] hover:bg-[#F3F4F6]'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#0066CC] shrink-0" />
          <span className="truncate">{node.name}</span>
          <span className="ml-auto text-[10px] font-mono text-[#9CA3AF]">{node.type}</span>
        </button>
        {(node.children || []).map((c) => renderWidgetTreeItem(c, depth + 1))}
      </div>
    );
  }

  function renderCssInput(label: string, key: keyof WidgetStyles, placeholder = '') {
    if (!selectedWidget) return null;
    const val = selectedWidget.styles[key];
    return (
      <div className="grid grid-cols-12 items-center border-t border-[#F3F4F6]">
        <div className="col-span-5 px-2.5 py-1 text-[11px] text-[#4B5563] border-r border-[#F3F4F6] truncate">
          {label}
        </div>
        <input
          type="text"
          value={val !== undefined ? String(val) : ''}
          onChange={(e) =>
            updateWidgetStyle({
              [key]: e.target.value || undefined,
            } as Partial<WidgetStyles>)
          }
          placeholder={placeholder}
          className="col-span-7 px-2 py-1 text-[11px] font-mono text-[#111827] bg-white focus:outline-none focus:bg-[#EFF6FF]"
        />
      </div>
    );
  }

  function renderCssSelect(
    label: string,
    key: keyof WidgetStyles,
    options: { value: string; label: string }[]
  ) {
    if (!selectedWidget) return null;
    const val = String(selectedWidget.styles[key] ?? '');
    return (
      <div className="grid grid-cols-12 items-center border-t border-[#F3F4F6]">
        <div className="col-span-5 px-2.5 py-1 text-[11px] text-[#4B5563] border-r border-[#F3F4F6] truncate">
          {label}
        </div>
        <select
          value={val}
          onChange={(e) =>
            updateWidgetStyle({
              [key]: e.target.value || undefined,
            } as Partial<WidgetStyles>)
          }
          className="col-span-7 px-2 py-1 text-[11px] bg-white text-[#111827] focus:outline-none"
        >
          <option value="">(Inherit / Default)</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  function renderCssColor(label: string, key: keyof WidgetStyles, placeholder = '#FFFFFF') {
    if (!selectedWidget) return null;
    const raw = String(selectedWidget.styles[key] || '');
    const hexValue = /^#[0-9A-Fa-f]{6}$/.test(raw) ? raw : '#0052CC';
    return (
      <div className="grid grid-cols-12 items-center border-t border-[#F3F4F6]">
        <div className="col-span-5 px-2.5 py-1 text-[11px] text-[#4B5563] border-r border-[#F3F4F6] truncate">
          {label}
        </div>
        <div className="col-span-7 px-2 py-1 flex items-center gap-1.5">
          <input
            type="color"
            value={hexValue}
            onChange={(e) =>
              updateWidgetStyle({
                [key]: e.target.value,
              } as Partial<WidgetStyles>)
            }
            className="w-5 h-5 p-0 border border-[#D1D5DB] rounded-[2px] cursor-pointer shrink-0 bg-transparent"
          />
          <input
            type="text"
            value={raw}
            onChange={(e) =>
              updateWidgetStyle({
                [key]: e.target.value || undefined,
              } as Partial<WidgetStyles>)
            }
            placeholder={placeholder}
            className="w-full text-[11px] font-mono text-[#111827] focus:outline-none focus:bg-[#EFF6FF]"
          />
        </div>
      </div>
    );
  }

  function renderActionItem(act: TkAction) {
    const isSel = activeActionId === act.id;
    const inputs = act.parameters.filter((p) => p.direction === 'input');
    const outputs = act.parameters.filter((p) => p.direction === 'output');
    const locals = act.parameters.filter((p) => p.direction === 'local');

    return (
      <div key={act.id}>
        <button
          type="button"
          onClick={() => {
            setSelectedParam(null);
            onSelectAction(act.id);
          }}
          className={`w-full pl-9 pr-2.5 py-1 flex items-center gap-1.5 text-left cursor-pointer ${
            isSel
              ? 'bg-[#0066CC] text-white font-medium'
              : 'text-[#374151] hover:bg-[#F3F4F6]'
          }`}
        >
          <span
            className={`w-3 h-3 rounded-full shrink-0 ${
              act.scope === 'server'
                ? isSel
                  ? 'bg-white'
                  : 'bg-[#E07A22]'
                : act.scope === 'fetch_data'
                ? isSel
                  ? 'bg-white'
                  : 'bg-[#0F766E]'
                : isSel
                ? 'border-2 border-white'
                : 'border-2 border-[#E07A22]'
            }`}
          />
          <span className="truncate">{act.name}</span>
        </button>

        {isSel && (
          <div className="pl-12 pr-2 py-1 space-y-1 bg-[#F9FAFB] border-y border-[#F3F4F6]">
            {/* Add Parameter Quick Bar */}
            <div className="flex items-center gap-1 flex-wrap pb-0.5">
              <button
                type="button"
                onClick={() => addActionParam(act, 'input')}
                className="px-1.5 py-0.5 text-[10px] font-medium bg-[#EFF6FF] text-[#0052CC] border border-[#BFDBFE] rounded-[2px] hover:bg-[#DBEAFE] cursor-pointer"
              >
                + Input
              </button>
              <button
                type="button"
                onClick={() => addActionParam(act, 'output')}
                className="px-1.5 py-0.5 text-[10px] font-medium bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] rounded-[2px] hover:bg-[#DCFCE7] cursor-pointer"
              >
                + Output
              </button>
              <button
                type="button"
                onClick={() => addActionParam(act, 'local')}
                className="px-1.5 py-0.5 text-[10px] font-medium bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] rounded-[2px] hover:bg-[#FEF3C7] cursor-pointer"
              >
                + Local Var
              </button>
            </div>

            {[...inputs, ...outputs, ...locals].map((param) => {
              const isParamSel =
                selectedParam?.kind === 'action_param' &&
                selectedParam.actionId === act.id &&
                selectedParam.paramId === param.id;
              return (
                <button
                  key={param.id}
                  type="button"
                  onClick={() =>
                    setSelectedParam({
                      kind: 'action_param',
                      actionId: act.id,
                      paramId: param.id,
                    })
                  }
                  className={`w-full px-1.5 py-0.5 rounded-[2px] flex items-center justify-between gap-1 text-[11px] cursor-pointer ${
                    isParamSel
                      ? 'bg-[#DBEAFE] text-[#1E3A8A] font-semibold'
                      : 'text-[#374151] hover:bg-[#E5E7EB]/60'
                  }`}
                >
                  <span className="flex items-center gap-1 min-w-0">
                    {param.direction === 'input' ? (
                      <ArrowDownToLine className="w-3 h-3 text-[#0052CC] shrink-0" />
                    ) : param.direction === 'output' ? (
                      <ArrowUpFromLine className="w-3 h-3 text-[#16A34A] shrink-0" />
                    ) : (
                      <Box className="w-3 h-3 text-[#D97706] shrink-0" />
                    )}
                    <span className="truncate">{param.name}</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#6B7280] shrink-0">
                    {formatDataTypeLabel(param.dataType, param.typeSpec)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <aside className="w-full lg:w-[355px] bg-white border-l border-[#E1E4E8] flex flex-col shrink-0 overflow-hidden">
      {/* Top 4-Pillar Switcher */}
      <div className="grid grid-cols-4 border-b border-[#E1E4E8] bg-[#F5F6F8] shrink-0">
        {(['processes', 'interface', 'logic', 'data'] as PillarTab[]).map((pillar) => {
          const active = activePillar === pillar;
          return (
            <button
              key={pillar}
              type="button"
              onClick={() => {
                setSelectedParam(null);
                onChangePillar(pillar);
              }}
              className={`py-2 px-1 flex flex-col items-center justify-center gap-1 border-r last:border-r-0 border-[#E5E7EB] cursor-pointer transition-colors ${
                active
                  ? 'bg-white text-[#111827] font-semibold'
                  : 'text-[#6B7280] hover:bg-[#F9FAFB]'
              }`}
            >
              <PillarIcon pillar={pillar} active={active} />
              <span className="text-[11px] capitalize leading-none">{pillar}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-Tabs (Elements / Widget Tree) */}
      {activePillar === 'interface' && (
        <div className="grid grid-cols-2 border-b border-[#E1E4E8] text-[12px] shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('elements')}
            className={`py-2 font-medium border-b-2 cursor-pointer ${
              subTab === 'elements'
                ? 'border-[#0066CC] text-[#111827]'
                : 'border-transparent text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Elements
          </button>
          <button
            type="button"
            onClick={() => setSubTab('widget_tree')}
            className={`py-2 font-medium border-b-2 cursor-pointer ${
              subTab === 'widget_tree'
                ? 'border-[#0066CC] text-[#111827]'
                : 'border-transparent text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Widget Tree
          </button>
        </div>
      )}

      {/* Quick Inline Creation Input */}
      {creatingType && (
        <form
          onSubmit={handleQuickCreate}
          className="px-2.5 py-2 bg-[#EFF6FF] border-b border-[#BFDBFE] flex items-center gap-1.5 shrink-0"
        >
          <input
            type="text"
            autoFocus
            value={createName}
            onChange={(e) => setCreateName(e.target.value)}
            placeholder={`New ${creatingType.replace('_', ' ')} name...`}
            className="flex-1 h-7 px-2 text-[12px] bg-white border border-[#93C5FD] rounded-[2px] focus:outline-none"
          />
          <button
            type="submit"
            className="h-7 px-2.5 text-[11px] font-medium bg-[#0052CC] text-white rounded-[2px] cursor-pointer"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setCreatingType(null)}
            className="h-7 px-2 text-[11px] text-[#4B5563] cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Upper Explorer Tree */}
      <div className="flex-1 overflow-y-auto py-1.5 text-[12.5px] select-none min-h-[150px]">
        <div className="px-2.5 py-1 flex items-center justify-between font-semibold text-[#111827]">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-[2px] bg-[#1E3A6D] text-white text-[9px] flex items-center justify-center font-bold">
              {app.iconCode}
            </span>
            <span>{app.name}</span>
          </div>
        </div>

        {/* INTERFACE TREE */}
        {activePillar === 'interface' && subTab === 'elements' && (
          <div className="mt-0.5">
            <div className="px-2.5 py-1 flex items-center justify-between hover:bg-[#F3F4F6]">
              <button
                type="button"
                onClick={() => toggleGroup('ui_flows')}
                className="flex items-center gap-1 text-[#374151] font-medium cursor-pointer"
              >
                {expandedGroups.ui_flows ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                <span>UI Flows</span>
              </button>
              <button
                type="button"
                title="Add Screen"
                onClick={() => setCreatingType('screen')}
                className="p-0.5 text-[#0066CC] hover:bg-[#DBEAFE] rounded-[2px] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {expandedGroups.ui_flows &&
              flowGroups.map((flowName) => {
                const flowScreens = screens.filter((s) => s.flowName === flowName);
                const open = expandedGroups[flowName] !== false;
                return (
                  <div key={flowName}>
                    <button
                      type="button"
                      onClick={() => toggleGroup(flowName)}
                      className="w-full pl-6 pr-2.5 py-1 flex items-center gap-1.5 text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                    >
                      {open ? (
                        <ChevronDown className="w-3 h-3 text-[#6B7280]" />
                      ) : (
                        <ChevronRight className="w-3 h-3 text-[#6B7280]" />
                      )}
                      <Folder className="w-3.5 h-3.5 text-[#60A5FA]" />
                      <span>{flowName}</span>
                    </button>

                    {open &&
                      flowScreens.map((scr) => {
                        const isSel = activeScreenId === scr.id;
                        const screenActions = actions.filter((a) => a.screenId === scr.id);
                        return (
                          <div key={scr.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedParam(null);
                                onSelectScreen(scr.id);
                              }}
                              className={`w-full pl-11 pr-2.5 py-1 flex items-center gap-1.5 text-left cursor-pointer ${
                                isSel
                                  ? 'bg-[#E5E7EB] font-medium text-[#111827]'
                                  : 'text-[#374151] hover:bg-[#F3F4F6]'
                              }`}
                            >
                              <Monitor className="w-3.5 h-3.5 text-[#0066CC] shrink-0" />
                              <span className="truncate">{scr.name}</span>
                            </button>

                            {isSel && (
                              <div className="pl-14 pr-2.5 py-1 flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => addScreenVariable(scr, true)}
                                  className="px-1.5 py-0.5 text-[10px] font-medium bg-[#EFF6FF] text-[#0052CC] border border-[#BFDBFE] rounded-[2px] hover:bg-[#DBEAFE] cursor-pointer"
                                >
                                  + Input
                                </button>
                                <button
                                  type="button"
                                  onClick={() => addScreenVariable(scr, false)}
                                  className="px-1.5 py-0.5 text-[10px] font-medium bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] rounded-[2px] hover:bg-[#FEF3C7] cursor-pointer"
                                >
                                  + Local Var
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCreateName(`${scr.name}Action`);
                                    setCreatingType('screen_action');
                                  }}
                                  className="px-1.5 py-0.5 text-[10px] font-medium bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74] rounded-[2px] hover:bg-[#FFEDD5] cursor-pointer"
                                >
                                  + Screen Action
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCreateName(`Fetch${scr.name}Data`);
                                    setCreatingType('fetch_data');
                                  }}
                                  className="px-1.5 py-0.5 text-[10px] font-medium bg-[#ECFDF5] text-[#0F766E] border border-[#99F6E4] rounded-[2px] hover:bg-[#CCFBF1] cursor-pointer"
                                >
                                  + FetchData
                                </button>
                              </div>
                            )}

                            {isSel &&
                              scr.variables.map((v) => {
                                const isVarSel =
                                  selectedParam?.kind === 'screen_var' &&
                                  selectedParam.screenId === scr.id &&
                                  selectedParam.varId === v.id;
                                return (
                                  <button
                                    key={v.id}
                                    type="button"
                                    onClick={() => {
                                      onSelectWidget(null);
                                      setSelectedParam({
                                        kind: 'screen_var',
                                        screenId: scr.id,
                                        varId: v.id,
                                      });
                                    }}
                                    className={`w-full pl-16 pr-2.5 py-0.5 flex items-center justify-between gap-1 text-[11.5px] cursor-pointer ${
                                      isVarSel
                                        ? 'bg-[#DBEAFE] text-[#1E3A8A] font-semibold'
                                        : 'text-[#4B5563] hover:bg-[#F3F4F6]'
                                    }`}
                                  >
                                    <span className="flex items-center gap-1.5 min-w-0">
                                      {v.isInput ? (
                                        <ArrowDownToLine className="w-3 h-3 text-[#0052CC] shrink-0" />
                                      ) : (
                                        <span className="w-2.5 h-2.5 bg-[#F59E0B] rounded-[1px] shrink-0" />
                                      )}
                                      <span className="truncate">{v.name}</span>
                                    </span>
                                    <span className="text-[10px] font-mono text-[#6B7280] shrink-0">
                                      {formatDataTypeLabel(v.dataType, v.typeSpec)}
                                    </span>
                                  </button>
                                );
                              })}

                            {isSel &&
                              screenActions
                                .filter((a) => a.scope === 'fetch_data')
                                .map((act) => (
                                  <button
                                    key={act.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedParam(null);
                                      onSelectAction(act.id);
                                      onChangePillar('logic');
                                    }}
                                    className="w-full pl-16 pr-2.5 py-0.5 flex items-center justify-between gap-1.5 text-[11.5px] text-[#0F766E] hover:bg-[#ECFDF5] cursor-pointer"
                                  >
                                    <span className="flex items-center gap-1.5 min-w-0">
                                      <span className="w-2.5 h-2.5 rounded-full bg-[#0F766E] shrink-0" />
                                      <span className="truncate font-medium">{act.name}</span>
                                    </span>
                                    <span className="text-[9.5px] font-mono text-[#0F766E] shrink-0">
                                      OnReady
                                    </span>
                                  </button>
                                ))}

                            {isSel &&
                              screenActions
                                .filter((a) => a.scope !== 'fetch_data')
                                .map((act) => (
                                  <button
                                    key={act.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedParam(null);
                                      onSelectAction(act.id);
                                      onChangePillar('logic');
                                    }}
                                    className="w-full pl-16 pr-2.5 py-0.5 flex items-center gap-1.5 text-[11.5px] text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                                  >
                                    <span className="w-2.5 h-2.5 rounded-full border-2 border-[#E07A22] shrink-0" />
                                    <span className="truncate">{act.name}</span>
                                  </button>
                                ))}
                          </div>
                        );
                      })}
                  </div>
                );
              })}
          </div>
        )}

        {/* WIDGET TREE */}
        {activePillar === 'interface' && subTab === 'widget_tree' && activeScreen && (
          <div className="mt-1">
            <div className="px-3 py-1 text-[11px] font-semibold text-[#6B7280]">
              {activeScreen.name} ({activeScreen.widgets.length} root widgets)
            </div>
            {activeScreen.widgets.map((w) => renderWidgetTreeItem(w, 0))}
          </div>
        )}

        {/* LOGIC TREE */}
        {activePillar === 'logic' && (
          <div className="mt-0.5">
            <div className="px-2.5 py-1 flex items-center justify-between hover:bg-[#F3F4F6]">
              <button
                type="button"
                onClick={() => toggleGroup('client_actions')}
                className="flex items-center gap-1.5 text-[#374151] font-medium cursor-pointer"
              >
                {expandedGroups.client_actions ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                <Folder className="w-3.5 h-3.5 text-[#9CA3AF]" />
                <span>Client Actions</span>
              </button>
              <button
                type="button"
                title="Add Client Action"
                onClick={() => setCreatingType('client_action')}
                className="p-0.5 text-[#0066CC] hover:bg-[#DBEAFE] rounded-[2px] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {expandedGroups.client_actions && clientActions.map((act) => renderActionItem(act))}

            <div className="px-2.5 py-1 flex items-center justify-between hover:bg-[#F3F4F6] mt-1">
              <button
                type="button"
                onClick={() => toggleGroup('server_actions')}
                className="flex items-center gap-1.5 text-[#374151] font-medium cursor-pointer"
              >
                {expandedGroups.server_actions ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                <Folder className="w-3.5 h-3.5 text-[#9CA3AF]" />
                <span>Server Actions</span>
              </button>
              <button
                type="button"
                title="Add Server Action"
                onClick={() => setCreatingType('server_action')}
                className="p-0.5 text-[#0066CC] hover:bg-[#DBEAFE] rounded-[2px] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {expandedGroups.server_actions && serverActions.map((act) => renderActionItem(act))}

            <div className="px-2.5 py-1 flex items-center justify-between hover:bg-[#F3F4F6] mt-1">
              <button
                type="button"
                onClick={() => toggleGroup('fetch_data_actions')}
                className="flex items-center gap-1.5 text-[#374151] font-medium cursor-pointer"
              >
                {expandedGroups.fetch_data_actions ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                <Folder className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>Screen FetchData (OnReady)</span>
              </button>
              {activeScreenId && (
                <button
                  type="button"
                  title="Add FetchData to Active Screen"
                  onClick={() => {
                    setCreateName(`Fetch${activeScreen?.name || 'Screen'}Data`);
                    setCreatingType('fetch_data');
                  }}
                  className="p-0.5 text-[#0F766E] hover:bg-[#CCFBF1] rounded-[2px] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {expandedGroups.fetch_data_actions &&
              fetchDataActions.map((act) => renderActionItem(act))}
          </div>
        )}

        {/* PROCESSES TREE */}
        {activePillar === 'processes' && (
          <div className="mt-1">
            <div className="px-2.5 py-1 flex items-center justify-between text-[#374151] font-medium">
              <span>Business Processes</span>
            </div>
            {processActions.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => {
                  setSelectedParam(null);
                  onSelectAction(act.id);
                }}
                className={`w-full pl-6 pr-2.5 py-1.5 flex items-center gap-2 text-left cursor-pointer ${
                  activeActionId === act.id
                    ? 'bg-[#E5E7EB] font-medium text-[#111827]'
                    : 'text-[#374151] hover:bg-[#F3F4F6]'
                }`}
              >
                <span className="w-2.5 h-2.5 bg-[#E07A22] rotate-45 shrink-0" />
                <span className="truncate">{act.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* DATA TREE */}
        {activePillar === 'data' && (
          <div className="mt-0.5">
            <button
              type="button"
              onClick={() => onSetDataMode('diagram')}
              className="w-full px-3 py-1 flex items-center gap-1.5 text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
            >
              <GitFork className="w-3.5 h-3.5 text-[#0066CC]" />
              <span className="font-medium">Entity Diagrams ({app.name}Model)</span>
            </button>

            {/* Entities */}
            <div className="px-2.5 py-1 flex items-center justify-between hover:bg-[#F3F4F6] mt-0.5">
              <button
                type="button"
                onClick={() => toggleGroup('entities')}
                className="flex items-center gap-1.5 text-[#374151] font-medium cursor-pointer"
              >
                {expandedGroups.entities ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                <Database className="w-3.5 h-3.5 text-[#0066CC]" />
                <span>Entities (PostgreSQL)</span>
              </button>
              <button
                type="button"
                title="Add Entity"
                onClick={() => setCreatingType('entity')}
                className="p-0.5 text-[#0066CC] hover:bg-[#DBEAFE] rounded-[2px] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {expandedGroups.entities &&
              entities.map((ent) => {
                const isSel = selectedEntityId === ent.id;
                const menuOpen = entityContextId === ent.id;
                return (
                  <div key={ent.id} className="relative">
                    <div
                      onClick={() => {
                        onSelectEntity(ent.id);
                        setEntityContextId(menuOpen ? null : ent.id);
                      }}
                      className={`pl-8 pr-2.5 py-1 flex items-center justify-between cursor-pointer ${
                        isSel
                          ? 'bg-[#E5E7EB] font-medium text-[#111827]'
                          : 'text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Table2 className="w-3.5 h-3.5 text-[#0066CC] shrink-0" />
                        <span className="truncate">{ent.name}</span>
                      </div>
                      <span className="text-[10px] text-[#6B7280] font-mono">
                        {ent.attributes.length}
                      </span>
                    </div>

                    {isSel && (
                      <div className="pl-12 pr-2.5 py-0.5 space-y-0.5">
                        {ent.attributes.slice(0, 4).map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center gap-1.5 text-[11px] text-[#4B5563]"
                          >
                            {a.isPrimaryKey ? (
                              <KeyRound className="w-3 h-3 text-[#DC2626]" />
                            ) : (
                              <span className="w-2 h-2 bg-[#93C5FD] rounded-[1px]" />
                            )}
                            <span className="truncate">{a.name}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {menuOpen && (
                      <div className="mx-6 my-1 bg-white border border-[#D1D5DB] rounded-[3px] shadow-md py-1 z-20 text-[12px]">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectEntity(ent.id);
                            onSetDataMode('entity_schema');
                            setEntityContextId(null);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-[#EFF6FF] hover:text-[#0052CC] flex items-center gap-2 cursor-pointer"
                        >
                          <Table2 className="w-3.5 h-3.5 text-[#0066CC]" />
                          Add Entity Attribute
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectEntity(ent.id);
                            onSetDataMode('entity_data');
                            setEntityContextId(null);
                          }}
                          className="w-full px-3 py-1.5 text-left font-medium hover:bg-[#EFF6FF] hover:text-[#0052CC] flex items-center gap-2 cursor-pointer"
                        >
                          <Database className="w-3.5 h-3.5 text-[#0066CC]" />
                          View or Edit Data
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectEntity(ent.id);
                            onSetDataMode('diagram');
                            setEntityContextId(null);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-[#EFF6FF] hover:text-[#0052CC] flex items-center gap-2 cursor-pointer"
                        >
                          <GitFork className="w-3.5 h-3.5 text-[#6B7280]" />
                          View in Entity Diagram
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

            {/* Structures (DTOs & Complex Types) */}
            <div className="px-2.5 py-1 flex items-center justify-between hover:bg-[#F3F4F6] mt-1.5">
              <button
                type="button"
                onClick={() => toggleGroup('structures')}
                className="flex items-center gap-1.5 text-[#374151] font-medium cursor-pointer"
              >
                {expandedGroups.structures ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                <Braces className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>Structures (DTOs)</span>
              </button>
              <button
                type="button"
                title="Add Structure"
                onClick={() => setCreatingType('structure')}
                className="p-0.5 text-[#0066CC] hover:bg-[#DBEAFE] rounded-[2px] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {expandedGroups.structures &&
              structures.map((st) => {
                const isSel = selectedStructureId === st.id;
                return (
                  <div key={st.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectStructure(st.id);
                        onSetDataMode('structure_editor');
                      }}
                      className={`w-full pl-9 pr-2.5 py-1 flex items-center justify-between text-left cursor-pointer ${
                        isSel
                          ? 'bg-[#E5E7EB] font-medium text-[#111827]'
                          : 'text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Braces className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                        <span className="truncate">{st.name}</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#6B7280]">
                        {st.attributes.length}
                      </span>
                    </button>
                    {isSel && (
                      <div className="pl-14 pr-2.5 py-0.5 space-y-0.5">
                        {st.attributes.slice(0, 4).map((f) => (
                          <div
                            key={f.id}
                            className="flex items-center justify-between text-[11px] text-[#4B5563]"
                          >
                            <span className="truncate">{f.name}</span>
                            <span className="font-mono text-[10px] text-[#0F766E] shrink-0">
                              {formatDataTypeLabel(f.dataType, f.typeSpec)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

            {/* Queries / Aggregates */}
            <div className="px-2.5 py-1 flex items-center justify-between hover:bg-[#F3F4F6] mt-1.5">
              <button
                type="button"
                onClick={() => toggleGroup('queries')}
                className="flex items-center gap-1.5 text-[#374151] font-medium cursor-pointer"
              >
                {expandedGroups.queries ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                <Code2 className="w-3.5 h-3.5 text-[#0066CC]" />
                <span>Queries / Aggregates</span>
              </button>
              <button
                type="button"
                title="Add Query"
                onClick={() => setCreatingType('query')}
                className="p-0.5 text-[#0066CC] hover:bg-[#DBEAFE] rounded-[2px] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {expandedGroups.queries &&
              queries.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    onSelectQuery(q.id);
                    onSetDataMode('query_builder');
                  }}
                  className={`w-full pl-9 pr-2.5 py-1 flex items-center justify-between gap-1.5 text-left cursor-pointer ${
                    selectedQueryId === q.id
                      ? 'bg-[#E5E7EB] font-medium text-[#111827]'
                      : 'text-[#374151] hover:bg-[#F3F4F6]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Code2 className="w-3.5 h-3.5 text-[#0066CC] shrink-0" />
                    <span className="truncate">{q.name}</span>
                  </span>
                  {(q.parameters?.length || 0) > 0 && (
                    <span className="text-[10px] font-mono text-[#0052CC] shrink-0">
                      @{q.parameters.length}
                    </span>
                  )}
                </button>
              ))}
          </div>
        )}
      </div>

      {/* Bottom Properties & Styles Inspector */}
      <div className="h-[50%] min-h-[260px] border-t border-[#D1D5DB] flex flex-col bg-white shrink-0">
        {/* Selected Element Header */}
        <div className="px-3 py-2 border-b border-[#E5E7EB] bg-[#F9FAFB]">
          <div className="text-[12.5px] font-semibold text-[#111827] truncate">
            {resolvedActionParam
              ? resolvedActionParam.name
              : resolvedScreenVar
              ? resolvedScreenVar.name
              : activePillar === 'interface' && selectedWidget
              ? selectedWidget.name
              : activePillar === 'interface' && activeScreen
              ? `Layouts\\${activeScreen.layoutBlock}`
              : (activePillar === 'logic' || activePillar === 'processes') && selectedLogicNode
              ? selectedLogicNode.label
              : (activePillar === 'logic' || activePillar === 'processes') && activeAction
              ? activeAction.name
              : activePillar === 'data' && activeStructure
              ? activeStructure.name
              : activePillar === 'data' && activeEntity
              ? activeEntity.name
              : app.name}
          </div>
          <div className="text-[11px] text-[#6B7280]">
            {resolvedActionParam
              ? `${resolvedActionParam.direction} Parameter · ${formatDataTypeLabel(
                  resolvedActionParam.dataType,
                  resolvedActionParam.typeSpec
                )}`
              : resolvedScreenVar
              ? `${resolvedScreenVar.isInput ? 'Screen Input Parameter' : 'Screen Local Variable'} · ${formatDataTypeLabel(
                  resolvedScreenVar.dataType,
                  resolvedScreenVar.typeSpec
                )}`
              : activePillar === 'interface' && selectedWidget
              ? `${selectedWidget.type} Widget`
              : activePillar === 'interface' && activeScreen
              ? 'Screen Layout Block'
              : (activePillar === 'logic' || activePillar === 'processes') && selectedLogicNode
              ? `${selectedLogicNode.type} Node`
              : (activePillar === 'logic' || activePillar === 'processes') && activeAction
              ? `${activeAction.scope} Action`
              : activePillar === 'data' && activeStructure
              ? 'Data Structure (DTO)'
              : 'Database Entity'}
          </div>
        </div>

        {/* Properties / Styles Tabs */}
        <div className="grid grid-cols-2 border-b border-[#E5E7EB] text-[12px] shrink-0">
          <button
            type="button"
            onClick={() => setInspectorTab('properties')}
            className={`py-1.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
              inspectorTab === 'properties'
                ? 'border-[#0066CC] text-[#111827] font-medium'
                : 'border-transparent text-[#6B7280]'
            }`}
          >
            <Wrench className="w-3 h-3" /> Properties
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('styles')}
            className={`py-1.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
              inspectorTab === 'styles'
                ? 'border-[#0066CC] text-[#111827] font-medium'
                : 'border-transparent text-[#6B7280]'
            }`}
          >
            <Paintbrush className="w-3 h-3" /> Styles
          </button>
        </div>

        {/* Inspector Form Area */}
        <div className="flex-1 overflow-y-auto text-[12px] divide-y divide-[#F3F4F6]">
          {/* CASE P1: Selected Action Input / Output / Local Parameter */}
          {resolvedActionParam && selectedParam?.kind === 'action_param' && activeAction && (
            <div className="p-2.5 space-y-2.5">
              <div className="grid grid-cols-12 items-center gap-1.5">
                <span className="col-span-4 text-[11px] text-[#4B5563]">Name</span>
                <input
                  type="text"
                  value={resolvedActionParam.name}
                  onChange={(e) => {
                    const next = activeAction.parameters.map((p) =>
                      p.id === resolvedActionParam.id ? { ...p, name: e.target.value } : p
                    );
                    onUpdateActionMeta(activeAction.id, { parameters: next });
                  }}
                  className="col-span-8 h-7 px-2 text-[11.5px] border border-[#D1D5DB] rounded-[2px]"
                />
              </div>

              <div className="grid grid-cols-12 items-center gap-1.5">
                <span className="col-span-4 text-[11px] text-[#4B5563]">Scope</span>
                <select
                  value={resolvedActionParam.direction}
                  onChange={(e) => {
                    const dir = e.target.value as ActionParameter['direction'];
                    const next = activeAction.parameters.map((p) =>
                      p.id === resolvedActionParam.id ? { ...p, direction: dir } : p
                    );
                    onUpdateActionMeta(activeAction.id, { parameters: next });
                  }}
                  className="col-span-8 h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[2px]"
                >
                  <option value="input">Input Parameter</option>
                  <option value="output">Output Parameter</option>
                  <option value="local">Local Variable</option>
                </select>
              </div>

              <div className="space-y-1">
                <span className="block text-[11px] text-[#4B5563]">Data Type</span>
                <DataTypePicker
                  dataType={resolvedActionParam.dataType}
                  typeSpec={resolvedActionParam.typeSpec}
                  entities={entities}
                  structures={structures}
                  onChange={(nextDt, nextSpec) => {
                    const next = activeAction.parameters.map((p) =>
                      p.id === resolvedActionParam.id
                        ? { ...p, dataType: nextDt, typeSpec: nextSpec }
                        : p
                    );
                    onUpdateActionMeta(activeAction.id, { parameters: next });
                  }}
                />
              </div>

              <div className="grid grid-cols-12 items-center gap-1.5">
                <span className="col-span-4 text-[11px] text-[#4B5563]">Default Value</span>
                <input
                  type="text"
                  value={resolvedActionParam.defaultValue || ''}
                  onChange={(e) => {
                    const next = activeAction.parameters.map((p) =>
                      p.id === resolvedActionParam.id
                        ? { ...p, defaultValue: e.target.value }
                        : p
                    );
                    onUpdateActionMeta(activeAction.id, { parameters: next });
                  }}
                  placeholder="Optional default..."
                  className="col-span-8 h-7 px-2 text-[11.5px] font-mono border border-[#D1D5DB] rounded-[2px]"
                />
              </div>

              <label className="flex items-center gap-2 text-[11.5px] text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(resolvedActionParam.isMandatory)}
                  onChange={(e) => {
                    const next = activeAction.parameters.map((p) =>
                      p.id === resolvedActionParam.id
                        ? { ...p, isMandatory: e.target.checked }
                        : p
                    );
                    onUpdateActionMeta(activeAction.id, { parameters: next });
                  }}
                />
                <span>Is Mandatory</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  const next = activeAction.parameters.filter(
                    (p) => p.id !== resolvedActionParam.id
                  );
                  onUpdateActionMeta(activeAction.id, { parameters: next });
                  setSelectedParam(null);
                }}
                className="w-full h-7 text-[11px] font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-[2px] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Delete Parameter
              </button>
            </div>
          )}

          {/* CASE P2: Selected Screen Input Param / Local Variable */}
          {resolvedScreenVar && selectedParam?.kind === 'screen_var' && activeScreen && (
            <div className="p-2.5 space-y-2.5">
              <div className="grid grid-cols-12 items-center gap-1.5">
                <span className="col-span-4 text-[11px] text-[#4B5563]">Name</span>
                <input
                  type="text"
                  value={resolvedScreenVar.name}
                  onChange={(e) => {
                    const next = activeScreen.variables.map((v) =>
                      v.id === resolvedScreenVar.id ? { ...v, name: e.target.value } : v
                    );
                    onUpdateScreenMeta(activeScreen.id, { variables: next });
                  }}
                  className="col-span-8 h-7 px-2 text-[11.5px] border border-[#D1D5DB] rounded-[2px]"
                />
              </div>

              <div className="grid grid-cols-12 items-center gap-1.5">
                <span className="col-span-4 text-[11px] text-[#4B5563]">Kind</span>
                <select
                  value={resolvedScreenVar.isInput ? 'input' : 'local'}
                  onChange={(e) => {
                    const isIn = e.target.value === 'input';
                    const next = activeScreen.variables.map((v) =>
                      v.id === resolvedScreenVar.id ? { ...v, isInput: isIn } : v
                    );
                    onUpdateScreenMeta(activeScreen.id, { variables: next });
                  }}
                  className="col-span-8 h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[2px]"
                >
                  <option value="local">Local Variable</option>
                  <option value="input">Input Parameter</option>
                </select>
              </div>

              <div className="space-y-1">
                <span className="block text-[11px] text-[#4B5563]">Data Type</span>
                <DataTypePicker
                  dataType={resolvedScreenVar.dataType}
                  typeSpec={resolvedScreenVar.typeSpec}
                  entities={entities}
                  structures={structures}
                  onChange={(nextDt, nextSpec) => {
                    const next = activeScreen.variables.map((v) =>
                      v.id === resolvedScreenVar.id
                        ? { ...v, dataType: nextDt, typeSpec: nextSpec }
                        : v
                    );
                    onUpdateScreenMeta(activeScreen.id, { variables: next });
                  }}
                />
              </div>

              <div className="grid grid-cols-12 items-center gap-1.5">
                <span className="col-span-4 text-[11px] text-[#4B5563]">Default</span>
                <input
                  type="text"
                  value={resolvedScreenVar.defaultValue || ''}
                  onChange={(e) => {
                    const next = activeScreen.variables.map((v) =>
                      v.id === resolvedScreenVar.id ? { ...v, defaultValue: e.target.value } : v
                    );
                    onUpdateScreenMeta(activeScreen.id, { variables: next });
                  }}
                  className="col-span-8 h-7 px-2 text-[11.5px] font-mono border border-[#D1D5DB] rounded-[2px]"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = activeScreen.variables.filter(
                    (v) => v.id !== resolvedScreenVar.id
                  );
                  onUpdateScreenMeta(activeScreen.id, { variables: next });
                  setSelectedParam(null);
                }}
                className="w-full h-7 text-[11px] font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-[2px] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Delete Variable
              </button>
            </div>
          )}

          {/* CASE A: Selected Widget Properties */}
          {!resolvedActionParam &&
            !resolvedScreenVar &&
            activePillar === 'interface' &&
            selectedWidget &&
            inspectorTab === 'properties' && (
              <>
                <div className="grid grid-cols-12 items-center">
                  <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                    Name
                  </div>
                  <input
                    type="text"
                    value={selectedWidget.name}
                    onChange={(e) =>
                      onUpdateWidget({ ...selectedWidget, name: e.target.value })
                    }
                    className="col-span-7 px-2.5 py-1.5 focus:outline-none focus:bg-[#EFF6FF]"
                  />
                </div>

                {(selectedWidget.type === 'text' ||
                  selectedWidget.type === 'label' ||
                  selectedWidget.type === 'link') && (
                  <div className="grid grid-cols-12 items-center">
                    <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                      Text
                    </div>
                    <input
                      type="text"
                      value={String(selectedWidget.props.text || selectedWidget.props.label || '')}
                      onChange={(e) =>
                        onUpdateWidget({
                          ...selectedWidget,
                          props: { ...selectedWidget.props, text: e.target.value },
                        })
                      }
                      className="col-span-7 px-2.5 py-1.5 focus:outline-none focus:bg-[#EFF6FF]"
                    />
                  </div>
                )}

                {selectedWidget.type === 'expression' && (
                  <div className="grid grid-cols-12 items-center">
                    <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                      Expression
                    </div>
                    <input
                      type="text"
                      value={String(selectedWidget.props.expression || '')}
                      onChange={(e) =>
                        onUpdateWidget({
                          ...selectedWidget,
                          props: { ...selectedWidget.props, expression: e.target.value },
                        })
                      }
                      className="col-span-7 px-2.5 py-1.5 font-mono text-[11px] focus:outline-none focus:bg-[#EFF6FF]"
                    />
                  </div>
                )}

                {selectedWidget.type === 'container' && (
                  <div className="grid grid-cols-12 items-center">
                    <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                      Columns
                    </div>
                    <select
                      value={selectedWidget.styles.columns || 2}
                      onChange={(e) =>
                        updateWidgetStyle({ columns: Number(e.target.value) })
                      }
                      className="col-span-7 px-2 py-1.5 bg-white focus:outline-none"
                    >
                      <option value={1}>1 Column</option>
                      <option value={2}>2 Columns</option>
                      <option value={3}>3 Columns</option>
                      <option value={4}>4 Columns</option>
                    </select>
                  </div>
                )}

                {(selectedWidget.type === 'button' || selectedWidget.type === 'link') && (
                  <>
                    {selectedWidget.type === 'button' && (
                      <div className="grid grid-cols-12 items-center">
                        <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                          Label
                        </div>
                        <input
                          type="text"
                          value={String(selectedWidget.props.label || '')}
                          onChange={(e) =>
                            onUpdateWidget({
                              ...selectedWidget,
                              props: { ...selectedWidget.props, label: e.target.value },
                            })
                          }
                          className="col-span-7 px-2.5 py-1.5 focus:outline-none focus:bg-[#EFF6FF]"
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        OnClick Action
                      </div>
                      <select
                        value={selectedWidget.onClickActionId || ''}
                        onChange={(e) => {
                          if (e.target.value === '__create_new__') {
                            onOpenOrCreateButtonAction?.(selectedWidget);
                            return;
                          }
                          onUpdateWidget({
                            ...selectedWidget,
                            onClickActionId: e.target.value || undefined,
                          });
                        }}
                        className="col-span-7 px-2 py-1.5 bg-white focus:outline-none"
                      >
                        <option value="">(None)</option>
                        <option value="__create_new__">+ (New Screen Action)</option>
                        {actions
                          .filter((a) => a.scope === 'client')
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.screenId === activeScreenId ? `[Screen] ${a.name}` : a.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    {onOpenOrCreateButtonAction && (
                      <div className="px-3 py-1.5 bg-[#F8FAFC] flex items-center justify-between gap-2">
                        <span className="text-[10.5px] text-[#6B7280]">
                          {selectedWidget.onClickActionId
                            ? 'Open bound Screen Action flow'
                            : 'Generate & edit Screen Action'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenOrCreateButtonAction(selectedWidget)}
                          className="px-2 py-1 text-[10.5px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white rounded-[2px] cursor-pointer"
                        >
                          {selectedWidget.onClickActionId ? 'Open Flow' : '+ Create Screen Action'}
                        </button>
                      </div>
                    )}
                  </>
                )}

                {(selectedWidget.type === 'table' || selectedWidget.type === 'list') && (() => {
                  const screenFetchOutputs = actions
                    .filter((a) => a.screenId === activeScreenId && a.scope === 'fetch_data')
                    .flatMap((fa) =>
                      fa.parameters
                        .filter((p) => p.direction === 'output')
                        .map((p) => ({
                          expr: `${fa.name}.${p.name}`,
                          label: `FetchData: ${fa.name}.${p.name} (${formatDataTypeLabel(p.dataType, p.typeSpec)})`,
                        }))
                    );
                  const screenListVars = (activeScreen?.variables || []).map((v) => ({
                    expr: v.name,
                    label: `Screen Var: ${v.name} (${formatDataTypeLabel(v.dataType, v.typeSpec)})`,
                  }));
                  const currentSource = String(
                    selectedWidget.binding?.sourceExpression ||
                      selectedWidget.props.sourceExpression ||
                      ''
                  );
                  const setSourceExpression = (expr: string) => {
                    onUpdateWidget({
                      ...selectedWidget,
                      props: { ...selectedWidget.props, sourceExpression: expr },
                      binding: { ...(selectedWidget.binding || {}), sourceExpression: expr },
                    });
                  };
                  return (
                    <div className="p-2.5 space-y-2 bg-[#FAFAFA]">
                      <div>
                        <label className="block text-[11px] text-[#6B7280] mb-1">Title</label>
                        <input
                          type="text"
                          value={String(selectedWidget.props.title || '')}
                          onChange={(e) =>
                            onUpdateWidget({
                              ...selectedWidget,
                              props: { ...selectedWidget.props, title: e.target.value },
                            })
                          }
                          placeholder="Auto from iterable source"
                          className="w-full h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[2px] focus:outline-none focus:border-[#0052CC]"
                        />
                      </div>
                      <div className="text-[11px] font-semibold text-[#1E3A8A]">
                        Iterable Source (List / Table Data)
                      </div>
                      <select
                        value={
                          [
                            ...screenFetchOutputs.map((o) => o.expr),
                            ...screenListVars.map((v) => v.expr),
                            ...entities.map((en) => `entity:${en.id}`),
                          ].includes(currentSource)
                            ? currentSource
                            : '__custom__'
                        }
                        onChange={(e) => {
                          if (e.target.value !== '__custom__') {
                            setSourceExpression(e.target.value);
                          }
                        }}
                        className="w-full h-7 px-2 text-[11px] bg-white border border-[#D1D5DB] rounded-[2px]"
                      >
                        <option value="__custom__">Select Iterable Source or custom...</option>
                        {screenFetchOutputs.length > 0 && (
                          <optgroup label="Screen FetchData (OnReady Outputs)">
                            {screenFetchOutputs.map((o) => (
                              <option key={o.expr} value={o.expr}>
                                {o.label}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {screenListVars.length > 0 && (
                          <optgroup label="Screen Variables / Input Params">
                            {screenListVars.map((v) => (
                              <option key={v.expr} value={v.expr}>
                                {v.label}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="Database Entities (All Records)">
                          {entities.map((en) => (
                            <option key={en.id} value={`entity:${en.id}`}>
                              Entity: {en.name}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                      <input
                        type="text"
                        value={currentSource}
                        onChange={(e) => setSourceExpression(e.target.value)}
                        placeholder="e.g. FetchRfSites.SiteList or [&quot;A&quot;,&quot;B&quot;]"
                        className="w-full h-7 px-2 text-[11px] font-mono bg-white border border-[#D1D5DB] rounded-[2px] focus:outline-none focus:border-[#0052CC]"
                      />
                      {selectedWidget.type === 'list' && (
                        <div className="grid grid-cols-3 gap-1 pt-1">
                          <input
                            type="text"
                            value={String(selectedWidget.props.itemTitleField || '')}
                            onChange={(e) =>
                              onUpdateWidget({
                                ...selectedWidget,
                                props: { ...selectedWidget.props, itemTitleField: e.target.value },
                              })
                            }
                            placeholder="Title field"
                            className="h-6 px-1.5 text-[10.5px] font-mono bg-white border border-[#D1D5DB] rounded-[2px]"
                          />
                          <input
                            type="text"
                            value={String(selectedWidget.props.itemSubtitleField || '')}
                            onChange={(e) =>
                              onUpdateWidget({
                                ...selectedWidget,
                                props: { ...selectedWidget.props, itemSubtitleField: e.target.value },
                              })
                            }
                            placeholder="Subtitle field"
                            className="h-6 px-1.5 text-[10.5px] font-mono bg-white border border-[#D1D5DB] rounded-[2px]"
                          />
                          <input
                            type="text"
                            value={String(selectedWidget.props.itemMetaField || '')}
                            onChange={(e) =>
                              onUpdateWidget({
                                ...selectedWidget,
                                props: { ...selectedWidget.props, itemMetaField: e.target.value },
                              })
                            }
                            placeholder="Meta field"
                            className="h-6 px-1.5 text-[10.5px] font-mono bg-white border border-[#D1D5DB] rounded-[2px]"
                          />
                        </div>
                      )}
                    </div>
                  );
                })()}

                {selectedWidget.type === 'form' && selectedWidget.props.mode !== 'auth-card' && (() => {
                  const screenFetchRecordOutputs = actions
                    .filter((a) => a.screenId === activeScreenId && a.scope === 'fetch_data')
                    .flatMap((fa) =>
                      fa.parameters
                        .filter((p) => p.direction === 'output')
                        .map((p) => ({
                          value: `expr:${fa.name}.${p.name}`,
                          label: `FetchData: ${fa.name}.${p.name} (${formatDataTypeLabel(p.dataType, p.typeSpec)})`,
                        }))
                    );
                  const screenVarsList = (activeScreen?.variables || []).map((v) => ({
                    value: `var:${v.name}`,
                    label: `Screen Var: ${v.name} (${formatDataTypeLabel(v.dataType, v.typeSpec)})`,
                  }));
                  const currentEntityId = selectedWidget.binding?.entityId || '';
                  const currentStructureId = selectedWidget.binding?.structureId || '';
                  const currentVar = selectedWidget.binding?.variableName || '';
                  const currentExpr = String(
                    selectedWidget.binding?.sourceExpression ||
                      selectedWidget.props.sourceExpression ||
                      ''
                  );
                  const dropdownValue = currentEntityId
                    ? `entity:${currentEntityId}`
                    : currentStructureId
                    ? `structure:${currentStructureId}`
                    : currentVar
                    ? `var:${currentVar}`
                    : currentExpr && screenFetchRecordOutputs.some((o) => o.value === `expr:${currentExpr}`)
                    ? `expr:${currentExpr}`
                    : '';

                  return (
                    <div className="p-2.5 space-y-2 bg-[#FAFAFA] border-b border-[#E5E7EB]">
                      <div>
                        <label className="block text-[11px] text-[#6B7280] mb-1">Form Title</label>
                        <input
                          type="text"
                          value={String(selectedWidget.props.title || '')}
                          onChange={(e) =>
                            onUpdateWidget({
                              ...selectedWidget,
                              props: { ...selectedWidget.props, title: e.target.value },
                            })
                          }
                          placeholder="Auto from bound record"
                          className="w-full h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[2px] focus:outline-none focus:border-[#0052CC]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#6B7280] mb-1">Submit Button Label</label>
                        <input
                          type="text"
                          value={String(selectedWidget.props.submitLabel || 'Submit')}
                          onChange={(e) =>
                            onUpdateWidget({
                              ...selectedWidget,
                              props: { ...selectedWidget.props, submitLabel: e.target.value },
                            })
                          }
                          className="w-full h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[2px] focus:outline-none focus:border-[#0052CC]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#1E3A8A] mb-1">
                          Record / Data Source
                        </label>
                        <select
                          value={dropdownValue}
                          onChange={(e) => {
                            const val = e.target.value;
                            const nextBinding = { ...(selectedWidget.binding || {}) };
                            delete nextBinding.entityId;
                            delete nextBinding.structureId;
                            delete nextBinding.variableName;
                            delete nextBinding.sourceExpression;
                            if (val.startsWith('entity:')) {
                              nextBinding.entityId = val.slice(7);
                            } else if (val.startsWith('structure:')) {
                              nextBinding.structureId = val.slice(10);
                            } else if (val.startsWith('var:')) {
                              nextBinding.variableName = val.slice(4);
                              nextBinding.sourceExpression = val.slice(4);
                            } else if (val.startsWith('expr:')) {
                              nextBinding.sourceExpression = val.slice(5);
                            }
                            onUpdateWidget({
                              ...selectedWidget,
                              props: {
                                ...selectedWidget.props,
                                sourceExpression: nextBinding.sourceExpression || '',
                              },
                              binding: nextBinding,
                            });
                          }}
                          className="w-full h-7 px-2 text-[11px] bg-white border border-[#D1D5DB] rounded-[2px]"
                        >
                          <option value="">(Unbound / Child Widgets Only)</option>
                          <optgroup label="Database Entities (Auto CRUD)">
                            {entities.map((en) => (
                              <option key={en.id} value={`entity:${en.id}`}>
                                Entity: {en.name}
                              </option>
                            ))}
                          </optgroup>
                          {structures.length > 0 && (
                            <optgroup label="Structures (DTOs)">
                              {structures.map((st) => (
                                <option key={st.id} value={`structure:${st.id}`}>
                                  Structure: {st.name}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {screenVarsList.length > 0 && (
                            <optgroup label="Screen Variables / Input Params">
                              {screenVarsList.map((v) => (
                                <option key={v.value} value={v.value}>
                                  {v.label}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {screenFetchRecordOutputs.length > 0 && (
                            <optgroup label="Screen FetchData Outputs">
                              {screenFetchRecordOutputs.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#6B7280] mb-1">
                          Record Expression (optional)
                        </label>
                        <input
                          type="text"
                          value={currentExpr}
                          onChange={(e) => {
                            const expr = e.target.value;
                            onUpdateWidget({
                              ...selectedWidget,
                              props: { ...selectedWidget.props, sourceExpression: expr },
                              binding: {
                                ...(selectedWidget.binding || {}),
                                entityId: undefined,
                                structureId: undefined,
                                variableName: undefined,
                                sourceExpression: expr,
                              },
                            });
                          }}
                          placeholder='e.g. FetchUser.Current or {"Name":"..."}'
                          className="w-full h-7 px-2 text-[11px] font-mono bg-white border border-[#D1D5DB] rounded-[2px] focus:outline-none focus:border-[#0052CC]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#6B7280] mb-1">
                          OnSubmit Screen Action
                        </label>
                        <div className="flex items-center gap-1">
                          <select
                            value={selectedWidget.onClickActionId || ''}
                            onChange={(e) => {
                              if (e.target.value === '__create_new__' && onOpenOrCreateButtonAction) {
                                onOpenOrCreateButtonAction(selectedWidget);
                              } else {
                                onUpdateWidget({
                                  ...selectedWidget,
                                  onClickActionId: e.target.value || undefined,
                                });
                              }
                            }}
                            className="flex-1 h-7 px-1.5 text-[11px] bg-white border border-[#D1D5DB] rounded-[2px]"
                          >
                            <option value="">(Direct Save Only)</option>
                            {onOpenOrCreateButtonAction && (
                              <option value="__create_new__">+ (New Screen Action)</option>
                            )}
                            {actions
                              .filter((a) => a.scope === 'client')
                              .map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.screenId ? 'Screen: ' : 'Client: '}
                                  {a.name}
                                </option>
                              ))}
                          </select>
                          {onOpenOrCreateButtonAction && (
                            <button
                              type="button"
                              onClick={() => onOpenOrCreateButtonAction(selectedWidget)}
                              className="h-7 px-2 text-[10.5px] font-medium text-[#0052CC] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-[2px] cursor-pointer shrink-0"
                            >
                              {selectedWidget.onClickActionId ? 'Flow' : '+ New'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {(selectedWidget.type === 'input' ||
                  selectedWidget.type === 'textarea' ||
                  selectedWidget.type === 'dropdown' ||
                  selectedWidget.type === 'switch' ||
                  selectedWidget.type === 'checkbox') && (
                  <>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        Label
                      </div>
                      <input
                        type="text"
                        value={String(selectedWidget.props.label || '')}
                        onChange={(e) =>
                          onUpdateWidget({
                            ...selectedWidget,
                            props: { ...selectedWidget.props, label: e.target.value },
                          })
                        }
                        className="col-span-7 px-2.5 py-1.5 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        Placeholder
                      </div>
                      <input
                        type="text"
                        value={String(selectedWidget.props.placeholder || '')}
                        onChange={(e) =>
                          onUpdateWidget({
                            ...selectedWidget,
                            props: { ...selectedWidget.props, placeholder: e.target.value },
                          })
                        }
                        className="col-span-7 px-2.5 py-1.5 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {selectedWidget.type === 'rf_map' && (
                  <>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        RF Model
                      </div>
                      <select
                        value={String(selectedWidget.props.propagationModel || 'COST231_HATA')}
                        onChange={(e) =>
                          onUpdateWidget({
                            ...selectedWidget,
                            props: {
                              ...selectedWidget.props,
                              propagationModel: e.target.value,
                            },
                          })
                        }
                        className="col-span-7 px-2 py-1.5 bg-white focus:outline-none"
                      >
                        <option value="COST231_HATA">COST-231 Hata</option>
                        <option value="FSPL">Free Space (FSPL)</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        Height (px)
                      </div>
                      <input
                        type="number"
                        min={240}
                        max={720}
                        value={Number(selectedWidget.props.heightPx || 380)}
                        onChange={(e) =>
                          onUpdateWidget({
                            ...selectedWidget,
                            props: {
                              ...selectedWidget.props,
                              heightPx: Number(e.target.value) || 380,
                            },
                          })
                        }
                        className="col-span-7 px-2.5 py-1.5 font-mono focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {selectedWidget.type === 'kpi_card' && (
                  <>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        Title
                      </div>
                      <input
                        type="text"
                        value={String(selectedWidget.props.title || '')}
                        onChange={(e) =>
                          onUpdateWidget({
                            ...selectedWidget,
                            props: { ...selectedWidget.props, title: e.target.value },
                          })
                        }
                        className="col-span-7 px-2.5 py-1.5 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        Unit
                      </div>
                      <input
                        type="text"
                        value={String(selectedWidget.props.unit || '')}
                        onChange={(e) =>
                          onUpdateWidget({
                            ...selectedWidget,
                            props: { ...selectedWidget.props, unit: e.target.value },
                          })
                        }
                        className="col-span-7 px-2.5 py-1.5 focus:outline-none"
                      />
                    </div>
                  </>
                )}
              </>
            )}

          {/* CASE B: Comprehensive CSS Styles Editor for Selected Widget */}
          {!resolvedActionParam &&
            !resolvedScreenVar &&
            activePillar === 'interface' &&
            selectedWidget &&
            inspectorTab === 'styles' && (
              <div className="divide-y divide-[#E5E7EB]">
                <div className="px-2.5 py-1.5 bg-[#F8F9FA] flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#374151]">
                    CSS Style Inspector
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWidget({
                        ...selectedWidget,
                        styles:
                          selectedWidget.type === 'container'
                            ? { columns: selectedWidget.styles.columns || 2 }
                            : {},
                      })
                    }
                    className="text-[10.5px] text-[#0052CC] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>

                {/* Layout & Display */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleCssSection('layout')}
                    className="w-full px-2.5 py-1.5 bg-[#FAFAFA] flex items-center justify-between text-[11px] font-semibold text-[#374151] cursor-pointer"
                  >
                    <span>Layout &amp; Alignment</span>
                    {cssSections.layout ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                  {cssSections.layout && (
                    <div>
                      {renderCssSelect('display', 'display', [
                        { value: 'block', label: 'block' },
                        { value: 'inline-block', label: 'inline-block' },
                        { value: 'flex', label: 'flex' },
                        { value: 'inline-flex', label: 'inline-flex' },
                        { value: 'grid', label: 'grid' },
                        { value: 'none', label: 'none (hidden)' },
                      ])}
                      {renderCssSelect('flex-direction', 'flexDirection', [
                        { value: 'row', label: 'row' },
                        { value: 'column', label: 'column' },
                        { value: 'row-reverse', label: 'row-reverse' },
                        { value: 'column-reverse', label: 'column-reverse' },
                      ])}
                      {renderCssSelect('justify-content', 'justifyContent', [
                        { value: 'flex-start', label: 'flex-start' },
                        { value: 'center', label: 'center' },
                        { value: 'flex-end', label: 'flex-end' },
                        { value: 'space-between', label: 'space-between' },
                        { value: 'space-around', label: 'space-around' },
                      ])}
                      {renderCssSelect('align-items', 'alignItems', [
                        { value: 'stretch', label: 'stretch' },
                        { value: 'flex-start', label: 'flex-start' },
                        { value: 'center', label: 'center' },
                        { value: 'flex-end', label: 'flex-end' },
                      ])}
                      {renderCssInput('gap', 'gap', '12px')}
                    </div>
                  )}
                </div>

                {/* Sizing / Dimensions */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleCssSection('dimensions')}
                    className="w-full px-2.5 py-1.5 bg-[#FAFAFA] flex items-center justify-between text-[11px] font-semibold text-[#374151] cursor-pointer"
                  >
                    <span>Dimensions (Width &amp; Height)</span>
                    {cssSections.dimensions ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                  {cssSections.dimensions && (
                    <div>
                      {renderCssInput('width', 'width', '100% / 240px')}
                      {renderCssInput('min-width', 'minWidth', '0px')}
                      {renderCssInput('max-width', 'maxWidth', '100%')}
                      {renderCssInput('height', 'height', 'auto / 44px')}
                      {renderCssInput('min-height', 'minHeight', 'auto')}
                    </div>
                  )}
                </div>

                {/* Spacing Box Model */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleCssSection('spacing')}
                    className="w-full px-2.5 py-1.5 bg-[#FAFAFA] flex items-center justify-between text-[11px] font-semibold text-[#374151] cursor-pointer"
                  >
                    <span>Box Model (Margin &amp; Padding)</span>
                    {cssSections.spacing ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                  {cssSections.spacing && (
                    <div>
                      {renderCssInput('padding (all)', 'padding', '12px 16px')}
                      {renderCssInput('padding-top', 'paddingTop', '8px')}
                      {renderCssInput('padding-right', 'paddingRight', '12px')}
                      {renderCssInput('padding-bottom', 'paddingBottom', '8px')}
                      {renderCssInput('padding-left', 'paddingLeft', '12px')}
                      {renderCssInput('margin-top', 'marginTop', '0px')}
                      {renderCssInput('margin-right', 'marginRight', '0px')}
                      {renderCssInput('margin-bottom', 'marginBottom', '0px')}
                      {renderCssInput('margin-left', 'marginLeft', '0px')}
                    </div>
                  )}
                </div>

                {/* Typography */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleCssSection('typography')}
                    className="w-full px-2.5 py-1.5 bg-[#FAFAFA] flex items-center justify-between text-[11px] font-semibold text-[#374151] cursor-pointer"
                  >
                    <span>Typography</span>
                    {cssSections.typography ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                  {cssSections.typography && (
                    <div>
                      {renderCssColor('color', 'textColor', '#111827')}
                      {renderCssInput('font-size', 'fontSize', '13px / 1.2rem')}
                      {renderCssSelect('font-weight', 'fontWeight', [
                        { value: '400', label: '400 (Regular)' },
                        { value: '500', label: '500 (Medium)' },
                        { value: '600', label: '600 (Semibold)' },
                        { value: '700', label: '700 (Bold)' },
                      ])}
                      {renderCssInput('line-height', 'lineHeight', '1.5')}
                      {renderCssInput('letter-spacing', 'letterSpacing', '0em')}
                      {renderCssSelect('text-align', 'textAlign', [
                        { value: 'left', label: 'left' },
                        { value: 'center', label: 'center' },
                        { value: 'right', label: 'right' },
                        { value: 'justify', label: 'justify' },
                      ])}
                    </div>
                  )}
                </div>

                {/* Background & Fill */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleCssSection('background')}
                    className="w-full px-2.5 py-1.5 bg-[#FAFAFA] flex items-center justify-between text-[11px] font-semibold text-[#374151] cursor-pointer"
                  >
                    <span>Background &amp; Fill</span>
                    {cssSections.background ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                  {cssSections.background && (
                    <div>
                      {renderCssColor('background-color', 'backgroundColor', '#FFFFFF')}
                      {renderCssInput('background-image', 'backgroundImage', 'linear-gradient(...)')}
                    </div>
                  )}
                </div>

                {/* Border & Radius */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleCssSection('border')}
                    className="w-full px-2.5 py-1.5 bg-[#FAFAFA] flex items-center justify-between text-[11px] font-semibold text-[#374151] cursor-pointer"
                  >
                    <span>Border &amp; Radius</span>
                    {cssSections.border ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                  {cssSections.border && (
                    <div>
                      {renderCssInput('border-width', 'borderWidth', '1px')}
                      {renderCssSelect('border-style', 'borderStyle', [
                        { value: 'solid', label: 'solid' },
                        { value: 'dashed', label: 'dashed' },
                        { value: 'dotted', label: 'dotted' },
                        { value: 'none', label: 'none' },
                      ])}
                      {renderCssColor('border-color', 'borderColor', '#E5E7EB')}
                      {renderCssInput('border-radius', 'borderRadius', '4px')}
                    </div>
                  )}
                </div>

                {/* Effects, Classes & Custom CSS */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleCssSection('effects')}
                    className="w-full px-2.5 py-1.5 bg-[#FAFAFA] flex items-center justify-between text-[11px] font-semibold text-[#374151] cursor-pointer"
                  >
                    <span>Effects, Classes &amp; Custom CSS</span>
                    {cssSections.effects ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                  {cssSections.effects && (
                    <div>
                      {renderCssInput('box-shadow', 'boxShadow', '0 4px 12px rgba(0,0,0,0.08)')}
                      {renderCssInput('opacity', 'opacity', '1')}
                      {renderCssSelect('overflow', 'overflow', [
                        { value: 'visible', label: 'visible' },
                        { value: 'hidden', label: 'hidden' },
                        { value: 'auto', label: 'auto' },
                        { value: 'scroll', label: 'scroll' },
                      ])}
                      {renderCssSelect('cursor', 'cursor', [
                        { value: 'default', label: 'default' },
                        { value: 'pointer', label: 'pointer' },
                        { value: 'not-allowed', label: 'not-allowed' },
                      ])}
                      {renderCssInput('Style Classes', 'styleClasses', 'btn btn-primary')}
                      <div className="p-2 border-t border-[#F3F4F6] space-y-1">
                        <label className="block text-[10.5px] font-medium text-[#4B5563]">
                          Custom CSS Rules (e.g. transform: scale(1.01);)
                        </label>
                        <textarea
                          rows={3}
                          value={selectedWidget.styles.customCss || ''}
                          onChange={(e) => updateWidgetStyle({ customCss: e.target.value })}
                          placeholder="border-left: 3px solid #0052CC;"
                          className="w-full p-1.5 font-mono text-[11px] border border-[#D1D5DB] rounded-[2px] focus:outline-none focus:border-[#0052CC]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

          {/* CASE C: Selected Logic Node */}
          {!resolvedActionParam &&
            !resolvedScreenVar &&
            (activePillar === 'logic' || activePillar === 'processes') &&
            selectedLogicNode && (
              <>
                <div className="grid grid-cols-12 items-center">
                  <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                    Label
                  </div>
                  <input
                    type="text"
                    value={selectedLogicNode.label}
                    onChange={(e) =>
                      onUpdateLogicNode({ ...selectedLogicNode, label: e.target.value })
                    }
                    className="col-span-7 px-2.5 py-1.5 focus:outline-none focus:bg-[#EFF6FF]"
                  />
                </div>

                {selectedLogicNode.type === 'assign' && activeAction && (
                  <div className="p-2.5 space-y-2 bg-[#FAFAFA]">
                    {(() => {
                      const outParams = activeAction.parameters.filter((p) => p.direction === 'output');
                      const inParams = activeAction.parameters.filter((p) => p.direction === 'input');
                      const localVars = activeAction.parameters.filter((p) => p.direction === 'local');
                      const aggNodes = activeAction.nodes.filter(
                        (n) => (n.type === 'aggregate' || n.type === 'refresh_data') && n.id !== selectedLogicNode.id
                      );
                      const saNodes = activeAction.nodes.filter(
                        (n) => n.type === 'run_server_action' && n.id !== selectedLogicNode.id
                      );
                      const assignments = selectedLogicNode.config.assignments || [{ variable: '', value: '' }];

                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-[#374151]">Assignments</span>
                            <button
                              type="button"
                              onClick={() => {
                                const arr = [...assignments, { variable: '', value: '' }];
                                onUpdateLogicNode({
                                  ...selectedLogicNode,
                                  config: { ...selectedLogicNode.config, assignments: arr },
                                });
                              }}
                              className="text-[10.5px] text-[#0052CC] hover:underline cursor-pointer"
                            >
                              + Add Assignment
                            </button>
                          </div>

                          {assignments.map((assign, idx) => (
                            <div
                              key={idx}
                              className="space-y-1.5 border border-[#D1D5DB] bg-white rounded-[2px] p-2"
                            >
                              {/* Target Variable / Action Output */}
                              <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[#0052CC]">
                                    Variable / Action Output
                                  </span>
                                  {assignments.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const arr = assignments.filter((_, i) => i !== idx);
                                        onUpdateLogicNode({
                                          ...selectedLogicNode,
                                          config: { ...selectedLogicNode.config, assignments: arr },
                                        });
                                      }}
                                      className="text-[#DC2626] hover:text-[#B91C1C] cursor-pointer"
                                      title="Remove assignment"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>

                                {(outParams.length > 0 || localVars.length > 0 || inParams.length > 0) && (
                                  <select
                                    value={
                                      [...outParams, ...localVars, ...inParams].some(
                                        (p) => p.name === assign.variable
                                      )
                                        ? assign.variable
                                        : '__custom__'
                                    }
                                    onChange={(e) => {
                                      if (e.target.value === '__custom__') return;
                                      const arr = [...assignments];
                                      arr[idx] = { ...arr[idx], variable: e.target.value };
                                      onUpdateLogicNode({
                                        ...selectedLogicNode,
                                        config: { ...selectedLogicNode.config, assignments: arr },
                                      });
                                    }}
                                    className="w-full h-6 px-1.5 text-[11px] bg-[#F8FAFC] border border-[#D1D5DB] rounded-[2px] text-[#1E3A8A]"
                                  >
                                    <option value="__custom__">Select output / variable...</option>
                                    {outParams.length > 0 && (
                                      <optgroup label="Action Outputs (Out)">
                                        {outParams.map((p) => (
                                          <option key={p.id} value={p.name}>
                                            Out: {p.name} ({formatDataTypeLabel(p.dataType, p.typeSpec)})
                                          </option>
                                        ))}
                                      </optgroup>
                                    )}
                                    {localVars.length > 0 && (
                                      <optgroup label="Local Variables">
                                        {localVars.map((p) => (
                                          <option key={p.id} value={p.name}>
                                            Local: {p.name}
                                          </option>
                                        ))}
                                      </optgroup>
                                    )}
                                    {inParams.length > 0 && (
                                      <optgroup label="Input Parameters">
                                        {inParams.map((p) => (
                                          <option key={p.id} value={p.name}>
                                            In: {p.name}
                                          </option>
                                        ))}
                                      </optgroup>
                                    )}
                                  </select>
                                )}

                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10.5px] font-mono text-[#0066CC] w-5">=</span>
                                  <input
                                    type="text"
                                    value={assign.variable}
                                    onChange={(e) => {
                                      const arr = [...assignments];
                                      arr[idx] = { ...arr[idx], variable: e.target.value };
                                      onUpdateLogicNode({
                                        ...selectedLogicNode,
                                        config: { ...selectedLogicNode.config, assignments: arr },
                                      });
                                    }}
                                    placeholder="e.g. OutSites or LocalVar"
                                    className="flex-1 h-6 px-1.5 text-[11.5px] font-medium text-[#0066CC] border border-[#E5E7EB] rounded-[2px] focus:outline-none focus:border-[#0052CC]"
                                  />
                                </div>
                              </div>

                              {/* Source Value / Aggregate Output Picker */}
                              <div className="space-y-1 border-t border-[#F3F4F6] pt-1.5">
                                <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#4B5563]">
                                  Value / Source Output
                                </span>
                                {(aggNodes.length > 0 || saNodes.length > 0 || inParams.length > 0 || localVars.length > 0) && (
                                  <select
                                    value=""
                                    onChange={(e) => {
                                      if (!e.target.value) return;
                                      const arr = [...assignments];
                                      arr[idx] = { ...arr[idx], value: e.target.value };
                                      onUpdateLogicNode({
                                        ...selectedLogicNode,
                                        config: { ...selectedLogicNode.config, assignments: arr },
                                      });
                                    }}
                                    className="w-full h-6 px-1.5 text-[11px] bg-[#F8FAFC] border border-[#D1D5DB] rounded-[2px] text-[#374151]"
                                  >
                                    <option value="">Insert from Aggregate / Input / Action...</option>
                                    {aggNodes.map((ag) => (
                                      <optgroup key={ag.id} label={`Aggregate: ${ag.label}`}>
                                        <option value={`${ag.label}.List`}>{ag.label}.List (Record List)</option>
                                        <option value={`${ag.label}.Count`}>{ag.label}.Count (Integer)</option>
                                        <option value={`${ag.label}.Current`}>{ag.label}.Current (First Record)</option>
                                        <option value={`${ag.label}.IsEmpty`}>{ag.label}.IsEmpty (Boolean)</option>
                                      </optgroup>
                                    ))}
                                    {saNodes.map((sa) => {
                                      const targetAction = serverActions.find((s) => s.id === sa.config.targetActionId);
                                      const saOuts = targetAction?.parameters.filter((p) => p.direction === 'output') || [];
                                      return (
                                        <optgroup key={sa.id} label={`Server Action: ${sa.label}`}>
                                          {saOuts.length > 0 ? (
                                            saOuts.map((op) => (
                                              <option key={op.id} value={`${sa.label}.${op.name}`}>
                                                {sa.label}.{op.name}
                                              </option>
                                            ))
                                          ) : (
                                            <option value={sa.label}>{sa.label} (Result)</option>
                                          )}
                                        </optgroup>
                                      );
                                    })}
                                    {inParams.length > 0 && (
                                      <optgroup label="Action Inputs (In)">
                                        {inParams.map((p) => (
                                          <option key={p.id} value={p.name}>
                                            {p.name}
                                          </option>
                                        ))}
                                      </optgroup>
                                    )}
                                    {localVars.length > 0 && (
                                      <optgroup label="Local Variables">
                                        {localVars.map((p) => (
                                          <option key={p.id} value={p.name}>
                                            {p.name}
                                          </option>
                                        ))}
                                      </optgroup>
                                    )}
                                  </select>
                                )}
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10.5px] font-mono text-[#6B7280] w-5">x.y</span>
                                  <input
                                    type="text"
                                    value={assign.value}
                                    onChange={(e) => {
                                      const arr = [...assignments];
                                      arr[idx] = { ...arr[idx], value: e.target.value };
                                      onUpdateLogicNode({
                                        ...selectedLogicNode,
                                        config: { ...selectedLogicNode.config, assignments: arr },
                                      });
                                    }}
                                    placeholder="e.g. GetActiveRfSites.List or True"
                                    className="flex-1 h-6 px-1.5 text-[11.5px] font-mono text-[#111827] border border-[#E5E7EB] rounded-[2px] focus:outline-none focus:border-[#0052CC]"
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </>
                      );
                    })()}
                  </div>
                )}

                {(selectedLogicNode.type === 'if' || selectedLogicNode.type === 'switch') && (
                  <div className="grid grid-cols-12 items-center">
                    <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                      Condition
                    </div>
                    <input
                      type="text"
                      value={selectedLogicNode.config.condition || ''}
                      onChange={(e) =>
                        onUpdateLogicNode({
                          ...selectedLogicNode,
                          config: { ...selectedLogicNode.config, condition: e.target.value },
                        })
                      }
                      className="col-span-7 px-2.5 py-1.5 font-mono text-[11.5px] focus:outline-none focus:bg-[#EFF6FF]"
                    />
                  </div>
                )}

                {selectedLogicNode.type === 'for_each' && (
                  <div className="grid grid-cols-12 items-center">
                    <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                      Record List
                    </div>
                    <input
                      type="text"
                      value={selectedLogicNode.config.listVariable || ''}
                      onChange={(e) =>
                        onUpdateLogicNode({
                          ...selectedLogicNode,
                          config: { ...selectedLogicNode.config, listVariable: e.target.value },
                        })
                      }
                      placeholder="GetActiveRfSites.List"
                      className="col-span-7 px-2.5 py-1.5 font-mono text-[11.5px] focus:outline-none"
                    />
                  </div>
                )}

                {(selectedLogicNode.type === 'json_serialize' ||
                  selectedLogicNode.type === 'json_deserialize') && (
                  <>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        Source Var
                      </div>
                      <input
                        type="text"
                        value={selectedLogicNode.config.sourceVariable || ''}
                        onChange={(e) =>
                          onUpdateLogicNode({
                            ...selectedLogicNode,
                            config: { ...selectedLogicNode.config, sourceVariable: e.target.value },
                          })
                        }
                        placeholder="Record or JSON"
                        className="col-span-7 px-2.5 py-1.5 font-mono text-[11.5px] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        Target Var
                      </div>
                      <input
                        type="text"
                        value={selectedLogicNode.config.targetVariable || ''}
                        onChange={(e) =>
                          onUpdateLogicNode({
                            ...selectedLogicNode,
                            config: { ...selectedLogicNode.config, targetVariable: e.target.value },
                          })
                        }
                        placeholder="OutputVar"
                        className="col-span-7 px-2.5 py-1.5 font-mono text-[11.5px] focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {(selectedLogicNode.type === 'aggregate' ||
                  selectedLogicNode.type === 'refresh_data') && (
                  <div className="p-2.5 space-y-2.5 bg-[#FAFAFA]">
                    <div className="grid grid-cols-12 items-center gap-1">
                      <span className="col-span-5 text-[11px] text-[#4B5563]">Target Query</span>
                      <select
                        value={selectedLogicNode.config.targetQueryId || ''}
                        onChange={(e) => {
                          const q = queries.find((item) => item.id === e.target.value);
                          onUpdateLogicNode({
                            ...selectedLogicNode,
                            label: q ? q.name : selectedLogicNode.label,
                            config: {
                              ...selectedLogicNode.config,
                              targetQueryId: e.target.value,
                            },
                          });
                        }}
                        className="col-span-7 h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[2px]"
                      >
                        <option value="">Select Query...</option>
                        {queries.map((q) => (
                          <option key={q.id} value={q.id}>
                            {q.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {(() => {
                      const boundQ = queries.find(
                        (q) => q.id === selectedLogicNode.config.targetQueryId
                      );
                      const inParams = activeAction?.parameters.filter((p) => p.direction === 'input') || [];
                      const localVars = activeAction?.parameters.filter((p) => p.direction === 'local') || [];
                      if (!boundQ) return null;
                      return (
                        <div className="space-y-2 pt-1.5 border-t border-[#E5E7EB]">
                          {boundQ.parameters?.length > 0 && (
                            <div className="space-y-2">
                              <div className="text-[10.5px] font-semibold text-[#1E3A8A]">
                                Query Parameter Bindings (from Input / Var / Literal)
                              </div>
                              {boundQ.parameters.map((qp) => {
                                const curVal = selectedLogicNode.config.parameterMappings?.[qp.name] || '';
                                const updateMapping = (val: string) => {
                                  const nextMap = {
                                    ...(selectedLogicNode.config.parameterMappings || {}),
                                    [qp.name]: val,
                                  };
                                  onUpdateLogicNode({
                                    ...selectedLogicNode,
                                    config: {
                                      ...selectedLogicNode.config,
                                      parameterMappings: nextMap,
                                    },
                                  });
                                };
                                return (
                                  <div
                                    key={qp.id}
                                    className="p-1.5 bg-white border border-[#E5E7EB] rounded-[2px] space-y-1"
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="font-mono text-[11px] font-semibold text-[#0052CC]">
                                        @{qp.name}
                                      </span>
                                      <span className="font-mono text-[10px] text-[#6B7280]">
                                        {qp.dataType}
                                      </span>
                                    </div>
                                    {(inParams.length > 0 || localVars.length > 0) && (
                                      <select
                                        value={
                                          [...inParams, ...localVars].some((p) => p.name === curVal)
                                            ? curVal
                                            : '__expr__'
                                        }
                                        onChange={(e) => {
                                          if (e.target.value !== '__expr__') {
                                            updateMapping(e.target.value);
                                          }
                                        }}
                                        className="w-full h-6 px-1.5 text-[11px] bg-[#F8FAFC] border border-[#D1D5DB] rounded-[2px] text-[#1E3A8A]"
                                      >
                                        <option value="__expr__">Bind from Input / Var or custom...</option>
                                        {inParams.length > 0 && (
                                          <optgroup label="Action Inputs (In)">
                                            {inParams.map((p) => (
                                              <option key={p.id} value={p.name}>
                                                In: {p.name} ({formatDataTypeLabel(p.dataType, p.typeSpec)})
                                              </option>
                                            ))}
                                          </optgroup>
                                        )}
                                        {localVars.length > 0 && (
                                          <optgroup label="Local Variables">
                                            {localVars.map((p) => (
                                              <option key={p.id} value={p.name}>
                                                Local: {p.name}
                                              </option>
                                            ))}
                                          </optgroup>
                                        )}
                                      </select>
                                    )}
                                    <input
                                      type="text"
                                      value={curVal}
                                      onChange={(e) => updateMapping(e.target.value)}
                                      placeholder={`Default: ${qp.defaultValue || '""'} or InputName`}
                                      className="w-full h-6 px-2 text-[11px] font-mono bg-white border border-[#D1D5DB] rounded-[2px] focus:outline-none focus:border-[#0052CC]"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <div className="p-2 bg-[#EFF6FF]/70 border border-[#BFDBFE] rounded-[2px] space-y-1">
                            <div className="text-[10.5px] font-semibold text-[#1E3A8A]">
                              Exposed Aggregate Outputs
                            </div>
                            <div className="text-[10.5px] font-mono text-[#374151] space-y-0.5">
                              <div>{selectedLogicNode.label}.List (Record List)</div>
                              <div>{selectedLogicNode.label}.Count (Integer)</div>
                              <div>{selectedLogicNode.label}.Current (Record)</div>
                              <div>{selectedLogicNode.label}.IsEmpty (Boolean)</div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {selectedLogicNode.type === 'run_server_action' && (
                  <div className="p-2.5 space-y-2 bg-[#FAFAFA]">
                    <div className="grid grid-cols-12 items-center">
                      <span className="col-span-5 text-[11px] text-[#4B5563]">Server Action</span>
                      <select
                        value={selectedLogicNode.config.targetActionId || ''}
                        onChange={(e) => {
                          const target = serverActions.find((sa) => sa.id === e.target.value);
                          onUpdateLogicNode({
                            ...selectedLogicNode,
                            label: target ? target.name : selectedLogicNode.label,
                            config: {
                              ...selectedLogicNode.config,
                              targetActionId: e.target.value,
                              targetActionName: target?.name,
                            },
                          });
                        }}
                        className="col-span-7 h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[2px]"
                      >
                        <option value="">Select Server Action</option>
                        {serverActions.map((sa) => (
                          <option key={sa.id} value={sa.id}>
                            {sa.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {(() => {
                      const target = serverActions.find(
                        (sa) => sa.id === selectedLogicNode.config.targetActionId
                      );
                      const targetInputs =
                        target?.parameters.filter((p) => p.direction === 'input') || [];
                      const callerInputs =
                        activeAction?.parameters.filter((p) => p.direction === 'input' || p.direction === 'local') || [];
                      if (!target || targetInputs.length === 0) return null;
                      return (
                        <div className="space-y-1.5 pt-1.5 border-t border-[#E5E7EB]">
                          <div className="text-[10.5px] font-semibold text-[#1E3A8A]">
                            Bind Server Action Inputs
                          </div>
                          {targetInputs.map((tp) => {
                            const curVal = selectedLogicNode.config.parameterMappings?.[tp.name] || '';
                            const updateMap = (val: string) => {
                              onUpdateLogicNode({
                                ...selectedLogicNode,
                                config: {
                                  ...selectedLogicNode.config,
                                  parameterMappings: {
                                    ...(selectedLogicNode.config.parameterMappings || {}),
                                    [tp.name]: val,
                                  },
                                },
                              });
                            };
                            return (
                              <div key={tp.id} className="space-y-1 bg-white p-1.5 border border-[#E5E7EB] rounded-[2px]">
                                <div className="font-mono text-[11px] font-semibold text-[#E07A22]">
                                  {tp.name}
                                </div>
                                {callerInputs.length > 0 && (
                                  <select
                                    value={callerInputs.some((c) => c.name === curVal) ? curVal : '__expr__'}
                                    onChange={(e) => {
                                      if (e.target.value !== '__expr__') updateMap(e.target.value);
                                    }}
                                    className="w-full h-6 px-1.5 text-[11px] bg-[#F8FAFC] border border-[#D1D5DB] rounded-[2px]"
                                  >
                                    <option value="__expr__">Bind from Input / Var...</option>
                                    {callerInputs.map((ci) => (
                                      <option key={ci.id} value={ci.name}>
                                        {ci.name}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <input
                                  type="text"
                                  value={curVal}
                                  onChange={(e) => updateMap(e.target.value)}
                                  placeholder={tp.defaultValue || tp.dataType}
                                  className="w-full h-6 px-2 text-[11px] font-mono border border-[#D1D5DB] rounded-[2px]"
                                />
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {selectedLogicNode.type === 'message' && (
                  <>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        Message
                      </div>
                      <input
                        type="text"
                        value={selectedLogicNode.config.messageText || ''}
                        onChange={(e) =>
                          onUpdateLogicNode({
                            ...selectedLogicNode,
                            config: { ...selectedLogicNode.config, messageText: e.target.value },
                          })
                        }
                        className="col-span-7 px-2.5 py-1.5 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                        Type
                      </div>
                      <select
                        value={selectedLogicNode.config.messageType || 'Info'}
                        onChange={(e) =>
                          onUpdateLogicNode({
                            ...selectedLogicNode,
                            config: {
                              ...selectedLogicNode.config,
                              messageType: e.target.value as 'Info' | 'Success' | 'Warning' | 'Error',
                            },
                          })
                        }
                        className="col-span-7 px-2 py-1.5 bg-white focus:outline-none"
                      >
                        <option value="Info">Info</option>
                        <option value="Success">Success</option>
                        <option value="Warning">Warning</option>
                        <option value="Error">Error</option>
                      </select>
                    </div>
                  </>
                )}

                {selectedLogicNode.type === 'raise' && (
                  <div className="grid grid-cols-12 items-center">
                    <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                      Exception Name
                    </div>
                    <input
                      type="text"
                      value={selectedLogicNode.config.exceptionName || ''}
                      onChange={(e) =>
                        onUpdateLogicNode({
                          ...selectedLogicNode,
                          config: { ...selectedLogicNode.config, exceptionName: e.target.value },
                        })
                      }
                      placeholder="ValidationException"
                      className="col-span-7 px-2.5 py-1.5 font-mono focus:outline-none"
                    />
                  </div>
                )}

                {selectedLogicNode.type === 'comment' && (
                  <div className="p-2.5">
                    <textarea
                      rows={3}
                      value={selectedLogicNode.config.commentText || ''}
                      onChange={(e) =>
                        onUpdateLogicNode({
                          ...selectedLogicNode,
                          config: { ...selectedLogicNode.config, commentText: e.target.value },
                        })
                      }
                      placeholder="Flow documentation note..."
                      className="w-full p-2 text-[11.5px] border border-[#D1D5DB] rounded-[2px]"
                    />
                  </div>
                )}
              </>
            )}

          {/* CASE D: Selected Action Metadata */}
          {!resolvedActionParam &&
            !resolvedScreenVar &&
            (activePillar === 'logic' || activePillar === 'processes') &&
            !selectedLogicNode &&
            activeAction && (
              <>
                <div className="grid grid-cols-12 items-center">
                  <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                    Name
                  </div>
                  <input
                    type="text"
                    value={activeAction.name}
                    onChange={(e) =>
                      onUpdateActionMeta(activeAction.id, { name: e.target.value })
                    }
                    className="col-span-7 px-2.5 py-1.5 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-12 items-center">
                  <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                    Execution
                  </div>
                  <div className="col-span-7 px-2.5 py-1.5 text-[11px] font-medium text-[#374151]">
                    {activeAction.scope === 'fetch_data'
                      ? 'FetchData (Screen OnReady)'
                      : activeAction.scope === 'server'
                      ? 'Server Action (PostgreSQL)'
                      : activeAction.scope === 'process'
                      ? 'Business Process'
                      : activeAction.screenId
                      ? 'Screen Action (Client)'
                      : 'Global Client Action'}
                  </div>
                </div>
                <div className="grid grid-cols-12 items-center">
                  <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                    Public
                  </div>
                  <select
                    value={activeAction.isPublic ? 'Yes' : 'No'}
                    onChange={(e) =>
                      onUpdateActionMeta(activeAction.id, {
                        isPublic: e.target.value === 'Yes',
                      })
                    }
                    className="col-span-7 px-2 py-1.5 bg-white focus:outline-none"
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
                <div className="grid grid-cols-12 items-center">
                  <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                    Function
                  </div>
                  <select
                    value={activeAction.isFunction ? 'Yes' : 'No'}
                    onChange={(e) =>
                      onUpdateActionMeta(activeAction.id, {
                        isFunction: e.target.value === 'Yes',
                      })
                    }
                    className="col-span-7 px-2 py-1.5 bg-white focus:outline-none"
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
                <div className="p-2.5 bg-[#FAFAFA] space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#374151]">
                    Signature Parameters ({activeAction.parameters.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => addActionParam(activeAction, 'input')}
                      className="px-2 py-1 text-[11px] font-medium bg-[#EFF6FF] text-[#0052CC] border border-[#BFDBFE] rounded-[2px] cursor-pointer"
                    >
                      + Input Param
                    </button>
                    <button
                      type="button"
                      onClick={() => addActionParam(activeAction, 'output')}
                      className="px-2 py-1 text-[11px] font-medium bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] rounded-[2px] cursor-pointer"
                    >
                      + Output Param
                    </button>
                    <button
                      type="button"
                      onClick={() => addActionParam(activeAction, 'local')}
                      className="px-2 py-1 text-[11px] font-medium bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] rounded-[2px] cursor-pointer"
                    >
                      + Local Var
                    </button>
                  </div>
                </div>
              </>
            )}

          {/* CASE E: Default Screen Layout Properties */}
          {!resolvedActionParam &&
            !resolvedScreenVar &&
            activePillar === 'interface' &&
            !selectedWidget &&
            activeScreen && (
              <>
                <div className="grid grid-cols-12 items-center">
                  <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                    Name
                  </div>
                  <div className="col-span-7 px-2.5 py-1.5 text-[#111827]">
                    {activeScreen.name}
                  </div>
                </div>
                <div className="grid grid-cols-12 items-center">
                  <div className="col-span-5 px-3 py-1.5 text-[#4B5563] border-r border-[#F3F4F6]">
                    Source Block
                  </div>
                  <select
                    value={activeScreen.layoutBlock}
                    onChange={(e) =>
                      onUpdateScreenMeta(activeScreen.id, {
                        layoutBlock: e.target.value as TkScreen['layoutBlock'],
                      })
                    }
                    className="col-span-7 px-2 py-1.5 font-mono text-[11px] bg-white text-[#374151] focus:outline-none"
                  >
                    <option value="LayoutTopMenu">Layouts\LayoutTopMenu</option>
                    <option value="LayoutSideMenu">Layouts\LayoutSideMenu</option>
                    <option value="Blank">Blank</option>
                  </select>
                </div>
                <div className="p-2.5 bg-[#FAFAFA] space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#374151]">
                    Screen Scope ({activeScreen.variables.length} vars ·{' '}
                    {actions.filter((a) => a.screenId === activeScreen.id && a.scope === 'fetch_data').length}{' '}
                    FetchData)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => addScreenVariable(activeScreen, true)}
                      className="px-2 py-1 text-[11px] font-medium bg-[#EFF6FF] text-[#0052CC] border border-[#BFDBFE] rounded-[2px] cursor-pointer"
                    >
                      + Input Param
                    </button>
                    <button
                      type="button"
                      onClick={() => addScreenVariable(activeScreen, false)}
                      className="px-2 py-1 text-[11px] font-medium bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] rounded-[2px] cursor-pointer"
                    >
                      + Local Var
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateName(`${activeScreen.name}Action`);
                        setCreatingType('screen_action');
                      }}
                      className="px-2 py-1 text-[11px] font-medium bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74] rounded-[2px] cursor-pointer"
                    >
                      + Screen Action
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateName(`Fetch${activeScreen.name}Data`);
                        setCreatingType('fetch_data');
                      }}
                      className="px-2 py-1 text-[11px] font-medium bg-[#ECFDF5] text-[#0F766E] border border-[#99F6E4] rounded-[2px] cursor-pointer"
                    >
                      + FetchData (OnReady)
                    </button>
                  </div>
                </div>
              </>
            )}
        </div>
      </div>
    </aside>
  );
}
