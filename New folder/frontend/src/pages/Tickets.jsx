import { useCallback, useEffect, useMemo, useState } from "react";
import APIPATHS from "../utils/APIPATHS";
import { api } from "../services/api";

const STATUSES = ["Backlog", "To Do", "In Progress", "In Review", "Done"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const TYPES = ["Epic", "Story", "Task", "Bug", "Subtask"];

const INITIAL_FORM = {
  title: "",
  description: "",
  type: "Task",
  status: "Backlog",
  priority: "Medium",
  dueDate: "",
  storyPoints: "",
  sprintId: "",
};

const STATUS_STYLES = {
  Backlog: "bg-slate-100 text-slate-700",
  "To Do": "bg-blue-100 text-blue-700",
  "In Progress": "bg-amber-100 text-amber-700",
  "In Review": "bg-violet-100 text-violet-700",
  Done: "bg-emerald-100 text-emerald-700",
};

const PRIORITY_STYLES = {
  Low: "text-slate-500",
  Medium: "text-blue-600",
  High: "text-orange-600",
  Urgent: "text-red-600",
};

const TYPE_ICONS = {
  Epic: "◆",
  Story: "◈",
  Task: "☐",
  Bug: "⚑",
  Subtask: "↳",
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const formatDate = (date) => {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatFileSize = (bytes) => {
  if (bytes === null || bytes === undefined) return "";

  const size = Number(bytes);

  if (!Number.isFinite(size) || size < 0) return "";

  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const getInitials = (member) => {
  const name = member?.name?.trim();

  if (name) {
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  }

  return member?.email?.[0]?.toUpperCase() || "?";
};

const getMemberLabel = (member) =>
  member?.name?.trim() || member?.email || "Unknown member";

const getAttachmentIcon = (fileName = "") => {
  const extension = fileName.split(".").pop()?.toLowerCase();

  if (["jpg", "jpeg", "png", "gif", "webp"].includes(extension)) {
    return "🖼";
  }

  if (extension === "pdf") return "📄";

  if (["doc", "docx"].includes(extension)) return "📝";

  if (["xls", "xlsx", "csv"].includes(extension)) return "📊";

  return "📎";
};

const Tickets = () => {
  const [tickets, setTickets] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [members, setMembers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);

  const [selectedTicket, setSelectedTicket] = useState(null);

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState([]);
  const [memberSearch, setMemberSearch] = useState("");

  const [attachments, setAttachments] = useState([]);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState("");
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);

  const [view, setView] = useState("board");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [sprintFilter, setSprintFilter] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");

  // Drag and drop state
  const [draggedTicketId, setDraggedTicketId] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState(null);
  const [updatingTicketId, setUpdatingTicketId] = useState(null);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 100,
    total: 0,
    totalPages: 0,
  });

  // Organization is stored in localStorage under "org".
  const organization = useMemo(() => {
    try {
      return {
        id: "",
        company_name: "WorkSphere",
        plan: "FREE",
        role: "owner",
        ...JSON.parse(localStorage.getItem("org") || "{}"),
      };
    } catch {
      return {
        id: "",
        company_name: "WorkSphere",
        plan: "FREE",
        role: "owner",
      };
    }
  }, []);

  const orgId = organization?.id;

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const query = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
      });

      if (search.trim()) query.append("search", search.trim());
      if (priorityFilter) query.append("priority", priorityFilter);
      if (typeFilter) query.append("type", typeFilter);
      if (sprintFilter) query.append("sprintId", sprintFilter);
      if (assigneeFilter) query.append("assigneeId", assigneeFilter);

      const response = await api.get(
        `${APIPATHS.getAllTickets}?${query.toString()}`,
      );

      if (response.success) {
        setTickets(response.data?.tickets || []);

        setPagination((previous) => ({
          ...previous,
          ...(response.data?.pagination || {}),
        }));
      } else {
        setError(response.message || "Unable to fetch tickets");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch tickets"));
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    pagination.limit,
    search,
    priorityFilter,
    typeFilter,
    sprintFilter,
    assigneeFilter,
  ]);

  const fetchSprints = useCallback(async () => {
    try {
      const response = await api.get(APIPATHS.getTicketSprints);

      if (response.success) {
        setSprints(response.data?.sprints || response.data || []);
      }
    } catch (err) {
      console.error("Unable to fetch sprints:", err);
    }
  }, []);

  const fetchMembers = useCallback(async () => {
    if (!orgId) {
      setError("Organization ID not found in localStorage");
      return;
    }

    setMembersLoading(true);

    try {
      const url = `${APIPATHS.getAllMember}/${orgId}`;
      const response = await api.get(url);

      if (response.success) {
        const fetchedMembers = response.data?.members || [];

        const normalizedMembers = fetchedMembers.map((member) => ({
          id: member.member_id,
          user_id: member.user_id,
          name: member.name || "",
          email: member.user_email || member.member_email || "",
          profile_picture: member.profile_picture || null,
          role: member.role || "",
          status: member.member_status || "",
        }));

        setMembers(normalizedMembers);
      } else {
        setError(response.message || "Unable to fetch organization members");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch organization members"));
    } finally {
      setMembersLoading(false);
    }
  }, [orgId]);

  const fetchAttachments = useCallback(async (ticketId) => {
    if (!ticketId) return;

    setAttachmentsLoading(true);
    setAttachmentError("");

    try {
      const url = APIPATHS.getTicketAttachments.replace(":ticketId", ticketId);

      const response = await api.get(url);

      if (response.success) {
        const fetchedAttachments =
          response.data?.attachments ||
          (Array.isArray(response.data) ? response.data : []);

        setAttachments(fetchedAttachments);
      } else {
        setAttachmentError(response.message || "Unable to fetch attachments");
      }
    } catch (err) {
      setAttachmentError(getErrorMessage(err, "Unable to fetch attachments"));
    } finally {
      setAttachmentsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSprints();
    fetchMembers();
    fetchTickets();
  }, []);

  // Fetch tickets whenever filters or pagination change.
  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  // Lock background scrolling while a modal is open.
  useEffect(() => {
    if (!showCreateModal && !showViewModal) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [showCreateModal, showViewModal]);

  const groupedTickets = useMemo(() => {
    return STATUSES.reduce((groups, status) => {
      groups[status] = tickets.filter((ticket) => ticket.status === status);
      return groups;
    }, {});
  }, [tickets]);

  const filteredMembers = useMemo(() => {
    const term = memberSearch.trim().toLowerCase();

    if (!term) return members;

    return members.filter((member) => {
      return (
        member.name?.toLowerCase().includes(term) ||
        member.email?.toLowerCase().includes(term) ||
        member.role?.toLowerCase().includes(term)
      );
    });
  }, [members, memberSearch]);

  const toggleAssignee = (memberId) => {
    if (!memberId) return;

    setSelectedAssigneeIds((previous) =>
      previous.includes(memberId)
        ? previous.filter((id) => id !== memberId)
        : [...previous, memberId],
    );
  };

  const addDescriptionPrefix = (prefix) => {
    setFormData((previous) => {
      const current = previous.description || "";
      const separator = current && !current.endsWith("\n") ? "\n" : "";

      return {
        ...previous,
        description: `${current}${separator}${prefix}`,
      };
    });
  };

  const openViewModal = (ticket) => {
    setSelectedTicket(ticket);
    setAttachments([]);
    setAttachmentError("");
    setShowViewModal(true);
    fetchAttachments(ticket.id);
  };

  const closeViewModal = () => {
    setShowViewModal(false);
    setSelectedTicket(null);
    setAttachments([]);
    setAttachmentError("");
  };

  const handleAttachmentUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";

    if (!file || !selectedTicket?.id) return;

    if (file.size > 10 * 1024 * 1024) {
      setAttachmentError("File size cannot exceed 10 MB");
      return;
    }

    const data = new FormData();
    data.append("file", file);

    setUploadingAttachment(true);
    setAttachmentError("");
    setSuccess("");

    try {
      const url = APIPATHS.addTicketAttachment.replace(
        ":ticketId",
        selectedTicket.id,
      );

      const response = await api.post(url, data, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      if (response.success) {
        setSuccess("Attachment uploaded successfully");
        await fetchAttachments(selectedTicket.id);
      } else {
        setAttachmentError(response.message || "Unable to upload attachment");
      }
    } catch (err) {
      setAttachmentError(getErrorMessage(err, "Unable to upload attachment"));
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleDeleteAttachment = async (attachment) => {
    if (!selectedTicket?.id || !attachment?.id) return;

    if (!window.confirm(`Delete "${attachment.file_name}"?`)) return;

    setDeletingAttachmentId(attachment.id);
    setAttachmentError("");

    try {
      const url = APIPATHS.deleteTicketAttachment
        .replace(":ticketId", selectedTicket.id)
        .replace(":attachmentId", attachment.id);

      const response = await api.delete(url);

      if (response.success) {
        setAttachments((previous) =>
          previous.filter((item) => item.id !== attachment.id),
        );
        setSuccess("Attachment deleted successfully");
      } else {
        setAttachmentError(response.message || "Unable to delete attachment");
      }
    } catch (err) {
      setAttachmentError(getErrorMessage(err, "Unable to delete attachment"));
    } finally {
      setDeletingAttachmentId(null);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!formData.title.trim()) {
      setError("Issue summary is required");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        type: formData.type,
        status: formData.status,
        priority: formData.priority,
        assigneeIds: selectedAssigneeIds,
        teamId: null,
        parentTicketId: null,
        sprintId: formData.sprintId || null,
        dueDate: formData.dueDate || null,
        storyPoints:
          formData.storyPoints === "" ? null : Number(formData.storyPoints),
      };

      const response = await api.post(APIPATHS.createTicket, payload);

      if (response.success) {
        setSuccess("Issue created successfully");
        setFormData(INITIAL_FORM);
        setSelectedAssigneeIds([]);
        setMemberSearch("");
        setShowCreateModal(false);
        setPagination((previous) => ({ ...previous, page: 1 }));
      } else {
        setError(response.message || "Unable to create issue");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create issue"));
    } finally {
      setSubmitting(false);
    }
  };

  // Update ticket status through the API.
  const handleStatusChange = async (ticketId, status) => {
    if (!ticketId || !status) return false;

    setError("");

    try {
      const url = APIPATHS.updateTicket.replace(":ticketId", ticketId);
      const response = await api.patch(url, { status });

      if (response.success) {
        setTickets((previous) =>
          previous.map((ticket) =>
            ticket.id === ticketId ? { ...ticket, status } : ticket,
          ),
        );

        setSelectedTicket((previous) =>
          previous?.id === ticketId ? { ...previous, status } : previous,
        );

        return true;
      }

      setError(response.message || "Unable to update status");
      return false;
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update status"));
      return false;
    }
  };

  // Drag and drop handlers.
  const handleDragStart = (event, ticket) => {
    if (updatingTicketId) {
      event.preventDefault();
      return;
    }

    setDraggedTicketId(ticket.id);

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", ticket.id);
  };

  const handleDragEnd = () => {
    setDraggedTicketId(null);
    setDragOverStatus(null);
  };

  const handleDragOver = (event, status) => {
    event.preventDefault();

    if (!draggedTicketId || updatingTicketId) return;

    event.dataTransfer.dropEffect = "move";
    setDragOverStatus(status);
  };

  const handleDragLeave = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setDragOverStatus(null);
    }
  };

  const handleDrop = async (event, newStatus) => {
    event.preventDefault();

    const ticketId =
      event.dataTransfer.getData("text/plain") || draggedTicketId;

    setDragOverStatus(null);
    setDraggedTicketId(null);

    if (!ticketId || updatingTicketId) return;

    const draggedTicket = tickets.find((ticket) => ticket.id === ticketId);

    if (!draggedTicket || draggedTicket.status === newStatus) return;

    setUpdatingTicketId(ticketId);

    try {
      await handleStatusChange(ticketId, newStatus);
    } finally {
      setUpdatingTicketId(null);
    }
  };

  const handleDeleteTicket = async (ticketId) => {
    if (!window.confirm("Delete this issue permanently?")) return;

    setError("");

    try {
      const url = APIPATHS.deleteTicket.replace(":ticketId", ticketId);
      const response = await api.delete(url);

      if (response.success) {
        setTickets((previous) =>
          previous.filter((ticket) => ticket.id !== ticketId),
        );
        setSuccess("Issue deleted successfully");

        if (selectedTicket?.id === ticketId) {
          closeViewModal();
        }
      } else {
        setError(response.message || "Unable to delete issue");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete issue"));
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const openCreateModal = (status) => {
    setFormData({
      ...INITIAL_FORM,
      status: status || "Backlog",
    });
    setSelectedAssigneeIds([]);
    setMemberSearch("");
    setShowCreateModal(true);
    setError("");
  };

  const clearFilters = () => {
    setSearch("");
    setPriorityFilter("");
    setTypeFilter("");
    setSprintFilter("");
    setAssigneeFilter("");
    setPagination((previous) => ({ ...previous, page: 1 }));
  };

  const hasFilters =
    search || priorityFilter || typeFilter || sprintFilter || assigneeFilter;

  const openTicketPage = (ticketId, newTab = false) => {
    const url = `/tickets/${ticketId}`;

    if (newTab) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }

    window.location.href = url;
  };

  const renderAssignees = (assignees) => {
    if (!assignees?.length) {
      return <span className="text-[11px] text-gray-400">Unassigned</span>;
    }

    return (
      <div className="flex items-center gap-1.5">
        <div className="flex -space-x-2">
          {assignees.slice(0, 3).map((assignee) => (
            <div
              key={assignee.id}
              title={getMemberLabel(assignee)}
              className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-indigo-100 text-[9px] font-semibold text-indigo-700"
            >
              {assignee.profile_picture ? (
                <img
                  src={assignee.profile_picture}
                  alt={getMemberLabel(assignee)}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(assignee)
              )}
            </div>
          ))}
        </div>

        <span className="max-w-[110px] truncate text-[10px] text-gray-500">
          {assignees.length === 1
            ? getMemberLabel(assignees[0])
            : `${assignees.length} assignees`}
        </span>
      </div>
    );
  };

  const renderTicketCard = (ticket) => (
    <article
      key={ticket.id}
      draggable={!updatingTicketId}
      onDragStart={(event) => handleDragStart(event, ticket)}
      onDragEnd={handleDragEnd}
      className={`group rounded-lg border border-gray-200 bg-white p-3 shadow-sm transition hover:border-indigo-300 hover:shadow-md ${
        updatingTicketId === ticket.id
          ? "cursor-wait opacity-60"
          : "cursor-grab active:cursor-grabbing"
      } ${draggedTicketId === ticket.id ? "opacity-40" : ""}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-gray-500">
          {TYPE_ICONS[ticket.type] || "☐"} {ticket.ticket_key}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openTicketPage(ticket.id)}
            title="View issue"
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
          >
            View
          </button>

          <button
            type="button"
            onClick={() => handleDeleteTicket(ticket.id)}
            title="Delete issue"
            className="text-gray-300 transition hover:text-red-500"
          >
            ×
          </button>
        </div>
      </div>

      <h3 className="mb-3 text-sm font-medium leading-5 text-gray-800">
        {ticket.title}
      </h3>

      {ticket.description && (
        <p className="mb-3 line-clamp-2 whitespace-pre-line text-xs leading-5 text-gray-500">
          {ticket.description}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded px-2 py-1 text-[10px] font-semibold ${
            PRIORITY_STYLES[ticket.priority] || ""
          }`}
        >
          {ticket.priority}
        </span>

        <span className="rounded bg-gray-100 px-2 py-1 text-[10px] text-gray-600">
          {ticket.type}
        </span>

        {ticket.story_points !== null && ticket.story_points !== undefined && (
          <span className="ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-gray-100 px-1.5 text-[10px] font-semibold text-gray-600">
            {ticket.story_points}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
        <div className="flex min-w-0 flex-col gap-2">
          {ticket.due_date && (
            <div className="flex items-center gap-1 text-xs text-gray-400">
              <span>◷</span>
              <span>{formatDate(ticket.due_date)}</span>
            </div>
          )}

          {renderAssignees(ticket.assignees)}
        </div>

        <select
          value={ticket.status}
          disabled={updatingTicketId === ticket.id}
          onChange={(e) => handleStatusChange(ticket.id, e.target.value)}
          className="max-w-[130px] cursor-pointer rounded border-0 bg-transparent text-[10px] font-medium text-gray-500 outline-none hover:bg-gray-50 disabled:cursor-wait disabled:opacity-50"
          aria-label={`Change status for ${ticket.ticket_key}`}
        >
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      {updatingTicketId === ticket.id && (
        <p className="mt-2 text-[10px] font-medium text-indigo-600">
          Updating status...
        </p>
      )}
    </article>
  );

  return (
    <div className="min-h-screen max-h-[100vh] overflow-y-auto text-gray-800 pb-[10rem]">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="mt-6 flex flex-wrap items-center gap-6 border-b border-gray-100">
          <button
            type="button"
            onClick={() => setView("list")}
            className={`pb-3 text-sm font-medium ${
              view === "list"
                ? "border-b-2 border-indigo-600 text-indigo-600"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            List
          </button>

          <button
            type="button"
            onClick={() => setView("board")}
            className={`pb-3 text-sm font-medium ${
              view === "board"
                ? "border-b-2 border-indigo-600 text-indigo-600"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            Board view
          </button>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal()}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          + Create issue
        </button>
      </div>

      <main className="mx-auto">
        {error && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
            <button type="button" onClick={() => setError("")}>
              ×
            </button>
          </div>
        )}

        {success && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {success}
            <button type="button" onClick={() => setSuccess("")}>
              ×
            </button>
          </div>
        )}

        <div className="mb-6 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 lg:max-w-xs">
              <span className="absolute left-3 top-2.5 text-gray-400">⌕</span>
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPagination((previous) => ({ ...previous, page: 1 }));
                }}
                placeholder="Search issues or assignees..."
                className="w-full rounded-md border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <select
              value={assigneeFilter}
              onChange={(e) => {
                setAssigneeFilter(e.target.value);
                setPagination((previous) => ({ ...previous, page: 1 }));
              }}
              className="max-w-[190px] rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">All assignees</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {getMemberLabel(member)}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPagination((previous) => ({ ...previous, page: 1 }));
              }}
              className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">Priority</option>
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPagination((previous) => ({ ...previous, page: 1 }));
              }}
              className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">Issue type</option>
              {TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <select
              value={sprintFilter}
              onChange={(e) => {
                setSprintFilter(e.target.value);
                setPagination((previous) => ({ ...previous, page: 1 }));
              }}
              className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">All sprints</option>
              {sprints.map((sprint) => (
                <option key={sprint.id} value={sprint.id}>
                  {sprint.name}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-2 py-2 text-xs font-medium text-indigo-600 hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="rounded-lg border border-gray-200 bg-white p-16 text-center text-sm text-gray-500">
            Loading issues...
          </div>
        ) : view === "board" ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
            {STATUSES.map((status) => (
              <section key={status} className="min-w-0">
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        status === "Done"
                          ? "bg-emerald-500"
                          : status === "In Progress"
                            ? "bg-amber-500"
                            : status === "In Review"
                              ? "bg-violet-500"
                              : status === "To Do"
                                ? "bg-blue-500"
                                : "bg-slate-400"
                      }`}
                    />

                    <h2 className="text-xs font-bold uppercase tracking-wide text-gray-600">
                      {status}
                    </h2>

                    <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                      {groupedTickets[status]?.length || 0}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openCreateModal(status)}
                    className="rounded p-1 text-lg leading-none text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                    title={`Create issue in ${status}`}
                  >
                    +
                  </button>
                </div>

                <div
                  onDragOver={(event) => handleDragOver(event, status)}
                  onDragLeave={handleDragLeave}
                  onDrop={(event) => handleDrop(event, status)}
                  className={`flex min-h-[300px] flex-col gap-3 rounded-lg p-2 transition-colors duration-150 ${
                    dragOverStatus === status && draggedTicketId
                      ? "bg-indigo-100 ring-2 ring-inset ring-indigo-400"
                      : "bg-[#ebecf0]"
                  }`}
                >
                  {groupedTickets[status]?.length ? (
                    groupedTickets[status].map(renderTicketCard)
                  ) : (
                    <div
                      className={`flex flex-1 items-center justify-center rounded-md border border-dashed p-5 text-center text-xs transition-colors ${
                        dragOverStatus === status && draggedTicketId
                          ? "border-indigo-400 text-indigo-600"
                          : "border-gray-300 text-gray-400"
                      }`}
                    >
                      {dragOverStatus === status && draggedTicketId
                        ? "Drop issue here"
                        : "No issues"}
                    </div>
                  )}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
            <div className="min-w-[900px]">
              <div className="grid grid-cols-[minmax(180px,2fr)_80px_90px_120px_100px_minmax(150px,1fr)] gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                <span>Issue</span>
                <span>Type</span>
                <span>Priority</span>
                <span>Status</span>
                <span>Due date</span>
                <span>Assignees</span>
              </div>

              {tickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="grid grid-cols-[minmax(180px,2fr)_80px_90px_120px_100px_minmax(150px,1fr)] items-center gap-3 border-b border-gray-100 px-4 py-3 text-sm hover:bg-gray-50"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-gray-400">{ticket.ticket_key}</p>
                    <button
                      type="button"
                      onClick={() => openViewModal(ticket)}
                      className="truncate text-left font-medium text-gray-800 hover:text-indigo-600"
                    >
                      {ticket.title}
                    </button>
                  </div>

                  <span className="text-xs text-gray-600">{ticket.type}</span>

                  <span
                    className={`text-xs font-medium ${
                      PRIORITY_STYLES[ticket.priority] || ""
                    }`}
                  >
                    {ticket.priority}
                  </span>

                  <select
                    value={ticket.status}
                    onChange={(e) =>
                      handleStatusChange(ticket.id, e.target.value)
                    }
                    className={`w-fit rounded px-2 py-1 text-xs font-medium ${
                      STATUS_STYLES[ticket.status] || ""
                    }`}
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>

                  <span className="text-xs text-gray-500">
                    {formatDate(ticket.due_date) || "—"}
                  </span>

                  {renderAssignees(ticket.assignees)}
                </div>
              ))}

              {tickets.length === 0 && (
                <div className="p-12 text-center text-sm text-gray-500">
                  No issues found.
                </div>
              )}
            </div>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="mt-5 flex items-center justify-between">
            <p className="text-xs text-gray-500">
              Page {pagination.page} of {pagination.totalPages}
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1 || loading}
                onClick={() =>
                  setPagination((previous) => ({
                    ...previous,
                    page: previous.page - 1,
                  }))
                }
                className="rounded-md border border-gray-300 bg-white px-3 py-2 text-xs disabled:opacity-40"
              >
                Previous
              </button>

              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() =>
                  setPagination((previous) => ({
                    ...previous,
                    page: previous.page + 1,
                  }))
                }
                className="rounded-md border border-gray-300 bg-white px-3 py-2 text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </main>

      {/* View Ticket Modal */}
      {showViewModal && selectedTicket && (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeViewModal();
          }}
        >
          <div className="my-4 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <p className="text-xs font-medium text-gray-400">
                  {selectedTicket.ticket_key}
                </p>
                <h2 className="text-lg font-semibold text-gray-900">
                  Issue details
                </h2>
              </div>

              <button
                type="button"
                onClick={closeViewModal}
                className="text-2xl text-gray-400 hover:text-gray-700"
              >
                ×
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6">
              <h3 className="mb-4 break-words text-xl font-semibold text-gray-900">
                {selectedTicket.title}
              </h3>

              <div className="mb-6 flex flex-wrap gap-2">
                <span
                  className={`rounded px-3 py-1.5 text-xs font-semibold ${
                    STATUS_STYLES[selectedTicket.status] ||
                    "bg-gray-100 text-gray-700"
                  }`}
                >
                  {selectedTicket.status}
                </span>

                <span
                  className={`rounded px-3 py-1.5 text-xs font-semibold ${
                    PRIORITY_STYLES[selectedTicket.priority] || ""
                  }`}
                >
                  {selectedTicket.priority} priority
                </span>

                <span className="rounded bg-gray-100 px-3 py-1.5 text-xs text-gray-600">
                  {selectedTicket.type}
                </span>
              </div>

              <div className="mb-6">
                <h4 className="mb-2 text-sm font-semibold text-gray-700">
                  Description
                </h4>

                <div className="min-h-20 rounded-lg border border-gray-200 bg-gray-50 p-4">
                  {selectedTicket.description ? (
                    <p className="whitespace-pre-wrap break-words text-sm leading-6 text-gray-600">
                      {selectedTicket.description}
                    </p>
                  ) : (
                    <p className="text-sm italic text-gray-400">
                      No description provided.
                    </p>
                  )}
                </div>
              </div>

              <div className="mb-6">
                <h4 className="mb-2 text-sm font-semibold text-gray-700">
                  Assignees
                </h4>

                {selectedTicket.assignees?.length ? (
                  <div className="space-y-2">
                    {selectedTicket.assignees.map((assignee) => (
                      <div
                        key={assignee.id}
                        className="flex items-center gap-3 rounded-lg border border-gray-100 p-3"
                      >
                        <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                          {assignee.profile_picture ? (
                            <img
                              src={assignee.profile_picture}
                              alt={getMemberLabel(assignee)}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(assignee)
                          )}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-gray-800">
                            {getMemberLabel(assignee)}
                          </p>
                          <p className="truncate text-xs text-gray-400">
                            {assignee.email || ""}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">No assignees.</p>
                )}
              </div>

              <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-gray-200 p-3">
                  <p className="mb-1 text-xs text-gray-400">Due date</p>
                  <p className="text-sm font-medium text-gray-700">
                    {formatDate(selectedTicket.due_date) || "Not set"}
                  </p>
                </div>

                <div className="rounded-lg border border-gray-200 p-3">
                  <p className="mb-1 text-xs text-gray-400">Story points</p>
                  <p className="text-sm font-medium text-gray-700">
                    {selectedTicket.story_points ?? "Not set"}
                  </p>
                </div>

                <div className="rounded-lg border border-gray-200 p-3">
                  <p className="mb-1 text-xs text-gray-400">Sprint</p>
                  <p className="text-sm font-medium text-gray-700">
                    {selectedTicket.sprint_name || "No sprint"}
                  </p>
                </div>

                <div className="rounded-lg border border-gray-200 p-3">
                  <p className="mb-1 text-xs text-gray-400">Created</p>
                  <p className="text-sm font-medium text-gray-700">
                    {formatDate(selectedTicket.created_at) || "Not available"}
                  </p>
                </div>
              </div>

              {/* Attachments */}
              <div className="border-t border-gray-200 pt-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800">
                      Attachments
                    </h4>
                    <p className="mt-0.5 text-xs text-gray-400">
                      Upload files related to this issue. Maximum size: 10 MB.
                    </p>
                  </div>

                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-md bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700">
                    {uploadingAttachment ? "Uploading..." : "+ Add file"}
                    <input
                      type="file"
                      className="hidden"
                      disabled={uploadingAttachment}
                      onChange={handleAttachmentUpload}
                      accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.txt,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                    />
                  </label>
                </div>

                {attachmentError && (
                  <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {attachmentError}
                  </div>
                )}

                {attachmentsLoading ? (
                  <div className="rounded-lg border border-gray-200 p-5 text-center text-xs text-gray-400">
                    Loading attachments...
                  </div>
                ) : attachments.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center">
                    <p className="text-2xl">📎</p>
                    <p className="mt-2 text-sm font-medium text-gray-600">
                      No attachments yet
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      Add a file to keep relevant documents with this issue.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {attachments.map((attachment) => (
                      <div
                        key={attachment.id}
                        className="flex items-center gap-3 rounded-lg border border-gray-200 p-3"
                      >
                        <span className="text-xl">
                          {getAttachmentIcon(attachment.file_name)}
                        </span>

                        <div className="min-w-0 flex-1">
                          <a
                            href={attachment.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="block truncate text-sm font-medium text-indigo-600 hover:underline"
                          >
                            {attachment.file_name || "Attachment"}
                          </a>

                          <p className="mt-0.5 text-[11px] text-gray-400">
                            {formatFileSize(attachment.file_size)}
                            {attachment.created_at
                              ? ` · ${formatDate(attachment.created_at)}`
                              : ""}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={deletingAttachmentId === attachment.id}
                          onClick={() => handleDeleteAttachment(attachment)}
                          className="shrink-0 rounded px-2 py-1 text-xs text-red-500 hover:bg-red-50 disabled:opacity-50"
                        >
                          {deletingAttachmentId === attachment.id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex shrink-0 justify-end border-t border-gray-200 px-6 py-4">
              <button
                type="button"
                onClick={closeViewModal}
                className="rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Ticket Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setShowCreateModal(false);
            }
          }}
        >
          <div className="my-4 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Create issue
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Add a new issue to your project.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                disabled={submitting}
                className="text-2xl text-gray-400 hover:text-gray-700"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleCreateTicket}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6"
            >
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Summary *
                  </label>

                  <input
                    name="title"
                    value={formData.title}
                    onChange={handleFormChange}
                    placeholder="What needs to be done?"
                    required
                    className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Description
                  </label>

                  <div className="overflow-hidden rounded-md border border-gray-300 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100">
                    <div className="flex items-center gap-1 border-b border-gray-200 bg-gray-50 px-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => addDescriptionPrefix("- ")}
                        className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-200"
                        title="Add bullet"
                      >
                        • Bullet list
                      </button>

                      <button
                        type="button"
                        onClick={() => addDescriptionPrefix("1. ")}
                        className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-200"
                        title="Add numbered list"
                      >
                        1. Numbered list
                      </button>
                    </div>

                    <textarea
                      name="description"
                      value={formData.description}
                      onChange={handleFormChange}
                      rows={5}
                      placeholder="Add more details..."
                      className="w-full resize-y border-0 px-3 py-2.5 text-sm outline-none focus:ring-0"
                    />
                  </div>

                  <p className="mt-1 text-[11px] text-gray-400">
                    List formatting is saved as plain text.
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Assignees
                  </label>

                  <div className="rounded-md border border-gray-200">
                    <div className="border-b border-gray-100 p-2">
                      <input
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Search members by name or email..."
                        className="w-full rounded border border-gray-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="max-h-44 overflow-y-auto p-2">
                      {membersLoading ? (
                        <p className="p-3 text-center text-xs text-gray-400">
                          Loading members...
                        </p>
                      ) : filteredMembers.length === 0 ? (
                        <p className="p-3 text-center text-xs text-gray-400">
                          No members found.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {filteredMembers.map((member) => (
                            <label
                              key={member.id}
                              className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-gray-50"
                            >
                              <input
                                type="checkbox"
                                checked={selectedAssigneeIds.includes(
                                  member.id,
                                )}
                                onChange={() => toggleAssignee(member.id)}
                                className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                              />

                              <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-[10px] font-semibold text-indigo-700">
                                {member.profile_picture ? (
                                  <img
                                    src={member.profile_picture}
                                    alt={getMemberLabel(member)}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  getInitials(member)
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium text-gray-800">
                                  {getMemberLabel(member)}
                                </p>
                                <p className="truncate text-[10px] text-gray-400">
                                  {member.email}
                                </p>
                              </div>

                              {member.role && (
                                <span className="text-[10px] capitalize text-gray-400">
                                  {member.role}
                                </span>
                              )}
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="border-t border-gray-100 px-3 py-2 text-[11px] text-gray-500">
                      {selectedAssigneeIds.length} member
                      {selectedAssigneeIds.length === 1 ? "" : "s"} selected
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                      Issue type
                    </label>

                    <select
                      name="type"
                      value={formData.type}
                      onChange={handleFormChange}
                      className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm"
                    >
                      {TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                      Priority
                    </label>

                    <select
                      name="priority"
                      value={formData.priority}
                      onChange={handleFormChange}
                      className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm"
                    >
                      {PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                      Status
                    </label>

                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleFormChange}
                      className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm"
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                      Sprint
                    </label>

                    <select
                      name="sprintId"
                      value={formData.sprintId}
                      onChange={handleFormChange}
                      className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="">No sprint</option>
                      {sprints
                        .filter((sprint) => sprint.status !== "Completed")
                        .map((sprint) => (
                          <option key={sprint.id} value={sprint.id}>
                            {sprint.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                      Due date
                    </label>

                    <input
                      type="date"
                      name="dueDate"
                      value={formData.dueDate}
                      onChange={handleFormChange}
                      className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                      Story points
                    </label>

                    <input
                      type="number"
                      min="0"
                      name="storyPoints"
                      value={formData.storyPoints}
                      onChange={handleFormChange}
                      placeholder="e.g. 3"
                      className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting ? "Creating..." : "Create issue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Tickets;
