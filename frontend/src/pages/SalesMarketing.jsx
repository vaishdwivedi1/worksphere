import React, { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  CircleDollarSign,
  LayoutDashboard,
  Megaphone,
  Plus,
  Search,
  Target,
  Users,
  X,
} from "lucide-react";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
const dateLabel = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";
const emptyLead = {
  firstName: "",
  lastName: "",
  companyName: "",
  email: "",
  phone: "",
  jobTitle: "",
  source: "Website",
  status: "New",
  rating: "Warm",
  estimatedValue: "",
  assignedTo: "",
  notes: "",
};
const emptyDeal = {
  title: "",
  companyName: "",
  value: "",
  stage: "Qualification",
  probability: 20,
  expectedCloseDate: "",
  assignedTo: "",
};
const emptyCampaign = {
  name: "",
  channel: "Email",
  status: "Draft",
  objective: "",
  budget: "",
  spend: "",
  startDate: "",
  endDate: "",
  audienceCount: "",
};
const emptyActivity = {
  title: "",
  type: "Task",
  description: "",
  dueAt: "",
  leadId: "",
};

function Modal({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onMouseDown={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
function Field({ label, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}
const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
function Status({ value }) {
  const colors = {
    New: "bg-blue-50 text-blue-700",
    Contacted: "bg-cyan-50 text-cyan-700",
    Qualified: "bg-emerald-50 text-emerald-700",
    Converted: "bg-violet-50 text-violet-700",
    Lost: "bg-rose-50 text-rose-700",
    Unqualified: "bg-slate-100 text-slate-600",
    Won: "bg-emerald-50 text-emerald-700",
    Draft: "bg-slate-100 text-slate-600",
    Active: "bg-emerald-50 text-emerald-700",
    Paused: "bg-amber-50 text-amber-700",
    Completed: "bg-violet-50 text-violet-700",
    Scheduled: "bg-blue-50 text-blue-700",
  };
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${colors[value] || "bg-slate-100 text-slate-600"}`}
    >
      {value}
    </span>
  );
}
function Stat({ label, value, sub, icon: Icon, tone = "indigo" }) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    violet: "bg-violet-50 text-violet-600",
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`rounded-xl p-2.5 ${tones[tone]}`}>
          <Icon size={19} />
        </span>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{sub}</p>
    </div>
  );
}
function PageHeader({ eyebrow, title, description, action }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          {title}
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">{description}</p>
      </div>
      {action}
    </div>
  );
}

export default function SalesMarketing() {
  const pathname = window.location.pathname;
  const view =
    pathname.includes("campaign") || pathname === "/marketing"
      ? "campaigns"
      : pathname.includes("performance") || pathname.includes("analytics")
        ? "analytics"
        : pathname.includes("assign-reassign") || pathname.includes("leads")
          ? "leads"
          : pathname === "/sales"
            ? "overview"
            : "deals";
  const [overview, setOverview] = useState(null),
    [leads, setLeads] = useState([]),
    [deals, setDeals] = useState([]),
    [activities, setActivities] = useState([]),
    [campaigns, setCampaigns] = useState([]),
    [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All");
  const [modal, setModal] = useState(""),
    [saving, setSaving] = useState(false);
  const [leadForm, setLeadForm] = useState(emptyLead),
    [dealForm, setDealForm] = useState(emptyDeal),
    [campaignForm, setCampaignForm] = useState(emptyCampaign),
    [activityForm, setActivityForm] = useState(emptyActivity);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [o, l, d, a, c, m] = await Promise.all([
        api.get("/worksphere/api/v1/crm/overview"),
        api.get("/worksphere/api/v1/crm/leads"),
        api.get("/worksphere/api/v1/crm/deals"),
        api.get("/worksphere/api/v1/crm/activities"),
        api.get("/worksphere/api/v1/crm/campaigns"),
        api.get("/worksphere/api/v1/crm/members"),
      ]);
      setOverview(o.data);
      setLeads(l.data || []);
      setDeals(d.data || []);
      setActivities(a.data || []);
      setCampaigns(c.data || []);
      setMembers(m.data || []);
    } catch (e) {
      setError(e.message || "Could not load CRM data.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const filteredLeads = useMemo(
    () =>
      leads.filter((x) => {
        const text = [
          x.first_name,
          x.last_name,
          x.company_name,
          x.email,
          x.phone,
        ]
          .join(" ")
          .toLowerCase();
        return (
          text.includes(query.toLowerCase()) &&
          (filter === "All" || x.status === filter)
        );
      }),
    [leads, query, filter],
  );

  const save = async (endpoint, body, reset, close = true) => {
    setSaving(true);
    setError("");
    try {
      await api.post(endpoint, body);
      reset();
      if (close) setModal("");
      await load();
    } catch (e) {
      setError(e.message || "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };
  const updateLeadStatus = async (id, status) => {
    try {
      await api.patch(`/worksphere/api/v1/crm/leads/${id}`, { status });
      await load();
    } catch (e) {
      setError(e.message || "Unable to update lead");
    }
  };
  const updateDealStage = async (id, stage) => {
    try {
      await api.patch(`/worksphere/api/v1/crm/deals/${id}`, {
        stage,
        probability: stage === "Won" ? 100 : stage === "Lost" ? 0 : undefined,
      });
      await load();
    } catch (e) {
      setError(e.message || "Unable to update deal");
    }
  };
  const toggleActivity = async (id) => {
    try {
      await api.patch(`/worksphere/api/v1/crm/activities/${id}/toggle`, {});
      await load();
    } catch (e) {
      setError(e.message || "Unable to update task");
    }
  };

  const nav = [
    {
      id: "overview",
      label: "Overview",
      path: "/sales",
      icon: LayoutDashboard,
    },
    { id: "leads", label: "Leads", path: "/leads", icon: Users },
    {
      id: "deals",
      label: "Deals & pipeline",
      path: "/sales/deals",
      icon: BriefcaseBusiness,
    },
    {
      id: "campaigns",
      label: "Campaigns",
      path: "/campaigns",
      icon: Megaphone,
    },
    {
      id: "analytics",
      label: "Analytics",
      path: "/sales-analytics",
      icon: BarChart3,
    },
  ];
  const active = view;
  const addButton = (label, fn) => (
    <button
      onClick={fn}
      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
    >
      <Plus size={16} />
      {label}
    </button>
  );
  const renderOverview = () => (
    <>
      <PageHeader
        eyebrow="WORKSPACE / SALES"
        title="Sales overview"
        description="A live view of your leads, pipeline, activities and marketing performance."
        action={addButton("Add lead", () => {
          setLeadForm(emptyLead);
          setModal("lead");
        })}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Total leads"
          value={overview?.leads?.total ?? 0}
          sub={`${overview?.leads?.new ?? 0} new leads`}
          icon={Users}
        />
        <Stat
          label="Open pipeline"
          value={money(overview?.deals?.open_value)}
          sub={`${overview?.deals?.total ?? 0} total deals`}
          icon={Target}
          tone="violet"
        />
        <Stat
          label="Won revenue"
          value={money(overview?.deals?.won_value)}
          sub={`${overview?.deals?.won ?? 0} deals won`}
          icon={CircleDollarSign}
          tone="emerald"
        />
        <Stat
          label="Campaign spend"
          value={money(overview?.campaigns?.spend)}
          sub={`${overview?.campaigns?.leads_generated ?? 0} leads generated`}
          icon={Megaphone}
          tone="amber"
        />
      </div>
      <div className="mt-6 grid gap-5 xl:grid-cols-[1.35fr_.85fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">Sales pipeline</h2>
              <p className="text-xs text-slate-500">Deal value by stage</p>
            </div>
            <a
              href="/sales/deals"
              className="text-sm font-semibold text-indigo-600"
            >
              View pipeline
            </a>
          </div>
          <div className="space-y-4">
            {(overview?.pipeline || []).map((x) => (
              <div key={x.stage}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="font-medium text-slate-700">{x.stage}</span>
                  <span className="text-slate-500">
                    {x.count} · {money(x.value)}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{
                      width: `${Math.min(100, (Number(x.value) / Math.max(1, ...(overview?.pipeline || []).map((p) => Number(p.value)))) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
            {!overview?.pipeline?.length && (
              <p className="py-8 text-center text-sm text-slate-500">
                No deals yet. Create your first deal to start tracking revenue.
              </p>
            )}
          </div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">Lead sources</h2>
          <p className="mb-5 text-xs text-slate-500">
            Where your leads come from
          </p>
          {(overview?.leadSources || []).map((x) => (
            <div
              key={x.source}
              className="mb-4 flex items-center justify-between"
            >
              <span className="text-sm text-slate-700">{x.source}</span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-sm font-semibold text-slate-700">
                {x.count}
              </span>
            </div>
          ))}
          {!overview?.leadSources?.length && (
            <p className="py-8 text-center text-sm text-slate-500">
              Lead source data will appear here.
            </p>
          )}
        </section>
      </div>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              Upcoming follow-ups
            </h2>
            <p className="text-xs text-slate-500">
              Tasks and activities due soon
            </p>
          </div>
          <button
            onClick={() => {
              setActivityForm(emptyActivity);
              setModal("activity");
            }}
            className="text-sm font-semibold text-indigo-600"
          >
            Add activity
          </button>
        </div>
        {activities
          .filter((x) => !x.completed_at)
          .slice(0, 5)
          .map((a) => (
            <div
              key={a.id}
              className="flex items-center gap-3 border-t border-slate-100 py-3"
            >
              <button
                onClick={() => toggleActivity(a.id)}
                className="rounded-full border border-slate-300 p-1 text-slate-400 hover:border-emerald-500 hover:text-emerald-600"
              >
                <Check size={14} />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-800">
                  {a.title}
                </p>
                <p className="text-xs text-slate-500">
                  {a.activity_type} · {a.lead_name || "No linked lead"}
                </p>
              </div>
              <span className="text-xs text-slate-500">
                {dateLabel(a.due_at)}
              </span>
            </div>
          ))}
        {!activities.filter((x) => !x.completed_at).length && (
          <p className="py-5 text-center text-sm text-slate-500">
            No pending activities.
          </p>
        )}
      </section>
    </>
  );

  const renderLeads = () => (
    <>
      <PageHeader
        eyebrow="SALES / CRM"
        title="Leads"
        description="Capture, qualify, assign and convert prospective customers."
        action={addButton("Create lead", () => {
          setLeadForm(emptyLead);
          setModal("lead");
        })}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="absolute left-3 top-2.5 text-slate-400"
            size={17}
          />
          <input
            className={`${inputClass} pl-9`}
            placeholder="Search name, company, email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          className={`${inputClass} w-auto min-w-36`}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option>All</option>
          {[
            "New",
            "Contacted",
            "Qualified",
            "Unqualified",
            "Converted",
            "Lost",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {[
                  "Lead",
                  "Company",
                  "Source",
                  "Status",
                  "Value",
                  "Owner",
                  "Created",
                ].map((h) => (
                  <th className="px-5 py-3 font-semibold" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLeads.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-900">
                      {l.first_name} {l.last_name || ""}
                    </p>
                    <p className="text-xs text-slate-500">
                      {l.email || l.phone || "No contact details"}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-slate-700">
                    {l.company_name || "—"}
                  </td>
                  <td className="px-5 py-4 text-slate-600">{l.source}</td>
                  <td className="px-5 py-4">
                    <select
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      value={l.status}
                      onChange={(e) => updateLeadStatus(l.id, e.target.value)}
                    >
                      {[
                        "New",
                        "Contacted",
                        "Qualified",
                        "Unqualified",
                        "Converted",
                        "Lost",
                      ].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-5 py-4 font-medium text-slate-800">
                    {money(l.estimated_value)}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {l.assigned_name || l.assigned_email || "Unassigned"}
                  </td>
                  <td className="px-5 py-4 text-slate-500">
                    {dateLabel(l.created_at)}
                  </td>
                </tr>
              ))}
              {!filteredLeads.length && (
                <tr>
                  <td
                    colSpan="7"
                    className="px-5 py-14 text-center text-slate-500"
                  >
                    No leads found. Add a lead or change your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );

  const renderDeals = () => (
    <>
      <PageHeader
        eyebrow="SALES / PIPELINE"
        title="Deals & pipeline"
        description="Track opportunities from qualification through negotiation and close."
        action={addButton("Create deal", () => {
          setDealForm(emptyDeal);
          setModal("deal");
        })}
      />
      <div className="grid gap-4 xl:grid-cols-3">
        {[
          "Qualification",
          "Needs Analysis",
          "Proposal",
          "Negotiation",
          "Won",
          "Lost",
        ].map((stage) => {
          const items = deals.filter((d) => d.stage === stage);
          return (
            <section
              key={stage}
              className="min-h-48 rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">{stage}</h3>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-500">
                  {items.length}
                </span>
              </div>
              <div className="space-y-2">
                {items.map((d) => (
                  <article
                    key={d.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                  >
                    <p className="font-semibold text-slate-900">{d.title}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {d.company_name || d.lead_name || "No company"}
                    </p>
                    <p className="mt-3 text-lg font-bold text-slate-900">
                      {money(d.value)}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        {d.probability}% probability
                      </span>
                      <select
                        aria-label="Move deal stage"
                        className="max-w-32 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                        value={d.stage}
                        onChange={(e) => updateDealStage(d.id, e.target.value)}
                      >
                        {[
                          "Qualification",
                          "Needs Analysis",
                          "Proposal",
                          "Negotiation",
                          "Won",
                          "Lost",
                        ].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </article>
                ))}
                {!items.length && (
                  <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-xs text-slate-400">
                    No deals in this stage
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );

  const renderCampaigns = () => (
    <>
      <PageHeader
        eyebrow="MARKETING"
        title="Campaigns"
        description="Plan campaigns and track spend, audience and generated leads."
        action={addButton("New campaign", () => {
          setCampaignForm(emptyCampaign);
          setModal("campaign");
        })}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {campaigns.map((c) => (
          <article
            key={c.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-start justify-between">
              <span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                <Megaphone size={19} />
              </span>
              <Status value={c.status} />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">{c.name}</h3>
            <p className="mt-1 text-xs text-slate-500">
              {c.channel} · {dateLabel(c.start_date)} – {dateLabel(c.end_date)}
            </p>
            <p className="mt-3 line-clamp-2 min-h-10 text-sm text-slate-600">
              {c.objective || "No campaign objective added."}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
              <div>
                <p className="text-xs text-slate-500">Budget</p>
                <p className="font-semibold text-slate-900">
                  {money(c.budget)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Spend</p>
                <p className="font-semibold text-slate-900">{money(c.spend)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Leads generated</p>
                <p className="font-semibold text-slate-900">
                  {c.leads_generated}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Conversions</p>
                <p className="font-semibold text-slate-900">{c.conversions}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                {c.audience_count} audience members
              </span>
              <select
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                value={c.status}
                onChange={async (e) => {
                  try {
                    await api.patch(
                      `/worksphere/api/v1/crm/campaigns/${c.id}`,
                      { status: e.target.value },
                    );
                    await load();
                  } catch (err) {
                    setError(err.message);
                  }
                }}
              >
                {["Draft", "Scheduled", "Active", "Paused", "Completed"].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            </div>
          </article>
        ))}
        {!campaigns.length && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <Megaphone className="mx-auto mb-3 text-slate-300" size={30} />
            <p className="font-semibold text-slate-700">No campaigns yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Create a campaign to start measuring marketing activity.
            </p>
          </div>
        )}
      </div>
    </>
  );

  const renderAnalytics = () => (
    <>
      <PageHeader
        eyebrow="INSIGHTS"
        title="Sales & marketing analytics"
        description="Organization-wide performance from your CRM records."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Lead conversion"
          value={`${overview?.leads?.total ? Math.round((overview.leads.converted / overview.leads.total) * 100) : 0}%`}
          sub={`${overview?.leads?.converted || 0} converted leads`}
          icon={Target}
        />
        <Stat
          label="Won deals"
          value={overview?.deals?.won || 0}
          sub={money(overview?.deals?.won_value)}
          icon={CircleDollarSign}
          tone="emerald"
        />
        <Stat
          label="Campaign leads"
          value={overview?.campaigns?.leads_generated || 0}
          sub={`${overview?.campaigns?.conversions || 0} conversions`}
          icon={Megaphone}
          tone="violet"
        />
        <Stat
          label="Overdue activities"
          value={overview?.activities?.overdue || 0}
          sub={`${overview?.activities?.total || 0} total activities`}
          icon={CalendarClock}
          tone="amber"
        />
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">
            Lead status breakdown
          </h2>
          {[
            "New",
            "Contacted",
            "Qualified",
            "Unqualified",
            "Converted",
            "Lost",
          ].map((s) => {
            const n = leads.filter((l) => l.status === s).length;
            return (
              <div key={s} className="mt-4">
                <div className="mb-1 flex justify-between text-sm">
                  <span>{s}</span>
                  <span className="font-semibold">{n}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-indigo-500"
                    style={{
                      width: `${leads.length ? (n / leads.length) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">Campaign performance</h2>
          {campaigns.map((c) => (
            <div
              key={c.id}
              className="mt-4 border-b border-slate-100 pb-3 last:border-0"
            >
              <div className="flex justify-between gap-2">
                <span className="truncate text-sm font-medium">{c.name}</span>
                <span className="text-sm font-semibold">
                  {c.leads_generated} leads
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {money(c.spend)} spend · {c.conversions} conversions
              </p>
            </div>
          ))}
          {!campaigns.length && (
            <p className="py-8 text-center text-sm text-slate-500">
              Campaign performance appears after campaigns are created.
            </p>
          )}
        </section>
      </div>
    </>
  );

  const submitLead = (e) => {
    e.preventDefault();
    save(
      "/worksphere/api/v1/crm/leads",
      {
        ...leadForm,
        estimatedValue: Number(leadForm.estimatedValue || 0),
        assignedTo: leadForm.assignedTo || null,
      },
      () => setLeadForm(emptyLead),
    );
  };
  const submitDeal = (e) => {
    e.preventDefault();
    save(
      "/worksphere/api/v1/crm/deals",
      {
        ...dealForm,
        value: Number(dealForm.value || 0),
        probability: Number(dealForm.probability),
        assignedTo: dealForm.assignedTo || null,
      },
      () => setDealForm(emptyDeal),
    );
  };
  const submitCampaign = (e) => {
    e.preventDefault();
    save(
      "/worksphere/api/v1/crm/campaigns",
      {
        ...campaignForm,
        budget: Number(campaignForm.budget || 0),
        spend: Number(campaignForm.spend || 0),
        audienceCount: Number(campaignForm.audienceCount || 0),
      },
      () => setCampaignForm(emptyCampaign),
    );
  };
  const submitActivity = (e) => {
    e.preventDefault();
    save(
      "/worksphere/api/v1/crm/activities",
      {
        ...activityForm,
        dueAt: activityForm.dueAt || null,
        leadId: activityForm.leadId || null,
      },
      () => setActivityForm(emptyActivity),
    );
  };

  return (
    <div className="min-h-full bg-slate-50 overflow-scroll h-[80dvh]">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-7 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          {nav.map((n) => (
            <a
              key={n.id}
              href={n.path}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${active === n.id ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}
            >
              <n.icon size={16} />
              {n.label}
            </a>
          ))}
        </div>
        {error && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <span>{error}</span>
            <button onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}
        {loading ? (
          <div className="flex min-h-80 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          </div>
        ) : active === "leads" ? (
          renderLeads()
        ) : active === "deals" ? (
          renderDeals()
        ) : active === "campaigns" ? (
          renderCampaigns()
        ) : active === "analytics" ? (
          renderAnalytics()
        ) : (
          renderOverview()
        )}
      </div>

      {modal === "lead" && (
        <Modal title="Create a lead" onClose={() => setModal("")}>
          <form onSubmit={submitLead} className="grid gap-4 sm:grid-cols-2">
            <Field label="First name *">
              <input
                required
                className={inputClass}
                value={leadForm.firstName}
                onChange={(e) =>
                  setLeadForm({ ...leadForm, firstName: e.target.value })
                }
              />
            </Field>
            <Field label="Last name">
              <input
                className={inputClass}
                value={leadForm.lastName}
                onChange={(e) =>
                  setLeadForm({ ...leadForm, lastName: e.target.value })
                }
              />
            </Field>
            <Field label="Company">
              <input
                className={inputClass}
                value={leadForm.companyName}
                onChange={(e) =>
                  setLeadForm({ ...leadForm, companyName: e.target.value })
                }
              />
            </Field>
            <Field label="Job title">
              <input
                className={inputClass}
                value={leadForm.jobTitle}
                onChange={(e) =>
                  setLeadForm({ ...leadForm, jobTitle: e.target.value })
                }
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                className={inputClass}
                value={leadForm.email}
                onChange={(e) =>
                  setLeadForm({ ...leadForm, email: e.target.value })
                }
              />
            </Field>
            <Field label="Phone">
              <input
                className={inputClass}
                value={leadForm.phone}
                onChange={(e) =>
                  setLeadForm({ ...leadForm, phone: e.target.value })
                }
              />
            </Field>
            <Field label="Lead source">
              <select
                className={inputClass}
                value={leadForm.source}
                onChange={(e) =>
                  setLeadForm({ ...leadForm, source: e.target.value })
                }
              >
                {[
                  "Website",
                  "Referral",
                  "LinkedIn",
                  "Cold call",
                  "Advertisement",
                  "Event",
                  "Other",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                className={inputClass}
                value={leadForm.status}
                onChange={(e) =>
                  setLeadForm({ ...leadForm, status: e.target.value })
                }
              >
                {[
                  "New",
                  "Contacted",
                  "Qualified",
                  "Unqualified",
                  "Converted",
                  "Lost",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Estimated value (₹)">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={leadForm.estimatedValue}
                onChange={(e) =>
                  setLeadForm({ ...leadForm, estimatedValue: e.target.value })
                }
              />
            </Field>
            <Field label="Assign to">
              <select
                className={inputClass}
                value={leadForm.assignedTo}
                onChange={(e) =>
                  setLeadForm({ ...leadForm, assignedTo: e.target.value })
                }
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name || m.email} · {m.role}
                  </option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notes">
                <textarea
                  rows="3"
                  className={inputClass}
                  value={leadForm.notes}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, notes: e.target.value })
                  }
                />
              </Field>
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModal("")}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Saving..." : "Create lead"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {modal === "deal" && (
        <Modal title="Create a deal" onClose={() => setModal("")}>
          <form onSubmit={submitDeal} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Deal title *">
                <input
                  required
                  className={inputClass}
                  value={dealForm.title}
                  onChange={(e) =>
                    setDealForm({ ...dealForm, title: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Company">
              <input
                className={inputClass}
                value={dealForm.companyName}
                onChange={(e) =>
                  setDealForm({ ...dealForm, companyName: e.target.value })
                }
              />
            </Field>
            <Field label="Deal value (₹)">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={dealForm.value}
                onChange={(e) =>
                  setDealForm({ ...dealForm, value: e.target.value })
                }
              />
            </Field>
            <Field label="Stage">
              <select
                className={inputClass}
                value={dealForm.stage}
                onChange={(e) =>
                  setDealForm({ ...dealForm, stage: e.target.value })
                }
              >
                {[
                  "Qualification",
                  "Needs Analysis",
                  "Proposal",
                  "Negotiation",
                  "Won",
                  "Lost",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Probability (%)">
              <input
                type="number"
                min="0"
                max="100"
                className={inputClass}
                value={dealForm.probability}
                onChange={(e) =>
                  setDealForm({ ...dealForm, probability: e.target.value })
                }
              />
            </Field>
            <Field label="Expected close date">
              <input
                type="date"
                className={inputClass}
                value={dealForm.expectedCloseDate}
                onChange={(e) =>
                  setDealForm({
                    ...dealForm,
                    expectedCloseDate: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Assign to">
              <select
                className={inputClass}
                value={dealForm.assignedTo}
                onChange={(e) =>
                  setDealForm({ ...dealForm, assignedTo: e.target.value })
                }
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name || m.email}
                  </option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModal("")}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
              >
                {saving ? "Saving..." : "Create deal"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {modal === "campaign" && (
        <Modal title="Create marketing campaign" onClose={() => setModal("")}>
          <form onSubmit={submitCampaign} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Campaign name *">
                <input
                  required
                  className={inputClass}
                  value={campaignForm.name}
                  onChange={(e) =>
                    setCampaignForm({ ...campaignForm, name: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Channel">
              <select
                className={inputClass}
                value={campaignForm.channel}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, channel: e.target.value })
                }
              >
                {[
                  "Email",
                  "Social",
                  "Search Ads",
                  "Referral",
                  "Event",
                  "Other",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                className={inputClass}
                value={campaignForm.status}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, status: e.target.value })
                }
              >
                {["Draft", "Scheduled", "Active", "Paused", "Completed"].map(
                  (x) => (
                    <option key={x}>{x}</option>
                  ),
                )}
              </select>
            </Field>
            <Field label="Budget (₹)">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={campaignForm.budget}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, budget: e.target.value })
                }
              />
            </Field>
            <Field label="Spend (₹)">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={campaignForm.spend}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, spend: e.target.value })
                }
              />
            </Field>
            <Field label="Start date">
              <input
                type="date"
                className={inputClass}
                value={campaignForm.startDate}
                onChange={(e) =>
                  setCampaignForm({
                    ...campaignForm,
                    startDate: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="End date">
              <input
                type="date"
                className={inputClass}
                value={campaignForm.endDate}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, endDate: e.target.value })
                }
              />
            </Field>
            <Field label="Audience size">
              <input
                type="number"
                min="0"
                className={inputClass}
                value={campaignForm.audienceCount}
                onChange={(e) =>
                  setCampaignForm({
                    ...campaignForm,
                    audienceCount: e.target.value,
                  })
                }
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Objective">
                <textarea
                  rows="3"
                  className={inputClass}
                  value={campaignForm.objective}
                  onChange={(e) =>
                    setCampaignForm({
                      ...campaignForm,
                      objective: e.target.value,
                    })
                  }
                />
              </Field>
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModal("")}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
              >
                {saving ? "Saving..." : "Create campaign"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {modal === "activity" && (
        <Modal title="Add follow-up activity" onClose={() => setModal("")}>
          <form onSubmit={submitActivity} className="grid gap-4">
            <Field label="Title *">
              <input
                required
                className={inputClass}
                value={activityForm.title}
                onChange={(e) =>
                  setActivityForm({ ...activityForm, title: e.target.value })
                }
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type">
                <select
                  className={inputClass}
                  value={activityForm.type}
                  onChange={(e) =>
                    setActivityForm({ ...activityForm, type: e.target.value })
                  }
                >
                  {["Task", "Call", "Email", "Meeting", "Note"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Due date">
                <input
                  type="datetime-local"
                  className={inputClass}
                  value={activityForm.dueAt}
                  onChange={(e) =>
                    setActivityForm({ ...activityForm, dueAt: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Related lead">
              <select
                className={inputClass}
                value={activityForm.leadId}
                onChange={(e) =>
                  setActivityForm({ ...activityForm, leadId: e.target.value })
                }
              >
                <option value="">No linked lead</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.first_name} {l.last_name} · {l.company_name || l.email}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Description">
              <textarea
                rows="3"
                className={inputClass}
                value={activityForm.description}
                onChange={(e) =>
                  setActivityForm({
                    ...activityForm,
                    description: e.target.value,
                  })
                }
              />
            </Field>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModal("")}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
              >
                {saving ? "Saving..." : "Add activity"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
