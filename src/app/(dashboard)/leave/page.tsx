
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  Users,
  Search,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
} from "lucide-react";

type Role = "ADMIN" | "HR_MANAGER" | "EMPLOYEE";

type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED";

type LeaveType =
  | "ANNUAL"
  | "SICK"
  | "PERSONAL"
  | "MATERNITY"
  | "PATERNITY"
  | "UNPAID"
  | "OTHER";

type LeaveRequest = {
  id: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  submittedAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
  employee: {
    id: string;
    fullName: string;
    email: string;
    position?: string;
    department?: {
      id: string;
      name: string;
    } | null;
  };
  reviewedBy?: {
    id: string;
    fullName: string;
  } | null;
};

const leaveTypes: { value: LeaveType; label: string }[] = [
  { value: "ANNUAL", label: "Annual Leave" },
  { value: "SICK", label: "Sick Leave" },
  { value: "PERSONAL", label: "Personal Leave" },
  { value: "MATERNITY", label: "Maternity Leave" },
  { value: "PATERNITY", label: "Paternity Leave" },
  { value: "UNPAID", label: "Unpaid Leave" },
  { value: "OTHER", label: "Other" },
];

const statusStyles: Record<LeaveStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-rose-50 text-rose-700",
};

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(new Date(date));
}

function getLeaveLabel(type: LeaveType) {
  return (
    leaveTypes.find((item) => item.value === type)?.label || type
  );
}

function calculateDays(start: string, end: string) {
  const startDate = new Date(start);
  const endDate = new Date(end);

  const difference =
    Math.round(
      (Date.UTC(
        endDate.getFullYear(),
        endDate.getMonth(),
        endDate.getDate()
      ) -
        Date.UTC(
          startDate.getFullYear(),
          startDate.getMonth(),
          startDate.getDate()
        )) /
        86400000
    ) + 1;

  return Math.max(1, difference);
}

export default function LeavePage() {
  const [role, setRole] = useState<Role | null>(null);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [showRequestModal, setShowRequestModal] = useState(false);
  const [selectedRequest, setSelectedRequest] =
    useState<LeaveRequest | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  const [form, setForm] = useState({
    leaveType: "ANNUAL" as LeaveType,
    startDate: "",
    endDate: "",
    reason: "",
  });

  const [reviewForm, setReviewForm] = useState({
    status: "APPROVED" as "APPROVED" | "REJECTED",
    reviewNote: "",
  });

  const isHR = role === "ADMIN" || role === "HR_MANAGER";

  const loadRequests = useCallback(
    async (currentRole: Role, currentPage: number, currentStatus: string) => {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams({
          page: String(currentPage),
          limit: "10",
        });

        if (currentStatus !== "ALL") {
          params.set("status", currentStatus);
        }

        const response = await fetch(`/api/leave?${params.toString()}`);
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Unable to load leave requests");
        }

        setRequests(result.leaveRequests || []);
        setTotal(result.total || 0);
        setTotalPages(Math.max(1, result.pagination?.totalPages || 1));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong"
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    async function initialize() {
      try {
        const response = await fetch("/api/auth/me");
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Unable to identify your account");
        }

        const user = result.user || result;
        const userRole = user.role as Role;

        setRole(userRole);
        await loadRequests(userRole, 1, "ALL");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load this page"
        );
        setLoading(false);
      }
    }

    initialize();
  }, [loadRequests]);

  useEffect(() => {
    if (role) {
      loadRequests(role, page, statusFilter);
    }
  }, [role, page, statusFilter, loadRequests]);

  async function refreshRequests() {
    if (role) {
      await loadRequests(role, page, statusFilter);
    }
  }

  async function handleSubmitLeave(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/leave", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to submit leave request");
      }

      setSuccess("Your leave request has been submitted successfully.");
      setForm({
        leaveType: "ANNUAL",
        startDate: "",
        endDate: "",
        reason: "",
      });

      setShowRequestModal(false);
      setPage(1);
      await loadRequests(role!, 1, statusFilter);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReviewLeave(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!selectedRequest) return;

    setReviewing(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/leave/${selectedRequest.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(reviewForm),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to review leave request");
      }

      setSuccess(
        `Leave request ${reviewForm.status.toLowerCase()} successfully.`
      );

      setShowReviewModal(false);
      setSelectedRequest(null);

      await refreshRequests();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setReviewing(false);
    }
  }

  function openReview(request: LeaveRequest) {
    setSelectedRequest(request);
    setReviewForm({
      status: "APPROVED",
      reviewNote: "",
    });
    setShowReviewModal(true);
  }

  const pendingCount = requests.filter(
    (request) => request.status === "PENDING"
  ).length;

  const approvedCount = requests.filter(
    (request) => request.status === "APPROVED"
  ).length;

  const rejectedCount = requests.filter(
    (request) => request.status === "REJECTED"
  ).length;

  return (
    <div className="space-y-7">
      {/* PAGE HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-teal-700">
            HR MANAGEMENT
          </p>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            Leave Management
          </h1>

          <p className="mt-2 text-sm text-stone-500">
            {isHR
              ? "Manage employee leave requests and review applications."
              : "Submit leave requests and keep track of your applications."}
          </p>
        </div>

        <button
          onClick={() => {
            setError("");
            setSuccess("");
            setShowRequestModal(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-700"
        >
          <Plus size={18} />
          Request Leave
        </button>
      </div>

      {/* FEEDBACK */}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <span>{error}</span>
          <button onClick={() => setError("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <span>{success}</span>
          <button onClick={() => setSuccess("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Requests",
            value: total,
            icon: FileText,
            color: "teal",
          },
          {
            label: "Pending on This Page",
            value: pendingCount,
            icon: Clock,
            color: "amber",
          },
          {
            label: "Approved on This Page",
            value: approvedCount,
            icon: CheckCircle2,
            color: "emerald",
          },
          {
            label: "Rejected on This Page",
            value: rejectedCount,
            icon: XCircle,
            color: "rose",
          },
        ].map((card) => {
          const Icon = card.icon;

          const colors: Record<string, string> = {
            teal: "bg-teal-50 text-teal-700",
            amber: "bg-amber-50 text-amber-600",
            emerald: "bg-emerald-50 text-emerald-600",
            rose: "bg-rose-50 text-rose-600",
          };

          return (
            <div
              key={card.label}
              className="rounded-xl border border-stone-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <div className={`rounded-xl p-3 ${colors[card.color]}`}>
                  <Icon size={21} />
                </div>
              </div>

              <p className="mt-5 text-sm text-stone-500">
                {card.label}
              </p>

              <p className="mt-2 text-3xl font-bold text-stone-900">
                {loading ? "..." : card.value}
              </p>
            </div>
          );
        })}
      </section>

      {/* LEAVE REQUESTS */}
      <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-stone-100 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-stone-900">
              {isHR ? "Leave Applications" : "My Leave History"}
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              {isHR
                ? "Review and manage employee leave applications."
                : "Your submitted leave applications and their current status."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Search size={16} className="text-stone-500" />
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
            >
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-stone-500">
            <Loader2 size={19} className="animate-spin" />
            Loading leave requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="py-16 text-center">
            <CalendarDays
              size={35}
              className="mx-auto text-stone-300"
            />

            <h3 className="mt-4 font-semibold text-stone-800">
              No leave requests found
            </h3>

            <p className="mt-1 text-sm text-stone-500">
              {statusFilter === "ALL"
                ? "Leave applications will appear here when submitted."
                : `There are no ${statusFilter.toLowerCase()} leave requests.`}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-stone-50 text-stone-500">
                  <tr>
                    {isHR && (
                      <th className="px-5 py-4 font-medium">
                        Employee
                      </th>
                    )}
                    <th className="px-5 py-4 font-medium">Leave Type</th>
                    <th className="px-5 py-4 font-medium">Duration</th>
                    <th className="px-5 py-4 font-medium">Days</th>
                    <th className="px-5 py-4 font-medium">Submitted</th>
                    <th className="px-5 py-4 font-medium">Status</th>
                    <th className="px-5 py-4 font-medium">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {requests.map((request) => (
                    <tr
                      key={request.id}
                      className="border-t border-stone-100 transition hover:bg-stone-50/70"
                    >
                      {isHR && (
                        <td className="px-5 py-4">
                          <p className="font-semibold text-stone-800">
                            {request.employee.fullName}
                          </p>
                          <p className="mt-1 text-xs text-stone-500">
                            {request.employee.department?.name ||
                              request.employee.email}
                          </p>
                        </td>
                      )}

                      <td className="px-5 py-4 font-medium text-stone-700">
                        {getLeaveLabel(request.leaveType)}
                      </td>

                      <td className="px-5 py-4 text-stone-600">
                        <p>{formatDate(request.startDate)}</p>
                        <p className="mt-1 text-xs text-stone-500">
                          to {formatDate(request.endDate)}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-stone-600">
                        {calculateDays(
                          request.startDate,
                          request.endDate
                        )}{" "}
                        days
                      </td>

                      <td className="px-5 py-4 text-stone-500">
                        {formatDate(request.submittedAt)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[request.status]}`}
                        >
                          {request.status}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {isHR && request.status === "PENDING" ? (
                          <button
                            onClick={() => openReview(request)}
                            disabled={
                              request.employee.id ===
                              undefined
                            }
                            className="inline-flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-100"
                          >
                            <Eye size={15} />
                            Review
                          </button>
                        ) : (
                          <button
                            onClick={() => setSelectedRequest(request)}
                            className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-50"
                          >
                            <Eye size={15} />
                            Details
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* PAGINATION */}
            <div className="flex flex-col justify-between gap-3 border-t border-stone-100 px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-xs text-stone-500">
                Showing {requests.length} of {total} requests
              </p>

              <div className="flex items-center gap-3">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  className="rounded-lg border border-stone-200 p-2 text-stone-600 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={17} />
                </button>

                <span className="text-sm text-stone-600">
                  Page {page} of {totalPages}
                </span>

                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  className="rounded-lg border border-stone-200 p-2 text-stone-600 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* REQUEST LEAVE MODAL */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 p-5">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  Submit Leave Request
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  Provide the details of your leave application.
                </p>
              </div>

              <button
                onClick={() => setShowRequestModal(false)}
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitLeave} className="space-y-5 p-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-stone-700">
                  Leave Type
                </label>

                <select
                  required
                  value={form.leaveType}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      leaveType: event.target.value as LeaveType,
                    })
                  }
                  className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                >
                  {leaveTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-stone-700">
                    Start Date
                  </label>

                  <input
                    required
                    type="date"
                    min={new Date().toLocaleDateString("en-CA", {
                      timeZone: "Africa/Lagos",
                    })}
                    value={form.startDate}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        startDate: event.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-stone-200 px-3 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-stone-700">
                    End Date
                  </label>

                  <input
                    required
                    type="date"
                    min={
                      form.startDate ||
                      new Date().toLocaleDateString("en-CA", {
                        timeZone: "Africa/Lagos",
                      })
                    }
                    value={form.endDate}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        endDate: event.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-stone-200 px-3 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  />
                </div>
              </div>

              {form.startDate && form.endDate && (
                <p className="text-xs font-medium text-teal-700">
                  Duration:{" "}
                  {calculateDays(form.startDate, form.endDate)} day(s)
                </p>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-stone-700">
                  Reason for Leave
                </label>

                <textarea
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={4}
                  value={form.reason}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      reason: event.target.value,
                    })
                  }
                  placeholder="Explain why you are requesting this leave..."
                  className="w-full resize-none rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />

                <p className="mt-1 text-right text-xs text-stone-500">
                  {form.reason.length}/1000
                </p>
              </div>

              <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="rounded-xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !form.startDate ||
                    !form.endDate ||
                    form.endDate < form.startDate
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REVIEW MODAL */}
      {showReviewModal && selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 p-5">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  Review Leave Request
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  Review the employee's application.
                </p>
              </div>

              <button
                onClick={() => setShowReviewModal(false)}
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleReviewLeave} className="space-y-5 p-5">
              <div className="rounded-xl bg-stone-50 p-4">
                <p className="font-semibold text-stone-900">
                  {selectedRequest.employee.fullName}
                </p>

                <p className="mt-1 text-xs text-stone-500">
                  {selectedRequest.employee.email}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-stone-500">Leave Type</p>
                    <p className="mt-1 font-medium text-stone-700">
                      {getLeaveLabel(selectedRequest.leaveType)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-stone-500">Duration</p>
                    <p className="mt-1 font-medium text-stone-700">
                      {calculateDays(
                        selectedRequest.startDate,
                        selectedRequest.endDate
                      )}{" "}
                      days
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-stone-500">Start Date</p>
                    <p className="mt-1 font-medium text-stone-700">
                      {formatDate(selectedRequest.startDate)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-stone-500">End Date</p>
                    <p className="mt-1 font-medium text-stone-700">
                      {formatDate(selectedRequest.endDate)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 border-t border-stone-200 pt-3">
                  <p className="text-xs text-stone-500">Reason</p>
                  <p className="mt-1 text-sm leading-6 text-stone-700">
                    {selectedRequest.reason}
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-stone-700">
                  Decision
                </label>

                <select
                  value={reviewForm.status}
                  onChange={(event) =>
                    setReviewForm({
                      ...reviewForm,
                      status: event.target.value as
                        | "APPROVED"
                        | "REJECTED",
                    })
                  }
                  className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                >
                  <option value="APPROVED">Approve Request</option>
                  <option value="REJECTED">Reject Request</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-stone-700">
                  Review Note (Optional)
                </label>

                <textarea
                  rows={3}
                  maxLength={500}
                  value={reviewForm.reviewNote}
                  onChange={(event) =>
                    setReviewForm({
                      ...reviewForm,
                      reviewNote: event.target.value,
                    })
                  }
                  placeholder="Add a note for the employee..."
                  className="w-full resize-none rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="rounded-xl border border-stone-200 px-4 py-3 text-sm font-semibold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={reviewing}
                  className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white disabled:opacity-50 ${
                    reviewForm.status === "APPROVED"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  {reviewing && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {reviewForm.status === "APPROVED"
                    ? "Approve Leave"
                    : "Reject Leave"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REQUEST DETAILS MODAL */}
      {selectedRequest && !showReviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 p-5">
              <h2 className="font-bold text-stone-900">
                Leave Request Details
              </h2>

              <button
                onClick={() => setSelectedRequest(null)}
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-5 text-sm">
              <div>
                <p className="text-xs text-stone-500">Employee</p>
                <p className="mt-1 font-semibold text-stone-800">
                  {selectedRequest.employee.fullName}
                </p>
              </div>

              <div>
                <p className="text-xs text-stone-500">Leave Type</p>
                <p className="mt-1 font-medium text-stone-800">
                  {getLeaveLabel(selectedRequest.leaveType)}
                </p>
              </div>

              <div>
                <p className="text-xs text-stone-500">Dates</p>
                <p className="mt-1 font-medium text-stone-800">
                  {formatDate(selectedRequest.startDate)} –{" "}
                  {formatDate(selectedRequest.endDate)}
                </p>
              </div>

              <div>
                <p className="text-xs text-stone-500">Reason</p>
                <p className="mt-1 leading-6 text-stone-700">
                  {selectedRequest.reason}
                </p>
              </div>

              <div>
                <p className="text-xs text-stone-500">Status</p>
                <span
                  className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[selectedRequest.status]}`}
                >
                  {selectedRequest.status}
                </span>
              </div>

              {selectedRequest.reviewedBy && (
                <div>
                  <p className="text-xs text-stone-500">Reviewed By</p>
                  <p className="mt-1 text-stone-700">
                    {selectedRequest.reviewedBy.fullName}
                  </p>
                </div>
              )}

              {selectedRequest.reviewNote && (
                <div className="rounded-xl bg-stone-50 p-4">
                  <p className="text-xs font-medium text-stone-500">
                    Review Note
                  </p>
                  <p className="mt-1 leading-6 text-stone-700">
                    {selectedRequest.reviewNote}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
