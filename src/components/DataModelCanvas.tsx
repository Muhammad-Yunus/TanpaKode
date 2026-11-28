import React, { useState } from 'react';
import type {
  EntityAttribute,
  PrimitiveDataType,
  QueryFilter,
  QueryParameter,
  QuerySort,
  RfSite,
  StructureAttribute,
  TkEntity,
  TkEntityRecord,
  TkQuery,
  TkStructure,
} from '../types/tanpakode.ts';
import {
  DataTypePicker,
  PRIMITIVE_TYPES,
  formatDataTypeLabel,
} from './DataTypePicker.tsx';
import {
  Database,
  KeyRound,
  Plus,
  Play,
  Table2,
  Trash2,
  Code2,
  GitFork,
  Braces,
  SlidersHorizontal,
} from 'lucide-react';

export type DataCanvasMode =
  | 'diagram'
  | 'entity_schema'
  | 'entity_data'
  | 'structure_editor'
  | 'query_builder';

interface DataModelCanvasProps {
  mode: DataCanvasMode;
  entities: TkEntity[];
  structures: TkStructure[];
  recordsByEntity: Record<string, TkEntityRecord[]>;
  rfSites: RfSite[];
  queries: TkQuery[];
  selectedEntityId: string | null;
  selectedStructureId: string | null;
  selectedQueryId: string | null;
  onChangeMode: (mode: DataCanvasMode) => void;
  onSelectEntity: (entityId: string) => void;
  onSelectStructure: (structureId: string) => void;
  onSelectQuery: (queryId: string) => void;
  onUpdateEntity: (entityId: string, patch: Partial<TkEntity>) => Promise<void>;
  onUpdateStructure: (structureId: string, patch: Partial<TkStructure>) => Promise<void>;
  onCreateEntityRecord: (entityId: string, data: Record<string, unknown>) => Promise<void>;
  onDeleteEntityRecord: (entityId: string, recordId: string) => Promise<void>;
  onUpdateQuery: (queryId: string, patch: Partial<TkQuery>) => Promise<void>;
  onExecuteQuery: (
    queryId: string,
    params?: Record<string, unknown>
  ) => Promise<{
    rows: Record<string, unknown>[];
    count: number;
    resolvedParams?: Record<string, string>;
    drizzleCode: string;
    sqlCode: string;
  }>;
}

export function DataModelCanvas({
  mode,
  entities,
  structures,
  recordsByEntity,
  rfSites,
  queries,
  selectedEntityId,
  selectedStructureId,
  selectedQueryId,
  onChangeMode,
  onSelectEntity,
  onSelectStructure,
  onSelectQuery,
  onUpdateEntity,
  onUpdateStructure,
  onCreateEntityRecord,
  onDeleteEntityRecord,
  onUpdateQuery,
  onExecuteQuery,
}: DataModelCanvasProps) {
  const [draggingEntityId, setDraggingEntityId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ dx: 0, dy: 0 });

  // Schema attribute editor state
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrType, setNewAttrType] = useState<EntityAttribute['dataType']>('Text');

  // Structure field editor state
  const [newStructFieldName, setNewStructFieldName] = useState('');

  // Record creator state
  const [recordDraft, setRecordDraft] = useState<Record<string, string>>({});

  // Query parameter creator & execution state
  const [newParamName, setNewParamName] = useState('');
  const [newParamType, setNewParamType] = useState<PrimitiveDataType>('Text');
  const [newParamDefault, setNewParamDefault] = useState('');
  const [queryResult, setQueryResult] = useState<{
    rows: Record<string, unknown>[];
    count: number;
    resolvedParams?: Record<string, string>;
    drizzleCode: string;
    sqlCode: string;
  } | null>(null);
  const [queryRunning, setQueryRunning] = useState(false);

  const activeEntity = entities.find((e) => e.id === selectedEntityId) || entities[0] || null;
  const activeStructure =
    structures.find((s) => s.id === selectedStructureId) || structures[0] || null;
  const activeQuery = queries.find((q) => q.id === selectedQueryId) || queries[0] || null;
  const queryEntity = activeQuery
    ? entities.find((e) => e.id === activeQuery.sourceEntityId) || activeEntity
    : activeEntity;

  async function handleRunQuery() {
    if (!activeQuery) return;
    setQueryRunning(true);
    try {
      const runtimeParams: Record<string, unknown> = {};
      for (const p of activeQuery.parameters || []) {
        runtimeParams[p.name] =
          p.testValue !== undefined && p.testValue !== '' ? p.testValue : p.defaultValue;
      }
      const res = await onExecuteQuery(activeQuery.id, runtimeParams);
      setQueryResult(res);
    } finally {
      setQueryRunning(false);
    }
  }

  async function handleAddAttribute(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEntity || !newAttrName.trim()) return;
    const nextAttrs: EntityAttribute[] = [
      ...activeEntity.attributes,
      {
        id: `attr-${Date.now()}`,
        name: newAttrName.trim().replace(/\s+/g, ''),
        dataType: newAttrType,
        isMandatory: false,
      },
    ];
    await onUpdateEntity(activeEntity.id, { attributes: nextAttrs });
    setNewAttrName('');
  }

  async function handleAddStructureField(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStructure || !newStructFieldName.trim()) return;
    const nextFields: StructureAttribute[] = [
      ...activeStructure.attributes,
      {
        id: `sf-${Date.now()}`,
        name: newStructFieldName.trim().replace(/\s+/g, ''),
        dataType: 'Text',
        typeSpec: { kind: 'primitive', primitive: 'Text' },
        isMandatory: false,
        defaultValue: '',
      },
    ];
    await onUpdateStructure(activeStructure.id, { attributes: nextFields });
    setNewStructFieldName('');
  }

  async function handleInsertRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEntity) return;
    const payload: Record<string, unknown> = {};
    for (const attr of activeEntity.attributes) {
      if (attr.isPrimaryKey) continue;
      const raw = recordDraft[attr.name] ?? attr.defaultValue ?? '';
      if (attr.dataType === 'Decimal' || attr.dataType === 'Integer') {
        payload[attr.name] = raw === '' ? 0 : Number(raw);
      } else if (attr.dataType === 'Boolean') {
        payload[attr.name] = raw === 'true';
      } else {
        payload[attr.name] = raw;
      }
    }
    await onCreateEntityRecord(activeEntity.id, payload);
    setRecordDraft({});
  }

  async function handleAddQueryParam(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuery || !newParamName.trim()) return;
    const cleanName = newParamName.trim().replace(/[^A-Za-z0-9_]/g, '');
    if (!cleanName) return;
    const nextParams: QueryParameter[] = [
      ...(activeQuery.parameters || []),
      {
        id: `qp-${Date.now()}`,
        name: cleanName,
        dataType: newParamType,
        defaultValue: newParamDefault,
        testValue: newParamDefault,
      },
    ];
    await onUpdateQuery(activeQuery.id, { parameters: nextParams });
    setNewParamName('');
    setNewParamDefault('');
  }

  const queryParams = activeQuery?.parameters || [];

  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden">
      {/* Sub-view Tabs */}
      <div className="h-[38px] px-3 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeMode('diagram')}
            className={`h-7 px-2.5 text-[12px] font-medium rounded-[3px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              mode === 'diagram'
                ? 'bg-white text-[#0052CC] border border-[#D1D5DB] shadow-2xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            <GitFork className="w-3.5 h-3.5" /> Entity Diagram
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('entity_schema')}
            className={`h-7 px-2.5 text-[12px] font-medium rounded-[3px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              mode === 'entity_schema'
                ? 'bg-white text-[#0052CC] border border-[#D1D5DB] shadow-2xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            <Database className="w-3.5 h-3.5" /> Entity Attributes
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('entity_data')}
            className={`h-7 px-2.5 text-[12px] font-medium rounded-[3px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              mode === 'entity_data'
                ? 'bg-white text-[#0052CC] border border-[#D1D5DB] shadow-2xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" /> View or Edit Data
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('structure_editor')}
            className={`h-7 px-2.5 text-[12px] font-medium rounded-[3px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              mode === 'structure_editor'
                ? 'bg-white text-[#0052CC] border border-[#D1D5DB] shadow-2xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            <Braces className="w-3.5 h-3.5" /> Structures & Types
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('query_builder')}
            className={`h-7 px-2.5 text-[12px] font-medium rounded-[3px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              mode === 'query_builder'
                ? 'bg-white text-[#0052CC] border border-[#D1D5DB] shadow-2xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" /> Aggregate Query Builder
          </button>
        </div>
      </div>

      {/* Mode 1: Entity Relationship Diagram */}
      {mode === 'diagram' && (
        <div
          className="relative flex-1 overflow-auto bg-[#FAFAFA]"
          onMouseMove={(e) => {
            if (!draggingEntityId) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = Math.max(20, Math.round(e.clientX - rect.left - dragOffset.dx));
            const ny = Math.max(20, Math.round(e.clientY - rect.top - dragOffset.dy));
            onUpdateEntity(draggingEntityId, { diagramX: nx, diagramY: ny });
          }}
          onMouseUp={() => setDraggingEntityId(null)}
        >
          <div className="relative min-w-[740px] min-h-[560px]">
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {entities.map((ent) =>
                ent.attributes
                  .filter((a) => a.refEntityName)
                  .map((attr) => {
                    const target = entities.find((e) => e.name === attr.refEntityName);
                    if (!target) return null;
                    const x1 = ent.diagramX + 120;
                    const y1 = ent.diagramY + 40;
                    const x2 = target.diagramX + 120;
                    const y2 = target.diagramY + 40;
                    return (
                      <g key={`${ent.id}-${attr.id}`}>
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="#94A3B8"
                          strokeWidth="1.5"
                          strokeDasharray="4 3"
                        />
                        <circle cx={x2} cy={y2} r="3.5" fill="#0052CC" />
                      </g>
                    );
                  })
              )}
            </svg>

            {entities.map((ent) => {
              const isSelected = activeEntity?.id === ent.id;
              return (
                <div
                  key={ent.id}
                  onMouseDown={(e) => {
                    onSelectEntity(ent.id);
                    const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                    setDragOffset({
                      dx: e.clientX - rect.left - ent.diagramX,
                      dy: e.clientY - rect.top - ent.diagramY,
                    });
                    setDraggingEntityId(ent.id);
                  }}
                  style={{ left: `${ent.diagramX}px`, top: `${ent.diagramY}px` }}
                  className={`absolute w-[245px] bg-white rounded-[3px] border shadow-xs cursor-move select-none ${
                    isSelected ? 'border-[#0052CC] ring-2 ring-[#0052CC]/20' : 'border-[#D1D5DB]'
                  }`}
                >
                  <div className="px-3 py-2 bg-[#F3F4F6] border-b border-[#E5E7EB] flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Table2 className="w-3.5 h-3.5 text-[#0066CC]" />
                      <span className="text-[12.5px] font-semibold text-[#111827]">
                        {ent.name}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[#6B7280]">
                      {ent.tableName}
                    </span>
                  </div>
                  <div className="divide-y divide-[#F3F4F6] max-h-[200px] overflow-y-auto">
                    {ent.attributes.map((attr) => (
                      <div
                        key={attr.id}
                        className="px-3 py-1 flex items-center justify-between text-[11.5px]"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {attr.isPrimaryKey ? (
                            <KeyRound className="w-3 h-3 text-[#DC2626] shrink-0" />
                          ) : (
                            <span className="w-3 h-3 inline-block shrink-0" />
                          )}
                          <span className="text-[#1F2937] truncate">{attr.name}</span>
                        </div>
                        <span className="text-[10.5px] font-mono text-[#6B7280] shrink-0">
                          {attr.refEntityName ? `${attr.refEntityName} Id` : attr.dataType}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Mode 2: Entity Attribute Schema Editor */}
      {mode === 'entity_schema' && activeEntity && (
        <div className="flex-1 overflow-auto p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#111827]">
                {activeEntity.name} — Entity Schema
              </h2>
              <p className="text-[12px] text-[#6B7280]">
                PostgreSQL Table: <span className="font-mono">{activeEntity.tableName}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeMode('entity_data')}
              className="h-8 px-3 text-[12px] font-medium bg-[#0052CC] text-white rounded-[3px] cursor-pointer"
            >
              View or Edit Data
            </button>
          </div>

          <form
            onSubmit={handleAddAttribute}
            className="flex flex-wrap items-center gap-2 bg-[#F8F9FA] p-3 border border-[#E5E7EB] rounded-[3px]"
          >
            <input
              type="text"
              value={newAttrName}
              onChange={(e) => setNewAttrName(e.target.value)}
              placeholder="New attribute name (e.g. AntennaTiltDeg)"
              className="h-8 px-2.5 text-[12px] bg-white border border-[#D1D5DB] rounded-[3px] flex-1 min-w-[200px]"
            />
            <select
              value={newAttrType}
              onChange={(e) => setNewAttrType(e.target.value as EntityAttribute['dataType'])}
              className="h-8 px-2 text-[12px] bg-white border border-[#D1D5DB] rounded-[3px]"
            >
              <option value="Text">Text</option>
              <option value="Integer">Integer</option>
              <option value="LongInteger">LongInteger</option>
              <option value="Decimal">Decimal</option>
              <option value="Currency">Currency</option>
              <option value="Boolean">Boolean</option>
              <option value="Date">Date</option>
              <option value="DateTime">DateTime</option>
            </select>
            <button
              type="submit"
              className="h-8 px-3 text-[12px] font-medium bg-[#0052CC] text-white rounded-[3px] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Entity Attribute
            </button>
          </form>

          <div className="border border-[#E5E7EB] rounded-[3px] overflow-hidden">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[#4B5563]">
                  <th className="py-2 px-3 font-semibold">Attribute Name</th>
                  <th className="py-2 px-3 font-semibold">Data Type</th>
                  <th className="py-2 px-3 font-semibold">Mandatory</th>
                  <th className="py-2 px-3 font-semibold">Default</th>
                  <th className="py-2 px-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {activeEntity.attributes.map((attr) => (
                  <tr key={attr.id}>
                    <td className="py-2 px-3 font-medium text-[#111827] flex items-center gap-1.5">
                      {attr.isPrimaryKey && <KeyRound className="w-3.5 h-3.5 text-[#DC2626]" />}
                      {attr.name}
                    </td>
                    <td className="py-2 px-3 font-mono text-[#374151]">{attr.dataType}</td>
                    <td className="py-2 px-3">{attr.isMandatory ? 'Yes' : 'No'}</td>
                    <td className="py-2 px-3 font-mono text-[#6B7280]">
                      {attr.defaultValue || '—'}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {!attr.isPrimaryKey && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = activeEntity.attributes.filter((a) => a.id !== attr.id);
                            onUpdateEntity(activeEntity.id, { attributes: next });
                          }}
                          className="text-[#DC2626] hover:bg-[#FEF2F2] p-1 rounded-[2px] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mode 3: View or Edit Data */}
      {mode === 'entity_data' && activeEntity && (
        <div className="flex-1 overflow-auto p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-[#111827]">
                {activeEntity.name} — Live PostgreSQL Data
              </h2>
              <p className="text-[12px] text-[#6B7280]">
                {activeEntity.name === 'RfSite'
                  ? `${rfSites.length} records in tk_rf_sites`
                  : `${(recordsByEntity[activeEntity.id] || []).length} records in tk_entity_records`}
              </p>
            </div>
          </div>

          {activeEntity.name !== 'RfSite' && (
            <form
              onSubmit={handleInsertRecord}
              className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 bg-[#F8F9FA] p-3 border border-[#E5E7EB] rounded-[3px] items-end"
            >
              {activeEntity.attributes
                .filter((a) => !a.isPrimaryKey)
                .map((attr) => (
                  <label key={attr.id} className="block text-[11.5px]">
                    <span className="block font-medium text-[#374151] mb-1">{attr.name}</span>
                    <input
                      type={attr.dataType === 'Decimal' || attr.dataType === 'Integer' ? 'number' : 'text'}
                      step="any"
                      value={recordDraft[attr.name] ?? ''}
                      onChange={(e) =>
                        setRecordDraft({ ...recordDraft, [attr.name]: e.target.value })
                      }
                      placeholder={attr.defaultValue || attr.dataType}
                      className="w-full h-8 px-2 text-[12px] bg-white border border-[#D1D5DB] rounded-[3px]"
                    />
                  </label>
                ))}
              <button
                type="submit"
                className="h-8 px-3 bg-[#0052CC] text-white text-[12px] font-medium rounded-[3px] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Insert Row
              </button>
            </form>
          )}

          <div className="border border-[#E5E7EB] rounded-[3px] overflow-x-auto">
            {activeEntity.name === 'RfSite' ? (
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[#4B5563]">
                    <th className="py-2 px-3 font-semibold">SiteCode</th>
                    <th className="py-2 px-3 font-semibold">SiteName</th>
                    <th className="py-2 px-3 font-semibold">Technology</th>
                    <th className="py-2 px-3 font-semibold text-right">Freq (MHz)</th>
                    <th className="py-2 px-3 font-semibold text-right">Tx (dBm)</th>
                    <th className="py-2 px-3 font-semibold">Clutter</th>
                    <th className="py-2 px-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {rfSites.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 px-3 font-mono font-semibold text-[#0052CC]">{s.siteCode}</td>
                      <td className="py-2 px-3">{s.siteName}</td>
                      <td className="py-2 px-3 font-mono">{s.technology}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{s.frequencyMhz}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{s.txPowerDbm}</td>
                      <td className="py-2 px-3">{s.clutterType}</td>
                      <td className="py-2 px-3">{s.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[#4B5563]">
                    {activeEntity.attributes
                      .filter((a) => !a.isPrimaryKey)
                      .map((a) => (
                        <th key={a.id} className="py-2 px-3 font-semibold">
                          {a.name}
                        </th>
                      ))}
                    <th className="py-2 px-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {(recordsByEntity[activeEntity.id] || []).map((rec) => (
                    <tr key={rec.id}>
                      {activeEntity.attributes
                        .filter((a) => !a.isPrimaryKey)
                        .map((a) => (
                          <td key={a.id} className="py-2 px-3 font-mono text-[#1F2937]">
                            {String(rec.data[a.name] ?? '')}
                          </td>
                        ))}
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteEntityRecord(activeEntity.id, rec.id)}
                          className="text-[#DC2626] hover:bg-[#FEF2F2] p-1 rounded-[2px] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Mode 4: Data Structures & Type Abstractions Editor */}
      {mode === 'structure_editor' && (
        <div className="flex-1 overflow-auto p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#111827]">
                {activeStructure ? `${activeStructure.name} — Data Structure` : 'Data Structures (DTOs)'}
              </h2>
              <p className="text-[12px] text-[#6B7280]">
                Composite data abstractions supporting Primitive, Structure, Record, Primitive List, and List of Record
              </p>
            </div>
            {structures.length > 0 && (
              <select
                value={activeStructure?.id || ''}
                onChange={(e) => onSelectStructure(e.target.value)}
                className="h-8 px-2.5 text-[12px] bg-white border border-[#D1D5DB] rounded-[3px]"
              >
                {structures.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {activeStructure ? (
            <>
              <form
                onSubmit={handleAddStructureField}
                className="flex flex-wrap items-center gap-2 bg-[#F8F9FA] p-3 border border-[#E5E7EB] rounded-[3px]"
              >
                <input
                  type="text"
                  value={newStructFieldName}
                  onChange={(e) => setNewStructFieldName(e.target.value)}
                  placeholder="New field name (e.g. SiteList, ThresholdDbm)"
                  className="h-8 px-2.5 text-[12px] bg-white border border-[#D1D5DB] rounded-[3px] flex-1 min-w-[200px]"
                />
                <button
                  type="submit"
                  className="h-8 px-3 text-[12px] font-medium bg-[#0052CC] text-white rounded-[3px] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Structure Attribute
                </button>
              </form>

              <div className="border border-[#E5E7EB] rounded-[3px] overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[#4B5563]">
                      <th className="py-2 px-3 font-semibold">Attribute Name</th>
                      <th className="py-2 px-3 font-semibold">Data Type Abstraction</th>
                      <th className="py-2 px-3 font-semibold">Resolved Signature</th>
                      <th className="py-2 px-3 font-semibold">Default</th>
                      <th className="py-2 px-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {activeStructure.attributes.map((attr) => (
                      <tr key={attr.id} className="align-top">
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={attr.name}
                            onChange={(e) => {
                              const next = activeStructure.attributes.map((item) =>
                                item.id === attr.id ? { ...item, name: e.target.value } : item
                              );
                              onUpdateStructure(activeStructure.id, { attributes: next });
                            }}
                            className="h-7 px-2 text-[12px] font-medium border border-[#E5E7EB] rounded-[2px] w-full min-w-[130px]"
                          />
                        </td>
                        <td className="py-2 px-3 min-w-[210px]">
                          <DataTypePicker
                            dataType={attr.dataType}
                            typeSpec={attr.typeSpec}
                            entities={entities}
                            structures={structures.filter((s) => s.id !== activeStructure.id)}
                            onChange={(nextDt, nextSpec) => {
                              const next = activeStructure.attributes.map((item) =>
                                item.id === attr.id
                                  ? { ...item, dataType: nextDt, typeSpec: nextSpec }
                                  : item
                              );
                              onUpdateStructure(activeStructure.id, { attributes: next });
                            }}
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11.5px] text-[#0052CC]">
                          {formatDataTypeLabel(attr.dataType, attr.typeSpec)}
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={attr.defaultValue || ''}
                            onChange={(e) => {
                              const next = activeStructure.attributes.map((item) =>
                                item.id === attr.id ? { ...item, defaultValue: e.target.value } : item
                              );
                              onUpdateStructure(activeStructure.id, { attributes: next });
                            }}
                            placeholder="—"
                            className="h-7 px-2 text-[11.5px] font-mono border border-[#E5E7EB] rounded-[2px] w-24"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              const next = activeStructure.attributes.filter(
                                (item) => item.id !== attr.id
                              );
                              onUpdateStructure(activeStructure.id, { attributes: next });
                            }}
                            className="text-[#DC2626] hover:bg-[#FEF2F2] p-1 rounded-[2px] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border border-[#E5E7EB] rounded-[3px] p-3 bg-[#0F172A] text-[#E2E8F0]">
                <div className="text-[10.5px] font-semibold text-[#94A3B8] mb-1">
                  Compiled TypeScript Structure Definition
                </div>
                <pre className="text-[11px] font-mono whitespace-pre-wrap leading-relaxed">
                  {`export interface ${activeStructure.name} {\n${activeStructure.attributes
                    .map((a) => {
                      const sig = formatDataTypeLabel(a.dataType, a.typeSpec);
                      const tsType =
                        sig.endsWith(' List')
                          ? `${sig.replace(' List', '')}[]`
                          : sig.endsWith(' Record')
                          ? sig.replace(' Record', '')
                          : sig === 'Integer' || sig === 'Decimal' || sig === 'LongInteger' || sig === 'Currency'
                          ? 'number'
                          : sig === 'Boolean'
                          ? 'boolean'
                          : 'string';
                      return `  ${a.name}${a.isMandatory ? '' : '?'}: ${tsType};`;
                    })
                    .join('\n')}\n}`}
                </pre>
              </div>
            </>
          ) : (
            <div className="p-6 text-center text-[12.5px] text-[#6B7280] border border-dashed border-[#D1D5DB] rounded-[3px]">
              No structures yet. Use &ldquo;+ Add Structure&rdquo; in the Data Explorer on the right.
            </div>
          )}
        </div>
      )}

      {/* Mode 5: Visual Query / Aggregate Abstraction Builder with External Parameters */}
      {mode === 'query_builder' && activeQuery && (
        <div className="flex-1 overflow-auto p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#111827]">
                {activeQuery.name} — Parameterized Aggregate Query
              </h2>
              <p className="text-[12px] text-[#6B7280]">
                Source Entity:{' '}
                <span className="font-semibold text-[#111827]">{queryEntity?.name}</span> ·
                Supports external input parameters (`@Param`) for filters & max limit
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={activeQuery.id}
                onChange={(e) => {
                  onSelectQuery(e.target.value);
                  setQueryResult(null);
                }}
                className="h-8 px-2.5 text-[12px] border border-[#D1D5DB] rounded-[3px] bg-white"
              >
                {queries.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleRunQuery}
                disabled={queryRunning}
                className="h-8 px-3.5 text-[12px] font-semibold bg-[#539117] hover:bg-[#447911] text-white rounded-[3px] flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {queryRunning ? 'Executing...' : 'Test Query'}
              </button>
            </div>
          </div>

          {/* External Query Input Parameters Panel */}
          <div className="border border-[#BFDBFE] rounded-[3px] p-3 space-y-2.5 bg-[#EFF6FF]/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0052CC]" />
                <span className="text-[12px] font-semibold text-[#1E3A8A]">
                  External Query Parameters (Inputs)
                </span>
              </div>
              <form onSubmit={handleAddQueryParam} className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={newParamName}
                  onChange={(e) => setNewParamName(e.target.value)}
                  placeholder="Param name (e.g. MaxLimit)"
                  className="h-7 px-2 text-[11.5px] bg-white border border-[#93C5FD] rounded-[2px] w-40"
                />
                <select
                  value={newParamType}
                  onChange={(e) => setNewParamType(e.target.value as PrimitiveDataType)}
                  className="h-7 px-2 text-[11.5px] bg-white border border-[#93C5FD] rounded-[2px]"
                >
                  {PRIMITIVE_TYPES.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newParamDefault}
                  onChange={(e) => setNewParamDefault(e.target.value)}
                  placeholder="Default"
                  className="h-7 px-2 text-[11.5px] font-mono bg-white border border-[#93C5FD] rounded-[2px] w-24"
                />
                <button
                  type="submit"
                  className="h-7 px-2.5 text-[11.5px] font-medium bg-[#0052CC] text-white rounded-[2px] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Parameter
                </button>
              </form>
            </div>

            {queryParams.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {queryParams.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white border border-[#D1D5DB] rounded-[3px] p-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono font-semibold text-[11.5px] text-[#0052CC]">
                        @{p.name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10.5px] font-mono text-[#6B7280]">
                          {p.dataType}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = queryParams.filter((item) => item.id !== p.id);
                            onUpdateQuery(activeQuery.id, {
                              parameters: next,
                              maxRecordsParam:
                                activeQuery.maxRecordsParam === p.name
                                  ? null
                                  : activeQuery.maxRecordsParam,
                            });
                          }}
                          className="text-[#DC2626] cursor-pointer"
                          title="Delete parameter"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <label className="block">
                        <span className="text-[#6B7280] block">Default</span>
                        <input
                          type="text"
                          value={p.defaultValue}
                          onChange={(e) => {
                            const next = queryParams.map((item) =>
                              item.id === p.id
                                ? { ...item, defaultValue: e.target.value }
                                : item
                            );
                            onUpdateQuery(activeQuery.id, { parameters: next });
                          }}
                          className="w-full h-6 px-1.5 border border-[#E5E7EB] rounded-[2px] font-mono"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[#0052CC] font-medium block">Test Value</span>
                        <input
                          type="text"
                          value={p.testValue ?? ''}
                          onChange={(e) => {
                            const next = queryParams.map((item) =>
                              item.id === p.id
                                ? { ...item, testValue: e.target.value }
                                : item
                            );
                            onUpdateQuery(activeQuery.id, { parameters: next });
                          }}
                          placeholder="Live test..."
                          className="w-full h-6 px-1.5 border border-[#93C5FD] rounded-[2px] font-mono bg-[#F8FAFC]"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[11.5px] text-[#4B5563]">
                Add external parameters (e.g. <code className="font-mono">MaxLimit</code>,{' '}
                <code className="font-mono">TechFilter</code>) to parameterize WHERE clauses and
                LIMIT dynamically.
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Filters */}
            <div className="border border-[#E5E7EB] rounded-[3px] p-3 space-y-2.5 bg-[#FAFAFA]">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#111827]">Filters (WHERE)</span>
                <button
                  type="button"
                  onClick={() => {
                    const firstField = queryEntity?.attributes[1]?.name || 'Status';
                    const next: QueryFilter[] = [
                      ...activeQuery.filters,
                      {
                        id: `f-${Date.now()}`,
                        field: firstField,
                        operator: '=',
                        value: 'Active',
                        valueMode: 'literal',
                      },
                    ];
                    onUpdateQuery(activeQuery.id, { filters: next });
                  }}
                  className="text-[11.5px] font-medium text-[#0052CC] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Filter
                </button>
              </div>
              {activeQuery.filters.map((f) => {
                const isParam = f.valueMode === 'parameter';
                return (
                  <div
                    key={f.id}
                    className="p-2 bg-white border border-[#E5E7EB] rounded-[3px] space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={f.field}
                        onChange={(e) => {
                          const next = activeQuery.filters.map((item) =>
                            item.id === f.id ? { ...item, field: e.target.value } : item
                          );
                          onUpdateQuery(activeQuery.id, { filters: next });
                        }}
                        className="h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[3px] flex-1 min-w-[100px]"
                      >
                        {(queryEntity?.attributes || []).map((a) => (
                          <option key={a.id} value={a.name}>
                            {a.name}
                          </option>
                        ))}
                        <option value="TrafficLoadPct">TrafficLoadPct</option>
                      </select>

                      <select
                        value={f.operator}
                        onChange={(e) => {
                          const next = activeQuery.filters.map((item) =>
                            item.id === f.id
                              ? { ...item, operator: e.target.value as QueryFilter['operator'] }
                              : item
                          );
                          onUpdateQuery(activeQuery.id, { filters: next });
                        }}
                        className="h-7 px-1.5 text-[11.5px] font-mono bg-white border border-[#D1D5DB] rounded-[3px]"
                      >
                        <option value="=">=</option>
                        <option value="!=">!=</option>
                        <option value=">">&gt;</option>
                        <option value="<">&lt;</option>
                        <option value=">=">&gt;=</option>
                        <option value="<=">&lt;=</option>
                        <option value="LIKE">LIKE</option>
                      </select>

                      <select
                        value={f.valueMode || 'literal'}
                        onChange={(e) => {
                          const modeVal = e.target.value as 'literal' | 'parameter';
                          const next = activeQuery.filters.map((item) =>
                            item.id === f.id
                              ? {
                                  ...item,
                                  valueMode: modeVal,
                                  paramName:
                                    modeVal === 'parameter'
                                      ? item.paramName || queryParams[0]?.name || ''
                                      : item.paramName,
                                  ignoreIfEmpty: modeVal === 'parameter' ? true : item.ignoreIfEmpty,
                                }
                              : item
                          );
                          onUpdateQuery(activeQuery.id, { filters: next });
                        }}
                        className="h-7 px-1.5 text-[11px] bg-[#F8FAFC] border border-[#D1D5DB] rounded-[3px]"
                      >
                        <option value="literal">Value</option>
                        <option value="parameter">@Param</option>
                      </select>

                      {isParam ? (
                        <select
                          value={f.paramName || ''}
                          onChange={(e) => {
                            const next = activeQuery.filters.map((item) =>
                              item.id === f.id ? { ...item, paramName: e.target.value } : item
                            );
                            onUpdateQuery(activeQuery.id, { filters: next });
                          }}
                          className="h-7 px-2 text-[11.5px] font-mono text-[#0052CC] bg-[#EFF6FF] border border-[#93C5FD] rounded-[3px] min-w-[110px]"
                        >
                          <option value="">Select param...</option>
                          {queryParams.map((p) => (
                            <option key={p.id} value={p.name}>
                              @{p.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={f.value}
                          onChange={(e) => {
                            const next = activeQuery.filters.map((item) =>
                              item.id === f.id ? { ...item, value: e.target.value } : item
                            );
                            onUpdateQuery(activeQuery.id, { filters: next });
                          }}
                          className="h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[3px] w-28"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          const next = activeQuery.filters.filter((item) => item.id !== f.id);
                          onUpdateQuery(activeQuery.id, { filters: next });
                        }}
                        className="p-1 text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {isParam && (
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[#4B5563] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={f.ignoreIfEmpty !== false}
                          onChange={(e) => {
                            const next = activeQuery.filters.map((item) =>
                              item.id === f.id
                                ? { ...item, ignoreIfEmpty: e.target.checked }
                                : item
                            );
                            onUpdateQuery(activeQuery.id, { filters: next });
                          }}
                        />
                        <span>Optional: skip filter when @{f.paramName || 'param'} is empty</span>
                      </label>
                    )}
                  </div>
                );
              })}
              {activeQuery.filters.length === 0 && (
                <div className="text-[11.5px] text-[#9CA3AF]">
                  No filters applied (returns all rows).
                </div>
              )}
            </div>

            {/* Sorting & Parameterized Max Limit */}
            <div className="border border-[#E5E7EB] rounded-[3px] p-3 space-y-2.5 bg-[#FAFAFA]">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#111827]">
                  Sorting (ORDER BY) & Limit
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const firstField = queryEntity?.attributes[1]?.name || 'SiteCode';
                    const next: QuerySort[] = [
                      ...activeQuery.sorts,
                      { id: `s-${Date.now()}`, field: firstField, direction: 'ASC' },
                    ];
                    onUpdateQuery(activeQuery.id, { sorts: next });
                  }}
                  className="text-[11.5px] font-medium text-[#0052CC] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Sort
                </button>
              </div>
              {activeQuery.sorts.map((s) => (
                <div key={s.id} className="flex items-center gap-1.5">
                  <select
                    value={s.field}
                    onChange={(e) => {
                      const next = activeQuery.sorts.map((item) =>
                        item.id === s.id ? { ...item, field: e.target.value } : item
                      );
                      onUpdateQuery(activeQuery.id, { sorts: next });
                    }}
                    className="h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[3px] flex-1"
                  >
                    {(queryEntity?.attributes || []).map((a) => (
                      <option key={a.id} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                    <option value="TrafficLoadPct">TrafficLoadPct</option>
                  </select>
                  <select
                    value={s.direction}
                    onChange={(e) => {
                      const next = activeQuery.sorts.map((item) =>
                        item.id === s.id
                          ? { ...item, direction: e.target.value as QuerySort['direction'] }
                          : item
                      );
                      onUpdateQuery(activeQuery.id, { sorts: next });
                    }}
                    className="h-7 px-2 text-[11.5px] font-mono bg-white border border-[#D1D5DB] rounded-[3px]"
                  >
                    <option value="ASC">ASC</option>
                    <option value="DESC">DESC</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const next = activeQuery.sorts.filter((item) => item.id !== s.id);
                      onUpdateQuery(activeQuery.id, { sorts: next });
                    }}
                    className="p-1 text-[#DC2626] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              <div className="pt-2 border-t border-[#E5E7EB] space-y-2 text-[11.5px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#4B5563] font-medium">Max Records Source:</span>
                  <select
                    value={activeQuery.maxRecordsParam ? `param:${activeQuery.maxRecordsParam}` : 'static'}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'static') {
                        onUpdateQuery(activeQuery.id, { maxRecordsParam: null });
                      } else {
                        onUpdateQuery(activeQuery.id, { maxRecordsParam: val.slice(6) });
                      }
                    }}
                    className="h-7 px-2 bg-white border border-[#D1D5DB] rounded-[3px]"
                  >
                    <option value="static">Static Max Limit ({activeQuery.maxRecords})</option>
                    {queryParams
                      .filter((p) => p.dataType === 'Integer' || p.dataType === 'LongInteger' || p.dataType === 'Decimal')
                      .map((p) => (
                        <option key={p.id} value={`param:${p.name}`}>
                          External Param: @{p.name}
                        </option>
                      ))}
                  </select>

                  {!activeQuery.maxRecordsParam && (
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={activeQuery.maxRecords}
                      onChange={(e) =>
                        onUpdateQuery(activeQuery.id, {
                          maxRecords: Number(e.target.value) || 50,
                        })
                      }
                      className="h-7 w-20 px-2 font-mono bg-white border border-[#D1D5DB] rounded-[3px]"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Query Results + Generated Drizzle / Parameterized SQL Preview */}
          {queryResult && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="border border-[#E5E7EB] rounded-[3px] p-3 bg-[#0F172A] text-[#E2E8F0]">
                  <div className="text-[10.5px] font-semibold text-[#94A3B8] mb-1">
                    Generated Drizzle ORM Abstraction
                  </div>
                  <pre className="text-[11px] font-mono whitespace-pre-wrap leading-relaxed">
                    {queryResult.drizzleCode}
                  </pre>
                </div>
                <div className="border border-[#E5E7EB] rounded-[3px] p-3 bg-[#0F172A] text-[#E2E8F0]">
                  <div className="text-[10.5px] font-semibold text-[#94A3B8] mb-1">
                    Parameterized PostgreSQL Query Plan ($1..$n)
                  </div>
                  <pre className="text-[11px] font-mono whitespace-pre-wrap leading-relaxed">
                    {queryResult.sqlCode}
                  </pre>
                </div>
              </div>

              <div className="border border-[#E5E7EB] rounded-[3px] overflow-x-auto">
                <div className="px-3 py-1.5 bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11.5px] font-semibold text-[#374151]">
                  Live PostgreSQL Output ({queryResult.count} rows)
                </div>
                {queryResult.rows.length > 0 ? (
                  <table className="w-full text-left border-collapse text-[11.5px]">
                    <thead>
                      <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB]">
                        {Object.keys(queryResult.rows[0])
                          .filter((k) => k !== 'Id')
                          .slice(0, 7)
                          .map((col) => (
                            <th key={col} className="py-1.5 px-2.5 font-semibold text-[#4B5563]">
                              {col}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3F4F6]">
                      {queryResult.rows.map((row, idx) => (
                        <tr key={idx}>
                          {Object.keys(queryResult.rows[0])
                            .filter((k) => k !== 'Id')
                            .slice(0, 7)
                            .map((col) => (
                              <td key={col} className="py-1.5 px-2.5 font-mono text-[#1F2937]">
                                {String(row[col] ?? '')}
                              </td>
                            ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-4 text-center text-[12px] text-[#6B7280]">
                    Query executed cleanly with 0 matching rows.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
