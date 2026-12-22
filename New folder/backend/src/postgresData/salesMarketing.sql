-- WorkSphere Sales & Marketing module
-- Additive migration: safe to run repeatedly.
CREATE TABLE IF NOT EXISTS crm_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  company_name VARCHAR(255),
  first_name VARCHAR(120) NOT NULL,
  last_name VARCHAR(120),
  email VARCHAR(255),
  phone VARCHAR(40),
  job_title VARCHAR(160),
  source VARCHAR(80) NOT NULL DEFAULT 'Other',
  status VARCHAR(40) NOT NULL DEFAULT 'New',
  rating VARCHAR(30) NOT NULL DEFAULT 'Warm',
  estimated_value NUMERIC(14,2) NOT NULL DEFAULT 0,
  assigned_to UUID REFERENCES organization_members(id) ON DELETE SET NULL,
  notes TEXT,
  created_by UUID REFERENCES organization_members(id) ON DELETE SET NULL,
  converted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT crm_lead_status_check CHECK (status IN ('New','Contacted','Qualified','Unqualified','Converted','Lost')),
  CONSTRAINT crm_lead_rating_check CHECK (rating IN ('Cold','Warm','Hot'))
);
CREATE INDEX IF NOT EXISTS idx_crm_leads_org_created ON crm_leads(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_leads_org_status ON crm_leads(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_crm_leads_assignee ON crm_leads(organization_id, assigned_to);
CREATE INDEX IF NOT EXISTS idx_crm_leads_search ON crm_leads USING gin ((coalesce(first_name,'') || ' ' || coalesce(last_name,'') || ' ' || coalesce(company_name,'') || ' ' || coalesce(email,'')) gin_trgm_ops);

CREATE TABLE IF NOT EXISTS crm_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES crm_leads(id) ON DELETE SET NULL,
  company_name VARCHAR(255),
  first_name VARCHAR(120) NOT NULL,
  last_name VARCHAR(120),
  email VARCHAR(255),
  phone VARCHAR(40),
  job_title VARCHAR(160),
  lifecycle_stage VARCHAR(40) NOT NULL DEFAULT 'Prospect',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_org ON crm_contacts(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS crm_deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES crm_leads(id) ON DELETE SET NULL,
  contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  company_name VARCHAR(255),
  value NUMERIC(14,2) NOT NULL DEFAULT 0,
  currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  stage VARCHAR(50) NOT NULL DEFAULT 'Qualification',
  probability SMALLINT NOT NULL DEFAULT 20 CHECK (probability BETWEEN 0 AND 100),
  expected_close_date DATE,
  assigned_to UUID REFERENCES organization_members(id) ON DELETE SET NULL,
  lost_reason TEXT,
  created_by UUID REFERENCES organization_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT crm_deal_stage_check CHECK (stage IN ('Qualification','Needs Analysis','Proposal','Negotiation','Won','Lost'))
);
CREATE INDEX IF NOT EXISTS idx_crm_deals_org_stage ON crm_deals(organization_id, stage);

CREATE TABLE IF NOT EXISTS crm_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES crm_leads(id) ON DELETE CASCADE,
  deal_id UUID REFERENCES crm_deals(id) ON DELETE CASCADE,
  activity_type VARCHAR(30) NOT NULL DEFAULT 'Task',
  title VARCHAR(255) NOT NULL,
  description TEXT,
  due_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  assigned_to UUID REFERENCES organization_members(id) ON DELETE SET NULL,
  created_by UUID REFERENCES organization_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT crm_activity_type_check CHECK (activity_type IN ('Call','Email','Meeting','Task','Note'))
);
CREATE INDEX IF NOT EXISTS idx_crm_activities_org_due ON crm_activities(organization_id, due_at);

CREATE TABLE IF NOT EXISTS crm_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  channel VARCHAR(40) NOT NULL DEFAULT 'Email',
  status VARCHAR(30) NOT NULL DEFAULT 'Draft',
  objective TEXT,
  budget NUMERIC(14,2) NOT NULL DEFAULT 0,
  spend NUMERIC(14,2) NOT NULL DEFAULT 0,
  start_date DATE,
  end_date DATE,
  audience_count INTEGER NOT NULL DEFAULT 0,
  leads_generated INTEGER NOT NULL DEFAULT 0,
  conversions INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES organization_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT crm_campaign_channel_check CHECK (channel IN ('Email','Social','Search Ads','Referral','Event','Other')),
  CONSTRAINT crm_campaign_status_check CHECK (status IN ('Draft','Scheduled','Active','Paused','Completed'))
);
CREATE INDEX IF NOT EXISTS idx_crm_campaigns_org ON crm_campaigns(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS crm_campaign_leads (
  campaign_id UUID NOT NULL REFERENCES crm_campaigns(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (campaign_id, lead_id)
);

CREATE TABLE IF NOT EXISTS crm_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES crm_leads(id) ON DELETE CASCADE,
  deal_id UUID REFERENCES crm_deals(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_by UUID REFERENCES organization_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
