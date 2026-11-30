
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Clock,
  Clock3,
  LogIn,
  LogOut,
  Users,
  CalendarDays,
  Building2,
  Search,
  Loader2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

type Role = "ADMIN" | "HR_MANAGER" | "EMPLOYEE";

type AttendanceRecord = {
  id: string;
  employeeId: string;
  clockInAt: string;
  clockOutAt: string | null;
  employee?: {
    id: string;
    fullName: string;
    email: string;
    position: string;
    department: {
      id: string;
      name: string;
    } | null;
  };
};

type Department = {
  id: string;
  name: string;
};

type Statistics = {
  totalEmployees: number;
  presentToday: number;
  absentToday: number;
  currentlyClockedIn: number;
  totalDepartments: number;
};

const emptyStats: Statistics = {
  totalEmployees: 0,
  presentToday: 0,
  absentToday: 0,
  currentlyClockedIn: 0,
  totalDepartments: 0,
};

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeZone: "Africa/Lagos",
  }).format(new Date(date));
}

function formatTime(date: string | null) {
  if (!date) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Africa/Lagos",
  }).format(new Date(date));
}

function getDuration(start: string, end: string | null) {
  if (!end) return "In progress";

  const minutes = Math.max(
    0,
    Math.floor(
      (new Date(end).getTime() - new Date(start).getTime()) / 60000
    )
  );

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${hours}h ${remainingMinutes}m`;
}

function todayInLagos() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value || "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

export default function AttendancePage() {
  const [role, setRole] = useState<Role | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [myRecords, setMyRecords] = useState<AttendanceRecord[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [stats, setStats] = useState<Statistics>(emptyStats);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [activeAttendance, setActiveAttendance] =
    useState<AttendanceRecord | null>(null);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const isAdmin = role === "ADMIN" || role === "HR_MANAGER";

  const loadMyAttendance = useCallback(async () => {
    const response = await fetch("/api/attendance/me?page=1&limit=50");
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to load your attendance");
    }

    const attendanceRecords: AttendanceRecord[] =
      result.attendanceRecords || [];

    setMyRecords(attendanceRecords);

    const openRecord = attendanceRecords.find(
      (record) => !record.clockOutAt
    );

    setActiveAttendance(openRecord || null);
  }, []);

  const loadAdminAttendance = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "10",
    });

    if (search.trim()) params.set("search", search.trim());
    if (departmentId) params.set("departmentId", departmentId);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);

    const response = await fetch(
      `/api/attendance?${params.toString()}`
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to load attendance records");
    }

    setRecords(result.attendanceRecords || []);
    setTotalPages(Math.max(1, result.pagination?.totalPages || 1));
    setTotalRecords(result.pagination?.totalRecords || 0);
  }, [page, search, departmentId, startDate, endDate]);

  const loadStats = useCallback(async () => {
    const response = await fetch("/api/attendance/stats");
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to load attendance statistics");
    }

    setStats(result.statistics || emptyStats);
  }, []);

  const loadPageData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const authResponse = await fetch("/api/auth/me");
      const authResult = await authResponse.json();

      if (!authResponse.ok) {
        throw new Error(authResult.message || "Unable to verify your account");
      }

      const user = authResult.user || authResult;
      const userRole = user.role as Role;

      setRole(userRole);

      const requests: Promise<unknown>[] = [loadMyAttendance()];

      if (userRole === "ADMIN" || userRole === "HR_MANAGER") {
        requests.push(loadAdminAttendance(), loadStats());

        const departmentResponse = await fetch("/api/departments");
        const departmentResult = await departmentResponse.json();

        if (!departmentResponse.ok) {
          throw new Error(
            departmentResult.message || "Unable to load departments"
          );
        }

        setDepartments(departmentResult.departments || []);
      }

      await Promise.all(requests);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load attendance"
      );
    } finally {
      setLoading(false);
    }
  }, [loadMyAttendance, loadAdminAttendance, loadStats]);

  useEffect(() => {
    loadPageData();
  }, [loadPageData]);

  async function handleAttendanceAction(action: "clock-in" | "clock-out") {
    setActionLoading(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/attendance/${action}`, {
        method: "POST",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Attendance action failed");
      }

      setNotice(result.message || "Attendance updated successfully.");

      await loadMyAttendance();

      if (isAdmin) {
        await Promise.all([loadAdminAttendance(), loadStats()]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update attendance"
      );
    } finally {
      setActionLoading(false);
    }
  }

  function applyFilters() {
    setPage(1);
    setError("");
    setLoading(true);

    loadAdminAttendance()
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Unable to filter records"
        );
      })
      .finally(() => setLoading(false));
  }

  function clearFilters() {
    setSearch("");
    setDepartmentId("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  }

  const attendanceToDisplay = isAdmin ? records : myRecords;

  const latestRecord = myRecords[0];

  const todayRecord = myRecords.find(
    (record) =>
      formatDate(record.clockInAt) === formatDate(new Date().toISOString())
  );

  const statCards = [
    {
      label: "Total Employees",
      value: stats.totalEmployees,
      icon: Users,
      color: "bg-teal-50 text-teal-700",
    },
    {
      label: "Present Today",
      value: stats.presentToday,
      icon: CheckCircle2,
      color: "bg-green-50 text-green-600",
    },
    {
      label: "Absent Today",
      value: stats.absentToday,
      icon: AlertCircle,
      color: "bg-red-50 text-red-600",
    },
    {
      label: "Currently Clocked In",
      value: stats.currentlyClockedIn,
      icon: Clock,
      color: "bg-teal-50 text-teal-700",
    },
  ];

  if (loading && role === null) {
    return (
      <div className="flex min-h-[400px] items-center justify-center gap-2 text-sm text-stone-500">
        <Loader2 className="animate-spin" size={22} />
        Loading attendance...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Heading */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Attendance Management
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Monitor attendance and manage daily work hours.
          </p>
        </div>

        <button
          onClick={loadPageData}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50 disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Notifications */}
      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={() => setError("")}>Dismiss</button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {notice}
          <button onClick={() => setNotice("")}>Dismiss</button>
        </div>
      )}

      {/* Admin statistics */}
      {isAdmin && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-xl border border-stone-200 bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-stone-500">{item.label}</p>
                    <p className="mt-2 text-2xl font-bold text-stone-900">
                      {item.value}
                    </p>
                  </div>
                  <div className={`rounded-lg p-3 ${item.color}`}>
                    <Icon size={22} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clock in / out panel */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Clock3 className="text-teal-700" size={21} />
              <h2 className="font-semibold text-stone-900">
                My Attendance
              </h2>
            </div>

            <p className="mt-2 text-sm text-stone-500">
              {activeAttendance
                ? `You clocked in at ${formatTime(activeAttendance.clockInAt)}. Remember to clock out when your workday ends.`
                : todayRecord
                  ? "You have completed an attendance session today."
                  : "You have not clocked in today. Start your attendance when you begin work."}
            </p>

            <div className="mt-3">
              {activeAttendance ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                  <span className="h-2 w-2 rounded-full bg-green-500" />
                  Currently clocked in
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-600">
                  <span className="h-2 w-2 rounded-full bg-stone-400" />
                  Not clocked in
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => handleAttendanceAction("clock-in")}
              disabled={actionLoading || !!activeAttendance}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              {actionLoading ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <LogIn size={17} />
              )}
              Clock In
            </button>

            <button
              onClick={() => handleAttendanceAction("clock-out")}
              disabled={actionLoading || !activeAttendance}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-stone-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              {actionLoading ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <LogOut size={17} />
              )}
              Clock Out
            </button>
          </div>
        </div>

        {latestRecord && (
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-stone-100 pt-5 sm:grid-cols-3">
            <div>
              <p className="text-xs text-stone-500">Last Clock In</p>
              <p className="mt-1 text-sm font-medium text-stone-800">
                {formatTime(latestRecord.clockInAt)}
              </p>
            </div>

            <div>
              <p className="text-xs text-stone-500">Last Clock Out</p>
              <p className="mt-1 text-sm font-medium text-stone-800">
                {formatTime(latestRecord.clockOutAt)}
              </p>
            </div>

            <div>
              <p className="text-xs text-stone-500">Work Duration</p>
              <p className="mt-1 text-sm font-medium text-stone-800">
                {getDuration(
                  latestRecord.clockInAt,
                  latestRecord.clockOutAt
                )}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Admin filters */}
      {isAdmin && (
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="mb-4 flex items-center gap-2">
            <Search size={18} className="text-stone-500" />
            <h2 className="font-semibold text-stone-900">
              Filter Attendance Records
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600">
                Employee
              </label>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name or email"
                className="w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600">
                Department
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              >
                <option value="">All departments</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-600">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              />
            </div>

            <div className="flex items-end gap-2">
              <button
                onClick={applyFilters}
                className="flex-1 rounded-lg bg-teal-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Apply
              </button>
              <button
                onClick={clearFilters}
                className="rounded-lg border border-stone-200 px-3 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50"
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attendance history */}
      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div className="flex flex-col gap-2 border-b border-stone-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-stone-900">
              {isAdmin ? "Organisation Attendance" : "My Attendance History"}
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              {isAdmin
                ? `${totalRecords} attendance record(s) found`
                : "Your previous clock-in and clock-out records"}
            </p>
          </div>

          {isAdmin && (
            <span className="text-xs text-stone-500">
              Page {page} of {totalPages}
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-stone-500">
            <Loader2 size={20} className="animate-spin" />
            Loading records...
          </div>
        ) : attendanceToDisplay.length === 0 ? (
          <div className="py-16 text-center">
            <CalendarDays size={36} className="mx-auto text-stone-300" />
            <p className="mt-3 font-medium text-stone-700">
              No attendance records found
            </p>
            <p className="mt-1 text-sm text-stone-500">
              Attendance records will appear here when employees clock in.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left">
              <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  {isAdmin && (
                    <th className="px-5 py-4 font-semibold">Employee</th>
                  )}
                  {isAdmin && (
                    <th className="px-5 py-4 font-semibold">Department</th>
                  )}
                  <th className="px-5 py-4 font-semibold">Date</th>
                  <th className="px-5 py-4 font-semibold">Clock In</th>
                  <th className="px-5 py-4 font-semibold">Clock Out</th>
                  <th className="px-5 py-4 font-semibold">Duration</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-stone-100">
                {attendanceToDisplay.map((record) => (
                  <tr key={record.id} className="hover:bg-stone-50">
                    {isAdmin && (
                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-stone-900">
                          {record.employee?.fullName || "Unknown employee"}
                        </p>
                        <p className="mt-0.5 text-xs text-stone-500">
                          {record.employee?.email || ""}
                        </p>
                      </td>
                    )}

                    {isAdmin && (
                      <td className="px-5 py-4 text-sm text-stone-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 size={14} />
                          {record.employee?.department?.name || "Unassigned"}
                        </span>
                      </td>
                    )}

                    <td className="px-5 py-4 text-sm text-stone-600">
                      {formatDate(record.clockInAt)}
                    </td>

                    <td className="px-5 py-4 text-sm font-medium text-stone-700">
                      {formatTime(record.clockInAt)}
                    </td>

                    <td className="px-5 py-4 text-sm text-stone-600">
                      {formatTime(record.clockOutAt)}
                    </td>

                    <td className="px-5 py-4 text-sm text-stone-600">
                      {getDuration(record.clockInAt, record.clockOutAt)}
                    </td>

                    <td className="px-5 py-4">
                      {record.clockOutAt ? (
                        <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-600">
                          Completed
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                          Clocked In
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {isAdmin && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-stone-100 px-5 py-4">
            <p className="text-xs text-stone-500">
              Showing page {page} of {totalPages}
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1 || loading}
                className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:bg-stone-50 disabled:opacity-40"
              >
                <ChevronLeft size={17} />
              </button>

              <button
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                disabled={page === totalPages || loading}
                className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:bg-stone-50 disabled:opacity-40"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
