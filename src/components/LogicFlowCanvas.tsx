import React, { useRef, useState } from 'react';
import type { LogicEdge, LogicNode, LogicNodeType, TkAction } from '../types/tanpakode.ts';
import { LogicNodeIcon } from './StudioIcons.tsx';
import { formatDataTypeLabel } from './DataTypePicker.tsx';
import { Play, Link2, Trash2, SlidersHorizontal, X } from 'lucide-react';

interface LogicFlowCanvasProps {
  action: TkAction;
  selectedNodeId: string | null;
  activeStepNodeId?: string | null;
  onSelectNode: (node: LogicNode | null) => void;
  onUpdateActionGraph: (nodes: LogicNode[], edges: LogicEdge[]) => void;
  onDropNewNode: (
    type: LogicNodeType,
    x: number,
    y: number,
    snapEdgeId?: string
  ) => void;
  onRunAction: (action: TkAction, contextVars?: Record<string, unknown>) => void;
}

interface SnapEdgeTarget {
  edgeId: string;
  x: number;
  y: number;
  label?: string;
}

function projectPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq === 0) {
    return { x: x1, y: y1, dist: Math.hypot(px - x1, py - y1), t: 0 };
  }
  const t = Math.max(0.12, Math.min(0.88, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  const projX = x1 + t * vx;
  const projY = y1 + t * vy;
  return {
    x: projX,
    y: projY,
    dist: Math.hypot(px - projX, py - projY),
    t,
  };
}

export function LogicFlowCanvas({
  action,
  selectedNodeId,
  activeStepNodeId,
  onSelectNode,
  onUpdateActionGraph,
  onDropNewNode,
  onRunAction,
}: LogicFlowCanvasProps) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [connectBranchLabel, setConnectBranchLabel] = useState<string>('');
  const [snapTarget, setSnapTarget] = useState<SnapEdgeTarget | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [showTestInputs, setShowTestInputs] = useState(false);
  const [testInputValues, setTestInputValues] = useState<Record<string, string>>({});

  const nodeById = new Map(action.nodes.map((n) => [n.id, n]));
  const inputParams = action.parameters.filter((p) => p.direction === 'input');
  const outputParams = action.parameters.filter((p) => p.direction === 'output');
  const selectedEdge = action.edges.find((e) => e.id === selectedEdgeId) || null;

  function findClosestWire(clientX: number, clientY: number): SnapEdgeTarget | null {
    if (!canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = clientX - rect.left + canvasRef.current.scrollLeft;
    const cy = clientY - rect.top + canvasRef.current.scrollTop;

    let best: SnapEdgeTarget | null = null;
    let bestDist = 48; // 48px wire snap threshold

    for (const edge of action.edges) {
      const src = nodeById.get(edge.sourceId);
      const dst = nodeById.get(edge.targetId);
      if (!src || !dst) continue;
      const proj = projectPointToSegment(cx, cy, src.x, src.y, dst.x, dst.y);
      if (proj.dist < bestDist) {
        bestDist = proj.dist;
        best = {
          edgeId: edge.id,
          x: Math.round(proj.x),
          y: Math.round(proj.y),
          label: edge.label,
        };
      }
    }
    return best;
  }

  function handleCanvasDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    const closest = findClosestWire(e.clientX, e.clientY);
    setSnapTarget(closest);
  }

  function handleCanvasDrop(e: React.DragEvent) {
    e.preventDefault();
    const nodeType = e.dataTransfer.getData('application/tanpakode-logic') as LogicNodeType;
    const currentSnap = findClosestWire(e.clientX, e.clientY) || snapTarget;
    setSnapTarget(null);
    if (!nodeType || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const rawX = Math.max(40, Math.round(e.clientX - rect.left + canvasRef.current.scrollLeft));
    const rawY = Math.max(40, Math.round(e.clientY - rect.top + canvasRef.current.scrollTop));

    if (currentSnap) {
      onDropNewNode(nodeType, currentSnap.x, currentSnap.y, currentSnap.edgeId);
    } else {
      onDropNewNode(nodeType, rawX, rawY);
    }
  }

  function handleNodeMouseDown(e: React.MouseEvent, node: LogicNode) {
    e.stopPropagation();
    setSelectedEdgeId(null);
    if (connectMode) {
      if (!connectSourceId) {
        setConnectSourceId(node.id);
      } else if (connectSourceId !== node.id) {
        const exists = action.edges.some(
          (ed) => ed.sourceId === connectSourceId && ed.targetId === node.id
        );
        if (!exists) {
          const newEdge: LogicEdge = {
            id: `edge-${Date.now()}`,
            sourceId: connectSourceId,
            targetId: node.id,
            label: connectBranchLabel.trim() || undefined,
          };
          onUpdateActionGraph(action.nodes, [...action.edges, newEdge]);
        }
        setConnectSourceId(null);
        setConnectMode(false);
        setConnectBranchLabel('');
      }
      return;
    }

    onSelectNode(node);
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    dragOffsetRef.current = {
      dx: e.clientX - rect.left + canvasRef.current.scrollLeft - node.x,
      dy: e.clientY - rect.top + canvasRef.current.scrollTop - node.y,
    };
    setDraggingNodeId(node.id);
  }

  function handleCanvasMouseMove(e: React.MouseEvent) {
    if (!draggingNodeId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const nx = Math.max(
      36,
      Math.round(e.clientX - rect.left + canvasRef.current.scrollLeft - dragOffsetRef.current.dx)
    );
    const ny = Math.max(
      36,
      Math.round(e.clientY - rect.top + canvasRef.current.scrollTop - dragOffsetRef.current.dy)
    );
    const updated = action.nodes.map((n) =>
      n.id === draggingNodeId ? { ...n, x: nx, y: ny } : n
    );
    onUpdateActionGraph(updated, action.edges);
  }

  function handleDeleteNode(nodeId: string) {
    // Reconnect incoming -> outgoing automatically if single in/out so flow stays intact!
    const incoming = action.edges.filter((e) => e.targetId === nodeId);
    const outgoing = action.edges.filter((e) => e.sourceId === nodeId);
    let nextEdges = action.edges.filter(
      (e) => e.sourceId !== nodeId && e.targetId !== nodeId
    );
    if (incoming.length === 1 && outgoing.length === 1) {
      nextEdges = [
        ...nextEdges,
        {
          id: `edge-${Date.now()}`,
          sourceId: incoming[0].sourceId,
          targetId: outgoing[0].targetId,
          label: incoming[0].label,
        },
      ];
    }
    const nextNodes = action.nodes.filter((n) => n.id !== nodeId);
    onSelectNode(null);
    onUpdateActionGraph(nextNodes, nextEdges);
  }

  function runWithTestInputs() {
    const vars: Record<string, unknown> = {};
    for (const p of inputParams) {
      const raw = testInputValues[p.name] ?? p.defaultValue ?? '';
      if (p.dataType === 'Integer' || p.dataType === 'Decimal' || p.dataType === 'LongInteger') {
        vars[p.name] = raw === '' ? 0 : Number(raw);
      } else if (p.dataType === 'Boolean') {
        vars[p.name] = raw.toLowerCase() === 'true';
      } else {
        vars[p.name] = raw;
      }
    }
    onRunAction(action, vars);
  }

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden">
      {/* Flowchart Action Bar */}
      <div className="h-[38px] px-3 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              action.scope === 'server'
                ? 'bg-[#E07A22]'
                : action.scope === 'fetch_data'
                ? 'bg-[#0F766E]'
                : action.scope === 'process'
                ? 'bg-[#D97706]'
                : 'border-2 border-[#E07A22] bg-white'
            }`}
          />
          <span className="text-[12.5px] font-semibold text-[#111827] truncate">
            {action.name}
          </span>
          <span className="text-[11px] text-[#6B7280] capitalize whitespace-nowrap">
            ({action.scope === 'fetch_data' ? 'FetchData · OnReady' : `${action.scope} ${action.scope === 'process' ? 'workflow' : 'action'}`})
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {connectMode && (
            <input
              type="text"
              value={connectBranchLabel}
              onChange={(e) => setConnectBranchLabel(e.target.value)}
              placeholder="Label (True / False)"
              className="h-7 px-2 text-[11px] border border-[#D1D5DB] rounded-[3px] bg-white w-32"
            />
          )}

          {inputParams.length > 0 && (
            <button
              type="button"
              onClick={() => setShowTestInputs((v) => !v)}
              className={`h-7 px-2 text-[11px] font-medium rounded-[3px] border flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                showTestInputs
                  ? 'bg-[#EFF6FF] text-[#0052CC] border-[#93C5FD]'
                  : 'bg-white text-[#374151] border-[#D1D5DB] hover:bg-[#F3F4F6]'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              Inputs ({inputParams.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setConnectMode((v) => !v);
              setConnectSourceId(null);
            }}
            className={`h-7 px-2.5 text-[11.5px] font-medium rounded-[3px] border flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              connectMode
                ? 'bg-[#0052CC] text-white border-[#0052CC]'
                : 'bg-white text-[#374151] border-[#D1D5DB] hover:bg-[#F3F4F6]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            {connectMode
              ? connectSourceId
                ? 'Click Target Node'
                : 'Click Source Node'
              : 'Connect Nodes'}
          </button>

          <button
            type="button"
            onClick={runWithTestInputs}
            className="h-7 px-3 text-[11.5px] font-semibold bg-[#539117] hover:bg-[#447911] text-white rounded-[3px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3 h-3" /> Test Flow
          </button>
        </div>
      </div>

      {/* Action Signature & Parameters Strip */}
      {(inputParams.length > 0 || outputParams.length > 0) && (
        <div className="px-3 py-1.5 bg-[#FAFAFA] border-b border-[#E5E7EB] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#4B5563]">
          {inputParams.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-[#0052CC]">In:</span>
              {inputParams.map((p, idx) => (
                <span key={p.id} className="font-mono">
                  {idx > 0 ? '· ' : ''}
                  {p.name}: <span className="text-[#111827]">{formatDataTypeLabel(p.dataType, p.typeSpec)}</span>
                </span>
              ))}
            </div>
          )}
          {outputParams.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-[#16A34A]">Out:</span>
              {outputParams.map((p, idx) => (
                <span key={p.id} className="font-mono">
                  {idx > 0 ? '· ' : ''}
                  {p.name}: <span className="text-[#111827]">{formatDataTypeLabel(p.dataType, p.typeSpec)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Optional Test Input Values Drawer */}
      {showTestInputs && inputParams.length > 0 && (
        <div className="px-3 py-2 bg-[#EFF6FF] border-b border-[#BFDBFE] flex flex-wrap items-center gap-2.5 text-[11.5px]">
          <span className="font-semibold text-[#1E3A8A]">Test Input Values:</span>
          {inputParams.map((p) => (
            <label key={p.id} className="flex items-center gap-1.5">
              <span className="font-mono text-[#374151]">{p.name}:</span>
              <input
                type="text"
                value={testInputValues[p.name] ?? p.defaultValue ?? ''}
                onChange={(e) =>
                  setTestInputValues({ ...testInputValues, [p.name]: e.target.value })
                }
                placeholder={formatDataTypeLabel(p.dataType, p.typeSpec)}
                className="h-6 px-2 bg-white border border-[#93C5FD] rounded-[2px] font-mono text-[11px] w-32 focus:outline-none"
              />
            </label>
          ))}
        </div>
      )}

      {/* Selected Wire / Edge Editor Strip */}
      {selectedEdge && (
        <div className="px-3 py-1.5 bg-[#FFFBEB] border-b border-[#FDE68A] flex items-center justify-between gap-2 text-[11.5px]">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#92400E]">Selected Wire:</span>
            <span className="text-[#4B5563]">
              {nodeById.get(selectedEdge.sourceId)?.label} &rarr;{' '}
              {nodeById.get(selectedEdge.targetId)?.label}
            </span>
            <input
              type="text"
              value={selectedEdge.label || ''}
              onChange={(e) => {
                const nextEdges = action.edges.map((ed) =>
                  ed.id === selectedEdge.id ? { ...ed, label: e.target.value || undefined } : ed
                );
                onUpdateActionGraph(action.nodes, nextEdges);
              }}
              placeholder="Branch label (True / False)"
              className="h-6 px-2 bg-white border border-[#F59E0B] rounded-[2px] text-[11px] w-36 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onUpdateActionGraph(
                  action.nodes,
                  action.edges.filter((ed) => ed.id !== selectedEdge.id)
                );
                setSelectedEdgeId(null);
              }}
              className="h-6 px-2 bg-[#DC2626] text-white rounded-[2px] text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Remove Wire
            </button>
            <button
              type="button"
              onClick={() => setSelectedEdgeId(null)}
              className="p-0.5 text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Flowchart Node Canvas */}
      <div
        ref={canvasRef}
        onDragOver={handleCanvasDragOver}
        onDragLeave={() => setSnapTarget(null)}
        onDrop={handleCanvasDrop}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={() => setDraggingNodeId(null)}
        onClick={() => {
          onSelectNode(null);
          setSelectedEdgeId(null);
        }}
        className="relative flex-1 overflow-auto bg-white select-none"
      >
        <div className="relative min-w-[720px] min-h-[620px] w-full h-full">
          {/* Directed Connector Arrows SVG Layer */}
          <svg
            className="absolute inset-0 w-full h-full"
            style={{ minWidth: '720px', minHeight: '620px' }}
          >
            <defs>
              <marker
                id="tk-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#9CA3AF" />
              </marker>
              <marker
                id="tk-arrow-snap"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0052CC" />
              </marker>
            </defs>

            {action.edges.map((edge) => {
              const src = nodeById.get(edge.sourceId);
              const dst = nodeById.get(edge.targetId);
              if (!src || !dst) return null;

              const dx = dst.x - src.x;
              const dy = dst.y - src.y;
              const dist = Math.hypot(dx, dy) || 1;
              const r = 22;
              const x1 = src.x + (dx / dist) * r;
              const y1 = src.y + (dy / dist) * r;
              const x2 = dst.x - (dx / dist) * r;
              const y2 = dst.y - (dy / dist) * r;
              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;
              const isSnapped = snapTarget?.edgeId === edge.id;
              const isSelectedEdge = selectedEdgeId === edge.id;

              return (
                <g
                  key={edge.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectNode(null);
                    setSelectedEdgeId(edge.id);
                  }}
                  className="cursor-pointer"
                >
                  {/* Invisible wider hit target for easy wire clicking */}
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="transparent"
                    strokeWidth="16"
                  />
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isSnapped ? '#0052CC' : isSelectedEdge ? '#D97706' : '#9CA3AF'}
                    strokeWidth={isSnapped ? '3' : isSelectedEdge ? '2.5' : '1.5'}
                    strokeDasharray={isSnapped ? '5 3' : undefined}
                    markerEnd={isSnapped ? 'url(#tk-arrow-snap)' : 'url(#tk-arrow)'}
                  />
                  {edge.label && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x="-20"
                        y="-9"
                        width="40"
                        height="18"
                        rx="2"
                        fill="#FFFFFF"
                        stroke={isSelectedEdge ? '#D97706' : 'none'}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="11"
                        fill={isSnapped ? '#0052CC' : '#374151'}
                        fontWeight="600"
                      >
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Wire Auto-Snap Drop Target Indicator */}
            {snapTarget && (
              <g pointerEvents="none">
                <circle
                  cx={snapTarget.x}
                  cy={snapTarget.y}
                  r="18"
                  fill="rgba(0, 82, 204, 0.12)"
                  stroke="#0052CC"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                />
                <circle cx={snapTarget.x} cy={snapTarget.y} r="4.5" fill="#0052CC" />
                <rect
                  x={snapTarget.x + 22}
                  y={snapTarget.y - 12}
                  width="120"
                  height="24"
                  rx="3"
                  fill="#0052CC"
                />
                <text
                  x={snapTarget.x + 82}
                  y={snapTarget.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#FFFFFF"
                >
                  Snap onto wire
                </text>
              </g>
            )}
          </svg>

          {/* Draggable Nodes Layer */}
          {action.nodes.map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isActiveDebug = activeStepNodeId === node.id;
            const isLinkSource = connectSourceId === node.id;

            return (
              <div
                key={node.id}
                onMouseDown={(e) => handleNodeMouseDown(e, node)}
                onClick={(e) => e.stopPropagation()}
                style={{
                  left: `${node.x}px`,
                  top: `${node.y}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute flex flex-col items-center cursor-grab active:cursor-grabbing group"
              >
                <div className="mb-1 text-[11.5px] font-medium text-[#1F2937] whitespace-nowrap select-none pointer-events-none">
                  {node.label}
                </div>

                <div
                  className={`relative p-1.5 rounded-[3px] transition-shadow ${
                    isActiveDebug
                      ? 'ring-2 ring-[#16A34A] bg-[#F0FDF4]'
                      : isLinkSource
                      ? 'ring-2 ring-[#E07A22] bg-[#FFF7ED]'
                      : isSelected
                      ? 'border border-dashed border-[#0066CC] bg-[#EFF6FF]/40'
                      : ''
                  }`}
                >
                  {isSelected && (
                    <>
                      <span className="absolute -top-1 -left-1 w-2 h-2 bg-white border border-[#0066CC]" />
                      <span className="absolute -top-1 -right-1 w-2 h-2 bg-white border border-[#0066CC]" />
                      <span className="absolute -bottom-1 -left-1 w-2 h-2 bg-white border border-[#0066CC]" />
                      <span className="absolute -bottom-1 -right-1 w-2 h-2 bg-white border border-[#0066CC]" />
                      {node.type !== 'start' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteNode(node.id);
                          }}
                          title="Delete node"
                          className="absolute -top-3 -right-6 w-5 h-5 rounded-full bg-white border border-[#DC2626] text-[#DC2626] flex items-center justify-center shadow-xs hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </>
                  )}
                  <LogicNodeIcon type={node.type} size={32} />
                </div>

                {(node.type === 'aggregate' || node.type === 'refresh_data') &&
                  node.config.parameterMappings &&
                  Object.keys(node.config.parameterMappings).length > 0 && (
                    <div className="mt-0.5 text-[9.5px] font-mono text-[#0052CC] bg-[#EFF6FF] border border-[#BFDBFE] px-1.5 rounded-[2px] whitespace-nowrap max-w-[160px] truncate pointer-events-none select-none">
                      {Object.entries(node.config.parameterMappings)
                        .filter(([, v]) => v)
                        .map(([k, v]) => `@${k}=${v}`)
                        .join(', ')}
                    </div>
                  )}

                {node.type === 'assign' &&
                  node.config.assignments &&
                  node.config.assignments.some((a) => a.variable) && (
                    <div className="mt-0.5 text-[9.5px] font-mono text-[#4B5563] bg-[#F8FAFC] border border-[#E5E7EB] px-1.5 rounded-[2px] whitespace-nowrap max-w-[175px] truncate pointer-events-none select-none">
                      {node.config.assignments
                        .filter((a) => a.variable)
                        .slice(0, 2)
                        .map((a) => `${a.variable}=${a.value}`)
                        .join('; ')}
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
