import type {
  RfSite,
  TkAction,
  TkApp,
  TkDeployment,
  TkEntity,
  TkEntityRecord,
  TkQuery,
  TkScreen,
  TkStructure,
  UserProfile,
  WorkspacePayload,
} from '../types/tanpakode.ts';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { error: text };
    }
  }
  if (!res.ok) {
    throw new Error((json.error as string) || `Request failed (${res.status})`);
  }
  return json as T;
}

export const api = {
  register(payload: { name: string; email: string; password: string }) {
    return apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: { email: string; password: string }) {
    return apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  logout() {
    return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },
  changePassword(payload: { currentPassword: string; newPassword: string }) {
    return apiFetch<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  listApps() {
    return apiFetch<{ apps: TkApp[] }>('/api/apps');
  },
  createApp(payload: { name: string; description?: string; iconCode?: string }) {
    return apiFetch<{ app: TkApp }>('/api/apps', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  loadWorkspace(appId: string) {
    return apiFetch<WorkspacePayload>(`/api/apps/${appId}/workspace`);
  },
  createScreen(
    appId: string,
    payload: {
      name: string;
      flowName?: string;
      screenType?: TkScreen['screenType'];
      layoutBlock?: TkScreen['layoutBlock'];
    }
  ) {
    return apiFetch<{ screen: TkScreen }>(`/api/apps/${appId}/screens`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateScreen(
    appId: string,
    screenId: string,
    payload: Partial<Pick<TkScreen, 'name' | 'layoutBlock' | 'variables' | 'widgets'>>
  ) {
    return apiFetch<{ screen: TkScreen }>(`/api/apps/${appId}/screens/${screenId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  deleteScreen(appId: string, screenId: string) {
    return apiFetch<{ ok: boolean }>(`/api/apps/${appId}/screens/${screenId}`, {
      method: 'DELETE',
    });
  },
  createAction(
    appId: string,
    payload: {
      name: string;
      scope: TkAction['scope'];
      screenId?: string | null;
      description?: string;
    }
  ) {
    return apiFetch<{ action: TkAction }>(`/api/apps/${appId}/actions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateAction(
    appId: string,
    actionId: string,
    payload: Partial<
      Pick<
        TkAction,
        'name' | 'description' | 'isPublic' | 'isFunction' | 'parameters' | 'nodes' | 'edges'
      >
    >
  ) {
    return apiFetch<{ action: TkAction }>(`/api/apps/${appId}/actions/${actionId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  executeServerAction(
    appId: string,
    actionId: string,
    payload: Record<string, unknown>
  ) {
    return apiFetch<{ result: Record<string, unknown> }>(
      `/api/apps/${appId}/actions/${actionId}/execute`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
  createEntity(appId: string, payload: { name: string; description?: string }) {
    return apiFetch<{ entity: TkEntity }>(`/api/apps/${appId}/entities`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateEntity(
    appId: string,
    entityId: string,
    payload: Partial<
      Pick<TkEntity, 'name' | 'description' | 'diagramX' | 'diagramY' | 'attributes'>
    >
  ) {
    return apiFetch<{ entity: TkEntity }>(`/api/apps/${appId}/entities/${entityId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  createEntityRecord(
    appId: string,
    entityId: string,
    data: Record<string, unknown>
  ) {
    return apiFetch<{ record: TkEntityRecord }>(
      `/api/apps/${appId}/entities/${entityId}/records`,
      {
        method: 'POST',
        body: JSON.stringify({ data }),
      }
    );
  },
  updateEntityRecord(
    appId: string,
    entityId: string,
    recordId: string,
    data: Record<string, unknown>
  ) {
    return apiFetch<{ record: TkEntityRecord }>(
      `/api/apps/${appId}/entities/${entityId}/records/${recordId}`,
      {
        method: 'PUT',
        body: JSON.stringify({ data }),
      }
    );
  },
  deleteEntityRecord(appId: string, entityId: string, recordId: string) {
    return apiFetch<{ ok: boolean }>(
      `/api/apps/${appId}/entities/${entityId}/records/${recordId}`,
      { method: 'DELETE' }
    );
  },
  createStructure(appId: string, payload: { name: string; description?: string }) {
    return apiFetch<{ structure: TkStructure }>(`/api/apps/${appId}/structures`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateStructure(
    appId: string,
    structureId: string,
    payload: Partial<Pick<TkStructure, 'name' | 'description' | 'attributes'>>
  ) {
    return apiFetch<{ structure: TkStructure }>(`/api/apps/${appId}/structures/${structureId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  deleteStructure(appId: string, structureId: string) {
    return apiFetch<{ ok: boolean }>(`/api/apps/${appId}/structures/${structureId}`, {
      method: 'DELETE',
    });
  },
  createQuery(
    appId: string,
    payload: { name: string; sourceEntityId: string; description?: string }
  ) {
    return apiFetch<{ query: TkQuery }>(`/api/apps/${appId}/queries`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateQuery(
    appId: string,
    queryId: string,
    payload: Partial<
      Pick<
        TkQuery,
        'name' | 'description' | 'sourceEntityId' | 'parameters' | 'joins' | 'filters' | 'sorts' | 'maxRecords' | 'maxRecordsParam'
      >
    >
  ) {
    return apiFetch<{ query: TkQuery }>(`/api/apps/${appId}/queries/${queryId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  executeQuery(appId: string, queryId: string, params: Record<string, unknown> = {}) {
    return apiFetch<{
      rows: Record<string, unknown>[];
      count: number;
      resolvedParams?: Record<string, string>;
      drizzleCode: string;
      sqlCode: string;
    }>(`/api/apps/${appId}/queries/${queryId}/execute`, {
      method: 'POST',
      body: JSON.stringify({ params }),
    });
  },
  createRfSite(
    appId: string,
    payload: Omit<RfSite, 'id' | 'appId' | 'updatedAt'>
  ) {
    return apiFetch<{ rfSite: RfSite }>(`/api/apps/${appId}/rf-sites`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateRfSite(
    appId: string,
    siteId: string,
    payload: Partial<Omit<RfSite, 'id' | 'appId' | 'updatedAt'>>
  ) {
    return apiFetch<{ rfSite: RfSite }>(`/api/apps/${appId}/rf-sites/${siteId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  deleteRfSite(appId: string, siteId: string) {
    return apiFetch<{ ok: boolean }>(`/api/apps/${appId}/rf-sites/${siteId}`, {
      method: 'DELETE',
    });
  },
  publishApp(appId: string, notes?: string) {
    return apiFetch<{ app: TkApp; deployment: TkDeployment }>(
      `/api/apps/${appId}/publish`,
      {
        method: 'POST',
        body: JSON.stringify({ notes }),
      }
    );
  },
};
