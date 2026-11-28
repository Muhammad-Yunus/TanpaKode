import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken } from './lib/api.ts';
import { executeLogicAction } from './lib/logicEngine.ts';
import { AuthGate } from './components/AuthGate.tsx';
import { ScreenCanvas } from './components/ScreenCanvas.tsx';
import { LogicFlowCanvas } from './components/LogicFlowCanvas.tsx';
import { DataModelCanvas, type DataCanvasMode } from './components/DataModelCanvas.tsx';
import { RightInspector } from './components/RightInspector.tsx';
import { LogicNodeIcon, WidgetPaletteIcon } from './components/StudioIcons.tsx';
import type {
  BottomPanelTab,
  DebuggerTraceStep,
  DeviceViewport,
  LogicEdge,
  LogicNode,
  LogicNodeType,
  PillarTab,
  RfSite,
  ScreenSlot,
  TkAction,
  TkApp,
  TkEntity,
  TkQuery,
  TkScreen,
  TrueChangeIssue,
  UserProfile,
  WidgetNode,
  WidgetType,
  WorkspacePayload,
} from './types/tanpakode.ts';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Undo2,
  Redo2,
  Smartphone,
  Tablet,
  Monitor,
  Play,
  Pencil,
  Search,
  CheckCircle2,
  AlertTriangle,
  Bug,
  PanelLeft,
  PanelRight,
  Plus,
  LogOut,
  X,
} from 'lucide-react';

const INTERFACE_PALETTE: { type: WidgetType; label: string }[] = [
  { type: 'container', label: 'Container' },
  { type: 'if', label: 'If' },
  { type: 'text', label: 'Text' },
  { type: 'expression', label: 'Expression' },
  { type: 'table', label: 'Table' },
  { type: 'list', label: 'List' },
  { type: 'list_item', label: 'List Item' },
  { type: 'form', label: 'Form' },
  { type: 'label', label: 'Label' },
  { type: 'input', label: 'Input' },
  { type: 'textarea', label: 'Text Area' },
  { type: 'switch', label: 'Switch' },
  { type: 'checkbox', label: 'Checkbox' },
  { type: 'radio_group', label: 'Radio Group' },
  { type: 'dropdown', label: 'Dropdown' },
  { type: 'upload', label: 'Upload' },
  { type: 'button', label: 'Button' },
  { type: 'button_group', label: 'Button Group' },
  { type: 'link', label: 'Link' },
  { type: 'popover', label: 'Popover' },
  { type: 'kpi_card', label: 'KPI Card' },
  { type: 'chart', label: 'Chart' },
  { type: 'rf_map', label: 'RF Map' },
  { type: 'icon', label: 'Icon' },
];

const LOGIC_PALETTE: { type: LogicNodeType; label: string }[] = [
  { type: 'start', label: 'Start' },
  { type: 'message', label: 'Message' },
  { type: 'run_client_action', label: 'Run Client Action' },
  { type: 'run_server_action', label: 'Run Server Action' },
  { type: 'refresh_data', label: 'Refresh Data' },
  { type: 'if', label: 'If' },
  { type: 'switch', label: 'Switch' },
  { type: 'for_each', label: 'For Each' },
  { type: 'assign', label: 'Assign' },
  { type: 'json_serialize', label: 'JSON Serialize' },
  { type: 'json_deserialize', label: 'JSON Deserialize' },
  { type: 'exception_handler', label: 'Exception Handler' },
  { type: 'raise', label: 'Raise' },
  { type: 'comment', label: 'Comment' },
  { type: 'aggregate', label: 'Aggregate' },
  { type: 'end', label: 'End' },
];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // IDE Layout & Selection State
  const [activePillar, setActivePillar] = useState<PillarTab>('interface');
  const [activeScreenId, setActiveScreenId] = useState<string | null>(null);
  const [activeActionId, setActiveActionId] = useState<string | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [selectedStructureId, setSelectedStructureId] = useState<string | null>(null);
  const [selectedQueryId, setSelectedQueryId] = useState<string | null>(null);
  const [dataMode, setDataMode] = useState<DataCanvasMode>('diagram');

  const [selectedWidget, setSelectedWidget] = useState<WidgetNode | null>(null);
  const [selectedLogicNode, setSelectedLogicNode] = useState<LogicNode | null>(null);

  const [viewport, setViewport] = useState<DeviceViewport>('desktop');
  const [isLivePreview, setIsLivePreview] = useState(false);

  const [paletteSearch, setPaletteSearch] = useState('');
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  // Bottom Diagnostics & Debugger State
  const [bottomOpen, setBottomOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<BottomPanelTab>('truechange');
  const [traceSteps, setTraceSteps] = useState<DebuggerTraceStep[]>([]);
  const [activeStepNodeId, setActiveStepNodeId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'info' | 'success' | 'error' } | null>(null);

  // Top Bar Popovers / Modals
  const [appMenuOpen, setAppMenuOpen] = useState(false);
  const [newAppName, setNewAppName] = useState('');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [unpublishedChanges, setUnpublishedChanges] = useState(false);

  // Screen OnReady FetchData & runtime variable scope per screen
  const [screenDataByScreen, setScreenDataByScreen] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [fetchLoadingScreenId, setFetchLoadingScreenId] = useState<string | null>(null);

  // Undo/Redo Stack for current workspace screens & actions
  const [undoStack, setUndoStack] = useState<WorkspacePayload[]>([]);
  const [redoStack, setRedoStack] = useState<WorkspacePayload[]>([]);

  const showToast = useCallback((text: string, type: 'info' | 'success' | 'error' = 'info') => {
    setToastMsg({ text, type });
    setTimeout(() => {
      setToastMsg((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  }, []);

  const buildScreenVarScope = useCallback((scr: TkScreen): Record<string, unknown> => {
    const scope: Record<string, unknown> = {};
    for (const v of scr.variables || []) {
      const raw = (v.defaultValue ?? '').trim();
      const isList =
        v.typeSpec?.kind === 'list' ||
        v.typeSpec?.kind === 'record_list' ||
        v.dataType === 'RecordList' ||
        v.dataType === 'List';
      const isObj =
        v.typeSpec?.kind === 'record' ||
        v.typeSpec?.kind === 'structure' ||
        v.dataType === 'Record' ||
        v.dataType === 'Structure';
      if (isList) {
        if (raw.startsWith('[')) {
          try {
            scope[v.name] = JSON.parse(raw);
            continue;
          } catch {
            // fallback
          }
        }
        scope[v.name] = [];
      } else if (isObj) {
        if (raw.startsWith('{')) {
          try {
            scope[v.name] = JSON.parse(raw);
            continue;
          } catch {
            // fallback
          }
        }
        scope[v.name] = {};
      } else if (v.dataType === 'Integer' || v.dataType === 'Decimal' || v.dataType === 'LongInteger') {
        scope[v.name] = raw === '' ? 0 : Number(raw);
      } else if (v.dataType === 'Boolean') {
        scope[v.name] = raw.toLowerCase() === 'true';
      } else {
        scope[v.name] = raw;
      }
    }
    return scope;
  }, []);

  const runScreenFetchData = useCallback(
    async (screenId: string, wsOverride?: WorkspacePayload) => {
      const targetWs = wsOverride || workspace;
      if (!targetWs) return;
      const scr = targetWs.screens.find((s) => s.id === screenId);
      if (!scr) return;

      const baseVars = buildScreenVarScope(scr);
      const fetchActions = targetWs.actions.filter(
        (a) => a.screenId === screenId && a.scope === 'fetch_data'
      );

      if (fetchActions.length === 0) {
        setScreenDataByScreen((prev) => ({
          ...prev,
          [screenId]: { ...baseVars, ...(prev[screenId] || {}) },
        }));
        return;
      }

      setFetchLoadingScreenId(screenId);
      try {
        const fetchedUpdates: Record<string, unknown> = {};
        await Promise.all(
          fetchActions.map(async (fa) => {
            try {
              const { result } = await api.executeServerAction(
                targetWs.app.id,
                fa.id,
                baseVars
              );
              fetchedUpdates[fa.name] = result;
              fetchedUpdates[`${fa.name}.IsDataFetched`] = true;
              for (const [k, val] of Object.entries(result)) {
                fetchedUpdates[`${fa.name}.${k}`] = val;
              }
            } catch (err) {
              fetchedUpdates[`${fa.name}.IsDataFetched`] = false;
              fetchedUpdates[`${fa.name}.Error`] =
                err instanceof Error ? err.message : 'FetchData failed';
            }
          })
        );
        setScreenDataByScreen((prev) => ({
          ...prev,
          [screenId]: { ...baseVars, ...(prev[screenId] || {}), ...fetchedUpdates },
        }));
      } finally {
        setFetchLoadingScreenId((cur) => (cur === screenId ? null : cur));
      }
    },
    [workspace, buildScreenVarScope]
  );

  const loadAppWorkspace = useCallback(async (appId: string) => {
    setLoadingWorkspace(true);
    try {
      const ws = await api.loadWorkspace(appId);
      setWorkspace(ws);
      const firstScreenId = ws.screens[0]?.id || null;
      setActiveScreenId(firstScreenId);
      setActiveActionId(ws.actions[0]?.id || null);
      setSelectedEntityId(ws.entities[0]?.id || null);
      setSelectedStructureId(ws.structures[0]?.id || null);
      setSelectedQueryId(ws.queries[0]?.id || null);
      setSelectedWidget(null);
      setSelectedLogicNode(null);
      setScreenDataByScreen({});
      setUndoStack([]);
      setRedoStack([]);
      setUnpublishedChanges(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load workspace', 'error');
    } finally {
      setLoadingWorkspace(false);
    }
  }, [showToast]);

  // Execute Screen FetchData actions automatically OnReady when screen becomes active
  useEffect(() => {
    if (!workspace || !activeScreenId) return;
    runScreenFetchData(activeScreenId, workspace);
  }, [workspace?.app.id, activeScreenId, isLivePreview]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user) return;
    api
      .listApps()
      .then(({ apps }) => {
        if (apps.length > 0) {
          return loadAppWorkspace(apps[0].id);
        }
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Failed to load apps', 'error');
      });
  }, [user, loadAppWorkspace, showToast]);

  const pushHistory = useCallback((snapshot: WorkspacePayload) => {
    setUndoStack((prev) => [...prev.slice(-14), snapshot]);
    setRedoStack([]);
    setUnpublishedChanges(true);
  }, []);

  async function handleUndo() {
    if (!workspace || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, workspace]);
    setWorkspace(prev);
    const activeScr = prev.screens.find((s) => s.id === activeScreenId);
    if (activeScr) {
      await api.updateScreen(prev.app.id, activeScr.id, { widgets: activeScr.widgets });
    }
  }

  async function handleRedo() {
    if (!workspace || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, workspace]);
    setWorkspace(next);
    const activeScr = next.screens.find((s) => s.id === activeScreenId);
    if (activeScr) {
      await api.updateScreen(next.app.id, activeScr.id, { widgets: activeScr.widgets });
    }
  }

  // Real Static Validation Engine (TrueChange)
  const trueChangeIssues = useMemo<TrueChangeIssue[]>(() => {
    if (!workspace) return [];
    const issues: TrueChangeIssue[] = [];

    for (const act of workspace.actions) {
      const hasStart = act.nodes.some((n) => n.type === 'start');
      if (!hasStart) {
        issues.push({
          id: `tc-start-${act.id}`,
          severity: 'Error',
          message: `Action "${act.name}" is missing a Start node.`,
          location: `${act.scope} Action > ${act.name}`,
          targetType: 'action',
          targetId: act.id,
        });
      }
      for (const n of act.nodes) {
        if (n.type === 'if' && !(n.config.condition || '').trim()) {
          issues.push({
            id: `tc-if-${n.id}`,
            severity: 'Warning',
            message: `If node "${n.label}" has an empty condition expression.`,
            location: `${act.name} > ${n.label}`,
            targetType: 'action',
            targetId: act.id,
            subNodeId: n.id,
          });
        }
        if (n.type === 'run_server_action' && !n.config.targetActionId) {
          issues.push({
            id: `tc-sa-${n.id}`,
            severity: 'Error',
            message: `Server Action call "${n.label}" is not bound to a Server Action.`,
            location: `${act.name} > ${n.label}`,
            targetType: 'action',
            targetId: act.id,
            subNodeId: n.id,
          });
        }
        if ((n.type === 'aggregate' || n.type === 'refresh_data') && !n.config.targetQueryId) {
          issues.push({
            id: `tc-agg-${n.id}`,
            severity: 'Warning',
            message: `Query node "${n.label}" is not bound to a Data Query.`,
            location: `${act.name} > ${n.label}`,
            targetType: 'action',
            targetId: act.id,
            subNodeId: n.id,
          });
        }
      }
    }

    for (const site of workspace.rfSites) {
      if (site.txPowerDbm < 10) {
        issues.push({
          id: `tc-rf-${site.id}`,
          severity: 'Suggestion',
          message: `RF Site "${site.siteCode}" Tx Power (${site.txPowerDbm} dBm) is unusually low.`,
          location: `RfSite > ${site.siteCode}`,
          targetType: 'entity',
          targetId: workspace.entities.find((e) => e.name === 'RfSite')?.id || '',
        });
      }
    }

    return issues;
  }, [workspace]);

  if (!user) {
    return <AuthGate onAuthenticated={(u) => setUser(u)} />;
  }

  if (!workspace || loadingWorkspace) {
    return (
      <div className="min-h-screen w-full bg-[#F5F6F8] flex flex-col items-center justify-center gap-3 text-[#374151]">
        <div className="w-8 h-8 border-2 border-[#0052CC]/25 border-t-[#0052CC] rounded-full animate-spin" />
        <span className="text-[13px] font-medium">Loading TanpaKode Studio workspace from PostgreSQL...</span>
      </div>
    );
  }

  const activeScreen =
    workspace.screens.find((s) => s.id === activeScreenId) || workspace.screens[0];
  const activeAction =
    workspace.actions.find((a) => a.id === activeActionId) || workspace.actions[0];

  // Screen & Widget Mutations
  async function handleDropNewWidget(type: WidgetType, slot: ScreenSlot, parentId?: string) {
    if (!workspace || !activeScreen) return;
    pushHistory(workspace);

    const newWidget: WidgetNode = {
      id: `w-${Date.now()}`,
      type,
      name: `${type.replace('_', '')}${activeScreen.widgets.length + 1}`,
      slot,
      props:
        type === 'button'
          ? { label: 'Action Button', variant: 'primary' }
          : type === 'text'
          ? { text: 'New Heading Text', variant: 'body' }
          : type === 'kpi_card'
          ? { title: 'Cluster Metric', metric: 'avg_eirp', unit: 'dBm', subtitle: 'Live telemetry' }
          : type === 'rf_map'
          ? { title: 'RF Coverage Map', propagationModel: 'COST231_HATA', showHeatmap: true, showSectors: true, heightPx: 360 }
          : type === 'table'
          ? { title: '' }
          : type === 'list'
          ? { title: '' }
          : type === 'form'
          ? { title: 'Detail Form', submitLabel: 'Submit' }
          : {},
      styles: type === 'container' ? { columns: 2 } : {},
      children: type === 'container' ? [] : undefined,
    };

    const insertIntoTree = (nodes: WidgetNode[]): WidgetNode[] => {
      if (!parentId) return [...nodes, newWidget];
      return nodes.map((n) =>
        n.id === parentId
          ? { ...n, children: [...(n.children || []), newWidget] }
          : n.children
          ? { ...n, children: insertIntoTree(n.children) }
          : n
      );
    };

    const nextWidgets = insertIntoTree(activeScreen.widgets);
    const updatedScreen: TkScreen = { ...activeScreen, widgets: nextWidgets };
    setWorkspace({
      ...workspace,
      screens: workspace.screens.map((s) => (s.id === activeScreen.id ? updatedScreen : s)),
    });
    setSelectedWidget(newWidget);
    await api.updateScreen(workspace.app.id, activeScreen.id, { widgets: nextWidgets });
  }

  async function handleUpdateWidget(updatedWidget: WidgetNode) {
    if (!workspace || !activeScreen) return;
    const replaceInTree = (nodes: WidgetNode[]): WidgetNode[] =>
      nodes.map((n) =>
        n.id === updatedWidget.id
          ? updatedWidget
          : n.children
          ? { ...n, children: replaceInTree(n.children) }
          : n
      );

    const nextWidgets = replaceInTree(activeScreen.widgets);
    const updatedScreen: TkScreen = { ...activeScreen, widgets: nextWidgets };
    setWorkspace({
      ...workspace,
      screens: workspace.screens.map((s) => (s.id === activeScreen.id ? updatedScreen : s)),
    });
    setSelectedWidget(updatedWidget);
    setUnpublishedChanges(true);
    await api.updateScreen(workspace.app.id, activeScreen.id, { widgets: nextWidgets });
  }

  async function handleDeleteWidget(widgetId: string) {
    if (!workspace || !activeScreen) return;
    pushHistory(workspace);
    const removeFromTree = (nodes: WidgetNode[]): WidgetNode[] =>
      nodes
        .filter((n) => n.id !== widgetId)
        .map((n) => (n.children ? { ...n, children: removeFromTree(n.children) } : n));

    const nextWidgets = removeFromTree(activeScreen.widgets);
    const updatedScreen: TkScreen = { ...activeScreen, widgets: nextWidgets };
    setWorkspace({
      ...workspace,
      screens: workspace.screens.map((s) => (s.id === activeScreen.id ? updatedScreen : s)),
    });
    setSelectedWidget(null);
    await api.updateScreen(workspace.app.id, activeScreen.id, { widgets: nextWidgets });
  }

  // Logic Flow Mutations & Execution
  async function handleUpdateActionGraph(nodes: LogicNode[], edges: LogicEdge[]) {
    if (!workspace || !activeAction) return;
    const updatedAction: TkAction = { ...activeAction, nodes, edges };
    setWorkspace({
      ...workspace,
      actions: workspace.actions.map((a) => (a.id === activeAction.id ? updatedAction : a)),
    });
    setUnpublishedChanges(true);
    await api.updateAction(workspace.app.id, activeAction.id, { nodes, edges });
  }

  async function handleDropNewLogicNode(
    type: LogicNodeType,
    x: number,
    y: number,
    snapEdgeId?: string
  ) {
    if (!workspace || !activeAction) return;
    pushHistory(workspace);
    const labelMap: Record<LogicNodeType, string> = {
      start: 'Start',
      end: 'End',
      assign: 'AssignValue',
      if: 'Condition?',
      switch: 'Switch',
      for_each: 'ForEach',
      run_client_action: 'ClientAction',
      run_server_action: 'ServerAction',
      refresh_data: 'RefreshData',
      message: 'ShowMessage',
      json_serialize: 'SerializeJSON',
      json_deserialize: 'DeserializeJSON',
      exception_handler: 'OnException',
      raise: 'RaiseError',
      comment: 'Note',
      aggregate: 'RunQuery',
    };
    const newId = `ln-${Date.now()}`;
    const newNode: LogicNode = {
      id: newId,
      type,
      label: labelMap[type] || type,
      x,
      y,
      config:
        type === 'assign'
          ? { assignments: [{ variable: 'IsOpened', value: 'True' }] }
          : type === 'if'
          ? { condition: 'TxPowerDbm >= 20' }
          : type === 'message'
          ? { messageText: 'Operation completed', messageType: 'Success' }
          : {},
    };

    let nextNodes = [...activeAction.nodes, newNode];
    let nextEdges = [...activeAction.edges];

    if (snapEdgeId) {
      const targetEdge = activeAction.edges.find((e) => e.id === snapEdgeId);
      if (targetEdge) {
        const srcNode = activeAction.nodes.find((n) => n.id === targetEdge.sourceId);
        const dstNode = activeAction.nodes.find((n) => n.id === targetEdge.targetId);

        // Nudge destination node downward if spacing is too tight vertically
        if (srcNode && dstNode && Math.hypot(dstNode.x - srcNode.x, dstNode.y - srcNode.y) < 140) {
          const dy = dstNode.y - srcNode.y >= 0 ? 90 : -90;
          nextNodes = nextNodes.map((n) =>
            n.id === dstNode.id ? { ...n, y: Math.max(40, n.y + dy) } : n
          );
        }

        nextEdges = nextEdges
          .filter((e) => e.id !== snapEdgeId)
          .concat([
            {
              id: `edge-${Date.now()}-a`,
              sourceId: targetEdge.sourceId,
              targetId: newId,
              label: targetEdge.label,
            },
            {
              id: `edge-${Date.now()}-b`,
              sourceId: newId,
              targetId: targetEdge.targetId,
            },
          ]);
        showToast(`Snapped ${newNode.label} onto flow wire`, 'info');
      }
    }

    setSelectedLogicNode(newNode);
    await handleUpdateActionGraph(nextNodes, nextEdges);
  }

  async function handleUpdateLogicNode(node: LogicNode) {
    if (!workspace || !activeAction) return;
    const nextNodes = activeAction.nodes.map((n) => (n.id === node.id ? node : n));
    setSelectedLogicNode(node);
    await handleUpdateActionGraph(nextNodes, activeAction.edges);
  }

  async function handleOpenOrCreateButtonAction(widget: WidgetNode) {
    if (!workspace || !activeScreen) return;
    if (widget.onClickActionId) {
      const existing = workspace.actions.find((a) => a.id === widget.onClickActionId);
      if (existing) {
        setActiveActionId(existing.id);
        setSelectedLogicNode(null);
        setActivePillar('logic');
        return;
      }
    }

    const baseName = `${widget.name.replace(/[^A-Za-z0-9_]/g, '') || 'Button'}OnClick`;
    let candidate = baseName;
    let suffix = 2;
    while (workspace.actions.some((a) => a.name.toLowerCase() === candidate.toLowerCase())) {
      candidate = `${baseName}${suffix++}`;
    }

    const { action: createdAction } = await api.createAction(workspace.app.id, {
      name: candidate,
      scope: 'client',
      screenId: activeScreen.id,
      description: `OnClick Screen Action for ${widget.name} on ${activeScreen.name}`,
    });

    const updatedWidget: WidgetNode = { ...widget, onClickActionId: createdAction.id };
    const replaceInTree = (nodes: WidgetNode[]): WidgetNode[] =>
      nodes.map((n) =>
        n.id === updatedWidget.id
          ? updatedWidget
          : n.children
          ? { ...n, children: replaceInTree(n.children) }
          : n
      );
    const nextWidgets = replaceInTree(activeScreen.widgets);
    const updatedScreen: TkScreen = { ...activeScreen, widgets: nextWidgets };

    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            actions: [...prev.actions, createdAction],
            screens: prev.screens.map((s) => (s.id === activeScreen.id ? updatedScreen : s)),
          }
        : prev
    );
    setSelectedWidget(updatedWidget);
    await api.updateScreen(workspace.app.id, activeScreen.id, { widgets: nextWidgets });
    setActiveActionId(createdAction.id);
    setSelectedLogicNode(null);
    setActivePillar('logic');
    setUnpublishedChanges(true);
    showToast(`Created Screen Action "${createdAction.name}"`, 'success');
  }

  async function handleRunAction(actionToRun: TkAction, contextVars: Record<string, unknown> = {}) {
    if (!workspace) return;
    const screenKey = actionToRun.screenId || activeScreenId || '';
    const existingScreenScope = screenKey ? screenDataByScreen[screenKey] || {} : {};

    if (actionToRun.scope === 'fetch_data') {
      const { result } = await api.executeServerAction(workspace.app.id, actionToRun.id, {
        ...existingScreenScope,
        ...contextVars,
      });
      if (screenKey) {
        const nextScope: Record<string, unknown> = {
          ...existingScreenScope,
          [actionToRun.name]: result,
          [`${actionToRun.name}.IsDataFetched`]: true,
        };
        for (const [k, val] of Object.entries(result)) {
          nextScope[`${actionToRun.name}.${k}`] = val;
        }
        setScreenDataByScreen((prev) => ({ ...prev, [screenKey]: nextScope }));
      }
      const compactSummary = Object.entries(result)
        .map(([k, val]) =>
          Array.isArray(val) ? `${k}=[List(${val.length})]` : `${k}=${String(val)}`
        )
        .join(', ');
      showToast(`FetchData ${actionToRun.name} (OnReady): ${compactSummary}`, 'success');
      return;
    }

    const result = await executeLogicAction(
      actionToRun,
      { ...existingScreenScope, ...contextVars },
      async (saId, payload) => {
        const res = await api.executeServerAction(workspace.app.id, saId, payload);
        return res.result;
      },
      async (queryId, qParams) => {
        const res = await api.executeQuery(workspace.app.id, queryId, qParams);
        return { rows: res.rows, count: res.count };
      }
    );
    setTraceSteps(result.trace);
    setBottomTab('debugger');
    setBottomOpen(true);

    // Sync updated screen variables back to runtime scope
    if (screenKey) {
      const targetScreen = workspace.screens.find((s) => s.id === screenKey);
      if (targetScreen) {
        const nextScope: Record<string, unknown> = { ...existingScreenScope };
        for (const sv of targetScreen.variables) {
          if (sv.name in result.variables) {
            nextScope[sv.name] = result.variables[sv.name];
          }
        }
        setScreenDataByScreen((prev) => ({ ...prev, [screenKey]: nextScope }));
      }
    }

    // Highlight last active step briefly
    if (result.trace.length > 0) {
      setActiveStepNodeId(result.trace[result.trace.length - 1].nodeId);
      setTimeout(() => setActiveStepNodeId(null), 1500);
    }

    const outKeys = Object.keys(result.outputs || {});
    if (result.error) {
      showToast(`Flow raised ${result.error}`, 'error');
    } else if (result.messages.length > 0) {
      showToast(result.messages[0].text, 'success');
    } else if (outKeys.length > 0) {
      const compactSummary = outKeys
        .map((k) => {
          const val = result.outputs[k];
          if (Array.isArray(val)) return `${k}=[List(${val.length})]`;
          if (val && typeof val === 'object') return `${k}=${JSON.stringify(val).slice(0, 48)}`;
          return `${k}=${String(val)}`;
        })
        .join(', ');
      showToast(`${actionToRun.name} outputs: ${compactSummary}`, 'success');
    } else {
      showToast(`Executed ${actionToRun.name} (${result.trace.length} steps)`, 'success');
    }

    if (result.shouldRefreshData) {
      const { rfSites } = await api.loadWorkspace(workspace.app.id);
      setWorkspace((prev) => (prev ? { ...prev, rfSites } : prev));
      if (activeScreenId) {
        await runScreenFetchData(activeScreenId);
      }
    }
  }

  // Publish Action
  async function handlePublish() {
    if (!workspace) return;
    setPublishing(true);
    try {
      const { app: updatedApp, deployment } = await api.publishApp(workspace.app.id);
      setWorkspace({
        ...workspace,
        app: updatedApp,
        deployments: [deployment, ...workspace.deployments],
      });
      setUnpublishedChanges(false);
      showToast(`Published ${updatedApp.name} v${updatedApp.publishedVersion} to PostgreSQL!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Publish failed', 'error');
    } finally {
      setPublishing(false);
    }
  }

  const filteredInterfacePalette = INTERFACE_PALETTE.filter((item) =>
    item.label.toLowerCase().includes(paletteSearch.trim().toLowerCase())
  );
  const filteredLogicPalette = LOGIC_PALETTE.filter((item) =>
    item.label.toLowerCase().includes(paletteSearch.trim().toLowerCase())
  );

  const searchResults = globalSearchTerm.trim()
    ? [
        ...workspace.screens
          .filter((s) => s.name.toLowerCase().includes(globalSearchTerm.toLowerCase()))
          .map((s) => ({ type: 'Screen' as const, id: s.id, label: `${s.flowName} ▸ ${s.name}` })),
        ...workspace.actions
          .filter((a) => a.name.toLowerCase().includes(globalSearchTerm.toLowerCase()))
          .map((a) => ({ type: 'Action' as const, id: a.id, label: `${a.scope}: ${a.name}` })),
        ...workspace.entities
          .filter((e) => e.name.toLowerCase().includes(globalSearchTerm.toLowerCase()))
          .map((e) => ({ type: 'Entity' as const, id: e.id, label: `Entity: ${e.name}` })),
      ]
    : [];

  return (
    <div className="h-screen w-screen flex flex-col bg-[#F5F6F8] text-[#1F2937] overflow-hidden">
      {/* 1. TOP STUDIO HEADER (matching reference screenshot 1) */}
      <header className="h-[44px] bg-white border-b border-[#E1E4E8] px-3 flex items-center justify-between gap-2 shrink-0 z-30">
        {/* Left Studio Controls */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setLeftCollapsed((v) => !v)}
            title="Toggle Toolbox"
            className="p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] rounded-[3px] cursor-pointer"
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          {/* App Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setAppMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 px-2 py-1 hover:bg-[#F3F4F6] rounded-[3px] cursor-pointer"
            >
              <span className="w-5 h-5 rounded-[3px] bg-[#1E3A6D] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {workspace.app.iconCode}
              </span>
              <span className="text-[13px] font-semibold text-[#111827] truncate max-w-[160px]">
                {workspace.app.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
            </button>

            {appMenuOpen && (
              <div className="absolute left-0 top-9 w-64 bg-white border border-[#D1D5DB] rounded-[4px] shadow-lg p-2 z-50 space-y-1.5">
                <div className="px-2 py-1 text-[11px] font-semibold text-[#6B7280]">
                  Your TanpaKode Workspaces
                </div>
                {workspace.apps.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setAppMenuOpen(false);
                      loadAppWorkspace(a.id);
                    }}
                    className={`w-full px-2 py-1.5 text-left text-[12.5px] rounded-[3px] flex items-center justify-between cursor-pointer ${
                      a.id === workspace.app.id
                        ? 'bg-[#EFF6FF] text-[#0052CC] font-semibold'
                        : 'hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <span className="truncate">{a.name}</span>
                    <span className="text-[10.5px] font-mono text-[#6B7280]">
                      v{a.publishedVersion}
                    </span>
                  </button>
                ))}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newAppName.trim()) return;
                    const { app: created } = await api.createApp({ name: newAppName.trim() });
                    setNewAppName('');
                    setAppMenuOpen(false);
                    await loadAppWorkspace(created.id);
                  }}
                  className="pt-1.5 border-t border-[#E5E7EB] flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={newAppName}
                    onChange={(e) => setNewAppName(e.target.value)}
                    placeholder="New App name..."
                    className="flex-1 h-7 px-2 text-[12px] border border-[#D1D5DB] rounded-[2px]"
                  />
                  <button
                    type="submit"
                    className="h-7 px-2 bg-[#0052CC] text-white text-[11px] rounded-[2px] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-0.5 border-l border-[#E5E7EB] pl-2">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="Undo"
              className="p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] disabled:opacity-35 rounded-[3px] cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="Redo"
              className="p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] disabled:opacity-35 rounded-[3px] cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center Green 1-Click Publish Pill Button (matching screenshots 1-4) */}
        <div className="flex items-center">
          <button
            type="button"
            disabled={publishing}
            onClick={handlePublish}
            className={`h-[30px] pl-1.5 pr-3.5 rounded-full text-white text-[12.5px] font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap ${
              unpublishedChanges
                ? 'bg-[#539117] hover:bg-[#467A12]'
                : 'bg-[#5A9A1A] hover:bg-[#4C8415]'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white text-[#467A12] text-[11px] font-bold flex items-center justify-center font-mono">
              {workspace.app.publishedVersion}
            </span>
            <span>{publishing ? 'Publishing...' : 'Publish'}</span>
          </button>
        </div>

        {/* Right Global Search & User Account */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGlobalSearchOpen((v) => !v)}
            title="Search Workspace"
            className="p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] rounded-[3px] cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setRightCollapsed((v) => !v)}
            title="Toggle Inspector"
            className="p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] rounded-[3px] cursor-pointer"
          >
            <PanelRight className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 pl-1.5 border-l border-[#E5E7EB]">
            <div className="w-6 h-6 rounded-full bg-[#0052CC] text-white text-[10.5px] font-semibold flex items-center justify-center">
              {user.avatarInitials}
            </div>
            <span className="hidden md:inline text-[12px] font-medium text-[#374151] max-w-[110px] truncate">
              {user.name}
            </span>
            <button
              type="button"
              title="Sign Out"
              onClick={async () => {
                await api.logout().catch(() => {});
                setAuthToken(null);
                setUser(null);
                setWorkspace(null);
              }}
              className="p-1 text-[#6B7280] hover:text-[#DC2626] rounded-[3px] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Global Search Popover */}
      {globalSearchOpen && (
        <div className="bg-white border-b border-[#D1D5DB] px-4 py-2 flex flex-col gap-2 z-20 shadow-sm">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-[#6B7280]" />
            <input
              type="text"
              autoFocus
              value={globalSearchTerm}
              onChange={(e) => setGlobalSearchTerm(e.target.value)}
              placeholder="Jump to screen, action, or entity..."
              className="flex-1 text-[13px] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setGlobalSearchOpen(false);
                setGlobalSearchTerm('');
              }}
              className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {searchResults.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {searchResults.map((r) => (
                <button
                  key={`${r.type}-${r.id}`}
                  type="button"
                  onClick={() => {
                    if (r.type === 'Screen') {
                      setActiveScreenId(r.id);
                      setActivePillar('interface');
                    } else if (r.type === 'Action') {
                      setActiveActionId(r.id);
                      setActivePillar('logic');
                    } else {
                      setSelectedEntityId(r.id);
                      setActivePillar('data');
                    }
                    setGlobalSearchOpen(false);
                    setGlobalSearchTerm('');
                  }}
                  className="px-2.5 py-1 text-[11.5px] bg-[#F3F4F6] hover:bg-[#DBEAFE] hover:text-[#0052CC] rounded-[3px] cursor-pointer"
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. MAIN WORKSPACE AREA */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT TOOLBOX PALETTE (matching screenshots 1, 2, 3) */}
        {!leftCollapsed && (
          <aside className="w-[186px] bg-[#FAFAFA] border-r border-[#E1E4E8] flex flex-col shrink-0 overflow-hidden z-10">
            <div className="p-2 border-b border-[#E5E7EB] flex items-center gap-1">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={paletteSearch}
                  onChange={(e) => setPaletteSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full h-7 pl-7 pr-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-full focus:outline-none focus:border-[#0052CC]"
                />
              </div>
              <button
                type="button"
                onClick={() => setLeftCollapsed(true)}
                className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
                title="Collapse toolbox"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-1.5">
              {activePillar === 'interface' && (
                <div className="grid grid-cols-2 gap-1">
                  {filteredInterfacePalette.map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/tanpakode-widget', item.type);
                      }}
                      onClick={() => handleDropNewWidget(item.type, 'main')}
                      title={`Drag or click to add ${item.label}`}
                      className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-[3px] hover:bg-white hover:shadow-2xs border border-transparent hover:border-[#E5E7EB] cursor-grab active:cursor-grabbing transition-all"
                    >
                      <WidgetPaletteIcon type={item.type} />
                      <span className="text-[11px] text-[#374151] leading-tight text-center">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {(activePillar === 'logic' || activePillar === 'processes') && (
                <div className="grid grid-cols-2 gap-1">
                  {filteredLogicPalette.map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/tanpakode-logic', item.type);
                      }}
                      onClick={() =>
                        handleDropNewLogicNode(
                          item.type,
                          240 + Math.round((activeAction?.nodes.length || 0) * 15),
                          140 + Math.round((activeAction?.nodes.length || 0) * 28)
                        )
                      }
                      title={`Drag or click to insert ${item.label}`}
                      className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-[3px] hover:bg-white hover:shadow-2xs border border-transparent hover:border-[#E5E7EB] cursor-grab active:cursor-grabbing transition-all"
                    >
                      <LogicNodeIcon type={item.type} size={24} />
                      <span className="text-[10.5px] text-[#374151] leading-tight text-center">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {activePillar === 'data' && (
                <div className="space-y-1.5 p-1 text-[12px]">
                  <div className="text-[11px] font-semibold text-[#6B7280] px-1 mb-1">
                    Data Modeling
                  </div>
                  <button
                    type="button"
                    onClick={() => setDataMode('diagram')}
                    className="w-full px-2.5 py-2 text-left bg-white border border-[#E5E7EB] rounded-[3px] hover:border-[#0052CC] cursor-pointer"
                  >
                    Entity Diagram (ERD)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDataMode('entity_schema')}
                    className="w-full px-2.5 py-2 text-left bg-white border border-[#E5E7EB] rounded-[3px] hover:border-[#0052CC] cursor-pointer"
                  >
                    Add Entity Attribute
                  </button>
                  <button
                    type="button"
                    onClick={() => setDataMode('entity_data')}
                    className="w-full px-2.5 py-2 text-left bg-white border border-[#E5E7EB] rounded-[3px] hover:border-[#0052CC] cursor-pointer"
                  >
                    View or Edit Data
                  </button>
                  <button
                    type="button"
                    onClick={() => setDataMode('structure_editor')}
                    className="w-full px-2.5 py-2 text-left bg-white border border-[#E5E7EB] rounded-[3px] hover:border-[#0052CC] cursor-pointer"
                  >
                    Structures &amp; Data Types
                  </button>
                  <button
                    type="button"
                    onClick={() => setDataMode('query_builder')}
                    className="w-full px-2.5 py-2 text-left bg-white border border-[#E5E7EB] rounded-[3px] hover:border-[#0052CC] cursor-pointer"
                  >
                    Parameterized Query Builder
                  </button>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* CENTER VIEWPORT */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Sub-Toolbar (Device toggles + Live Preview + Breadcrumbs) */}
          <div className="h-[36px] bg-[#F5F6F8] border-b border-[#E1E4E8] px-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1">
              {activePillar === 'interface' && (
                <>
                  <button
                    type="button"
                    title="Mobile Viewport (375px)"
                    onClick={() => setViewport('mobile')}
                    className={`p-1.5 rounded-[3px] cursor-pointer ${
                      viewport === 'mobile'
                        ? 'bg-white text-[#0052CC] shadow-2xs'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Tablet Viewport (768px)"
                    onClick={() => setViewport('tablet')}
                    className={`p-1.5 rounded-[3px] cursor-pointer ${
                      viewport === 'tablet'
                        ? 'bg-white text-[#0052CC] shadow-2xs'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    <Tablet className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Desktop Viewport"
                    onClick={() => setViewport('desktop')}
                    className={`p-1.5 rounded-[3px] cursor-pointer ${
                      viewport === 'desktop'
                        ? 'bg-white text-[#0052CC] shadow-2xs'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>

                  <div className="h-4 w-[1px] bg-[#D1D5DB] mx-1.5" />

                  <button
                    type="button"
                    onClick={() => setIsLivePreview((v) => !v)}
                    className={`h-6 px-2.5 text-[11.5px] font-medium rounded-[3px] flex items-center gap-1 cursor-pointer transition-colors ${
                      isLivePreview
                        ? 'bg-[#539117] text-white'
                        : 'bg-white border border-[#D1D5DB] text-[#374151] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    {isLivePreview ? (
                      <>
                        <Pencil className="w-3 h-3" /> Design Mode
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" /> Interactive Preview
                      </>
                    )}
                  </button>
                </>
              )}
            </div>

            {/* Right Breadcrumb matching screenshots 1, 2, 3, 4 */}
            <div className="flex items-center gap-1.5 text-[12px] text-[#4B5563] truncate">
              {activePillar === 'interface' && activeScreen && (
                <>
                  <span>{activeScreen.flowName}</span>
                  <ChevronRight className="w-3 h-3 text-[#9CA3AF]" />
                  <span className="font-semibold text-[#111827]">{activeScreen.name}</span>
                </>
              )}
              {(activePillar === 'logic' || activePillar === 'processes') && activeAction && (
                <>
                  <span className="capitalize">{activeAction.scope}</span>
                  <ChevronRight className="w-3 h-3 text-[#9CA3AF]" />
                  <span className="font-semibold text-[#111827]">{activeAction.name}</span>
                </>
              )}
              {activePillar === 'data' && (
                <>
                  <span>DataModel</span>
                  <ChevronRight className="w-3 h-3 text-[#9CA3AF]" />
                  <span className="font-semibold text-[#111827]">
                    {dataMode === 'query_builder'
                      ? 'Parameterized Queries'
                      : dataMode === 'structure_editor'
                      ? 'Structures & Types'
                      : 'Entities'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Active Pillar Canvas */}
          {activePillar === 'interface' && activeScreen && (
            <ScreenCanvas
              app={workspace.app}
              user={user}
              screen={activeScreen}
              allScreens={workspace.screens}
              actions={workspace.actions}
              entities={workspace.entities}
              structures={workspace.structures}
              recordsByEntity={workspace.recordsByEntity}
              queries={workspace.queries}
              rfSites={workspace.rfSites}
              screenDataScope={screenDataByScreen[activeScreen.id] || {}}
              fetchLoading={fetchLoadingScreenId === activeScreen.id}
              onRefreshFetchData={() => runScreenFetchData(activeScreen.id)}
              viewport={viewport}
              isLivePreview={isLivePreview}
              selectedWidgetId={selectedWidget?.id || null}
              onSelectWidget={(w) => setSelectedWidget(w)}
              onDropNewWidget={handleDropNewWidget}
              onDeleteWidget={handleDeleteWidget}
              onSwitchScreen={(id) => {
                setActiveScreenId(id);
                setSelectedWidget(null);
              }}
              onRunClientAction={(actionId, ctx) => {
                const act = workspace.actions.find((a) => a.id === actionId);
                if (act) handleRunAction(act, ctx);
              }}
              onOpenOrCreateButtonAction={handleOpenOrCreateButtonAction}
              onSaveEntityRecord={async (entityId, data, recordId) => {
                if (recordId) {
                  const { record } = await api.updateEntityRecord(
                    workspace.app.id,
                    entityId,
                    recordId,
                    data
                  );
                  setWorkspace((prev) => {
                    if (!prev) return prev;
                    const existing = prev.recordsByEntity[entityId] || [];
                    const next = {
                      ...prev,
                      recordsByEntity: {
                        ...prev.recordsByEntity,
                        [entityId]: existing.map((r) => (r.id === record.id ? record : r)),
                      },
                    };
                    runScreenFetchData(activeScreen.id, next);
                    return next;
                  });
                } else {
                  const { record } = await api.createEntityRecord(
                    workspace.app.id,
                    entityId,
                    data
                  );
                  setWorkspace((prev) => {
                    if (!prev) return prev;
                    const existing = prev.recordsByEntity[entityId] || [];
                    const next = {
                      ...prev,
                      recordsByEntity: {
                        ...prev.recordsByEntity,
                        [entityId]: [record, ...existing],
                      },
                    };
                    runScreenFetchData(activeScreen.id, next);
                    return next;
                  });
                }
              }}
              onSaveRfSite={async (sitePayload) => {
                if (sitePayload.id) {
                  const { rfSite } = await api.updateRfSite(
                    workspace.app.id,
                    sitePayload.id,
                    sitePayload
                  );
                  setWorkspace((prev) => {
                    if (!prev) return prev;
                    const next = {
                      ...prev,
                      rfSites: prev.rfSites.map((s) => (s.id === rfSite.id ? rfSite : s)),
                    };
                    runScreenFetchData(activeScreen.id, next);
                    return next;
                  });
                } else {
                  const { rfSite } = await api.createRfSite(
                    workspace.app.id,
                    sitePayload as Omit<RfSite, 'id' | 'appId' | 'updatedAt'>
                  );
                  setWorkspace((prev) => {
                    if (!prev) return prev;
                    const next = { ...prev, rfSites: [rfSite, ...prev.rfSites] };
                    runScreenFetchData(activeScreen.id, next);
                    return next;
                  });
                }
              }}
              onDeleteRfSite={async (siteId) => {
                await api.deleteRfSite(workspace.app.id, siteId);
                setWorkspace((prev) => {
                  if (!prev) return prev;
                  const next = {
                    ...prev,
                    rfSites: prev.rfSites.filter((s) => s.id !== siteId),
                  };
                  runScreenFetchData(activeScreen.id, next);
                  return next;
                });
                showToast('Deleted RF Site from PostgreSQL', 'info');
              }}
            />
          )}

          {(activePillar === 'logic' || activePillar === 'processes') && activeAction && (
            <LogicFlowCanvas
              action={activeAction}
              selectedNodeId={selectedLogicNode?.id || null}
              activeStepNodeId={activeStepNodeId}
              onSelectNode={(n) => setSelectedLogicNode(n)}
              onUpdateActionGraph={handleUpdateActionGraph}
              onDropNewNode={handleDropNewLogicNode}
              onRunAction={(act) => handleRunAction(act)}
            />
          )}

          {activePillar === 'data' && (
            <DataModelCanvas
              mode={dataMode}
              entities={workspace.entities}
              structures={workspace.structures}
              recordsByEntity={workspace.recordsByEntity}
              rfSites={workspace.rfSites}
              queries={workspace.queries}
              selectedEntityId={selectedEntityId}
              selectedStructureId={selectedStructureId}
              selectedQueryId={selectedQueryId}
              onChangeMode={setDataMode}
              onSelectEntity={(id) => setSelectedEntityId(id)}
              onSelectStructure={(id) => setSelectedStructureId(id)}
              onSelectQuery={(id) => setSelectedQueryId(id)}
              onUpdateEntity={async (entityId, patch) => {
                const { entity } = await api.updateEntity(
                  workspace.app.id,
                  entityId,
                  patch
                );
                setWorkspace((prev) =>
                  prev
                    ? {
                        ...prev,
                        entities: prev.entities.map((e) =>
                          e.id === entity.id ? entity : e
                        ),
                      }
                    : prev
                );
              }}
              onUpdateStructure={async (structureId, patch) => {
                const { structure } = await api.updateStructure(
                  workspace.app.id,
                  structureId,
                  patch
                );
                setWorkspace((prev) =>
                  prev
                    ? {
                        ...prev,
                        structures: prev.structures.map((s) =>
                          s.id === structure.id ? structure : s
                        ),
                      }
                    : prev
                );
              }}
              onCreateEntityRecord={async (entityId, data) => {
                const { record } = await api.createEntityRecord(
                  workspace.app.id,
                  entityId,
                  data
                );
                setWorkspace((prev) => {
                  if (!prev) return prev;
                  const current = prev.recordsByEntity[entityId] || [];
                  return {
                    ...prev,
                    recordsByEntity: {
                      ...prev.recordsByEntity,
                      [entityId]: [record, ...current],
                    },
                  };
                });
              }}
              onDeleteEntityRecord={async (entityId, recordId) => {
                await api.deleteEntityRecord(workspace.app.id, entityId, recordId);
                setWorkspace((prev) => {
                  if (!prev) return prev;
                  const current = prev.recordsByEntity[entityId] || [];
                  return {
                    ...prev,
                    recordsByEntity: {
                      ...prev.recordsByEntity,
                      [entityId]: current.filter((r) => r.id !== recordId),
                    },
                  };
                });
              }}
              onUpdateQuery={async (queryId, patch) => {
                const { query } = await api.updateQuery(
                  workspace.app.id,
                  queryId,
                  patch
                );
                setWorkspace((prev) =>
                  prev
                    ? {
                        ...prev,
                        queries: prev.queries.map((q) =>
                          q.id === query.id ? query : q
                        ),
                      }
                    : prev
                );
              }}
              onExecuteQuery={(queryId, params) =>
                api.executeQuery(workspace.app.id, queryId, params)
              }
            />
          )}
        </main>

        {/* RIGHT INSPECTOR & EXPLORER */}
        {!rightCollapsed && (
          <RightInspector
            app={workspace.app}
            activePillar={activePillar}
            onChangePillar={(p) => {
              setActivePillar(p);
              setSelectedWidget(null);
              setSelectedLogicNode(null);
              if (p === 'processes') {
                const proc = workspace.actions.find((a) => a.scope === 'process');
                if (proc) setActiveActionId(proc.id);
              } else if (p === 'logic') {
                const act = workspace.actions.find((a) => a.scope !== 'process');
                if (act) setActiveActionId(act.id);
              }
            }}
            screens={workspace.screens}
            activeScreenId={activeScreenId}
            onSelectScreen={(id) => {
              setActiveScreenId(id);
              setSelectedWidget(null);
            }}
            onCreateScreen={async (name, flowName) => {
              const { screen } = await api.createScreen(workspace.app.id, {
                name,
                flowName,
                screenType: 'blank',
                layoutBlock: 'LayoutTopMenu',
              });
              setWorkspace((prev) =>
                prev ? { ...prev, screens: [...prev.screens, screen] } : prev
              );
              setActiveScreenId(screen.id);
              setUnpublishedChanges(true);
            }}
            onUpdateScreenMeta={async (screenId, patch) => {
              const { screen } = await api.updateScreen(
                workspace.app.id,
                screenId,
                patch
              );
              setWorkspace((prev) =>
                prev
                  ? {
                      ...prev,
                      screens: prev.screens.map((s) =>
                        s.id === screen.id ? screen : s
                      ),
                    }
                  : prev
              );
              setUnpublishedChanges(true);
            }}
            selectedWidget={selectedWidget}
            onSelectWidget={(w) => setSelectedWidget(w)}
            onUpdateWidget={handleUpdateWidget}
            actions={workspace.actions}
            activeActionId={activeActionId}
            onSelectAction={(id) => {
              setActiveActionId(id);
              setSelectedLogicNode(null);
            }}
            onCreateAction={async (name, scope, screenId) => {
              const { action } = await api.createAction(workspace.app.id, {
                name,
                scope,
                screenId: screenId ?? null,
              });
              setWorkspace((prev) =>
                prev ? { ...prev, actions: [...prev.actions, action] } : prev
              );
              setActiveActionId(action.id);
              setSelectedLogicNode(null);
              setActivePillar(scope === 'process' ? 'processes' : 'logic');
              setUnpublishedChanges(true);
            }}
            onOpenOrCreateButtonAction={handleOpenOrCreateButtonAction}
            selectedLogicNode={selectedLogicNode}
            onUpdateLogicNode={handleUpdateLogicNode}
            onUpdateActionMeta={async (actionId, patch) => {
              const { action } = await api.updateAction(
                workspace.app.id,
                actionId,
                patch
              );
              setWorkspace((prev) =>
                prev
                  ? {
                      ...prev,
                      actions: prev.actions.map((a) =>
                        a.id === action.id ? action : a
                      ),
                    }
                  : prev
              );
            }}
            entities={workspace.entities}
            selectedEntityId={selectedEntityId}
            onSelectEntity={(id) => setSelectedEntityId(id)}
            onCreateEntity={async (name) => {
              const { entity } = await api.createEntity(workspace.app.id, { name });
              setWorkspace((prev) =>
                prev ? { ...prev, entities: [...prev.entities, entity] } : prev
              );
              setSelectedEntityId(entity.id);
              setDataMode('entity_schema');
            }}
            structures={workspace.structures}
            selectedStructureId={selectedStructureId}
            onSelectStructure={(id) => setSelectedStructureId(id)}
            onCreateStructure={async (name) => {
              const { structure } = await api.createStructure(workspace.app.id, {
                name,
              });
              setWorkspace((prev) =>
                prev
                  ? { ...prev, structures: [...prev.structures, structure] }
                  : prev
              );
              setSelectedStructureId(structure.id);
              setDataMode('structure_editor');
            }}
            queries={workspace.queries}
            selectedQueryId={selectedQueryId}
            onSelectQuery={(id) => setSelectedQueryId(id)}
            onCreateQuery={async (name, sourceEntityId) => {
              const { query } = await api.createQuery(workspace.app.id, {
                name,
                sourceEntityId,
              });
              setWorkspace((prev) =>
                prev ? { ...prev, queries: [...prev.queries, query] } : prev
              );
              setSelectedQueryId(query.id);
              setDataMode('query_builder');
            }}
            onSetDataMode={setDataMode}
          />
        )}
      </div>

      {/* 3. BOTTOM TRUECHANGE & DEBUGGER DRAWER (matching screenshots 1 & 3) */}
      <footer className="bg-[#F3F4F6] border-t border-[#E1E4E8] shrink-0 z-20">
        {bottomOpen && (
          <div className="h-[170px] bg-white border-b border-[#E5E7EB] overflow-auto p-3 text-[12px]">
            {bottomTab === 'truechange' ? (
              trueChangeIssues.length === 0 ? (
                <div className="flex items-center gap-2 text-[#16A34A] py-4 justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="font-medium">
                    No errors or warnings found. Module is ready to publish.
                  </span>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                      <th className="py-1 px-2 font-semibold">Severity</th>
                      <th className="py-1 px-2 font-semibold">Message</th>
                      <th className="py-1 px-2 font-semibold">Location</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {trueChangeIssues.map((iss) => (
                      <tr
                        key={iss.id}
                        onClick={() => {
                          if (iss.targetType === 'action') {
                            setActiveActionId(iss.targetId);
                            setActivePillar('logic');
                          } else if (iss.targetType === 'entity') {
                            setSelectedEntityId(iss.targetId);
                            setActivePillar('data');
                          }
                        }}
                        className="hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        <td className="py-1.5 px-2 font-medium">
                          <span
                            className={
                              iss.severity === 'Error'
                                ? 'text-[#DC2626]'
                                : iss.severity === 'Warning'
                                ? 'text-[#D97706]'
                                : 'text-[#0052CC]'
                            }
                          >
                            {iss.severity}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-[#111827]">{iss.message}</td>
                        <td className="py-1.5 px-2 font-mono text-[#6B7280]">{iss.location}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : traceSteps.length === 0 ? (
              <div className="text-center text-[#6B7280] py-6">
                Run any Client or Server Action ("Test Flow" or interactive buttons) to inspect live step traces and variables.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                    <th className="py-1 px-2 font-semibold">Time</th>
                    <th className="py-1 px-2 font-semibold">Node</th>
                    <th className="py-1 px-2 font-semibold">Outcome</th>
                    <th className="py-1 px-2 font-semibold">Variables</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {traceSteps.map((st) => (
                    <tr key={st.id}>
                      <td className="py-1 px-2 font-mono text-[#6B7280]">{st.timestamp}</td>
                      <td className="py-1 px-2 font-medium text-[#111827]">
                        {st.nodeLabel} ({st.nodeType})
                      </td>
                      <td className="py-1 px-2 text-[#374151]">{st.outcome}</td>
                      <td className="py-1 px-2 font-mono text-[11px] text-[#4B5563]">
                        {JSON.stringify(st.variablesSnapshot)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        <div className="h-[28px] px-3 flex items-center justify-between text-[11.5px]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (bottomTab === 'truechange' && bottomOpen) setBottomOpen(false);
                else {
                  setBottomTab('truechange');
                  setBottomOpen(true);
                }
              }}
              className={`h-[28px] px-2 flex items-center gap-1.5 cursor-pointer ${
                bottomOpen && bottomTab === 'truechange'
                  ? 'bg-white font-semibold text-[#111827] border-t-2 border-t-[#539117]'
                  : 'text-[#374151] hover:text-[#111827]'
              }`}
            >
              {trueChangeIssues.some((i) => i.severity === 'Error') ? (
                <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#539117]" />
              )}
              <span>TrueChange ({trueChangeIssues.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (bottomTab === 'debugger' && bottomOpen) setBottomOpen(false);
                else {
                  setBottomTab('debugger');
                  setBottomOpen(true);
                }
              }}
              className={`h-[28px] px-2 flex items-center gap-1.5 cursor-pointer ${
                bottomOpen && bottomTab === 'debugger'
                  ? 'bg-white font-semibold text-[#111827] border-t-2 border-t-[#0052CC]'
                  : 'text-[#374151] hover:text-[#111827]'
              }`}
            >
              <Bug className="w-3.5 h-3.5 text-[#6B7280]" />
              <span>Debugger ({traceSteps.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBottomOpen((v) => !v)}
            className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
            aria-label="Toggle bottom panel"
          >
            {bottomOpen ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </footer>

      {/* Toast Feedback Banner */}
      {toastMsg && (
        <div
          className={`fixed bottom-10 right-4 z-50 px-3.5 py-2 rounded-[4px] shadow-md text-[12.5px] font-medium border flex items-center gap-2 ${
            toastMsg.type === 'success'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
              : toastMsg.type === 'error'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
              : 'bg-white border-[#D1D5DB] text-[#111827]'
          }`}
        >
          <span>{toastMsg.text}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-current opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
