import Mention from "@tiptap/extension-mention";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import DOMPurify from "dompurify";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ExternalLink,
  File,
  FileText,
  Flag,
  Layers,
  Loader2,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  Send,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../../services/api";
import APIPATHS from "../../utils/APIPATHS";

const STATUSES = ["Backlog", "To Do", "In Progress", "In Review", "Done"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const TYPES = ["Epic", "Story", "Task", "Bug", "Subtask"];

// Replace dynamic parameters in API paths.
const buildApiPath = (path, params = {}) => {
  return Object.entries(params).reduce(
    (url, [key, value]) =>
      url.replace(`:${key}`, encodeURIComponent(String(value))),
    path,
  );
};

const getErrorMessage = (error) =>
  error?.response?.data?.message || error?.message || "Something went wrong.";

const getData = (response) => response?.data?.data ?? response?.data ?? {};

const getArray = (response, keys = []) => {
  const data = getData(response);

  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  return [];
};

const getTicketField = (ticket, camelCase, snakeCase) =>
  ticket?.[camelCase] ?? ticket?.[snakeCase];

const getMemberId = (member) =>
  member?.id || member?.memberId || member?.member_id || member?._id;

const getMemberName = (member) =>
  member?.name ||
  member?.fullName ||
  member?.full_name ||
  member?.email ||
  member?.author_email ||
  "Member";

const formatDate = (date) => {
  if (!date) return "Not set";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "Not set";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const toDateInputValue = (date) => {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  return parsedDate.toISOString().slice(0, 10);
};

const formatFileSize = (bytes = 0) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const isImage = (file) =>
  file?.fileType?.startsWith("image/") ||
  /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(file?.fileName || file?.name || "");

const isPdf = (file) =>
  file?.fileType === "application/pdf" ||
  /\.pdf$/i.test(file?.fileName || file?.name || "");

const getFileUrl = (file) => file?.fileUrl || file?.file_url || file?.url || "";

function RichEditor({
  value,
  onChange,
  members = [],
  placeholder = "Write something...",
  minHeight = "130px",
}) {
  const membersRef = useRef(members);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    membersRef.current = members;
    onChangeRef.current = onChange;
  }, [members, onChange]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder }),
      Mention.configure({
        HTMLAttributes: { class: "ticket-mention" },
        suggestion: {
          char: "@",
          items: ({ query }) =>
            membersRef.current
              .filter((member) =>
                getMemberName(member)
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .slice(0, 6),

          render: () => {
            let element;
            let currentItems = [];
            let selectedIndex = 0;
            let command;

            const selectItem = (index) => {
              const item = currentItems[index];
              if (item) command?.(item);
            };

            const updatePosition = (props) => {
              const rect = props.clientRect?.();

              if (!rect || !element) return;

              element.style.position = "fixed";
              element.style.left = `${rect.left}px`;
              element.style.top = `${rect.bottom + 6}px`;
            };

            const renderItems = () => {
              if (!element) return;

              element.innerHTML = "";

              if (!currentItems.length) {
                const empty = document.createElement("div");
                empty.className = "px-3 py-2 text-sm text-gray-500";
                empty.textContent = "No members found";
                element.appendChild(empty);
                return;
              }

              currentItems.forEach((item, index) => {
                const button = document.createElement("button");

                button.type = "button";
                button.className =
                  "block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-gray-100";

                if (index === selectedIndex) {
                  button.classList.add("bg-gray-100");
                }

                button.textContent = getMemberName(item);

                button.addEventListener("mousedown", (event) => {
                  event.preventDefault();
                  selectItem(index);
                });

                element.appendChild(button);
              });
            };

            return {
              onStart: (props) => {
                currentItems = props.items;
                command = props.command;
                selectedIndex = 0;

                element = document.createElement("div");
                element.className =
                  "z-50 min-w-52 rounded-lg border border-gray-200 bg-white p-1 shadow-xl";

                document.body.appendChild(element);

                renderItems();
                updatePosition(props);
              },

              onUpdate: (props) => {
                currentItems = props.items;
                command = props.command;
                selectedIndex = 0;

                renderItems();
                updatePosition(props);
              },

              onKeyDown: ({ event }) => {
                if (!currentItems.length) {
                  return event.key === "Escape";
                }

                if (event.key === "ArrowDown") {
                  selectedIndex = (selectedIndex + 1) % currentItems.length;
                  renderItems();
                  return true;
                }

                if (event.key === "ArrowUp") {
                  selectedIndex =
                    (selectedIndex - 1 + currentItems.length) %
                    currentItems.length;
                  renderItems();
                  return true;
                }

                if (event.key === "Enter") {
                  selectItem(selectedIndex);
                  return true;
                }

                if (event.key === "Escape") return true;

                return false;
              },

              onExit: () => {
                element?.remove();
                element = null;
              },
            };
          },
        },
      }),
    ],

    content: value || "",

    onUpdate: ({ editor: currentEditor }) => {
      onChangeRef.current?.(currentEditor.getHTML());
    },

    editorProps: {
      attributes: {
        class:
          "prose prose-sm max-w-none px-3 py-2 outline-none [&_p]:my-2 [&_ul]:list-disc [&_ol]:list-decimal",
        style: `min-height: ${minHeight}`,
      },
    },
  });

  useEffect(() => {
    if (!editor || editor.isFocused) return;

    const current = editor.getHTML();

    if ((value || "") !== current) {
      editor.commands.setContent(value || "", false);
    }
  }, [editor, value]);

  return (
    <div className="overflow-visible rounded-lg border border-gray-200 bg-white">
      <div className="flex flex-wrap gap-1 border-b border-gray-100 px-2 py-1.5">
        {[
          ["Bold", () => editor?.chain().focus().toggleBold().run()],
          ["Italic", () => editor?.chain().focus().toggleItalic().run()],
          [
            "H2",
            () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
          ],
          ["• List", () => editor?.chain().focus().toggleBulletList().run()],
          ["1. List", () => editor?.chain().focus().toggleOrderedList().run()],
        ].map(([label, action]) => (
          <button
            key={label}
            type="button"
            onClick={action}
            disabled={!editor}
            className="rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 disabled:opacity-50"
          >
            {label}
          </button>
        ))}
      </div>

      <EditorContent editor={editor} />
    </div>
  );
}

function AttachmentPreview({ file, onRemove, removable = false }) {
  const url = file.previewUrl || getFileUrl(file);
  const fileName = file.fileName || file.name || "Attachment";

  return (
    <div className="group overflow-hidden rounded-lg border border-gray-200 bg-white">
      {isImage(file) && url ? (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={fileName} className="h-36 w-full object-cover" />
        </a>
      ) : isPdf(file) && url ? (
        <iframe title={fileName} src={url} className="h-36 w-full bg-gray-50" />
      ) : (
        <div className="flex h-36 items-center justify-center bg-gray-50">
          {isPdf(file) ? (
            <FileText className="h-10 w-10 text-red-500" />
          ) : (
            <File className="h-10 w-10 text-gray-400" />
          )}
        </div>
      )}

      <div className="flex items-center gap-2 p-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-gray-800">
            {fileName}
          </p>
          <p className="text-xs text-gray-500">
            {formatFileSize(file.fileSize || file.file_size || file.size)}
          </p>
        </div>

        {url && (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="rounded p-1.5 text-gray-500 hover:bg-gray-100"
            title="Open attachment"
          >
            <ExternalLink size={16} />
          </a>
        )}

        {removable && (
          <button
            type="button"
            onClick={onRemove}
            className="rounded p-1.5 text-red-500 hover:bg-red-50"
            title="Remove"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

function AssigneeDropdown({
  members = [],
  selectedIds = [],
  onChange,
  onSave,
  loading = false,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef(null);

  const selectedMembers = members.filter((member) =>
    selectedIds.includes(String(getMemberId(member))),
  );

  const filteredMembers = members.filter((member) =>
    getMemberName(member).toLowerCase().includes(search.toLowerCase()),
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!dropdownRef.current?.contains(event.target)) {
        setOpen(false);
        setSearch("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const toggleMember = (memberId) => {
    const id = String(memberId);

    const nextIds = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];

    onChange(nextIds);
  };

  const removeMember = (memberId) => {
    onChange(selectedIds.filter((id) => id !== String(memberId)));
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <div className="mb-2 flex flex-wrap gap-2">
        {selectedMembers.map((member) => {
          const id = String(getMemberId(member));

          return (
            <span
              key={id}
              className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700"
            >
              {getMemberName(member)}

              <button
                type="button"
                disabled={loading}
                onClick={() => removeMember(id)}
                className="rounded-full hover:text-red-600"
              >
                <X size={13} />
              </button>
            </span>
          );
        })}
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={() => setOpen((previous) => !previous)}
        className="flex w-full items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 hover:border-gray-300"
      >
        <span>
          {loading
            ? "Updating assignees..."
            : selectedIds.length
              ? `${selectedIds.length} member(s) selected`
              : "Select assignees"}
        </span>

        <span className="text-gray-400">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
          <div className="border-b border-gray-100 p-2">
            <input
              autoFocus
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search members..."
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-400"
            />
          </div>

          <div className="max-h-52 overflow-y-auto p-1">
            {filteredMembers.length ? (
              filteredMembers.map((member) => {
                const id = String(getMemberId(member));
                const checked = selectedIds.includes(id);

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleMember(id)}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-gray-50"
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        checked
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-gray-300"
                      }`}
                    >
                      {checked && <Check size={11} />}
                    </span>

                    <span className="min-w-0 flex-1 truncate text-sm text-gray-700">
                      {getMemberName(member)}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="px-3 py-5 text-center text-sm text-gray-400">
                No members found.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-gray-100 p-2">
            <button
              type="button"
              onClick={() => {
                onChange([]);
              }}
              className="px-2 py-1.5 text-xs text-gray-500 hover:text-red-600"
            >
              Clear all
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                await onSave();
                setOpen(false);
                setSearch("");
              }}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? "Saving..." : "Apply"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TicketDetails() {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [members, setMembers] = useState([]);
  const [sprints, setSprints] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [uploading, setUploading] = useState(false);

  const [editingDescription, setEditingDescription] = useState(false);
  const [description, setDescription] = useState("");

  const [showSprintForm, setShowSprintForm] = useState(false);
  const [sprintForm, setSprintForm] = useState({
    name: "",
    goal: "",
    startDate: "",
    endDate: "",
  });
  const [creatingSprint, setCreatingSprint] = useState(false);

  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState([]);
  const [updatingAssignees, setUpdatingAssignees] = useState(false);

  const organization = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("org") || "{}");
    } catch {
      return {};
    }
  }, []);

  // GET TICKET DETAILS
  const fetchTicket = useCallback(async () => {
    const url = buildApiPath(APIPATHS.getTicketById, { ticketId });
    const response = await api.get(url);

    const data = getData(response);
    const currentTicket = data?.ticket || data;

    if (!currentTicket || typeof currentTicket !== "object") {
      throw new Error("Invalid ticket response.");
    }

    setTicket(currentTicket);
    setDescription(currentTicket.description || "");

    const currentAssignees = currentTicket.assignees || [];

    setSelectedAssigneeIds(currentAssignees.map(getMemberId).filter(Boolean));
  }, [ticketId]);

  // GET TICKET COMMENTS
  const fetchComments = useCallback(async () => {
    try {
      const url = buildApiPath(APIPATHS.getTicketComments, { ticketId });

      const response = await api.get(url);

      const result = getArray(response, ["comments"]);
      setComments(result);
    } catch (error) {
      console.error("Comments fetch failed:", error);
      setComments([]);
    }
  }, [ticketId]);

  // GET TICKET ATTACHMENTS
  const fetchAttachments = useCallback(async () => {
    try {
      const url = buildApiPath(APIPATHS.getTicketAttachments, { ticketId });

      const response = await api.get(url);
      const result = getArray(response, ["attachments", "files"]);

      setAttachments(result);
    } catch (error) {
      console.error("Attachments fetch failed:", error);
      setAttachments([]);
    }
  }, [ticketId]);

  // GET ORGANIZATION MEMBERS
  const fetchMembers = useCallback(async () => {
    try {
      const orgData = JSON.parse(localStorage.getItem("org"));
      const orgId = orgData.id;
      const response = await api.get(`${APIPATHS.getAllMember}/${orgId}`);
      const result = getArray(response, ["members", "users"]);
      setMembers(result);
    } catch (error) {
      console.error("Members fetch failed:", error);
      setMembers([]);
    }
  }, []);

  // GET TICKET SPRINTS
  const fetchSprints = useCallback(async () => {
    try {
      const response = await api.get(APIPATHS.getTicketSprints);
      const result = getArray(response, ["sprints"]);

      setSprints(result);
    } catch (error) {
      console.error("Sprints fetch failed:", error);
      setSprints([]);
    }
  }, []);

  const loadPage = useCallback(async () => {
    setLoading(true);

    try {
      await fetchTicket();

      await Promise.allSettled([
        fetchComments(),
        fetchAttachments(),
        fetchMembers(),
        fetchSprints(),
      ]);
    } catch (error) {
      console.error("Ticket page loading failed:", error);
      alert(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [
    fetchTicket,
    fetchComments,
    fetchAttachments,
    fetchMembers,
    fetchSprints,
  ]);

  useEffect(() => {
    loadPage();
  }, [loadPage]);

  // UPDATE TICKET
  const updateTicket = async (payload) => {
    setSaving(true);

    try {
      const url = buildApiPath(APIPATHS.updateTicket, { ticketId });

      await api.patch(url, payload);
      await fetchTicket();

      return true;
    } catch (error) {
      console.error("Ticket update failed:", error);
      alert(getErrorMessage(error));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveDescription = async () => {
    const success = await updateTicket({ description });

    if (success) {
      setEditingDescription(false);
    }
  };

  // UPDATE TICKET ASSIGNEES
  const updateAssignees = async (nextIds = selectedAssigneeIds) => {
    setUpdatingAssignees(true);

    try {
      const url = buildApiPath(APIPATHS.updateTicketAssignees, {
        ticketId,
      });

      await api.put(url, {
        assigneeIds: nextIds,
      });

      await fetchTicket();
    } catch (error) {
      console.error("Assignees update failed:", error);
      alert(getErrorMessage(error));
    } finally {
      setUpdatingAssignees(false);
    }
  };

  const handleAssigneeChange = (event) => {
    const nextIds = Array.from(
      event.target.selectedOptions,
      (option) => option.value,
    );

    setSelectedAssigneeIds(nextIds);
  };

  // CREATE TICKET COMMENT
  const postComment = async () => {
    const plainText = commentText.replace(/<[^>]*>/g, "").trim();

    if (!plainText) return;

    setPostingComment(true);

    try {
      const url = buildApiPath(APIPATHS.createTicketComment, {
        ticketId,
      });

      await api.post(url, {
        comment: commentText,
      });

      setCommentText("");
      await fetchComments();
    } catch (error) {
      console.error("Comment creation failed:", error);
      alert(getErrorMessage(error));
    } finally {
      setPostingComment(false);
    }
  };

  const handleFileSelection = (event) => {
    const selected = Array.from(event.target.files || []);

    const prepared = selected.map((file) => ({
      file,
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
      previewUrl: URL.createObjectURL(file),
    }));

    setPendingFiles((previous) => [...previous, ...prepared]);
    event.target.value = "";
  };

  const handleUploadPendingFiles = async () => {
    if (!pendingFiles.length) return;

    setUploading(true);

    try {
      for (const item of pendingFiles) {
        const success = await uploadAttachments(item.file);

        if (!success) return;

        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }

      setPendingFiles([]);
    } finally {
      setUploading(false);
    }
  };
  const removePendingFile = (index) => {
    setPendingFiles((previous) => {
      const next = [...previous];
      const [removed] = next.splice(index, 1);

      if (removed?.previewUrl) {
        URL.revokeObjectURL(removed.previewUrl);
      }

      return next;
    });
  };

  // UPLOAD TICKET ATTACHMENT
  const uploadAttachments = async (file) => {
    if (!file || !ticket?.id) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("File size cannot exceed 10 MB");
      return;
    }

    const data = new FormData();
    data.append("file", file);

    setUploading(true);

    try {
      const url = buildApiPath(APIPATHS.addTicketAttachment, {
        ticketId: ticket.id,
      });

      const response = await api.post(url, data);

      const result = response?.data ?? response;

      if (result?.success === false) {
        throw new Error(result.message || "Unable to upload attachment");
      }

      await fetchAttachments();

      return true;
    } catch (error) {
      console.error("Attachment upload failed:", error);
      alert(getErrorMessage(error));
      return false;
    } finally {
      setUploading(false);
    }
  };

  // DELETE TICKET ATTACHMENT
  const deleteAttachment = async (attachmentId) => {
    if (!window.confirm("Delete this attachment?")) return;

    try {
      const url = buildApiPath(APIPATHS.deleteTicketAttachment, {
        ticketId,
        attachmentId,
      });

      await api.delete(url);
      await fetchAttachments();
    } catch (error) {
      console.error("Attachment deletion failed:", error);
      alert(getErrorMessage(error));
    }
  };

  // CREATE TICKET SPRINT
  const createSprint = async (event) => {
    event.preventDefault();
    setCreatingSprint(true);

    try {
      await api.post(APIPATHS.createTicketSprint, sprintForm);

      setSprintForm({
        name: "",
        goal: "",
        startDate: "",
        endDate: "",
      });

      setShowSprintForm(false);
      await fetchSprints();
    } catch (error) {
      console.error("Sprint creation failed:", error);
      alert(getErrorMessage(error));
    } finally {
      setCreatingSprint(false);
    }
  };

  const assignSprint = async (sprintId) => {
    await updateTicket({ sprintId: sprintId || null });
  };

  useEffect(() => {
    return () => {
      pendingFiles.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, [pendingFiles]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="p-8 text-center">
        <p className="text-gray-600">Ticket not found.</p>

        <button
          onClick={() => navigate("/tickets")}
          className="mt-4 text-indigo-600 hover:underline"
        >
          Back to tickets
        </button>
      </div>
    );
  }

  const assignees = ticket.assignees || [];
  const ticketType = getTicketField(ticket, "type", "type") || "Task";
  const ticketPriority =
    getTicketField(ticket, "priority", "priority") || "Medium";
  const ticketStatus = getTicketField(ticket, "status", "status") || "Backlog";
  const ticketDueDate = getTicketField(ticket, "dueDate", "due_date");
  const ticketCreatedAt = getTicketField(ticket, "createdAt", "created_at");
  const ticketStoryPoints = getTicketField(
    ticket,
    "storyPoints",
    "story_points",
  );

  const ticketSprintId =
    ticket.sprintId || ticket.sprint_id || ticket.sprint?.id || "";

  return (
    <div className="min-h-screen max-h-[100vh] overflow-y-auto pb-[10rem]">
      <div className="mx-auto max-w-7xl">
        <button
          onClick={() => navigate("/tickets")}
          className="mb-5 flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft size={17} />
          Back to tickets
        </button>

        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              {ticket.title}
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Created {formatDate(ticketCreatedAt)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={ticketStatus}
              disabled={saving}
              onChange={(event) => updateTicket({ status: event.target.value })}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <select
              value={ticketPriority}
              disabled={saving}
              onChange={(event) =>
                updateTicket({ priority: event.target.value })
              }
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            >
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <main className="min-w-0 space-y-6">
            {/* Description */}
            <section className="rounded-xl border border-gray-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-semibold text-gray-900">Description</h2>

                {!editingDescription ? (
                  <button
                    onClick={() => {
                      setDescription(ticket.description || "");
                      setEditingDescription(true);
                    }}
                    className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setDescription(ticket.description || "");
                        setEditingDescription(false);
                      }}
                      disabled={saving}
                      className="rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                    >
                      Cancel
                    </button>

                    <button
                      onClick={saveDescription}
                      disabled={saving}
                      className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {saving ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Check size={14} />
                      )}
                      Save
                    </button>
                  </div>
                )}
              </div>

              {editingDescription ? (
                <RichEditor
                  value={description}
                  onChange={setDescription}
                  members={members}
                  placeholder="Add a detailed description. Type @ to mention someone."
                  minHeight="220px"
                />
              ) : (
                <div
                  className="ticket-description prose prose-sm max-w-none break-words text-gray-700"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(
                      ticket.description || "<p>No description added.</p>",
                    ),
                  }}
                />
              )}
            </section>

            {/* Attachments */}
            <section className="rounded-xl border border-gray-200 bg-white p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-semibold text-gray-900">
                  <Paperclip size={17} />
                  Attachments ({attachments.length})
                </h2>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm hover:bg-gray-50"
                >
                  <Plus size={15} />
                  Add files
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={handleFileSelection}
                />
              </div>

              {pendingFiles.length > 0 && (
                <div className="mb-5 rounded-lg border border-indigo-100 bg-indigo-50/40 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-gray-800">
                      Preview before uploading ({pendingFiles.length})
                    </p>

                    <button
                      onClick={handleUploadPendingFiles}
                      disabled={uploading}
                      className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-50"
                    >
                      {uploading && (
                        <Loader2 size={14} className="animate-spin" />
                      )}
                      {uploading ? "Uploading..." : "Upload"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {pendingFiles.map((file, index) => (
                      <AttachmentPreview
                        key={`${file.fileName}-${index}`}
                        file={file}
                        removable
                        onRemove={() => removePendingFile(index)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {attachments.length ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {attachments.map((file) => {
                    const attachmentId =
                      file.id || file.attachmentId || file.attachment_id;

                    return (
                      <div key={attachmentId}>
                        <AttachmentPreview file={file} />

                        <button
                          onClick={() => deleteAttachment(attachmentId)}
                          className="mt-1 flex items-center gap-1 text-xs text-red-500 hover:text-red-700"
                        >
                          <Trash2 size={12} />
                          Delete attachment
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-5 text-center text-sm text-gray-400">
                  No attachments added yet.
                </p>
              )}
            </section>

            {/* Comments */}
            <section className="rounded-xl border border-gray-200 bg-white p-5">
              <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-900">
                <MessageSquare size={17} />
                Comments ({comments.length})
              </h2>

              <div className="mb-5">
                <RichEditor
                  value={commentText}
                  onChange={setCommentText}
                  members={members}
                  placeholder="Write a comment. Type @ to mention someone..."
                  minHeight="110px"
                />

                <div className="mt-3 flex justify-end">
                  <button
                    onClick={postComment}
                    disabled={
                      postingComment ||
                      !commentText.replace(/<[^>]*>/g, "").trim()
                    }
                    className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {postingComment ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Send size={15} />
                    )}
                    Add comment
                  </button>
                </div>
              </div>

              <div className="divide-y divide-gray-100">
                {comments.length ? (
                  comments.map((comment) => {
                    const commentId = comment.id || comment.commentId;

                    const authorName =
                      comment.author?.name ||
                      comment.member?.name ||
                      comment.authorName ||
                      comment.author_name ||
                      comment.author_email ||
                      "Member";

                    const createdAt = comment.created_at || comment.createdAt;

                    const commentContent =
                      comment.comment || comment.content || "";

                    return (
                      <article key={commentId} className="py-4 first:pt-0">
                        <div className="mb-2 flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                            <User size={15} />
                          </div>

                          <div>
                            <p className="text-sm font-medium text-gray-800">
                              {authorName}
                            </p>

                            <p className="text-xs text-gray-400">
                              {formatDate(createdAt)}
                            </p>
                          </div>
                        </div>

                        <div
                          className="prose prose-sm ml-10 max-w-none break-words text-gray-700"
                          dangerouslySetInnerHTML={{
                            __html: DOMPurify.sanitize(commentContent),
                          }}
                        />
                      </article>
                    );
                  })
                ) : (
                  <p className="py-5 text-center text-sm text-gray-400">
                    No comments yet.
                  </p>
                )}
              </div>
            </section>
          </main>

          {/* Sidebar */}
          <aside className="space-y-5">
            {/* Details */}
            <section className="rounded-xl border border-gray-200 bg-white p-5">
              <h2 className="mb-4 font-semibold text-gray-900">Details</h2>

              <div className="space-y-5 text-sm">
                {/* Type */}
                <div>
                  <label className="mb-1.5 flex items-center gap-2 text-gray-500">
                    <Layers size={15} />
                    Type
                  </label>

                  <select
                    value={ticketType}
                    disabled={saving}
                    onChange={(event) =>
                      updateTicket({ type: event.target.value })
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-800"
                  >
                    {TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Priority */}
                <div>
                  <label className="mb-1.5 flex items-center gap-2 text-gray-500">
                    <Flag size={15} />
                    Priority
                  </label>

                  <select
                    value={ticketPriority}
                    disabled={saving}
                    onChange={(event) =>
                      updateTicket({ priority: event.target.value })
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-800"
                  >
                    {PRIORITIES.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Assignees */}
                <div>
                  <label className="mb-2 flex items-center gap-2 text-gray-500">
                    <User size={15} />
                    Assignees
                  </label>

                  <AssigneeDropdown
                    members={members}
                    selectedIds={selectedAssigneeIds.map(String)}
                    onChange={setSelectedAssigneeIds}
                    onSave={() => updateAssignees(selectedAssigneeIds)}
                    loading={updatingAssignees}
                  />
                </div>

                {/* Due date */}
                <div>
                  <label className="mb-1.5 flex items-center gap-2 text-gray-500">
                    <CalendarDays size={15} />
                    Due date
                  </label>

                  <input
                    type="date"
                    value={toDateInputValue(ticketDueDate)}
                    disabled={saving}
                    onChange={(event) => {
                      const value = event.target.value;

                      updateTicket({
                        dueDate: value || null,
                      });
                    }}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-800"
                  />

                  <p className="mt-1 text-xs text-gray-400">
                    {formatDate(ticketDueDate)}
                  </p>
                </div>

                {/* Story points */}
                {ticketStoryPoints != null && (
                  <div>
                    <p className="mb-1.5 text-gray-500">Story points</p>
                    <p className="font-medium text-gray-800">
                      {ticketStoryPoints}
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Sprint */}
            <section className="rounded-xl border border-gray-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-semibold text-gray-900">
                  <Layers size={16} />
                  Sprint
                </h2>

                <button
                  onClick={() => setShowSprintForm((previous) => !previous)}
                  className="rounded p-1 text-gray-500 hover:bg-gray-100"
                  title="Create sprint"
                >
                  <Plus size={17} />
                </button>
              </div>

              <select
                value={ticketSprintId}
                onChange={(event) => assignSprint(event.target.value)}
                disabled={saving}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">No sprint</option>

                {sprints.map((sprint) => (
                  <option key={sprint.id} value={sprint.id}>
                    {sprint.name}
                  </option>
                ))}
              </select>

              {showSprintForm && (
                <form onSubmit={createSprint} className="mt-4 space-y-3">
                  <input
                    required
                    value={sprintForm.name}
                    onChange={(event) =>
                      setSprintForm((previous) => ({
                        ...previous,
                        name: event.target.value,
                      }))
                    }
                    placeholder="Sprint name"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />

                  <textarea
                    value={sprintForm.goal}
                    onChange={(event) =>
                      setSprintForm((previous) => ({
                        ...previous,
                        goal: event.target.value,
                      }))
                    }
                    placeholder="Sprint goal"
                    rows={2}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />

                  <label className="block text-xs text-gray-500">
                    Start date
                    <input
                      type="date"
                      value={sprintForm.startDate}
                      onChange={(event) =>
                        setSprintForm((previous) => ({
                          ...previous,
                          startDate: event.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                    />
                  </label>

                  <label className="block text-xs text-gray-500">
                    End date
                    <input
                      type="date"
                      value={sprintForm.endDate}
                      onChange={(event) =>
                        setSprintForm((previous) => ({
                          ...previous,
                          endDate: event.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                    />
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSprintForm(false)}
                      className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={creatingSprint}
                      className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-50"
                    >
                      {creatingSprint ? "Creating..." : "Create sprint"}
                    </button>
                  </div>
                </form>
              )}

              {(ticket.sprint?.goal || ticket.sprint_goal) && (
                <p className="mt-3 text-xs text-gray-500">
                  {ticket.sprint?.goal || ticket.sprint_goal}
                </p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
