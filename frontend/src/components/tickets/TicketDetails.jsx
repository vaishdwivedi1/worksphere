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

const API = "/worksphere/api/v1/tickets";

const STATUSES = ["Backlog", "To Do", "In Progress", "In Review", "Done"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];

const getErrorMessage = (error) =>
  error?.response?.data?.message || error?.message || "Something went wrong.";

const getData = (response) => response?.data?.data ?? response?.data ?? {};

const formatDate = (date) => {
  if (!date) return "Not set";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatFileSize = (bytes = 0) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const isImage = (file) =>
  file?.fileType?.startsWith("image/") ||
  /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(file?.fileName || "");

const isPdf = (file) =>
  file?.fileType === "application/pdf" || /\.pdf$/i.test(file?.fileName || "");

const getFileUrl = (file) => file?.fileUrl || file?.url || "";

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
              .filter((member) => {
                const name =
                  member.name || member.fullName || member.email || "";
                return name.toLowerCase().includes(query.toLowerCase());
              })
              .slice(0, 6),
          render: () => {
            let element;
            let currentItems = [];
            let selectedIndex = 0;
            let command;

            const selectItem = (index) => {
              const item = currentItems[index];
              if (item) command(item);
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
              onExit: () => element?.remove(),
            };

            function updatePosition(props) {
              const rect = props.clientRect?.();
              if (!rect || !element) return;
              element.style.position = "fixed";
              element.style.left = `${rect.left}px`;
              element.style.top = `${rect.bottom + 6}px`;
            }

            function renderItems() {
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
                if (index === selectedIndex)
                  button.classList.add("bg-gray-100");

                const name =
                  item.name || item.fullName || item.email || "Member";
                button.textContent = name;
                button.addEventListener("mousedown", (event) => {
                  event.preventDefault();
                  selectItem(index);
                });
                element.appendChild(button);
              });
            }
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
        class: `prose prose-sm max-w-none px-3 py-2 outline-none [&_p]:my-2 [&_ul]:list-disc [&_ol]:list-decimal`,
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
            className="rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-100"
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

  return (
    <div className="group overflow-hidden rounded-lg border border-gray-200 bg-white">
      {isImage(file) && url ? (
        <a href={url} target="_blank" rel="noreferrer">
          <img
            src={url}
            alt={file.fileName}
            className="h-36 w-full object-cover"
          />
        </a>
      ) : isPdf(file) && url ? (
        <iframe
          title={file.fileName}
          src={url}
          className="h-36 w-full bg-gray-50"
        />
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
            {file.fileName || file.name}
          </p>
          <p className="text-xs text-gray-500">
            {formatFileSize(file.fileSize || file.size)}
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

  const organization = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("org") || "{}");
    } catch {
      return {};
    }
  }, []);

  const fetchTicket = useCallback(async () => {
    const response = await api.get(`${API}/${ticketId}`);
    const data = getData(response);
    const currentTicket = data.ticket || data;

    setTicket(currentTicket);
    setDescription(currentTicket.description || "");
  }, [ticketId]);

  const fetchComments = useCallback(async () => {
    const response = await api.get(`${API}/${ticketId}/comments`);
    const data = getData(response);
    setComments(data.comments || []);
  }, [ticketId]);

  const fetchAttachments = useCallback(async () => {
    const response = await api.get(`${API}/${ticketId}/attachments`);
    const data = getData(response);
    setAttachments(data.attachments || []);
  }, [ticketId]);

  const fetchMembers = useCallback(async () => {
    const orgId = organization?.id || organization?._id;
    if (!orgId) return;

    try {
      const response = await api.get(
        `/worksphere/api/v1/members?organizationId=${orgId}`,
      );
      const data = getData(response);
      setMembers(data.members || data.users || []);
    } catch (error) {
      console.error("Members fetch failed:", error);
    }
  }, [organization]);

  const fetchSprints = useCallback(async () => {
    try {
      const response = await api.get(`${API}/meta/sprints`);
      const data = getData(response);
      setSprints(data.sprints || []);
    } catch (error) {
      console.error("Sprints fetch failed:", error);
    }
  }, []);

  const loadPage = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchTicket(),
        fetchComments(),
        fetchAttachments(),
        fetchMembers(),
        fetchSprints(),
      ]);
    } catch (error) {
      console.error(error);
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

  useEffect(
    () => () => {
      pendingFiles.forEach((file) => {
        if (file.previewUrl) URL.revokeObjectURL(file.previewUrl);
      });
    },
    [pendingFiles],
  );

  const updateTicket = async (payload) => {
    setSaving(true);
    try {
      const response = await api.patch(`${API}/${ticketId}`, payload);
      const data = getData(response);
      setTicket((previous) => ({ ...previous, ...(data.ticket || data) }));
      await fetchTicket();
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const saveDescription = async () => {
    await updateTicket({ description });
    setEditingDescription(false);
  };

  const postComment = async () => {
    if (!commentText.replace(/<[^>]*>/g, "").trim()) return;

    setPostingComment(true);
    try {
      await api.post(`${API}/${ticketId}/comments`, {
        comment: commentText,
      });
      setCommentText("");
      await fetchComments();
    } catch (error) {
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

  const removePendingFile = (index) => {
    setPendingFiles((previous) => {
      const next = [...previous];
      const [removed] = next.splice(index, 1);
      if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
      return next;
    });
  };

  const uploadAttachments = async () => {
    if (!pendingFiles.length) return;

    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      alert(
        "Cloudinary configuration missing. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET in your frontend .env file.",
      );
      return;
    }

    setUploading(true);
    try {
      for (const item of pendingFiles) {
        const formData = new FormData();
        formData.append("file", item.file);
        formData.append("upload_preset", uploadPreset);

        const uploadResponse = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
          { method: "POST", body: formData },
        );

        const uploaded = await uploadResponse.json();

        if (!uploadResponse.ok) {
          throw new Error(
            uploaded.error?.message || "Cloudinary upload failed.",
          );
        }

        await api.post(`${API}/${ticketId}/attachments`, {
          fileName: item.fileName,
          fileUrl: uploaded.secure_url,
          fileType: item.fileType,
          fileSize: item.fileSize,
        });
      }

      pendingFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      setPendingFiles([]);
      await fetchAttachments();
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setUploading(false);
    }
  };

  const deleteAttachment = async (attachmentId) => {
    if (!window.confirm("Delete this attachment?")) return;

    try {
      await api.delete(`${API}/${ticketId}/attachments/${attachmentId}`);
      await fetchAttachments();
    } catch (error) {
      alert(getErrorMessage(error));
    }
  };

  const createSprint = async (event) => {
    event.preventDefault();
    setCreatingSprint(true);

    try {
      await api.post(`${API}/meta/sprints`, sprintForm);
      setSprintForm({ name: "", goal: "", startDate: "", endDate: "" });
      setShowSprintForm(false);
      await fetchSprints();
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setCreatingSprint(false);
    }
  };

  const assignSprint = async (sprintId) => {
    await updateTicket({ sprintId: sprintId || null });
  };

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
  const ticketSprintId = ticket.sprintId || ticket.sprint?.id || "";

  return (
    <div className="min-h-screen bg-gray-50 ">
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
              Created {formatDate(ticket.createdAt)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={ticket.status || "Backlog"}
              disabled={saving}
              onChange={(event) => updateTicket({ status: event.target.value })}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            >
              {STATUSES.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>

            <select
              value={ticket.priority || "Medium"}
              disabled={saving}
              onChange={(event) =>
                updateTicket({ priority: event.target.value })
              }
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            >
              {PRIORITIES.map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <main className="min-w-0 space-y-6">
            <section className="rounded-xl border border-gray-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-semibold text-gray-900">Description</h2>
                {!editingDescription ? (
                  <button
                    onClick={() => setEditingDescription(true)}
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
                      className="rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={saveDescription}
                      disabled={saving}
                      className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Check size={14} />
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

            <section className="rounded-xl border border-gray-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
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
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-800">
                      Preview before uploading ({pendingFiles.length})
                    </p>
                    <button
                      onClick={uploadAttachments}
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
                  {attachments.map((file) => (
                    <div key={file.id}>
                      <AttachmentPreview file={file} />
                      <button
                        onClick={() => deleteAttachment(file.id)}
                        className="mt-1 flex items-center gap-1 text-xs text-red-500 hover:text-red-700"
                      >
                        <Trash2 size={12} />
                        Delete attachment
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-5 text-center text-sm text-gray-400">
                  No attachments added yet.
                </p>
              )}
            </section>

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
                  comments.map((comment) => (
                    <article key={comment.id} className="py-4 first:pt-0">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                            <User size={15} />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-800">
                              {comment.author?.name ||
                                comment.member?.name ||
                                comment.authorName ||
                                "Member"}
                            </p>
                            <p className="text-xs text-gray-400">
                              {formatDate(comment.createdAt)}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div
                        className="prose prose-sm ml-10 max-w-none break-words text-gray-700"
                        dangerouslySetInnerHTML={{
                          __html: DOMPurify.sanitize(
                            comment.comment || comment.content || "",
                          ),
                        }}
                      />
                    </article>
                  ))
                ) : (
                  <p className="py-5 text-center text-sm text-gray-400">
                    No comments yet.
                  </p>
                )}
              </div>
            </section>
          </main>

          <aside className="space-y-5">
            <section className="rounded-xl border border-gray-200 bg-white p-5">
              <h2 className="mb-4 font-semibold text-gray-900">Details</h2>

              <div className="space-y-4 text-sm">
                <div>
                  <p className="mb-1.5 flex items-center gap-2 text-gray-500">
                    <Layers size={15} /> Type
                  </p>
                  <p className="font-medium text-gray-800">
                    {ticket.type || "Task"}
                  </p>
                </div>

                <div>
                  <p className="mb-1.5 flex items-center gap-2 text-gray-500">
                    <Flag size={15} /> Priority
                  </p>
                  <p className="font-medium text-gray-800">
                    {ticket.priority || "Medium"}
                  </p>
                </div>

                <div>
                  <p className="mb-1.5 flex items-center gap-2 text-gray-500">
                    <User size={15} /> Assignees
                  </p>
                  {assignees.length ? (
                    <div className="space-y-2">
                      {assignees.map((member) => (
                        <p
                          key={member.id}
                          className="font-medium text-gray-800"
                        >
                          {member.name || member.fullName || member.email}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-400">Unassigned</p>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 flex items-center gap-2 text-gray-500">
                    <CalendarDays size={15} /> Due date
                  </p>
                  <p className="font-medium text-gray-800">
                    {formatDate(ticket.dueDate)}
                  </p>
                </div>

                {ticket.storyPoints != null && (
                  <div>
                    <p className="mb-1.5 text-gray-500">Story points</p>
                    <p className="font-medium text-gray-800">
                      {ticket.storyPoints}
                    </p>
                  </div>
                )}
              </div>
            </section>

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

              {ticket.sprint?.goal && (
                <p className="mt-3 text-xs text-gray-500">
                  {ticket.sprint.goal}
                </p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
