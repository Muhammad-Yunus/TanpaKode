import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  tkApps,
  tkScreens,
  tkActions,
  tkEntities,
  tkStructures,
  tkEntityRecords,
  tkQueries,
  tkRfSites,
  tkDeployments,
} from './schema.ts';
import type {
  WidgetNode,
  LogicNode,
  LogicEdge,
  EntityAttribute,
  ActionParameter,
  ScreenVariable,
} from '../types/tanpakode.ts';

export async function provisionStarterAppForUser(
  userId: string,
  userName: string
): Promise<string> {
  const existingApps = await db
    .select({ id: tkApps.id })
    .from(tkApps)
    .where(eq(tkApps.ownerId, userId))
    .limit(1);

  if (existingApps.length > 0) {
    return existingApps[0].id;
  }

  const appId = crypto.randomUUID();
  await db.insert(tkApps).values({
    id: appId,
    ownerId: userId,
    name: 'RF Network Studio',
    slug: 'rf-network-studio',
    iconCode: 'Rf',
    primaryColor: '#0052CC',
    description:
      'Operational RF site management, coverage simulation (COST-231 Hata / FSPL), and field ticketing application built in TanpaKode.',
    publishedVersion: 1,
    status: 'Published',
  });

  // 1. Entities (Data Model)
  const rfSiteEntityId = crypto.randomUUID();
  const ticketEntityId = crypto.randomUUID();
  const measurementEntityId = crypto.randomUUID();
  const regionEntityId = crypto.randomUUID();

  const rfSiteAttrs: EntityAttribute[] = [
    { id: 'attr-id', name: 'Id', dataType: 'Identifier', isPrimaryKey: true, isMandatory: true },
    { id: 'attr-code', name: 'SiteCode', dataType: 'Text', isMandatory: true, length: 32 },
    { id: 'attr-name', name: 'SiteName', dataType: 'Text', isMandatory: true, length: 120 },
    { id: 'attr-reg', name: 'Region', dataType: 'Text', isMandatory: true, length: 60 },
    { id: 'attr-tech', name: 'Technology', dataType: 'Text', isMandatory: true, length: 24 },
    { id: 'attr-freq', name: 'FrequencyMhz', dataType: 'Decimal', isMandatory: true, defaultValue: '1800' },
    { id: 'attr-tx', name: 'TxPowerDbm', dataType: 'Decimal', isMandatory: true, defaultValue: '43' },
    { id: 'attr-gain', name: 'AntennaGainDbi', dataType: 'Decimal', isMandatory: true, defaultValue: '17.5' },
    { id: 'attr-height', name: 'AntennaHeightM', dataType: 'Decimal', isMandatory: true, defaultValue: '35' },
    { id: 'attr-az', name: 'AzimuthDeg', dataType: 'Decimal', isMandatory: true, defaultValue: '0' },
    { id: 'attr-bw', name: 'BeamwidthDeg', dataType: 'Decimal', isMandatory: true, defaultValue: '120' },
    { id: 'attr-clutter', name: 'ClutterType', dataType: 'Text', isMandatory: true, defaultValue: 'Urban' },
    { id: 'attr-status', name: 'Status', dataType: 'Text', isMandatory: true, defaultValue: 'Active' },
  ];

  const ticketAttrs: EntityAttribute[] = [
    { id: 't-id', name: 'Id', dataType: 'Identifier', isPrimaryKey: true, isMandatory: true },
    { id: 't-code', name: 'TicketNumber', dataType: 'Text', isMandatory: true, length: 24 },
    { id: 't-site', name: 'SiteCode', dataType: 'Text', isMandatory: true, refEntityName: 'RfSite' },
    { id: 't-title', name: 'IssueTitle', dataType: 'Text', isMandatory: true, length: 160 },
    { id: 't-prio', name: 'Severity', dataType: 'Text', isMandatory: true, defaultValue: 'High' },
    { id: 't-stat', name: 'Status', dataType: 'Text', isMandatory: true, defaultValue: 'Open' },
    { id: 't-eng', name: 'AssignedEngineer', dataType: 'Text', isMandatory: false, length: 80 },
  ];

  const measurementAttrs: EntityAttribute[] = [
    { id: 'm-id', name: 'Id', dataType: 'Identifier', isPrimaryKey: true, isMandatory: true },
    { id: 'm-site', name: 'SiteCode', dataType: 'Text', isMandatory: true, refEntityName: 'RfSite' },
    { id: 'm-rsrp', name: 'MeasuredRsrpDbm', dataType: 'Decimal', isMandatory: true },
    { id: 'm-sinr', name: 'SinrDb', dataType: 'Decimal', isMandatory: true },
    { id: 'm-tput', name: 'ThroughputMbps', dataType: 'Decimal', isMandatory: true },
    { id: 'm-date', name: 'SampledAt', dataType: 'DateTime', isMandatory: true },
  ];

  const regionAttrs: EntityAttribute[] = [
    { id: 'r-id', name: 'Id', dataType: 'Identifier', isPrimaryKey: true, isMandatory: true },
    { id: 'r-name', name: 'RegionName', dataType: 'Text', isMandatory: true, length: 60 },
    { id: 'r-target', name: 'CoverageTargetPct', dataType: 'Decimal', isMandatory: true, defaultValue: '98.5' },
  ];

  await db.insert(tkEntities).values([
    {
      id: rfSiteEntityId,
      appId,
      name: 'RfSite',
      tableName: 'tk_rf_sites',
      description: 'Core RF base station inventory and antenna link-budget parameters.',
      diagramX: 60,
      diagramY: 60,
      attributesJson: rfSiteAttrs,
    },
    {
      id: ticketEntityId,
      appId,
      name: 'MaintenanceTicket',
      tableName: 'maintenance_tickets',
      description: 'Field engineering incidents and VSWR / power calibration tickets.',
      diagramX: 380,
      diagramY: 60,
      attributesJson: ticketAttrs,
    },
    {
      id: measurementEntityId,
      appId,
      name: 'CoverageMeasurement',
      tableName: 'coverage_measurements',
      description: 'Drive-test RSRP, SINR, and downlink throughput verification logs.',
      diagramX: 380,
      diagramY: 280,
      attributesJson: measurementAttrs,
    },
    {
      id: regionEntityId,
      appId,
      name: 'NetworkRegion',
      tableName: 'network_regions',
      description: 'Regional SLA coverage thresholds for Jabodetabek clusters.',
      diagramX: 60,
      diagramY: 320,
      attributesJson: regionAttrs,
    },
  ]);

  // 1b. Structures (DTO / Composite Data Abstractions)
  const linkBudgetStructId = crypto.randomUUID();
  const siteFilterStructId = crypto.randomUUID();
  const clusterSummaryStructId = crypto.randomUUID();

  await db.insert(tkStructures).values([
    {
      id: linkBudgetStructId,
      appId,
      name: 'LinkBudgetResult',
      description: 'Calculated RF path loss, EIRP, and Fresnel clearance DTO.',
      attributesJson: [
        { id: 'st-lb-1', name: 'EirpDbm', dataType: 'Decimal', typeSpec: { kind: 'primitive', primitive: 'Decimal' }, isMandatory: true, defaultValue: '0' },
        { id: 'st-lb-2', name: 'PathLossDb', dataType: 'Decimal', typeSpec: { kind: 'primitive', primitive: 'Decimal' }, isMandatory: true, defaultValue: '0' },
        { id: 'st-lb-3', name: 'EstimatedRsrpDbm', dataType: 'Decimal', typeSpec: { kind: 'primitive', primitive: 'Decimal' }, isMandatory: true, defaultValue: '-85' },
        { id: 'st-lb-4', name: 'QualityTier', dataType: 'Text', typeSpec: { kind: 'primitive', primitive: 'Text' }, defaultValue: 'Good' },
        { id: 'st-lb-5', name: 'SourceSite', dataType: 'Record', typeSpec: { kind: 'record', targetKind: 'entity', targetId: rfSiteEntityId, targetName: 'RfSite' } },
      ],
    },
    {
      id: siteFilterStructId,
      appId,
      name: 'SiteQueryFilter',
      description: 'External search & pagination input structure for RF queries.',
      attributesJson: [
        { id: 'st-sf-1', name: 'Technology', dataType: 'Text', typeSpec: { kind: 'primitive', primitive: 'Text' }, defaultValue: '' },
        { id: 'st-sf-2', name: 'MinTrafficLoadPct', dataType: 'Decimal', typeSpec: { kind: 'primitive', primitive: 'Decimal' }, defaultValue: '0' },
        { id: 'st-sf-3', name: 'MaxLimit', dataType: 'Integer', typeSpec: { kind: 'primitive', primitive: 'Integer' }, defaultValue: '25' },
      ],
    },
    {
      id: clusterSummaryStructId,
      appId,
      name: 'ClusterCoverageBatch',
      description: 'Batch output structure containing a list of RfSite records and summary metrics.',
      attributesJson: [
        { id: 'st-cs-1', name: 'ActiveCount', dataType: 'Integer', typeSpec: { kind: 'primitive', primitive: 'Integer' }, defaultValue: '0' },
        { id: 'st-cs-2', name: 'AvgEirpDbm', dataType: 'Decimal', typeSpec: { kind: 'primitive', primitive: 'Decimal' }, defaultValue: '0' },
        { id: 'st-cs-3', name: 'Sites', dataType: 'RecordList', typeSpec: { kind: 'record_list', targetKind: 'entity', targetId: rfSiteEntityId, targetName: 'RfSite' } },
        { id: 'st-cs-4', name: 'Warnings', dataType: 'List', typeSpec: { kind: 'list', primitive: 'Text' } },
      ],
    },
  ]);

  // Seed Entity Records for MaintenanceTicket, CoverageMeasurement, NetworkRegion
  await db.insert(tkEntityRecords).values([
    {
      entityId: ticketEntityId,
      createdBy: userId,
      dataJson: {
        TicketNumber: 'INC-2401',
        SiteCode: 'JKT-CTR-001',
        IssueTitle: 'Sector B Azimuth Tilt Drift Calibration',
        Severity: 'Medium',
        Status: 'In Progress',
        AssignedEngineer: 'Budi Santoso',
      },
    },
    {
      entityId: ticketEntityId,
      createdBy: userId,
      dataJson: {
        TicketNumber: 'INC-2402',
        SiteCode: 'JKT-WST-004',
        IssueTitle: 'RRU Optical Link High Attenuation Alarm (-18 dBm)',
        Severity: 'High',
        Status: 'Open',
        AssignedEngineer: 'Siti Rahmawati',
      },
    },
    {
      entityId: ticketEntityId,
      createdBy: userId,
      dataJson: {
        TicketNumber: 'INC-2403',
        SiteCode: 'BKS-IND-006',
        IssueTitle: '5G NR Massive MIMO Fan Module Replacement',
        Severity: 'Low',
        Status: 'Resolved',
        AssignedEngineer: 'Andi Wijaya',
      },
    },
    {
      entityId: measurementEntityId,
      createdBy: userId,
      dataJson: {
        SiteCode: 'JKT-CTR-001',
        MeasuredRsrpDbm: -74.2,
        SinrDb: 18.4,
        ThroughputMbps: 142.6,
        SampledAt: '2026-11-28T08:15:00Z',
      },
    },
    {
      entityId: measurementEntityId,
      createdBy: userId,
      dataJson: {
        SiteCode: 'JKT-STH-002',
        MeasuredRsrpDbm: -78.9,
        SinrDb: 15.1,
        ThroughputMbps: 118.2,
        SampledAt: '2026-11-28T09:00:00Z',
      },
    },
    {
      entityId: measurementEntityId,
      createdBy: userId,
      dataJson: {
        SiteCode: 'TNG-BSD-005',
        MeasuredRsrpDbm: -84.5,
        SinrDb: 12.7,
        ThroughputMbps: 89.4,
        SampledAt: '2026-11-28T09:40:00Z',
      },
    },
    {
      entityId: regionEntityId,
      createdBy: userId,
      dataJson: {
        RegionName: 'Jakarta Pusat',
        CoverageTargetPct: 99.2,
      },
    },
    {
      entityId: regionEntityId,
      createdBy: userId,
      dataJson: {
        RegionName: 'Jakarta Selatan',
        CoverageTargetPct: 98.8,
      },
    },
    {
      entityId: regionEntityId,
      createdBy: userId,
      dataJson: {
        RegionName: 'Tangerang & Bekasi',
        CoverageTargetPct: 97.5,
      },
    },
  ]);

  // Seed Real Jabodetabek RF Sites
  await db.insert(tkRfSites).values([
    {
      appId,
      siteCode: 'JKT-CTR-001',
      siteName: 'Monas Core Tower',
      region: 'Jakarta Pusat',
      technology: '5G NR',
      latitude: -6.1754,
      longitude: 106.8272,
      frequencyMhz: 3500,
      txPowerDbm: 46,
      antennaGainDbi: 18.5,
      cableLossDb: 1.5,
      antennaHeightM: 42,
      azimuthDeg: 135,
      beamwidthDeg: 120,
      clutterType: 'Urban',
      status: 'Active',
      trafficLoadPct: 78,
    },
    {
      appId,
      siteCode: 'JKT-STH-002',
      siteName: 'Sudirman SCBD Macro',
      region: 'Jakarta Selatan',
      technology: '4G LTE',
      latitude: -6.2255,
      longitude: 106.8089,
      frequencyMhz: 1800,
      txPowerDbm: 44.8,
      antennaGainDbi: 17.8,
      cableLossDb: 2.0,
      antennaHeightM: 38,
      azimuthDeg: 45,
      beamwidthDeg: 120,
      clutterType: 'Urban',
      status: 'Active',
      trafficLoadPct: 84,
    },
    {
      appId,
      siteCode: 'JKT-EST-003',
      siteName: 'Cawang Interchange Node',
      region: 'Jakarta Timur',
      technology: '4G LTE',
      latitude: -6.2458,
      longitude: 106.8732,
      frequencyMhz: 2100,
      txPowerDbm: 43,
      antennaGainDbi: 17.2,
      cableLossDb: 2.2,
      antennaHeightM: 34,
      azimuthDeg: 290,
      beamwidthDeg: 120,
      clutterType: 'Urban',
      status: 'Active',
      trafficLoadPct: 69,
    },
    {
      appId,
      siteCode: 'JKT-WST-004',
      siteName: 'Grogol Slipi Relay',
      region: 'Jakarta Barat',
      technology: '4G LTE',
      latitude: -6.1674,
      longitude: 106.7905,
      frequencyMhz: 900,
      txPowerDbm: 43,
      antennaGainDbi: 16.5,
      cableLossDb: 1.8,
      antennaHeightM: 36,
      azimuthDeg: 120,
      beamwidthDeg: 140,
      clutterType: 'Urban',
      status: 'Maintenance',
      trafficLoadPct: 41,
    },
    {
      appId,
      siteCode: 'JKT-NTH-005',
      siteName: 'Kelapa Gading Hub',
      region: 'Jakarta Utara',
      technology: '5G NR',
      latitude: -6.1572,
      longitude: 106.9065,
      frequencyMhz: 2600,
      txPowerDbm: 45,
      antennaGainDbi: 18.0,
      cableLossDb: 1.6,
      antennaHeightM: 40,
      azimuthDeg: 225,
      beamwidthDeg: 120,
      clutterType: 'Suburban',
      status: 'Active',
      trafficLoadPct: 71,
    },
    {
      appId,
      siteCode: 'TNG-BSD-006',
      siteName: 'Kembangan West Sector',
      region: 'Jakarta Barat',
      technology: 'LoRaWAN',
      latitude: -6.1912,
      longitude: 106.7425,
      frequencyMhz: 920,
      txPowerDbm: 30,
      antennaGainDbi: 11.0,
      cableLossDb: 1.0,
      antennaHeightM: 32,
      azimuthDeg: 90,
      beamwidthDeg: 360,
      clutterType: 'Suburban',
      status: 'Active',
      trafficLoadPct: 33,
    },
    {
      appId,
      siteCode: 'BKS-IND-007',
      siteName: 'Pondok Kopi East Macro',
      region: 'Bekasi',
      technology: '4G LTE',
      latitude: -6.2248,
      longitude: 106.9428,
      frequencyMhz: 1800,
      txPowerDbm: 44,
      antennaGainDbi: 17.5,
      cableLossDb: 2.0,
      antennaHeightM: 35,
      azimuthDeg: 270,
      beamwidthDeg: 120,
      clutterType: 'Suburban',
      status: 'Active',
      trafficLoadPct: 64,
    },
    {
      appId,
      siteCode: 'DPK-STH-008',
      siteName: 'TB Simatupang South',
      region: 'Jakarta Selatan',
      technology: '4G LTE',
      latitude: -6.2921,
      longitude: 106.8241,
      frequencyMhz: 700,
      txPowerDbm: 43.5,
      antennaGainDbi: 15.8,
      cableLossDb: 1.5,
      antennaHeightM: 44,
      azimuthDeg: 15,
      beamwidthDeg: 120,
      clutterType: 'Suburban',
      status: 'Active',
      trafficLoadPct: 58,
    },
  ]);

  // 2. Queries (Abstracted Drizzle/SQL Queries)
  const qActiveSitesId = crypto.randomUUID();
  const qOpenTicketsId = crypto.randomUUID();
  const qDriveTestsId = crypto.randomUUID();

  await db.insert(tkQueries).values([
    {
      id: qActiveSitesId,
      appId,
      name: 'GetActiveRfSites',
      description: 'Fetches operational RF base stations using external TechFilter, MinLoadPct, and MaxLimit parameters.',
      sourceEntityId: rfSiteEntityId,
      parametersJson: [
        { id: 'qp1', name: 'TechFilter', dataType: 'Text', defaultValue: '', testValue: '', description: 'Optional filter by technology (4G LTE, 5G NR, LoRaWAN)' },
        { id: 'qp2', name: 'MinLoadPct', dataType: 'Decimal', defaultValue: '0', testValue: '0', description: 'Minimum traffic load percentage threshold' },
        { id: 'qp3', name: 'MaxLimit', dataType: 'Integer', defaultValue: '50', testValue: '10', description: 'External maximum rows limit' },
      ],
      joinsJson: [],
      filtersJson: [
        { id: 'f1', field: 'Status', operator: '!=', value: 'Planned', valueMode: 'literal' },
        { id: 'f1b', field: 'Technology', operator: '=', value: '', valueMode: 'parameter', paramName: 'TechFilter', ignoreIfEmpty: true },
        { id: 'f1c', field: 'TrafficLoadPct', operator: '>=', value: '0', valueMode: 'parameter', paramName: 'MinLoadPct', ignoreIfEmpty: true },
      ],
      sortsJson: [{ id: 's1', field: 'TrafficLoadPct', direction: 'DESC' }],
      maxRecords: 50,
      maxRecordsParam: 'MaxLimit',
    },
    {
      id: qOpenTicketsId,
      appId,
      name: 'GetOpenTickets',
      description: 'Retrieves field maintenance incidents with optional external SeverityFilter and MaxRows.',
      sourceEntityId: ticketEntityId,
      parametersJson: [
        { id: 'qp4', name: 'SeverityFilter', dataType: 'Text', defaultValue: '', testValue: '', description: 'Filter by High / Medium / Low' },
        { id: 'qp5', name: 'MaxRows', dataType: 'Integer', defaultValue: '25', testValue: '25' },
      ],
      joinsJson: [],
      filtersJson: [
        { id: 'f2', field: 'Status', operator: '!=', value: 'Resolved', valueMode: 'literal' },
        { id: 'f2b', field: 'Severity', operator: '=', value: '', valueMode: 'parameter', paramName: 'SeverityFilter', ignoreIfEmpty: true },
      ],
      sortsJson: [{ id: 's2', field: 'TicketNumber', direction: 'ASC' }],
      maxRecords: 25,
      maxRecordsParam: 'MaxRows',
    },
    {
      id: qDriveTestsId,
      appId,
      name: 'GetDriveTestMetrics',
      description: 'Aggregated RSRP and SINR verification samples.',
      sourceEntityId: measurementEntityId,
      parametersJson: [
        { id: 'qp6', name: 'SiteCodeSearch', dataType: 'Text', defaultValue: '', testValue: '' },
      ],
      joinsJson: [],
      filtersJson: [
        { id: 'f3', field: 'SiteCode', operator: 'LIKE', value: '', valueMode: 'parameter', paramName: 'SiteCodeSearch', ignoreIfEmpty: true },
      ],
      sortsJson: [{ id: 's3', field: 'SampledAt', direction: 'DESC' }],
      maxRecords: 50,
      maxRecordsParam: null,
    },
  ]);

  // 3. Actions (Client Actions, Server Actions, Processes)
  const actOpenDrawerId = crypto.randomUUID();
  const actValidateSiteId = crypto.randomUUID();
  const actAskEngineId = crypto.randomUUID();
  const actSaveSiteServerId = crypto.randomUUID();
  const actNewGuidId = crypto.randomUUID();
  const actComputeCoverageId = crypto.randomUUID();
  const actCommissionProcessId = crypto.randomUUID();

  const screenDashId = crypto.randomUUID();
  const screenListId = crypto.randomUUID();
  const screenDetailId = crypto.randomUUID();
  const screenMapId = crypto.randomUUID();
  const screenBlankId = crypto.randomUUID();
  const screenSignUpId = crypto.randomUUID();

  // Client Action 1: Matches screenshot image_ecf03090.png (Start -> Assign IsOpened=True -> End)
  const openDrawerNodes: LogicNode[] = [
    { id: 'n1', type: 'start', label: 'Start', x: 300, y: 60, config: {} },
    {
      id: 'n2',
      type: 'assign',
      label: 'IsOpened',
      x: 300,
      y: 200,
      config: { assignments: [{ variable: 'IsOpened', value: 'True' }] },
    },
    { id: 'n3', type: 'end', label: 'End', x: 300, y: 340, config: {} },
  ];
  const openDrawerEdges: LogicEdge[] = [
    { id: 'e1', sourceId: 'n1', targetId: 'n2' },
    { id: 'e2', sourceId: 'n2', targetId: 'n3' },
  ];

  // Client Action 2: Matches screenshot image_ddfd24e6.png (Start -> If IsValid? -> True: Set IsValid / False: Set IsNotValid -> End)
  const validateNodes: LogicNode[] = [
    { id: 'v1', type: 'start', label: 'Start', x: 160, y: 50, config: {} },
    {
      id: 'v2',
      type: 'if',
      label: 'IsValid?',
      x: 160,
      y: 170,
      config: { condition: 'TxPowerDbm >= 20 && FrequencyMhz >= 150' },
    },
    {
      id: 'v3',
      type: 'assign',
      label: 'Set IsValid',
      x: 160,
      y: 310,
      config: { assignments: [{ variable: 'IsValid', value: 'True' }] },
    },
    {
      id: 'v4',
      type: 'assign',
      label: 'Set IsNotValid',
      x: 350,
      y: 260,
      config: { assignments: [{ variable: 'IsValid', value: 'False' }] },
    },
    { id: 'v5', type: 'end', label: 'End', x: 160, y: 440, config: {} },
  ];
  const validateEdges: LogicEdge[] = [
    { id: 've1', sourceId: 'v1', targetId: 'v2' },
    { id: 've2', sourceId: 'v2', targetId: 'v3', label: 'True' },
    { id: 've3', sourceId: 'v2', targetId: 'v4', label: 'False' },
    { id: 've4', sourceId: 'v3', targetId: 'v5' },
    { id: 've5', sourceId: 'v4', targetId: 'v5' },
  ];

  // Client Action 3: Matches screenshot image_9fb1f539.png (Start -> If SessionId=""? -> True: NewGuid -> Assign SessionId -> ServerAction)
  const askEngineNodes: LogicNode[] = [
    { id: 'k1', type: 'start', label: 'Start', x: 180, y: 50, config: {} },
    {
      id: 'k2',
      type: 'if',
      label: 'SessionId = ""?',
      x: 180,
      y: 170,
      config: { condition: 'SessionId = ""' },
    },
    {
      id: 'k3',
      type: 'run_server_action',
      label: 'NewGuid',
      x: 380,
      y: 170,
      config: { targetActionId: actNewGuidId, targetActionName: 'NewGuid' },
    },
    {
      id: 'k4',
      type: 'assign',
      label: 'SessionId',
      x: 290,
      y: 290,
      config: { assignments: [{ variable: 'SessionId', value: 'NewGuid.Guid' }] },
    },
    {
      id: 'k5',
      type: 'run_server_action',
      label: 'ComputeClusterCoverage',
      x: 180,
      y: 410,
      config: {
        targetActionId: actComputeCoverageId,
        targetActionName: 'ComputeClusterCoverage',
      },
    },
    { id: 'k6', type: 'end', label: 'End', x: 180, y: 530, config: {} },
  ];
  const askEngineEdges: LogicEdge[] = [
    { id: 'ke1', sourceId: 'k1', targetId: 'k2' },
    { id: 'ke2', sourceId: 'k2', targetId: 'k3', label: 'True' },
    { id: 'ke3', sourceId: 'k2', targetId: 'k5', label: 'False' },
    { id: 'ke4', sourceId: 'k3', targetId: 'k4' },
    { id: 'ke5', sourceId: 'k4', targetId: 'k5' },
    { id: 'ke6', sourceId: 'k5', targetId: 'k6' },
  ];

  const validateParams: ActionParameter[] = [
    {
      id: 'p1',
      name: 'RfSite',
      direction: 'input',
      dataType: 'Record',
      typeSpec: { kind: 'record', targetKind: 'entity', targetId: rfSiteEntityId, targetName: 'RfSite' },
      isMandatory: true,
    },
    {
      id: 'p2',
      name: 'IsValid',
      direction: 'output',
      dataType: 'Boolean',
      typeSpec: { kind: 'primitive', primitive: 'Boolean' },
      defaultValue: 'False',
    },
  ];

  // 4. Screens (Visual Dashboard, List Table, Detail Form, RF Coverage Map, SignUp, BlankSandbox)
  const dashVars: ScreenVariable[] = [
    { id: 'dv1', name: 'SessionId', dataType: 'Text', defaultValue: '' },
    { id: 'dv2', name: 'SelectedRegion', dataType: 'Text', defaultValue: 'All' },
  ];

  const dashWidgets: WidgetNode[] = [
    {
      id: 'dw-bc',
      type: 'text',
      name: 'BreadcrumbText',
      slot: 'breadcrumbs',
      props: { text: 'RF Network Studio / Operations Dashboard' },
      styles: { textColor: '#6B7280' },
    },
    {
      id: 'dw-title',
      type: 'text',
      name: 'PageTitle',
      slot: 'title',
      props: { text: 'RF Network Operations Dashboard', variant: 'h1' },
      styles: { textColor: '#111827' },
    },
    {
      id: 'dw-act1',
      type: 'button',
      name: 'RecalculateBtn',
      slot: 'actions',
      props: { label: 'Recalculate Coverage', variant: 'primary' },
      styles: { styleClasses: 'btn btn-primary' },
      onClickActionId: actAskEngineId,
    },
    {
      id: 'dw-kpi-grid',
      type: 'container',
      name: 'KpiRowContainer',
      slot: 'main',
      props: { layout: 'grid-4' },
      styles: { columns: 4 },
      children: [
        {
          id: 'dw-kpi-1',
          type: 'kpi_card',
          name: 'ActiveSitesKpi',
          slot: 'main',
          props: { title: 'Active RF Sites', metric: 'sites_active', unit: 'towers', subtitle: 'Jabodetabek cluster' },
          styles: {},
          binding: { queryId: qActiveSitesId },
        },
        {
          id: 'dw-kpi-2',
          type: 'kpi_card',
          name: 'MeanEirpKpi',
          slot: 'main',
          props: { title: 'Mean Effective EIRP', metric: 'avg_eirp', unit: 'dBm', subtitle: 'Tx + Gain - Loss' },
          styles: {},
          binding: { queryId: qActiveSitesId },
        },
        {
          id: 'dw-kpi-3',
          type: 'kpi_card',
          name: 'TrafficLoadKpi',
          slot: 'main',
          props: { title: 'Cluster Traffic Load', metric: 'avg_load', unit: '%', subtitle: 'PRB utilization' },
          styles: {},
          binding: { queryId: qActiveSitesId },
        },
        {
          id: 'dw-kpi-4',
          type: 'kpi_card',
          name: 'OpenTicketsKpi',
          slot: 'main',
          props: { title: 'Open Field Incidents', metric: 'open_tickets', unit: 'tickets', subtitle: 'Requires dispatch' },
          styles: {},
          binding: { queryId: qOpenTicketsId },
        },
      ],
    },
    {
      id: 'dw-chart-1',
      type: 'chart',
      name: 'TrafficBySiteChart',
      slot: 'main',
      props: { title: 'Traffic Load & EIRP by Base Station', chartType: 'bar' },
      styles: {},
      binding: { queryId: qActiveSitesId },
    },
    {
      id: 'dw-map-mini',
      type: 'rf_map',
      name: 'ClusterCoverageMap',
      slot: 'main',
      props: {
        title: 'Live RF Signal Propagation Preview (COST-231 Hata)',
        propagationModel: 'COST231_HATA',
        showHeatmap: true,
        showSectors: true,
        heightPx: 340,
      },
      styles: {},
    },
  ];

  const listWidgets: WidgetNode[] = [
    {
      id: 'lw-bc',
      type: 'text',
      name: 'ListBreadcrumb',
      slot: 'breadcrumbs',
      props: { text: 'RF Network Studio / Site Inventory' },
      styles: { textColor: '#6B7280' },
    },
    {
      id: 'lw-title',
      type: 'text',
      name: 'ListTitle',
      slot: 'title',
      props: { text: 'RF Base Station Inventory', variant: 'h1' },
      styles: {},
    },
    {
      id: 'lw-add-btn',
      type: 'button',
      name: 'NewSiteBtn',
      slot: 'actions',
      props: { label: 'Register RF Site', variant: 'primary', navigateToScreen: 'SiteDetail' },
      styles: { styleClasses: 'btn btn-primary' },
    },
    {
      id: 'lw-table',
      type: 'table',
      name: 'RfSitesDataTable',
      slot: 'main',
      props: {
        title: 'Registered Base Stations',
        searchable: true,
        filterByTech: true,
        targetDetailScreen: 'SiteDetail',
      },
      styles: {},
      binding: { entityId: rfSiteEntityId, queryId: qActiveSitesId, sourceExpression: 'FetchRfSites.SiteList' },
    },
  ];

  const detailWidgets: WidgetNode[] = [
    {
      id: 'fw-bc',
      type: 'text',
      name: 'DetailBreadcrumb',
      slot: 'breadcrumbs',
      props: { text: 'RF Network Studio / Site Inventory / Site Detail' },
      styles: { textColor: '#6B7280' },
    },
    {
      id: 'fw-title',
      type: 'text',
      name: 'DetailTitle',
      slot: 'title',
      props: { text: 'RF Tower & Antenna Configuration', variant: 'h1' },
      styles: {},
    },
    {
      id: 'fw-back',
      type: 'button',
      name: 'BackToListBtn',
      slot: 'actions',
      props: { label: 'Back to Site List', variant: 'secondary', navigateToScreen: 'SiteList' },
      styles: { styleClasses: 'btn btn-secondary' },
    },
    {
      id: 'fw-form',
      type: 'form',
      name: 'RfSiteDetailForm',
      slot: 'main',
      props: {
        title: 'Base Station Link Budget Parameters',
        submitLabel: 'Save Site to PostgreSQL',
      },
      styles: {},
      binding: { entityId: rfSiteEntityId },
      onClickActionId: actValidateSiteId,
    },
  ];

  const mapWidgets: WidgetNode[] = [
    {
      id: 'mw-bc',
      type: 'text',
      name: 'MapBreadcrumb',
      slot: 'breadcrumbs',
      props: { text: 'TanpaKodeMaps / RF Propagation Analyzer' },
      styles: { textColor: '#6B7280' },
    },
    {
      id: 'mw-title',
      type: 'text',
      name: 'MapTitle',
      slot: 'title',
      props: { text: 'RF Coverage & Link Budget Analyzer', variant: 'h1' },
      styles: {},
    },
    {
      id: 'mw-btn',
      type: 'button',
      name: 'InspectPanelBtn',
      slot: 'actions',
      props: { label: 'Open Link Inspector', variant: 'primary' },
      styles: { styleClasses: 'btn btn-primary' },
      onClickActionId: actOpenDrawerId,
    },
    {
      id: 'mw-map',
      type: 'rf_map',
      name: 'FullRfCoverageMap',
      slot: 'main',
      props: {
        title: 'Jabodetabek RSRP Coverage Overlay',
        propagationModel: 'COST231_HATA',
        showHeatmap: true,
        showSectors: true,
        heightPx: 540,
      },
      styles: {},
    },
  ];

  const signUpWidgets: WidgetNode[] = [
    {
      id: 'su-form',
      type: 'form',
      name: 'SignUpCardForm',
      slot: 'main',
      props: {
        title: 'Application Title',
        mode: 'auth-card',
        submitLabel: 'Sign up',
        cancelLabel: 'Cancel',
      },
      styles: { backgroundColor: '#0052CC' },
    },
  ];

  await db.insert(tkScreens).values([
    {
      id: screenDashId,
      appId,
      flowName: 'MainFlow',
      name: 'Dashboard',
      screenType: 'dashboard',
      layoutBlock: 'LayoutTopMenu',
      variablesJson: dashVars,
      widgetsJson: dashWidgets,
    },
    {
      id: screenListId,
      appId,
      flowName: 'MainFlow',
      name: 'SiteList',
      screenType: 'list',
      layoutBlock: 'LayoutTopMenu',
      variablesJson: [
        { id: 'lv1', name: 'SearchKeyword', dataType: 'Text', defaultValue: '' },
      ],
      widgetsJson: listWidgets,
    },
    {
      id: screenDetailId,
      appId,
      flowName: 'MainFlow',
      name: 'SiteDetail',
      screenType: 'detail',
      layoutBlock: 'LayoutTopMenu',
      variablesJson: [
        { id: 'fv1', name: 'SelectedSiteId', dataType: 'Text', defaultValue: '', isInput: true },
        { id: 'fv2', name: 'IsValid', dataType: 'Boolean', defaultValue: 'True' },
      ],
      widgetsJson: detailWidgets,
    },
    {
      id: screenMapId,
      appId,
      flowName: 'TanpaKodeMaps',
      name: 'CoverageMap',
      screenType: 'map',
      layoutBlock: 'LayoutTopMenu',
      variablesJson: [
        { id: 'mv1', name: 'IsOpened', dataType: 'Boolean', defaultValue: 'False' },
      ],
      widgetsJson: mapWidgets,
    },
    {
      id: screenBlankId,
      appId,
      flowName: 'MainFlow',
      name: 'Home',
      screenType: 'blank',
      layoutBlock: 'LayoutTopMenu',
      variablesJson: [],
      widgetsJson: [],
    },
    {
      id: screenSignUpId,
      appId,
      flowName: 'Common',
      name: 'SignUp',
      screenType: 'auth',
      layoutBlock: 'Blank',
      variablesJson: [
        { id: 'suv1', name: 'UserEmail', dataType: 'Text', defaultValue: '' },
        { id: 'suv2', name: 'IsExecuting', dataType: 'Boolean', defaultValue: 'False' },
        { id: 'suv3', name: 'Name', dataType: 'Text', defaultValue: '' },
      ],
      widgetsJson: signUpWidgets,
    },
  ]);

  await db.insert(tkActions).values([
    {
      id: actOpenDrawerId,
      appId,
      screenId: screenMapId,
      scope: 'client',
      name: 'OpenOnClick',
      description: 'Opens the RF site parameter drawer when a tower pin is selected.',
      isPublic: false,
      isFunction: false,
      parametersJson: [],
      nodesJson: openDrawerNodes,
      edgesJson: openDrawerEdges,
    },
    {
      id: actValidateSiteId,
      appId,
      screenId: screenDetailId,
      scope: 'client',
      name: 'ValidateRfSite',
      description: 'Validates RF power and frequency bounds before saving to PostgreSQL.',
      isPublic: false,
      isFunction: false,
      parametersJson: validateParams,
      nodesJson: validateNodes,
      edgesJson: validateEdges,
    },
    {
      id: actAskEngineId,
      appId,
      screenId: screenDashId,
      scope: 'client',
      name: 'OnClickRecalculateCluster',
      description: 'Initializes session ID if empty and triggers server coverage computation.',
      isPublic: false,
      isFunction: false,
      parametersJson: [
        { id: 'ap1', name: 'SessionId', direction: 'local', dataType: 'Text', defaultValue: '' },
      ],
      nodesJson: askEngineNodes,
      edgesJson: askEngineEdges,
    },
    {
      id: actNewGuidId,
      appId,
      screenId: null,
      scope: 'server',
      name: 'NewGuid',
      description: 'Generates a cryptographic UUID v4 on the server.',
      isPublic: true,
      isFunction: true,
      parametersJson: [
        { id: 'ng1', name: 'Guid', direction: 'output', dataType: 'Text' },
      ],
      nodesJson: [
        { id: 's1', type: 'start', label: 'Start', x: 260, y: 60, config: {} },
        {
          id: 's2',
          type: 'assign',
          label: 'Generate UUID',
          x: 260,
          y: 200,
          config: { assignments: [{ variable: 'Guid', value: 'crypto.randomUUID()' }] },
        },
        { id: 's3', type: 'end', label: 'End', x: 260, y: 340, config: {} },
      ],
      edgesJson: [
        { id: 'se1', sourceId: 's1', targetId: 's2' },
        { id: 'se2', sourceId: 's2', targetId: 's3' },
      ],
    },
    {
      id: actSaveSiteServerId,
      appId,
      screenId: null,
      scope: 'server',
      name: 'CreateOrUpdateRfSite',
      description: 'Persists RF site configuration into PostgreSQL via Drizzle ORM.',
      isPublic: true,
      isFunction: false,
      parametersJson: [
        { id: 'ss1', name: 'SiteInput', direction: 'input', dataType: 'Record' },
        { id: 'ss2', name: 'SavedId', direction: 'output', dataType: 'Text' },
      ],
      nodesJson: [
        { id: 'sv1', type: 'start', label: 'Start', x: 260, y: 60, config: {} },
        {
          id: 'sv2',
          type: 'if',
          label: 'Valid EIRP?',
          x: 260,
          y: 180,
          config: { condition: 'TxPowerDbm >= 20' },
        },
        {
          id: 'sv3',
          type: 'aggregate',
          label: 'Upsert RfSite',
          x: 260,
          y: 310,
          config: { targetQueryId: qActiveSitesId },
        },
        {
          id: 'sv4',
          type: 'raise',
          label: 'ValidationException',
          x: 440,
          y: 240,
          config: { exceptionName: 'InvalidRfParameterException' },
        },
        { id: 'sv5', type: 'end', label: 'End', x: 260, y: 440, config: {} },
      ],
      edgesJson: [
        { id: 'sve1', sourceId: 'sv1', targetId: 'sv2' },
        { id: 'sve2', sourceId: 'sv2', targetId: 'sv3', label: 'True' },
        { id: 'sve3', sourceId: 'sv2', targetId: 'sv4', label: 'False' },
        { id: 'sve4', sourceId: 'sv3', targetId: 'sv5' },
      ],
    },
    {
      id: actComputeCoverageId,
      appId,
      screenId: null,
      scope: 'server',
      name: 'ComputeClusterCoverage',
      description: 'Computes cluster-wide COST-231 Hata path loss and average EIRP KPI.',
      isPublic: true,
      isFunction: false,
      parametersJson: [
        {
          id: 'cc0',
          name: 'RegionFilter',
          direction: 'input',
          dataType: 'Text',
          typeSpec: { kind: 'primitive', primitive: 'Text' },
          defaultValue: '',
        },
        {
          id: 'cc1',
          name: 'ActiveCount',
          direction: 'output',
          dataType: 'Integer',
          typeSpec: { kind: 'primitive', primitive: 'Integer' },
        },
        {
          id: 'cc2',
          name: 'AvgEirpDbm',
          direction: 'output',
          dataType: 'Decimal',
          typeSpec: { kind: 'primitive', primitive: 'Decimal' },
        },
        {
          id: 'cc3',
          name: 'CoverageResult',
          direction: 'output',
          dataType: 'Structure',
          typeSpec: { kind: 'structure', targetKind: 'structure', targetId: clusterSummaryStructId, targetName: 'ClusterCoverageBatch' },
        },
      ],
      nodesJson: [
        { id: 'c1', type: 'start', label: 'Start', x: 260, y: 60, config: {} },
        {
          id: 'c2',
          type: 'aggregate',
          label: 'GetActiveRfSites',
          x: 260,
          y: 190,
          config: { targetQueryId: qActiveSitesId },
        },
        {
          id: 'c3',
          type: 'assign',
          label: 'Compute Summary',
          x: 260,
          y: 320,
          config: { assignments: [{ variable: 'AvgEirpDbm', value: 'mean(TxPowerDbm + Gain - Loss)' }] },
        },
        { id: 'c4', type: 'end', label: 'End', x: 260, y: 440, config: {} },
      ],
      edgesJson: [
        { id: 'ce1', sourceId: 'c1', targetId: 'c2' },
        { id: 'ce2', sourceId: 'c2', targetId: 'c3' },
        { id: 'ce3', sourceId: 'c3', targetId: 'c4' },
      ],
    },
    {
      id: actCommissionProcessId,
      appId,
      screenId: null,
      scope: 'process',
      name: 'SiteCommissioningFlow',
      description: 'End-to-end tower onboarding process from RF planning to on-air activation.',
      isPublic: false,
      isFunction: false,
      parametersJson: [],
      nodesJson: [
        { id: 'pr1', type: 'start', label: 'Site Requested', x: 260, y: 50, config: {} },
        {
          id: 'pr2',
          type: 'run_client_action',
          label: 'RF Survey Approval',
          x: 260,
          y: 170,
          config: { targetActionId: actValidateSiteId, targetActionName: 'ValidateRfSite' },
        },
        {
          id: 'pr3',
          type: 'run_server_action',
          label: 'Provision Antenna',
          x: 260,
          y: 300,
          config: { targetActionId: actSaveSiteServerId, targetActionName: 'CreateOrUpdateRfSite' },
        },
        {
          id: 'pr4',
          type: 'message',
          label: 'Notify NOC Team',
          x: 260,
          y: 420,
          config: { messageText: 'RF Site is now Active on air', messageType: 'Success' },
        },
        { id: 'pr5', type: 'end', label: 'On-Air Complete', x: 260, y: 540, config: {} },
      ],
      edgesJson: [
        { id: 'pe1', sourceId: 'pr1', targetId: 'pr2' },
        { id: 'pe2', sourceId: 'pr2', targetId: 'pr3' },
        { id: 'pe3', sourceId: 'pr3', targetId: 'pr4' },
        { id: 'pe4', sourceId: 'pr4', targetId: 'pr5' },
      ],
    },
    {
      id: crypto.randomUUID(),
      appId,
      screenId: screenListId,
      scope: 'fetch_data',
      name: 'FetchRfSites',
      description: 'Screen Data Action hit automatically OnReady to populate RfSitesDataTable and Lists.',
      isPublic: false,
      isFunction: false,
      parametersJson: [
        {
          id: 'fd-out-1',
          name: 'SiteList',
          direction: 'output',
          dataType: 'RecordList',
          typeSpec: { kind: 'record_list', targetKind: 'entity', targetId: rfSiteEntityId, targetName: 'RfSite' },
        },
        {
          id: 'fd-out-2',
          name: 'TotalCount',
          direction: 'output',
          dataType: 'Integer',
          typeSpec: { kind: 'primitive', primitive: 'Integer' },
          defaultValue: '0',
        },
      ],
      nodesJson: [
        { id: 'fd1', type: 'start', label: 'Start', x: 260, y: 60, config: {} },
        {
          id: 'fd2',
          type: 'aggregate',
          label: 'GetActiveRfSites',
          x: 260,
          y: 180,
          config: { targetQueryId: qActiveSitesId, parameterMappings: {} },
        },
        {
          id: 'fd3',
          type: 'assign',
          label: 'Populate Outputs',
          x: 260,
          y: 300,
          config: {
            assignments: [
              { variable: 'SiteList', value: 'GetActiveRfSites.List' },
              { variable: 'TotalCount', value: 'GetActiveRfSites.Count' },
            ],
          },
        },
        { id: 'fd4', type: 'end', label: 'End', x: 260, y: 420, config: {} },
      ],
      edgesJson: [
        { id: 'fde1', sourceId: 'fd1', targetId: 'fd2' },
        { id: 'fde2', sourceId: 'fd2', targetId: 'fd3' },
        { id: 'fde3', sourceId: 'fd3', targetId: 'fd4' },
      ],
    },
  ]);

  await db.insert(tkDeployments).values({
    appId,
    version: 1,
    publishedBy: userId,
    publishedByName: userName,
    notes: 'Initial RF Network Studio workspace provisioned in TanpaKode.',
    snapshotJson: { screensCount: 6, entitiesCount: 4, actionsCount: 7 },
  });

  return appId;
}
