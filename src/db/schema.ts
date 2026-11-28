import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  jsonb,
} from 'drizzle-orm/pg-core';
import type {
  WidgetNode,
  ScreenVariable,
  LogicNode,
  LogicEdge,
  ActionParameter,
  EntityAttribute,
  StructureAttribute,
  QueryParameter,
  QueryFilter,
  QuerySort,
  QueryJoin,
} from '../types/tanpakode.ts';

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('developer'),
  avatarInitials: text('avatar_initials').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tkApps = pgTable('tk_apps', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  iconCode: text('icon_code').notNull().default('Tk'),
  primaryColor: text('primary_color').notNull().default('#0052CC'),
  description: text('description').notNull().default(''),
  publishedVersion: integer('published_version').notNull().default(1),
  status: text('status').notNull().default('Published'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tkScreens = pgTable('tk_screens', {
  id: uuid('id').defaultRandom().primaryKey(),
  appId: uuid('app_id')
    .notNull()
    .references(() => tkApps.id, { onDelete: 'cascade' }),
  flowName: text('flow_name').notNull().default('MainFlow'),
  name: text('name').notNull(),
  screenType: text('screen_type').notNull().default('blank'),
  layoutBlock: text('layout_block').notNull().default('LayoutTopMenu'),
  variablesJson: jsonb('variables_json').$type<ScreenVariable[]>().notNull().default([]),
  widgetsJson: jsonb('widgets_json').$type<WidgetNode[]>().notNull().default([]),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tkActions = pgTable('tk_actions', {
  id: uuid('id').defaultRandom().primaryKey(),
  appId: uuid('app_id')
    .notNull()
    .references(() => tkApps.id, { onDelete: 'cascade' }),
  screenId: uuid('screen_id').references(() => tkScreens.id, { onDelete: 'set null' }),
  scope: text('scope').notNull().default('client'),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  isPublic: boolean('is_public').notNull().default(false),
  isFunction: boolean('is_function').notNull().default(false),
  parametersJson: jsonb('parameters_json').$type<ActionParameter[]>().notNull().default([]),
  nodesJson: jsonb('nodes_json').$type<LogicNode[]>().notNull().default([]),
  edgesJson: jsonb('edges_json').$type<LogicEdge[]>().notNull().default([]),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tkEntities = pgTable('tk_entities', {
  id: uuid('id').defaultRandom().primaryKey(),
  appId: uuid('app_id')
    .notNull()
    .references(() => tkApps.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  tableName: text('table_name').notNull(),
  description: text('description').notNull().default(''),
  diagramX: integer('diagram_x').notNull().default(80),
  diagramY: integer('diagram_y').notNull().default(80),
  attributesJson: jsonb('attributes_json').$type<EntityAttribute[]>().notNull().default([]),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tkStructures = pgTable('tk_structures', {
  id: uuid('id').defaultRandom().primaryKey(),
  appId: uuid('app_id')
    .notNull()
    .references(() => tkApps.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  attributesJson: jsonb('attributes_json').$type<StructureAttribute[]>().notNull().default([]),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tkEntityRecords = pgTable('tk_entity_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  entityId: uuid('entity_id')
    .notNull()
    .references(() => tkEntities.id, { onDelete: 'cascade' }),
  dataJson: jsonb('data_json').$type<Record<string, unknown>>().notNull().default({}),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tkQueries = pgTable('tk_queries', {
  id: uuid('id').defaultRandom().primaryKey(),
  appId: uuid('app_id')
    .notNull()
    .references(() => tkApps.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  sourceEntityId: uuid('source_entity_id')
    .notNull()
    .references(() => tkEntities.id, { onDelete: 'cascade' }),
  parametersJson: jsonb('parameters_json').$type<QueryParameter[]>().notNull().default([]),
  joinsJson: jsonb('joins_json').$type<QueryJoin[]>().notNull().default([]),
  filtersJson: jsonb('filters_json').$type<QueryFilter[]>().notNull().default([]),
  sortsJson: jsonb('sorts_json').$type<QuerySort[]>().notNull().default([]),
  maxRecords: integer('max_records').notNull().default(50),
  maxRecordsParam: text('max_records_param'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tkRfSites = pgTable('tk_rf_sites', {
  id: uuid('id').defaultRandom().primaryKey(),
  appId: uuid('app_id')
    .notNull()
    .references(() => tkApps.id, { onDelete: 'cascade' }),
  siteCode: text('site_code').notNull(),
  siteName: text('site_name').notNull(),
  region: text('region').notNull(),
  technology: text('technology').notNull().default('4G LTE'),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  frequencyMhz: doublePrecision('frequency_mhz').notNull().default(1800),
  txPowerDbm: doublePrecision('tx_power_dbm').notNull().default(43),
  antennaGainDbi: doublePrecision('antenna_gain_dbi').notNull().default(17.5),
  cableLossDb: doublePrecision('cable_loss_db').notNull().default(2.0),
  antennaHeightM: doublePrecision('antenna_height_m').notNull().default(35),
  azimuthDeg: doublePrecision('azimuth_deg').notNull().default(0),
  beamwidthDeg: doublePrecision('beamwidth_deg').notNull().default(120),
  clutterType: text('clutter_type').notNull().default('Urban'),
  status: text('status').notNull().default('Active'),
  trafficLoadPct: doublePrecision('traffic_load_pct').notNull().default(62),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tkDeployments = pgTable('tk_deployments', {
  id: uuid('id').defaultRandom().primaryKey(),
  appId: uuid('app_id')
    .notNull()
    .references(() => tkApps.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  publishedBy: uuid('published_by').references(() => users.id, { onDelete: 'set null' }),
  publishedByName: text('published_by_name').notNull(),
  notes: text('notes').notNull().default(''),
  snapshotJson: jsonb('snapshot_json').$type<Record<string, unknown>>().notNull().default({}),
  publishedAt: timestamp('published_at', { withTimezone: true }).defaultNow().notNull(),
});
