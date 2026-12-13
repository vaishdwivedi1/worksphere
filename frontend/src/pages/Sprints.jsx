import { useCallback, useEffect, useState } from "react";
import APIPATHS from "../utils/APIPATHS";
import { api } from "../services/api";

const SPRINT_STATUSES = ["Planned", "Active", "Completed"];

const INITIAL_FORM = {
  name: "",
  goal: "",
  startDate: "",
  endDate: "",
};

const STATUS_STYLES = {
  Planned: "bg-blue-50 text-blue-700 border-blue-200",
  Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Completed: "bg-gray-100 text-gray-600 border-gray-200",
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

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

  return String(date).slice(0, 10);
};

const getArray = (response) => {
  const data = response?.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.sprints)) return data.sprints;

  return [];
};

const Sprints = () => {
  const [sprints, setSprints] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingSprint, setEditingSprint] = useState(null);

  const [formData, setFormData] = useState(INITIAL_FORM);

  const fetchSprints = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get(APIPATHS.getTicketSprints);

      if (response?.success) {
        setSprints(getArray(response));
      } else {
        setError(response?.message || "Unable to fetch sprints");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch sprints"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSprints();
  }, [fetchSprints]);

  useEffect(() => {
    if (!showModal) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [showModal]);

  const openCreateModal = () => {
    setEditingSprint(null);
    setFormData(INITIAL_FORM);
    setError("");
    setShowModal(true);
  };

  const openEditModal = (sprint) => {
    setEditingSprint(sprint);

    setFormData({
      name: sprint.name || "",
      goal: sprint.goal || "",
      startDate: toDateInputValue(sprint.start_date),
      endDate: toDateInputValue(sprint.end_date),
    });

    setError("");
    setShowModal(true);
  };

  const closeModal = () => {
    if (submitting) return;

    setShowModal(false);
    setEditingSprint(null);
    setFormData(INITIAL_FORM);
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      setError("Sprint name is required");
      return false;
    }

    if (
      formData.startDate &&
      formData.endDate &&
      formData.startDate > formData.endDate
    ) {
      setError("End date cannot be earlier than start date");
      return false;
    }

    return true;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!validateForm()) return;

    setSubmitting(true);

    try {
      const payload = {
        name: formData.name.trim(),
        goal: formData.goal.trim() || null,
        startDate: formData.startDate || null,
        endDate: formData.endDate || null,
      };

      let response;

      if (editingSprint) {
        const url = APIPATHS.updateTicketSprint.replace(
          ":sprintId",
          editingSprint.id,
        );

        response = await api.patch(url, payload);
      } else {
        response = await api.post(APIPATHS.createTicketSprint, payload);
      }

      if (response?.success) {
        setSuccess(
          editingSprint
            ? "Sprint updated successfully"
            : "Sprint created successfully",
        );

        setShowModal(false);
        setEditingSprint(null);
        setFormData(INITIAL_FORM);

        await fetchSprints();
      } else {
        setError(
          response?.message ||
            (editingSprint
              ? "Unable to update sprint"
              : "Unable to create sprint"),
        );
      }
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          editingSprint ? "Unable to update sprint" : "Unable to create sprint",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (sprint, status) => {
    if (!sprint?.id || sprint.status === status) return;

    setError("");
    setSuccess("");
    setUpdatingStatusId(sprint.id);

    try {
      const url = APIPATHS.updateTicketSprint.replace(":sprintId", sprint.id);

      const response = await api.patch(url, { status });

      if (response?.success) {
        setSprints((previous) =>
          previous.map((item) =>
            item.id === sprint.id ? { ...item, status } : item,
          ),
        );

        setSuccess("Sprint status updated successfully");
      } else {
        setError(response?.message || "Unable to update sprint status");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update sprint status"));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDelete = async (sprint) => {
    if (!sprint?.id) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${sprint.name}"?`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeletingId(sprint.id);

    try {
      const url = APIPATHS.deleteTicketSprint.replace(":sprintId", sprint.id);

      const response = await api.delete(url);

      if (response?.success) {
        setSprints((previous) =>
          previous.filter((item) => item.id !== sprint.id),
        );

        setSuccess("Sprint deleted successfully");
      } else {
        setError(response?.message || "Unable to delete sprint");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete sprint"));
    } finally {
      setDeletingId(null);
    }
  };

  const totalTickets = sprints.reduce(
    (total, sprint) => total + Number(sprint.ticket_count || 0),
    0,
  );

  const activeSprints = sprints.filter(
    (sprint) => sprint.status === "Active",
  ).length;

  const completedSprints = sprints.filter(
    (sprint) => sprint.status === "Completed",
  ).length;

  return (
    <div className="min-h-screen max-h-[100vh] overflow-y-auto text-gray-800 pb-[10rem]">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Sprints</h1>
          <p className="mt-1 text-sm text-gray-500">
            Plan and manage your team's development cycles.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          + Create sprint
        </button>
      </div>

      {/* Alerts */}
      {error && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            className="ml-3 text-lg"
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <span>{success}</span>

          <button
            type="button"
            onClick={() => setSuccess("")}
            className="ml-3 text-lg"
          >
            ×
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium text-gray-500">Total sprints</p>
          <p className="mt-2 text-2xl font-semibold text-gray-900">
            {sprints.length}
          </p>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium text-gray-500">Active sprints</p>
          <p className="mt-2 text-2xl font-semibold text-emerald-600">
            {activeSprints}
          </p>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium text-gray-500">Completed sprints</p>
          <p className="mt-2 text-2xl font-semibold text-gray-900">
            {completedSprints}
          </p>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium text-gray-500">
            Total sprint issues
          </p>
          <p className="mt-2 text-2xl font-semibold text-indigo-600">
            {totalTickets}
          </p>
        </div>
      </div>

      {/* Sprint List */}
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">All sprints</h2>
            <p className="mt-1 text-xs text-gray-500">
              {sprints.length} sprint{sprints.length === 1 ? "" : "s"}
            </p>
          </div>

          <button
            type="button"
            onClick={fetchSprints}
            disabled={loading}
            className="rounded-md border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {loading ? (
          <div className="p-16 text-center text-sm text-gray-500">
            Loading sprints...
          </div>
        ) : sprints.length === 0 ? (
          <div className="p-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-2xl text-indigo-600">
              ◷
            </div>

            <h3 className="mt-4 text-sm font-semibold text-gray-800">
              No sprints yet
            </h3>

            <p className="mt-1 text-xs text-gray-500">
              Create your first sprint to start organizing your work.
            </p>

            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 rounded-md bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Create sprint
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {sprints.map((sprint) => (
              <div
                key={sprint.id}
                className="flex flex-col gap-4 px-5 py-5 transition hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between"
              >
                {/* Sprint details */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-gray-900">
                      {sprint.name}
                    </h3>

                    <span
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                        STATUS_STYLES[sprint.status] ||
                        "border-gray-200 bg-gray-50 text-gray-600"
                      }`}
                    >
                      {sprint.status || "Planned"}
                    </span>
                  </div>

                  <p className="mt-1 max-w-2xl text-xs leading-5 text-gray-500">
                    {sprint.goal || "No sprint goal added."}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-gray-500">
                    <span className="flex items-center gap-1.5">
                      <span className="text-gray-400">◷</span>
                      {formatDate(sprint.start_date)} –{" "}
                      {formatDate(sprint.end_date)}
                    </span>

                    <span className="flex items-center gap-1.5">
                      <span className="text-gray-400">▤</span>
                      {Number(sprint.ticket_count || 0)} issues
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <select
                    value={sprint.status || "Planned"}
                    disabled={updatingStatusId === sprint.id}
                    onChange={(event) =>
                      handleStatusChange(sprint, event.target.value)
                    }
                    className="rounded-md border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 outline-none focus:border-indigo-500 disabled:opacity-50"
                    aria-label={`Change status for ${sprint.name}`}
                  >
                    {SPRINT_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => openEditModal(sprint)}
                    className="rounded-md border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    disabled={deletingId === sprint.id}
                    onClick={() => handleDelete(sprint)}
                    className="rounded-md border border-gray-200 px-3 py-2 text-xs font-medium text-red-500 transition hover:border-red-200 hover:bg-red-50 disabled:opacity-50"
                  >
                    {deletingId === sprint.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              closeModal();
            }
          }}
        >
          <div className="my-4 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {editingSprint ? "Edit sprint" : "Create sprint"}
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  {editingSprint
                    ? "Update your sprint details."
                    : "Set up a new development cycle."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="text-2xl text-gray-400 hover:text-gray-700 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="min-h-0 flex-1 space-y-4 overflow-y-auto p-6"
            >
              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Sprint name *
                </label>

                <input
                  name="name"
                  value={formData.name}
                  onChange={handleFormChange}
                  placeholder="e.g. Sprint 1"
                  required
                  maxLength={100}
                  className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Sprint goal
                </label>

                <textarea
                  name="goal"
                  value={formData.goal}
                  onChange={handleFormChange}
                  rows={4}
                  placeholder="What do you want to achieve in this sprint?"
                  className="w-full resize-y rounded-md border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Start date
                  </label>

                  <input
                    type="date"
                    name="startDate"
                    value={formData.startDate}
                    onChange={handleFormChange}
                    max={formData.endDate || undefined}
                    className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                    End date
                  </label>

                  <input
                    type="date"
                    name="endDate"
                    value={formData.endDate}
                    onChange={handleFormChange}
                    min={formData.startDate || undefined}
                    className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={closeModal}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting
                    ? "Saving..."
                    : editingSprint
                      ? "Save changes"
                      : "Create sprint"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sprints;
