import type {
  DebuggerTraceStep,
  LogicEdge,
  LogicNode,
  TkAction,
} from '../types/tanpakode.ts';

export interface LogicRunResult {
  variables: Record<string, unknown>;
  outputs: Record<string, unknown>;
  trace: DebuggerTraceStep[];
  messages: { text: string; type: string }[];
  shouldRefreshData: boolean;
  error?: string;
}

function resolveVarPath(expr: string, vars: Record<string, unknown>): { found: boolean; value: unknown } {
  if (expr in vars) {
    return { found: true, value: vars[expr] };
  }
  const parts = expr.split('.');
  if (parts.length < 2) {
    return { found: false, value: undefined };
  }

  // Try matching longest dotted prefix in vars (e.g., "GetSites.Current" + ".SiteCode")
  for (let i = parts.length - 1; i >= 1; i--) {
    const prefix = parts.slice(0, i).join('.');
    if (prefix in vars) {
      let cur: unknown = vars[prefix];
      let ok = true;
      for (let j = i; j < parts.length; j++) {
        if (cur && typeof cur === 'object' && parts[j] in (cur as Record<string, unknown>)) {
          cur = (cur as Record<string, unknown>)[parts[j]];
        } else {
          ok = false;
          break;
        }
      }
      if (ok) return { found: true, value: cur };
    }
  }
  return { found: false, value: undefined };
}

function setVarPath(target: string, val: unknown, vars: Record<string, unknown>) {
  vars[target] = val;
  const parts = target.split('.');
  if (parts.length === 2) {
    const [root, field] = parts;
    if (vars[root] && typeof vars[root] === 'object' && !Array.isArray(vars[root])) {
      (vars[root] as Record<string, unknown>)[field] = val;
    }
  }
}

function evaluateCondition(
  condition: string,
  vars: Record<string, unknown>
): boolean {
  const expr = (condition || '').trim();
  if (!expr) return true;

  if (expr.includes('&&')) {
    return expr.split('&&').every((part) => evaluateCondition(part, vars));
  }

  // Handle simple equality check like SessionId = "" or GetSites.IsEmpty = True
  const eqMatch = expr.match(/^([A-Za-z0-9_.]+)\s*={1,2}\s*(.+)$/);
  if (eqMatch) {
    const resolved = resolveVarPath(eqMatch[1], vars);
    const left = resolved.found ? resolved.value : '';
    const rawRight = eqMatch[2].trim().replace(/^["']|["']$/g, '');
    if (rawRight.toLowerCase() === 'true') return Boolean(left) === true;
    if (rawRight.toLowerCase() === 'false') return Boolean(left) === false;
    return String(left ?? '') === rawRight;
  }

  // Handle numeric comparison >=, <=, >, <, !=
  const cmpMatch = expr.match(/^([A-Za-z0-9_.]+)\s*(>=|<=|!=|>|<)\s*(.+)$/);
  if (cmpMatch) {
    const [, varName, op, rawVal] = cmpMatch;
    const resolved = resolveVarPath(varName, vars);
    const leftVal = resolved.found ? resolved.value : undefined;
    const cleanRight = rawVal.trim().replace(/^["']|["']$/g, '');
    const leftNum = Number(leftVal);
    const rightNum = Number(cleanRight);
    const bothNum = !Number.isNaN(leftNum) && !Number.isNaN(rightNum);

    if (op === '!=') return String(leftVal ?? '') !== cleanRight;
    if (bothNum) {
      if (op === '>=') return leftNum >= rightNum;
      if (op === '<=') return leftNum <= rightNum;
      if (op === '>') return leftNum > rightNum;
      if (op === '<') return leftNum < rightNum;
    }
  }

  const direct = resolveVarPath(expr, vars);
  return Boolean(direct.found ? direct.value : false);
}

function evaluateValue(
  expr: string,
  vars: Record<string, unknown>
): unknown {
  const trimmed = (expr || '').trim();
  if (trimmed === 'True' || trimmed === 'true') return true;
  if (trimmed === 'False' || trimmed === 'false') return false;
  if (trimmed === '""' || trimmed === "''") return '';
  if (trimmed === 'crypto.randomUUID()') {
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `guid-${Date.now()}`;
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  const resolved = resolveVarPath(trimmed, vars);
  if (resolved.found) return resolved.value;
  return trimmed;
}

export async function executeLogicAction(
  action: TkAction,
  initialVars: Record<string, unknown>,
  serverExecutor: (
    actionId: string,
    payload: Record<string, unknown>
  ) => Promise<Record<string, unknown>>,
  queryExecutor?: (
    queryId: string,
    params: Record<string, unknown>
  ) => Promise<{ rows: Record<string, unknown>[]; count: number }>
): Promise<LogicRunResult> {
  const vars: Record<string, unknown> = { ...initialVars };
  for (const param of action.parameters) {
    if (!(param.name in vars)) {
      if (param.defaultValue !== undefined && param.defaultValue !== '') {
        vars[param.name] = evaluateValue(param.defaultValue, vars);
      } else if (
        param.typeSpec?.kind === 'list' ||
        param.typeSpec?.kind === 'record_list' ||
        param.dataType === 'RecordList' ||
        param.dataType === 'List'
      ) {
        vars[param.name] = [];
      } else if (
        param.typeSpec?.kind === 'record' ||
        param.typeSpec?.kind === 'structure' ||
        param.dataType === 'Record' ||
        param.dataType === 'Structure'
      ) {
        vars[param.name] = {};
      }
    }
  }

  const trace: DebuggerTraceStep[] = [];
  const messages: { text: string; type: string }[] = [];
  let shouldRefreshData = false;

  const nodeMap = new Map<string, LogicNode>(
    action.nodes.map((n) => [n.id, n])
  );
  const edgesBySource = new Map<string, LogicEdge[]>();
  for (const edge of action.edges) {
    const arr = edgesBySource.get(edge.sourceId) || [];
    arr.push(edge);
    edgesBySource.set(edge.sourceId, arr);
  }

  let current = action.nodes.find((n) => n.type === 'start');
  let guard = 0;

  while (current && guard < 40) {
    guard++;
    const now = new Date().toISOString().split('T')[1].slice(0, 12);
    let nextEdgeLabel: string | undefined;
    let outcome = 'Executed';

    if (current.type === 'start') {
      outcome = `Started ${action.name}`;
    } else if (current.type === 'assign') {
      const assigns = current.config.assignments || [];
      for (const a of assigns) {
        if (a.variable) {
          const computed = evaluateValue(a.value, vars);
          setVarPath(a.variable, computed, vars);
        }
      }
      outcome =
        assigns
          .filter((a) => a.variable)
          .map((a) => {
            const val = vars[a.variable];
            const preview =
              Array.isArray(val)
                ? `[List(${val.length})]`
                : val && typeof val === 'object'
                ? JSON.stringify(val).slice(0, 60)
                : String(val);
            return `${a.variable} = ${preview}`;
          })
          .join('; ') || 'No assignments';
    } else if (current.type === 'if' || current.type === 'switch') {
      const condResult = evaluateCondition(current.config.condition || '', vars);
      nextEdgeLabel = condResult ? 'True' : 'False';
      outcome = `${current.config.condition || 'condition'} => ${nextEdgeLabel}`;
    } else if (current.type === 'run_server_action') {
      const targetId = current.config.targetActionId;
      if (targetId) {
        const mappings = current.config.parameterMappings || {};
        const mappedPayload: Record<string, unknown> = { ...vars };
        for (const [k, expr] of Object.entries(mappings)) {
          if (expr !== undefined && expr !== '') {
            mappedPayload[k] = evaluateValue(expr, vars);
          }
        }
        const res = await serverExecutor(targetId, mappedPayload);
        Object.assign(vars, res);
        const prefix = current.config.targetActionName || current.label;
        vars[prefix] = res;
        for (const [k, v] of Object.entries(res)) {
          vars[`${prefix}.${k}`] = v;
        }
        outcome = `Server Action ${prefix} returned ${JSON.stringify(res)}`;
      } else {
        outcome = 'No target server action bound';
      }
    } else if (current.type === 'message') {
      const msg = current.config.messageText || current.label;
      const mType = current.config.messageType || 'Info';
      messages.push({ text: msg, type: mType });
      outcome = `[${mType}] ${msg}`;
    } else if (current.type === 'json_serialize') {
      const srcName = current.config.sourceVariable || '';
      const dstName = current.config.targetVariable || 'JsonOutput';
      const resolved = srcName ? resolveVarPath(srcName, vars) : { found: true, value: vars };
      vars[dstName] = JSON.stringify(resolved.found ? resolved.value : vars);
      outcome = `Serialized ${srcName || 'scope'} -> ${dstName}`;
    } else if (current.type === 'json_deserialize') {
      const srcName = current.config.sourceVariable || '';
      const dstName = current.config.targetVariable || 'ParsedRecord';
      try {
        const resolved = resolveVarPath(srcName, vars);
        const raw = String(resolved.found ? resolved.value : '{}');
        vars[dstName] = JSON.parse(raw);
        outcome = `Deserialized ${srcName} -> ${dstName}`;
      } catch {
        outcome = `Failed to parse JSON from ${srcName}`;
      }
    } else if (current.type === 'refresh_data' || current.type === 'aggregate') {
      shouldRefreshData = true;
      const mappings = current.config.parameterMappings || {};
      const resolvedArgs = Object.fromEntries(
        Object.entries(mappings)
          .filter(([, expr]) => expr !== undefined && String(expr).trim() !== '')
          .map(([k, expr]) => [k, evaluateValue(expr, vars)])
      );
      vars[`${current.label}.Params`] = resolvedArgs;

      if (current.config.targetQueryId && queryExecutor) {
        const qRes = await queryExecutor(current.config.targetQueryId, resolvedArgs);
        const rows = qRes.rows || [];
        const aggObj = {
          List: rows,
          Count: qRes.count ?? rows.length,
          IsEmpty: rows.length === 0,
          Current: rows[0] ?? null,
        };
        vars[current.label] = aggObj;
        vars[`${current.label}.List`] = rows;
        vars[`${current.label}.Count`] = aggObj.Count;
        vars[`${current.label}.IsEmpty`] = aggObj.IsEmpty;
        vars[`${current.label}.Current`] = aggObj.Current;
        outcome = `Executed query ${current.label}: ${aggObj.Count} rows (params=${JSON.stringify(resolvedArgs)})`;
      } else {
        outcome = `Refreshed query ${current.label}${Object.keys(resolvedArgs).length ? ` (${JSON.stringify(resolvedArgs)})` : ''}`;
      }
    } else if (current.type === 'raise') {
      const errName = current.config.exceptionName || 'UserException';
      trace.push({
        id: `${current.id}-${guard}`,
        timestamp: now,
        nodeId: current.id,
        nodeLabel: current.label,
        nodeType: current.type,
        scope: action.scope,
        outcome: `Raised ${errName}`,
        variablesSnapshot: { ...vars },
      });
      return {
        variables: vars,
        outputs: {},
        trace,
        messages,
        shouldRefreshData,
        error: errName,
      };
    } else if (current.type === 'end') {
      trace.push({
        id: `${current.id}-${guard}`,
        timestamp: now,
        nodeId: current.id,
        nodeLabel: current.label,
        nodeType: current.type,
        scope: action.scope,
        outcome: 'Completed flow',
        variablesSnapshot: { ...vars },
      });
      break;
    }

    trace.push({
      id: `${current.id}-${guard}`,
      timestamp: now,
      nodeId: current.id,
      nodeLabel: current.label,
      nodeType: current.type,
      scope: action.scope,
      outcome,
      variablesSnapshot: { ...vars },
    });

    const outgoing = edgesBySource.get(current.id) || [];
    if (outgoing.length === 0) break;

    let nextEdge: LogicEdge | undefined;
    if (nextEdgeLabel) {
      nextEdge = outgoing.find(
        (e) => (e.label || '').toLowerCase() === nextEdgeLabel!.toLowerCase()
      );
    }
    if (!nextEdge) {
      nextEdge = outgoing[0];
    }
    current = nodeMap.get(nextEdge.targetId);
  }

  const outputs: Record<string, unknown> = {};
  for (const param of action.parameters) {
    if (param.direction === 'output') {
      outputs[param.name] = vars[param.name];
    }
  }

  return {
    variables: vars,
    outputs,
    trace,
    messages,
    shouldRefreshData,
  };
}
