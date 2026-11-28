import React from 'react';
import type {
  DataTypeKind,
  DataTypeSpec,
  PrimitiveDataType,
  TkEntity,
  TkStructure,
} from '../types/tanpakode.ts';

export const PRIMITIVE_TYPES: PrimitiveDataType[] = [
  'Text',
  'Integer',
  'LongInteger',
  'Decimal',
  'Currency',
  'Boolean',
  'Date',
  'DateTime',
  'Time',
  'Identifier',
];

export function formatDataTypeLabel(
  dataType: string,
  typeSpec?: DataTypeSpec
): string {
  if (!typeSpec) return dataType;
  switch (typeSpec.kind) {
    case 'primitive':
      return typeSpec.primitive || dataType;
    case 'structure':
      return typeSpec.targetName ? `${typeSpec.targetName} (Structure)` : 'Structure';
    case 'record':
      return typeSpec.targetName ? `${typeSpec.targetName} Record` : 'Record';
    case 'list':
      return `${typeSpec.primitive || 'Text'} List`;
    case 'record_list':
      return typeSpec.targetName ? `${typeSpec.targetName} List` : 'Record List';
    default:
      return dataType;
  }
}

interface DataTypePickerProps {
  dataType: string;
  typeSpec?: DataTypeSpec;
  entities: TkEntity[];
  structures: TkStructure[];
  onChange: (nextDataType: string, nextSpec: DataTypeSpec) => void;
}

export function DataTypePicker({
  dataType,
  typeSpec,
  entities,
  structures,
  onChange,
}: DataTypePickerProps) {
  const inferredKind: DataTypeKind =
    typeSpec?.kind ||
    (dataType === 'Record'
      ? 'record'
      : dataType === 'RecordList'
      ? 'record_list'
      : dataType === 'List'
      ? 'list'
      : dataType === 'Structure'
      ? 'structure'
      : 'primitive');

  const currentPrimitive: PrimitiveDataType =
    typeSpec?.primitive ||
    (PRIMITIVE_TYPES.includes(dataType as PrimitiveDataType)
      ? (dataType as PrimitiveDataType)
      : 'Text');

  const allTargets = [
    ...entities.map((e) => ({ kind: 'entity' as const, id: e.id, name: e.name })),
    ...structures.map((s) => ({ kind: 'structure' as const, id: s.id, name: s.name })),
  ];

  const currentTargetValue = typeSpec?.targetId
    ? `${typeSpec.targetKind || 'entity'}:${typeSpec.targetId}`
    : allTargets[0]
    ? `${allTargets[0].kind}:${allTargets[0].id}`
    : '';

  function handleKindChange(kind: DataTypeKind) {
    if (kind === 'primitive') {
      onChange(currentPrimitive, { kind: 'primitive', primitive: currentPrimitive });
    } else if (kind === 'list') {
      onChange('List', { kind: 'list', primitive: currentPrimitive });
    } else if (kind === 'structure') {
      const firstStruct = structures[0];
      onChange('Structure', {
        kind: 'structure',
        targetKind: 'structure',
        targetId: firstStruct?.id,
        targetName: firstStruct?.name || 'CustomStructure',
      });
    } else if (kind === 'record') {
      const firstTarget = allTargets[0];
      onChange('Record', {
        kind: 'record',
        targetKind: firstTarget?.kind || 'entity',
        targetId: firstTarget?.id,
        targetName: firstTarget?.name || 'RfSite',
      });
    } else {
      const firstTarget = allTargets[0];
      onChange('RecordList', {
        kind: 'record_list',
        targetKind: firstTarget?.kind || 'entity',
        targetId: firstTarget?.id,
        targetName: firstTarget?.name || 'RfSite',
      });
    }
  }

  return (
    <div className="space-y-1.5">
      <select
        value={inferredKind}
        onChange={(e) => handleKindChange(e.target.value as DataTypeKind)}
        className="w-full h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[2px] text-[#111827] focus:outline-none focus:border-[#0052CC]"
      >
        <option value="primitive">Primitive Data Type</option>
        <option value="structure">Structure (DTO)</option>
        <option value="record">Record (Entity / Structure)</option>
        <option value="list">List of Primitive</option>
        <option value="record_list">List of Record</option>
      </select>

      {(inferredKind === 'primitive' || inferredKind === 'list') && (
        <select
          value={currentPrimitive}
          onChange={(e) => {
            const prim = e.target.value as PrimitiveDataType;
            onChange(inferredKind === 'list' ? 'List' : prim, {
              kind: inferredKind,
              primitive: prim,
            });
          }}
          className="w-full h-7 px-2 text-[11.5px] font-mono bg-white border border-[#D1D5DB] rounded-[2px] text-[#1D4ED8] focus:outline-none focus:border-[#0052CC]"
        >
          {PRIMITIVE_TYPES.map((pt) => (
            <option key={pt} value={pt}>
              {inferredKind === 'list' ? `${pt} List` : pt}
            </option>
          ))}
        </select>
      )}

      {inferredKind === 'structure' && (
        <select
          value={typeSpec?.targetId || structures[0]?.id || ''}
          onChange={(e) => {
            const st = structures.find((s) => s.id === e.target.value);
            onChange('Structure', {
              kind: 'structure',
              targetKind: 'structure',
              targetId: st?.id,
              targetName: st?.name || 'Structure',
            });
          }}
          className="w-full h-7 px-2 text-[11.5px] font-mono bg-white border border-[#D1D5DB] rounded-[2px] text-[#0F766E] focus:outline-none focus:border-[#0052CC]"
        >
          {structures.length === 0 ? (
            <option value="">(Create a Structure in Data tab)</option>
          ) : (
            structures.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))
          )}
        </select>
      )}

      {(inferredKind === 'record' || inferredKind === 'record_list') && (
        <select
          value={currentTargetValue}
          onChange={(e) => {
            const [tKind, tId] = e.target.value.split(':');
            const found = allTargets.find((t) => t.kind === tKind && t.id === tId);
            onChange(inferredKind === 'record' ? 'Record' : 'RecordList', {
              kind: inferredKind,
              targetKind: (tKind as 'entity' | 'structure') || 'entity',
              targetId: found?.id,
              targetName: found?.name || 'Record',
            });
          }}
          className="w-full h-7 px-2 text-[11.5px] font-mono bg-white border border-[#D1D5DB] rounded-[2px] text-[#0052CC] focus:outline-none focus:border-[#0052CC]"
        >
          {entities.length > 0 && (
            <optgroup label="Database Entities">
              {entities.map((ent) => (
                <option key={ent.id} value={`entity:${ent.id}`}>
                  {ent.name} {inferredKind === 'record_list' ? 'List' : 'Record'}
                </option>
              ))}
            </optgroup>
          )}
          {structures.length > 0 && (
            <optgroup label="Structures (DTO)">
              {structures.map((st) => (
                <option key={st.id} value={`structure:${st.id}`}>
                  {st.name} {inferredKind === 'record_list' ? 'List' : 'Record'}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      )}
    </div>
  );
}
