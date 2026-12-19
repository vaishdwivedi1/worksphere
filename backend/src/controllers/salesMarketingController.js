import pool from "../config/postgres.js";

const ok = (res, data, message = "Success", status = 200) =>
  res.status(status).json({ success: true, message, data });
const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });
const ctx = (req) => ({ org: req.organizationId, member: req.memberId });
const validId = (id) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(id || ""),
  );
const str = (v, max = 255) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const num = (v, fallback = 0) =>
  Number.isFinite(Number(v)) ? Number(v) : fallback;

async function memberBelongsToOrg(org, memberId) {
  if (!memberId) return false;
  const r = await pool.query(
    "SELECT id FROM organization_members WHERE id=$1 AND organization_id=$2 AND status='active'",
    [memberId, org],
  );
  return r.rowCount > 0;
}

export const getSalesMarketingOverview = async (req, res) => {
  try {
    const { org } = ctx(req);
    if (!org) return fail(res, 403, "Organization context missing");
    const [leads, deals, campaigns, activities, stages, sources] =
      await Promise.all([
        pool.query(
          `SELECT COUNT(*)::int total,
        COUNT(*) FILTER (WHERE status='New')::int new,
        COUNT(*) FILTER (WHERE status='Qualified')::int qualified,
        COUNT(*) FILTER (WHERE status='Converted')::int converted,
        COALESCE(SUM(estimated_value),0)::numeric pipeline_value
        FROM crm_leads WHERE organization_id=$1`,
          [org],
        ),
        pool.query(
          `SELECT COUNT(*)::int total,
        COALESCE(SUM(value) FILTER (WHERE stage NOT IN ('Won','Lost')),0)::numeric open_value,
        COALESCE(SUM(value) FILTER (WHERE stage='Won'),0)::numeric won_value,
        COUNT(*) FILTER (WHERE stage='Won')::int won,
        COUNT(*) FILTER (WHERE stage='Lost')::int lost
        FROM crm_deals WHERE organization_id=$1`,
          [org],
        ),
        pool.query(
          `SELECT COUNT(*)::int total,
        COALESCE(SUM(spend),0)::numeric spend,
        COALESCE(SUM(leads_generated),0)::int leads_generated,
        COALESCE(SUM(conversions),0)::int conversions
        FROM crm_campaigns WHERE organization_id=$1`,
          [org],
        ),
        pool.query(
          `SELECT COUNT(*)::int total,
        COUNT(*) FILTER (WHERE completed_at IS NULL AND due_at < NOW())::int overdue
        FROM crm_activities WHERE organization_id=$1`,
          [org],
        ),
        pool.query(
          `SELECT stage, COUNT(*)::int count, COALESCE(SUM(value),0)::numeric value
        FROM crm_deals WHERE organization_id=$1 GROUP BY stage ORDER BY CASE stage
        WHEN 'Qualification' THEN 1 WHEN 'Needs Analysis' THEN 2 WHEN 'Proposal' THEN 3
        WHEN 'Negotiation' THEN 4 WHEN 'Won' THEN 5 ELSE 6 END`,
          [org],
        ),
        pool.query(
          `SELECT source, COUNT(*)::int count FROM crm_leads
        WHERE organization_id=$1 GROUP BY source ORDER BY count DESC LIMIT 8`,
          [org],
        ),
      ]);
    return ok(res, {
      leads: leads.rows[0],
      deals: deals.rows[0],
      campaigns: campaigns.rows[0],
      activities: activities.rows[0],
      pipeline: stages.rows,
      leadSources: sources.rows,
    });
  } catch (e) {
    console.error("CRM overview:", e);
    return fail(res, 500, "Unable to load sales overview");
  }
};

export const listLeads = async (req, res) => {
  try {
    const { org } = ctx(req);
    if (!org) return fail(res, 403, "Organization context missing");
    const q = str(req.query.q, 160),
      status = str(req.query.status, 40),
      source = str(req.query.source, 80);
    const assigned = str(req.query.assignedTo, 64);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 50, 1),
      100,
    );
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
    const values = [
      org,
      `%${q}%`,
      status || null,
      source || null,
      validId(assigned) ? assigned : null,
      limit,
      offset,
    ];
    const r = await pool.query(
      `SELECT l.*, m.email assigned_email, u.name assigned_name,
      creator.email created_by_email
      FROM crm_leads l
      LEFT JOIN organization_members m ON m.id=l.assigned_to
      LEFT JOIN users u ON u.id=m.user_id
      LEFT JOIN organization_members creator ON creator.id=l.created_by
      WHERE l.organization_id=$1
        AND ($2='%%' OR concat_ws(' ',l.first_name,l.last_name,l.company_name,l.email,l.phone) ILIKE $2)
        AND ($3::text IS NULL OR l.status=$3)
        AND ($4::text IS NULL OR l.source=$4)
        AND ($5::uuid IS NULL OR l.assigned_to=$5)
      ORDER BY l.created_at DESC LIMIT $6 OFFSET $7`,
      values,
    );
    return ok(res, r.rows);
  } catch (e) {
    console.error("CRM list leads:", e);
    return fail(res, 500, "Unable to load leads");
  }
};

export const createLead = async (req, res) => {
  try {
    const { org, member } = ctx(req),
      b = req.body || {};
    if (!org) return fail(res, 403, "Organization context missing");
    const first = str(b.firstName, 120);
    if (!first) return fail(res, 400, "First name is required");
    if (b.assignedTo && !(await memberBelongsToOrg(org, b.assignedTo)))
      return fail(
        res,
        400,
        "Assigned member is not active in this organization",
      );
    const r = await pool.query(
      `INSERT INTO crm_leads
      (organization_id,company_name,first_name,last_name,email,phone,job_title,source,status,rating,estimated_value,assigned_to,notes,created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE(NULLIF($8,''),'Other'),COALESCE(NULLIF($9,''),'New'),
      COALESCE(NULLIF($10,''),'Warm'),$11,$12,$13,$14) RETURNING *`,
      [
        org,
        str(b.companyName),
        first,
        str(b.lastName, 120),
        str(b.email, 255).toLowerCase() || null,
        str(b.phone, 40) || null,
        str(b.jobTitle, 160),
        str(b.source, 80),
        str(b.status, 40),
        str(b.rating, 30),
        Math.max(0, num(b.estimatedValue)),
        b.assignedTo || null,
        str(b.notes, 5000) || null,
        member || null,
      ],
    );
    return ok(res, r.rows[0], "Lead created", 201);
  } catch (e) {
    console.error("CRM create lead:", e);
    return fail(res, 500, "Unable to create lead");
  }
};

export const updateLead = async (req, res) => {
  try {
    const { org } = ctx(req),
      b = req.body || {},
      id = req.params.id;
    if (!org) return fail(res, 403, "Organization context missing");
    if (!validId(id)) return fail(res, 400, "Invalid lead id");
    if (b.assignedTo && !(await memberBelongsToOrg(org, b.assignedTo)))
      return fail(
        res,
        400,
        "Assigned member is not active in this organization",
      );
    const allowed = {
      company_name: str(b.companyName),
      first_name: str(b.firstName, 120),
      last_name: str(b.lastName, 120),
      email: str(b.email, 255).toLowerCase() || null,
      phone: str(b.phone, 40) || null,
      job_title: str(b.jobTitle, 160),
      source: str(b.source, 80),
      status: str(b.status, 40),
      rating: str(b.rating, 30),
      estimated_value: Math.max(0, num(b.estimatedValue)),
      assigned_to: b.assignedTo || null,
      notes: str(b.notes, 5000) || null,
    };
    const map = {
      companyName: "company_name",
      firstName: "first_name",
      lastName: "last_name",
      email: "email",
      phone: "phone",
      jobTitle: "job_title",
      source: "source",
      status: "status",
      rating: "rating",
      estimatedValue: "estimated_value",
      assignedTo: "assigned_to",
      notes: "notes",
    };
    const fields = Object.keys(map).filter((k) =>
      Object.prototype.hasOwnProperty.call(b, k),
    );
    if (!fields.length) return fail(res, 400, "No editable fields provided");
    const vals = [id, org],
      sets = [];
    for (const key of fields) {
      vals.push(allowed[map[key]]);
      sets.push(`${map[key]}=$${vals.length}`);
    }
    const r = await pool.query(
      `UPDATE crm_leads SET ${sets.join(",")}, updated_at=NOW()
      WHERE id=$1 AND organization_id=$2 RETURNING *`,
      vals,
    );
    if (!r.rowCount) return fail(res, 404, "Lead not found");
    return ok(res, r.rows[0], "Lead updated");
  } catch (e) {
    console.error("CRM update lead:", e);
    return fail(res, 500, "Unable to update lead");
  }
};

export const deleteLead = async (req, res) => {
  try {
    const { org } = ctx(req);
    if (!validId(req.params.id)) return fail(res, 400, "Invalid lead id");
    const r = await pool.query(
      "DELETE FROM crm_leads WHERE id=$1 AND organization_id=$2 RETURNING id",
      [req.params.id, org],
    );
    if (!r.rowCount) return fail(res, 404, "Lead not found");
    return ok(res, { id: r.rows[0].id }, "Lead deleted");
  } catch (e) {
    console.error("CRM delete lead:", e);
    return fail(res, 500, "Unable to delete lead");
  }
};

export const listDeals = async (req, res) => {
  try {
    const { org } = ctx(req);
    const r = await pool.query(
      `SELECT d.*, l.first_name || ' ' || COALESCE(l.last_name,'') lead_name,
      m.email assigned_email FROM crm_deals d
      LEFT JOIN crm_leads l ON l.id=d.lead_id LEFT JOIN organization_members m ON m.id=d.assigned_to
      WHERE d.organization_id=$1 ORDER BY d.updated_at DESC`,
      [org],
    );
    return ok(res, r.rows);
  } catch (e) {
    console.error("CRM list deals:", e);
    return fail(res, 500, "Unable to load deals");
  }
};

export const createDeal = async (req, res) => {
  try {
    const { org, member } = ctx(req),
      b = req.body || {};
    if (!str(b.title)) return fail(res, 400, "Deal title is required");
    if (b.assignedTo && !(await memberBelongsToOrg(org, b.assignedTo)))
      return fail(
        res,
        400,
        "Assigned member is not active in this organization",
      );
    const r = await pool.query(
      `INSERT INTO crm_deals
      (organization_id,lead_id,title,company_name,value,currency,stage,probability,expected_close_date,assigned_to,created_by)
      VALUES ($1,$2,$3,$4,$5,COALESCE(NULLIF($6,''),'INR'),COALESCE(NULLIF($7,''),'Qualification'),$8,$9,$10,$11)
      RETURNING *`,
      [
        org,
        validId(b.leadId) ? b.leadId : null,
        str(b.title),
        str(b.companyName),
        Math.max(0, num(b.value)),
        str(b.currency, 3),
        str(b.stage, 50),
        Math.min(100, Math.max(0, num(b.probability, 20))),
        b.expectedCloseDate || null,
        b.assignedTo || null,
        member || null,
      ],
    );
    return ok(res, r.rows[0], "Deal created", 201);
  } catch (e) {
    console.error("CRM create deal:", e);
    return fail(res, 500, "Unable to create deal");
  }
};

export const updateDeal = async (req, res) => {
  try {
    const { org } = ctx(req),
      b = req.body || {};
    if (!validId(req.params.id)) return fail(res, 400, "Invalid deal id");
    const map = {
      title: "title",
      companyName: "company_name",
      value: "value",
      stage: "stage",
      probability: "probability",
      expectedCloseDate: "expected_close_date",
      assignedTo: "assigned_to",
      lostReason: "lost_reason",
    };
    const vals = [req.params.id, org],
      sets = [];
    for (const [k, col] of Object.entries(map))
      if (Object.hasOwn(b, k)) {
        let v = b[k];
        if (k === "value") v = Math.max(0, num(v));
        if (k === "probability") v = Math.min(100, Math.max(0, num(v)));
        if (k === "title") v = str(v);
        if (k === "companyName" || k === "lostReason") v = str(v, 2000);
        vals.push(v || null);
        sets.push(`${col}=$${vals.length}`);
      }
    if (!sets.length) return fail(res, 400, "No editable fields provided");
    const r = await pool.query(
      `UPDATE crm_deals SET ${sets.join(",")},updated_at=NOW() WHERE id=$1 AND organization_id=$2 RETURNING *`,
      vals,
    );
    if (!r.rowCount) return fail(res, 404, "Deal not found");
    return ok(res, r.rows[0], "Deal updated");
  } catch (e) {
    console.error("CRM update deal:", e);
    return fail(res, 500, "Unable to update deal");
  }
};

export const listActivities = async (req, res) => {
  try {
    const { org } = ctx(req);
    const r = await pool.query(
      `SELECT a.*,l.first_name || ' ' || COALESCE(l.last_name,'') lead_name
    FROM crm_activities a LEFT JOIN crm_leads l ON l.id=a.lead_id
    WHERE a.organization_id=$1 ORDER BY a.due_at ASC NULLS LAST,a.created_at DESC`,
      [org],
    );
    return ok(res, r.rows);
  } catch (e) {
    console.error("CRM activities:", e);
    return fail(res, 500, "Unable to load activities");
  }
};

export const createActivity = async (req, res) => {
  try {
    const { org, member } = ctx(req),
      b = req.body || {};
    if (!str(b.title)) return fail(res, 400, "Activity title is required");
    if (b.assignedTo && !(await memberBelongsToOrg(org, b.assignedTo)))
      return fail(
        res,
        400,
        "Assigned member is not active in this organization",
      );
    if (b.leadId) {
      const check = await pool.query(
        "SELECT id FROM crm_leads WHERE id=$1 AND organization_id=$2",
        [b.leadId, org],
      );
      if (!check.rowCount)
        return fail(res, 400, "Lead does not belong to this organization");
    }
    if (b.dealId) {
      const check = await pool.query(
        "SELECT id FROM crm_deals WHERE id=$1 AND organization_id=$2",
        [b.dealId, org],
      );
      if (!check.rowCount)
        return fail(res, 400, "Deal does not belong to this organization");
    }
    const r = await pool.query(
      `INSERT INTO crm_activities(organization_id,lead_id,deal_id,activity_type,title,description,due_at,assigned_to,created_by)
      VALUES($1,$2,$3,COALESCE(NULLIF($4,''),'Task'),$5,$6,$7,$8,$9) RETURNING *`,
      [
        org,
        validId(b.leadId) ? b.leadId : null,
        validId(b.dealId) ? b.dealId : null,
        str(b.type, 30),
        str(b.title),
        str(b.description, 4000) || null,
        b.dueAt || null,
        b.assignedTo || member || null,
        member || null,
      ],
    );
    return ok(res, r.rows[0], "Activity created", 201);
  } catch (e) {
    console.error("CRM create activity:", e);
    return fail(res, 500, "Unable to create activity");
  }
};

export const completeActivity = async (req, res) => {
  try {
    const { org } = ctx(req);
    if (!validId(req.params.id)) return fail(res, 400, "Invalid activity id");
    const r = await pool.query(
      `UPDATE crm_activities SET completed_at=CASE WHEN completed_at IS NULL THEN NOW() ELSE NULL END
      WHERE id=$1 AND organization_id=$2 RETURNING *`,
      [req.params.id, org],
    );
    if (!r.rowCount) return fail(res, 404, "Activity not found");
    return ok(res, r.rows[0], "Activity updated");
  } catch (e) {
    console.error("CRM complete activity:", e);
    return fail(res, 500, "Unable to update activity");
  }
};

export const listCampaigns = async (req, res) => {
  try {
    const { org } = ctx(req);
    const r = await pool.query(
      "SELECT * FROM crm_campaigns WHERE organization_id=$1 ORDER BY created_at DESC",
      [org],
    );
    return ok(res, r.rows);
  } catch (e) {
    console.error("CRM campaigns:", e);
    return fail(res, 500, "Unable to load campaigns");
  }
};

export const createCampaign = async (req, res) => {
  try {
    const { org, member } = ctx(req),
      b = req.body || {};
    if (!str(b.name)) return fail(res, 400, "Campaign name is required");
    const r = await pool.query(
      `INSERT INTO crm_campaigns(organization_id,name,channel,status,objective,budget,spend,start_date,end_date,audience_count,created_by)
      VALUES($1,$2,COALESCE(NULLIF($3,''),'Email'),COALESCE(NULLIF($4,''),'Draft'),$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        org,
        str(b.name),
        str(b.channel, 40),
        str(b.status, 30),
        str(b.objective, 4000) || null,
        Math.max(0, num(b.budget)),
        Math.max(0, num(b.spend)),
        b.startDate || null,
        b.endDate || null,
        Math.max(0, Math.floor(num(b.audienceCount))),
        member || null,
      ],
    );
    return ok(res, r.rows[0], "Campaign created", 201);
  } catch (e) {
    console.error("CRM create campaign:", e);
    return fail(res, 500, "Unable to create campaign");
  }
};

export const updateCampaign = async (req, res) => {
  try {
    const { org } = ctx(req),
      b = req.body || {};
    if (!validId(req.params.id)) return fail(res, 400, "Invalid campaign id");
    const map = {
      name: "name",
      channel: "channel",
      status: "status",
      objective: "objective",
      budget: "budget",
      spend: "spend",
      startDate: "start_date",
      endDate: "end_date",
      audienceCount: "audience_count",
      leadsGenerated: "leads_generated",
      conversions: "conversions",
    };
    const vals = [req.params.id, org],
      sets = [];
    for (const [k, col] of Object.entries(map))
      if (Object.hasOwn(b, k)) {
        let v = b[k];
        if (
          [
            "budget",
            "spend",
            "audienceCount",
            "leadsGenerated",
            "conversions",
          ].includes(k)
        )
          v = Math.max(0, num(v));
        else v = str(v, 4000);
        vals.push(v);
        sets.push(`${col}=$${vals.length}`);
      }
    if (!sets.length) return fail(res, 400, "No editable fields provided");
    const r = await pool.query(
      `UPDATE crm_campaigns SET ${sets.join(",")},updated_at=NOW() WHERE id=$1 AND organization_id=$2 RETURNING *`,
      vals,
    );
    if (!r.rowCount) return fail(res, 404, "Campaign not found");
    return ok(res, r.rows[0], "Campaign updated");
  } catch (e) {
    console.error("CRM update campaign:", e);
    return fail(res, 500, "Unable to update campaign");
  }
};

export const listMembersForCrm = async (req, res) => {
  try {
    const { org } = ctx(req);
    const r = await pool.query(
      `SELECT om.id,om.role,u.name,om.email FROM organization_members om
    LEFT JOIN users u ON u.id=om.user_id WHERE om.organization_id=$1 AND om.status='active' ORDER BY u.name NULLS LAST,om.email`,
      [org],
    );
    return ok(res, r.rows);
  } catch (e) {
    console.error("CRM members:", e);
    return fail(res, 500, "Unable to load organization members");
  }
};
