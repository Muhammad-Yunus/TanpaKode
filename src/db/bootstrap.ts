import { pgClient } from './index.ts';

export async function ensureDatabaseSchema(): Promise<void> {
  await pgClient.unsafe(`
    CREATE TABLE IF NOT EXISTS "users" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "name" text NOT NULL,
      "email" text NOT NULL UNIQUE,
      "password_hash" text NOT NULL,
      "role" text DEFAULT 'developer' NOT NULL,
      "avatar_initials" text NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "sessions" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "token_hash" text NOT NULL UNIQUE,
      "expires_at" timestamp with time zone NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tk_apps" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "owner_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "name" text NOT NULL,
      "slug" text NOT NULL,
      "icon_code" text DEFAULT 'Tk' NOT NULL,
      "primary_color" text DEFAULT '#0052CC' NOT NULL,
      "description" text DEFAULT '' NOT NULL,
      "published_version" integer DEFAULT 1 NOT NULL,
      "status" text DEFAULT 'Published' NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tk_screens" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "app_id" uuid NOT NULL REFERENCES "tk_apps"("id") ON DELETE CASCADE,
      "flow_name" text DEFAULT 'MainFlow' NOT NULL,
      "name" text NOT NULL,
      "screen_type" text DEFAULT 'blank' NOT NULL,
      "layout_block" text DEFAULT 'LayoutTopMenu' NOT NULL,
      "variables_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "widgets_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tk_actions" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "app_id" uuid NOT NULL REFERENCES "tk_apps"("id") ON DELETE CASCADE,
      "screen_id" uuid REFERENCES "tk_screens"("id") ON DELETE SET NULL,
      "scope" text DEFAULT 'client' NOT NULL,
      "name" text NOT NULL,
      "description" text DEFAULT '' NOT NULL,
      "is_public" boolean DEFAULT false NOT NULL,
      "is_function" boolean DEFAULT false NOT NULL,
      "parameters_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "nodes_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "edges_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tk_entities" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "app_id" uuid NOT NULL REFERENCES "tk_apps"("id") ON DELETE CASCADE,
      "name" text NOT NULL,
      "table_name" text NOT NULL,
      "description" text DEFAULT '' NOT NULL,
      "diagram_x" integer DEFAULT 80 NOT NULL,
      "diagram_y" integer DEFAULT 80 NOT NULL,
      "attributes_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tk_structures" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "app_id" uuid NOT NULL REFERENCES "tk_apps"("id") ON DELETE CASCADE,
      "name" text NOT NULL,
      "description" text DEFAULT '' NOT NULL,
      "attributes_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tk_entity_records" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "entity_id" uuid NOT NULL REFERENCES "tk_entities"("id") ON DELETE CASCADE,
      "data_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
      "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tk_queries" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "app_id" uuid NOT NULL REFERENCES "tk_apps"("id") ON DELETE CASCADE,
      "name" text NOT NULL,
      "description" text DEFAULT '' NOT NULL,
      "source_entity_id" uuid NOT NULL REFERENCES "tk_entities"("id") ON DELETE CASCADE,
      "parameters_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "joins_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "filters_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "sorts_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "max_records" integer DEFAULT 50 NOT NULL,
      "max_records_param" text,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    ALTER TABLE "tk_queries" ADD COLUMN IF NOT EXISTS "parameters_json" jsonb DEFAULT '[]'::jsonb NOT NULL;
    ALTER TABLE "tk_queries" ADD COLUMN IF NOT EXISTS "max_records_param" text;

    CREATE TABLE IF NOT EXISTS "tk_rf_sites" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "app_id" uuid NOT NULL REFERENCES "tk_apps"("id") ON DELETE CASCADE,
      "site_code" text NOT NULL,
      "site_name" text NOT NULL,
      "region" text NOT NULL,
      "technology" text DEFAULT '4G LTE' NOT NULL,
      "latitude" double precision NOT NULL,
      "longitude" double precision NOT NULL,
      "frequency_mhz" double precision DEFAULT 1800 NOT NULL,
      "tx_power_dbm" double precision DEFAULT 43 NOT NULL,
      "antenna_gain_dbi" double precision DEFAULT 17.5 NOT NULL,
      "cable_loss_db" double precision DEFAULT 2.0 NOT NULL,
      "antenna_height_m" double precision DEFAULT 35 NOT NULL,
      "azimuth_deg" double precision DEFAULT 0 NOT NULL,
      "beamwidth_deg" double precision DEFAULT 120 NOT NULL,
      "clutter_type" text DEFAULT 'Urban' NOT NULL,
      "status" text DEFAULT 'Active' NOT NULL,
      "traffic_load_pct" double precision DEFAULT 62 NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tk_deployments" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "app_id" uuid NOT NULL REFERENCES "tk_apps"("id") ON DELETE CASCADE,
      "version" integer NOT NULL,
      "published_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
      "published_by_name" text NOT NULL,
      "notes" text DEFAULT '' NOT NULL,
      "snapshot_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
      "published_at" timestamp with time zone DEFAULT now() NOT NULL
    );
  `);
}
