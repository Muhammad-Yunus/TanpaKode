export type UserRole = 'admin' | 'developer' | 'viewer';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarInitials: string;
}

export type PillarTab = 'processes' | 'interface' | 'logic' | 'data';
export type RightSubTab = 'elements' | 'widget_tree';
export type InspectorTab = 'properties' | 'styles';
export type DeviceViewport = 'mobile' | 'tablet' | 'desktop' | 'responsive';
export type BottomPanelTab = 'truechange' | 'debugger';

export type PrimitiveDataType =
  | 'Text'
  | 'Integer'
  | 'LongInteger'
  | 'Decimal'
  | 'Currency'
  | 'Boolean'
  | 'Date'
  | 'DateTime'
  | 'Time'
  | 'Identifier';

export type DataTypeKind =
  | 'primitive'
  | 'structure'
  | 'record'
  | 'list'
  | 'record_list';

export interface DataTypeSpec {
  kind: DataTypeKind;
  primitive?: PrimitiveDataType;
  targetKind?: 'entity' | 'structure';
  targetId?: string;
  targetName?: string;
}

export type WidgetType =
  | 'container'
  | 'if'
  | 'text'
  | 'expression'
  | 'table'
  | 'list'
  | 'list_item'
  | 'form'
  | 'label'
  | 'input'
  | 'textarea'
  | 'switch'
  | 'checkbox'
  | 'radio_group'
  | 'dropdown'
  | 'upload'
  | 'button'
  | 'button_group'
  | 'link'
  | 'popover'
  | 'kpi_card'
  | 'chart'
  | 'rf_map'
  | 'icon';

export type ScreenSlot = 'breadcrumbs' | 'title' | 'actions' | 'main';

export interface WidgetStyles {
  // Layout & Display
  display?: string;
  flexDirection?: string;
  justifyContent?: string;
  alignItems?: string;
  flexWrap?: string;
  gap?: string;
  columns?: number;
  // Dimensions
  width?: string;
  minWidth?: string;
  maxWidth?: string;
  height?: string;
  minHeight?: string;
  // Spacing (Box Model)
  marginTop?: string;
  marginRight?: string;
  marginBottom?: string;
  marginLeft?: string;
  padding?: string;
  paddingTop?: string;
  paddingRight?: string;
  paddingBottom?: string;
  paddingLeft?: string;
  // Position & Visual Behavior
  position?: string;
  overflow?: string;
  zIndex?: string;
  opacity?: string;
  cursor?: string;
  // Typography
  fontSize?: string;
  fontWeight?: string;
  lineHeight?: string;
  letterSpacing?: string;
  textAlign?: string;
  textColor?: string;
  // Background & Fill
  backgroundColor?: string;
  backgroundImage?: string;
  // Border & Radius
  borderWidth?: string;
  borderStyle?: string;
  borderColor?: string;
  borderRadius?: string;
  // Effects & Classes
  boxShadow?: string;
  styleClasses?: string;
  customCss?: string;
}

export interface WidgetNode {
  id: string;
  type: WidgetType;
  name: string;
  slot: ScreenSlot;
  props: Record<string, string | number | boolean | string[]>;
  styles: WidgetStyles;
  binding?: {
    entityId?: string;
    structureId?: string;
    queryId?: string;
    field?: string;
    variableName?: string;
    sourceExpression?: string;
  };
  onClickActionId?: string;
  children?: WidgetNode[];
}

export interface ScreenVariable {
  id: string;
  name: string;
  dataType: string;
  typeSpec?: DataTypeSpec;
  defaultValue: string;
  isInput?: boolean;
  isMandatory?: boolean;
}

export interface TkScreen {
  id: string;
  appId: string;
  flowName: string;
  name: string;
  screenType: 'dashboard' | 'list' | 'detail' | 'map' | 'auth' | 'blank';
  layoutBlock: 'LayoutTopMenu' | 'LayoutSideMenu' | 'Blank';
  variables: ScreenVariable[];
  widgets: WidgetNode[];
  updatedAt: string;
}

export type LogicNodeType =
  | 'start'
  | 'end'
  | 'assign'
  | 'if'
  | 'switch'
  | 'for_each'
  | 'run_client_action'
  | 'run_server_action'
  | 'refresh_data'
  | 'message'
  | 'json_serialize'
  | 'json_deserialize'
  | 'exception_handler'
  | 'raise'
  | 'comment'
  | 'aggregate';

export interface LogicAssignment {
  variable: string;
  value: string;
}

export interface LogicNode {
  id: string;
  type: LogicNodeType;
  label: string;
  x: number;
  y: number;
  config: {
    assignments?: LogicAssignment[];
    condition?: string;
    targetActionId?: string;
    targetActionName?: string;
    targetQueryId?: string;
    parameterMappings?: Record<string, string>;
    messageText?: string;
    messageType?: 'Info' | 'Success' | 'Warning' | 'Error';
    commentText?: string;
    exceptionName?: string;
    listVariable?: string;
    sourceVariable?: string;
    targetVariable?: string;
  };
}

export interface LogicEdge {
  id: string;
  sourceId: string;
  targetId: string;
  label?: string; // 'True', 'False', 'Default', etc.
}

export interface ActionParameter {
  id: string;
  name: string;
  direction: 'input' | 'output' | 'local';
  dataType: string;
  typeSpec?: DataTypeSpec;
  isMandatory?: boolean;
  defaultValue?: string;
  description?: string;
}

export interface TkAction {
  id: string;
  appId: string;
  screenId: string | null;
  scope: 'client' | 'server' | 'process' | 'fetch_data';
  name: string;
  description: string;
  isPublic: boolean;
  isFunction: boolean;
  parameters: ActionParameter[];
  nodes: LogicNode[];
  edges: LogicEdge[];
  updatedAt: string;
}

export interface StructureAttribute {
  id: string;
  name: string;
  dataType: string;
  typeSpec?: DataTypeSpec;
  isMandatory?: boolean;
  defaultValue?: string;
  description?: string;
}

export interface TkStructure {
  id: string;
  appId: string;
  name: string;
  description: string;
  attributes: StructureAttribute[];
  updatedAt: string;
}

export interface EntityAttribute {
  id: string;
  name: string;
  dataType: 'Text' | 'Integer' | 'LongInteger' | 'Decimal' | 'Currency' | 'Boolean' | 'Date' | 'DateTime' | 'Identifier';
  isPrimaryKey?: boolean;
  isMandatory?: boolean;
  length?: number;
  defaultValue?: string;
  refEntityName?: string;
}

export interface TkEntity {
  id: string;
  appId: string;
  name: string;
  tableName: string;
  description: string;
  diagramX: number;
  diagramY: number;
  attributes: EntityAttribute[];
  updatedAt: string;
}

export interface TkEntityRecord {
  id: string;
  entityId: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface QueryParameter {
  id: string;
  name: string;
  dataType: PrimitiveDataType;
  defaultValue: string;
  testValue?: string;
  description?: string;
}

export interface QueryFilter {
  id: string;
  field: string;
  operator: '=' | '!=' | '>' | '<' | '>=' | '<=' | 'LIKE';
  value: string;
  valueMode?: 'literal' | 'parameter';
  paramName?: string;
  ignoreIfEmpty?: boolean;
}

export interface QuerySort {
  id: string;
  field: string;
  direction: 'ASC' | 'DESC';
}

export interface QueryJoin {
  id: string;
  targetEntityId: string;
  targetEntityName: string;
  joinType: 'INNER' | 'LEFT';
  leftField: string;
  rightField: string;
}

export interface TkQuery {
  id: string;
  appId: string;
  name: string;
  description: string;
  sourceEntityId: string;
  parameters: QueryParameter[];
  joins: QueryJoin[];
  filters: QueryFilter[];
  sorts: QuerySort[];
  maxRecords: number;
  maxRecordsParam?: string | null;
  updatedAt: string;
}

export type RfTechnology = '4G LTE' | '5G NR' | 'LoRaWAN';
export type RfClutterType = 'Urban' | 'Suburban' | 'Rural';
export type RfSiteStatus = 'Active' | 'Maintenance' | 'Planned';

export interface RfSite {
  id: string;
  appId: string;
  siteCode: string;
  siteName: string;
  region: string;
  technology: RfTechnology;
  latitude: number;
  longitude: number;
  frequencyMhz: number;
  txPowerDbm: number;
  antennaGainDbi: number;
  cableLossDb: number;
  antennaHeightM: number;
  azimuthDeg: number;
  beamwidthDeg: number;
  clutterType: RfClutterType;
  status: RfSiteStatus;
  trafficLoadPct: number;
  updatedAt: string;
}

export interface TkDeployment {
  id: string;
  appId: string;
  version: number;
  publishedByName: string;
  notes: string;
  publishedAt: string;
}

export interface TkApp {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  iconCode: string;
  primaryColor: string;
  description: string;
  publishedVersion: number;
  status: 'Draft' | 'Published';
  updatedAt: string;
}

export interface WorkspacePayload {
  app: TkApp;
  apps: TkApp[];
  screens: TkScreen[];
  actions: TkAction[];
  entities: TkEntity[];
  structures: TkStructure[];
  recordsByEntity: Record<string, TkEntityRecord[]>;
  queries: TkQuery[];
  rfSites: RfSite[];
  deployments: TkDeployment[];
}

export interface TrueChangeIssue {
  id: string;
  severity: 'Error' | 'Warning' | 'Suggestion';
  message: string;
  location: string;
  targetType: 'screen' | 'action' | 'entity' | 'query';
  targetId: string;
  subNodeId?: string;
}

export interface DebuggerTraceStep {
  id: string;
  timestamp: string;
  nodeId: string;
  nodeLabel: string;
  nodeType: LogicNodeType;
  scope: 'client' | 'server' | 'process' | 'fetch_data';
  outcome: string;
  variablesSnapshot: Record<string, unknown>;
}
