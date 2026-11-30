
"use client";

import { useEffect, useState } from "react";
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  Building2,
  ArrowUpRight,
  CalendarDays,
  Activity,
  ClipboardList,
} from "lucide-react";

type Role = "ADMIN" | "HR_MANAGER" | "EMPLOYEE";

type Statistics = {
  totalEmployees: number;
  presentToday: number;
  absentToday: number;
  currentlyClockedIn: number;
  totalDepartments: number;
};

type AttendanceRecord = {
  id: string;
  clockInAt: string;
  clockOutAt: string | null;
};

const initialStats: Statistics = {
  totalEmployees: 0,
  presentToday: 0,
  absentToday: 0,
  currentlyClockedIn: 0,
  totalDepartments: 0,
};

const statCards = [
  {
    key: "totalEmployees",
    label: "Total Employees",
    icon: Users,
    color: "blue",
  },
  {
    key: "presentToday",
    label: "Present Today",
    icon: UserCheck,
    color: "emerald",
  },
  {
    key: "absentToday",
    label: "Absent Today",
    icon: UserX,
    color: "rose",
  },
  {
    key: "currentlyClockedIn",
    label: "Currently Clocked In",
    icon: Clock,
    color: "amber",
  },
  {
    key: "totalDepartments",
    label: "Departments",
    icon: Building2,
    color: "violet",
  },
] as const;

const colorStyles: Record<string, string> = {
  blue: "bg-blue-50 text-blue-600",
  emerald: "bg-emerald-50 text-emerald-600",
  rose: "bg-rose-50 text-rose-600",
  amber: "bg-amber-50 text-amber-600",
  violet: "bg-violet-50 text-violet-600",
};

function getLagosDate(date: string | Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(date));
}

function formatTime(date: string) {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

export default function DashboardPage() {
  const [stats, setStats] = useState(initialStats);
  const [role, setRole] = useState<Role | null>(null);
  const [attendanceRecords, setAttendanceRecords] = useState<
    AttendanceRecord[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchDashboard() {
      try {
        setLoading(true);
        setError("");

        // First, identify the logged-in user.
        const authResponse = await fetch("/api/auth/me");
        const authResult = await authResponse.json();

        if (!authResponse.ok) {
          throw new Error(
            authResult.message || "Unable to identify logged-in user"
          );
        }

        const user = authResult.user || authResult;
        const userRole = user.role as Role;

        setRole(userRole);

        // Admin and HR Manager can view organisation-wide statistics.
        if (userRole === "ADMIN" || userRole === "HR_MANAGER") {
          const response = await fetch("/api/attendance/stats");
          const result = await response.json();

          if (!response.ok) {
            throw new Error(
              result.message || "Unable to load attendance statistics"
            );
          }

          setStats(result.statistics);
          return;
        }

        // Employees can only view their own attendance records.
        if (userRole === "EMPLOYEE") {
          const response = await fetch(
            "/api/attendance/me?page=1&limit=50"
          );
          const result = await response.json();

          if (!response.ok) {
            throw new Error(
              result.message || "Unable to load your attendance history"
            );
          }

          const records =
            result.attendanceRecords ||
            result.records ||
            result.attendance ||
            result.data ||
            [];

          setAttendanceRecords(
            Array.isArray(records) ? records : []
          );

          return;
        }

        throw new Error("Your account has an unrecognised role.");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong"
        );
      } finally {
        setLoading(false);
      }
    }

    fetchDashboard();
  }, []);

  const today = new Intl.DateTimeFormat("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(new Date());

  const todayKey = getLagosDate(new Date());

  const employeePresentToday = attendanceRecords.some(
    (record) => getLagosDate(record.clockInAt) === todayKey
  );

  const employeeClockedIn = attendanceRecords.some(
    (record) =>
      getLagosDate(record.clockInAt) === todayKey &&
      !record.clockOutAt
  );

  const employeeCards = [
    {
      label: "Attendance Records",
      value: attendanceRecords.length,
      icon: ClipboardList,
      color: "blue",
    },
    {
      label: "Attendance Today",
      value: employeePresentToday ? "Recorded" : "Not recorded",
      icon: UserCheck,
      color: "emerald",
    },
    {
      label: "Current Status",
      value: employeeClockedIn ? "Clocked In" : "Clocked Out",
      icon: Clock,
      color: "amber",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-blue-600">
            WORKSPACE OVERVIEW
          </p>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Dashboard
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            {role === "EMPLOYEE"
              ? "Welcome! Here's an overview of your attendance."
              : "Here's an overview of your workforce today."}
          </p>
        </div>

        <div className="flex items-center gap-2 text-sm text-slate-500">
          <CalendarDays size={17} />
          {today}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* ADMIN AND HR DASHBOARD */}
      {(role === "ADMIN" || role === "HR_MANAGER") && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {statCards.map((card) => {
              const Icon = card.icon;

              return (
                <div
                  key={card.key}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`rounded-xl p-3 ${colorStyles[card.color]}`}
                    >
                      <Icon size={21} />
                    </div>

                    <ArrowUpRight size={18} className="text-slate-300" />
                  </div>

                  <p className="mt-5 text-sm font-medium text-slate-500">
                    {card.label}
                  </p>

                  <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                    {loading ? (
                      <span className="inline-block h-9 w-12 animate-pulse rounded bg-slate-100" />
                    ) : (
                      stats[card.key]
                    )}
                  </p>
                </div>
              );
            })}
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                  <Activity size={21} />
                </div>

                <div>
                  <h2 className="font-semibold text-slate-900">
                    Attendance overview
                  </h2>
                  <p className="text-xs text-slate-400">
                    Today's workforce attendance
                  </p>
                </div>
              </div>

              <div className="mt-7 space-y-5">
                {[
                  {
                    label: "Present",
                    value: stats.presentToday,
                    color: "bg-emerald-500",
                  },
                  {
                    label: "Absent",
                    value: stats.absentToday,
                    color: "bg-rose-500",
                  },
                  {
                    label: "Currently clocked in",
                    value: stats.currentlyClockedIn,
                    color: "bg-blue-500",
                  },
                ].map((item) => {
                  const percentage =
                    stats.totalEmployees > 0
                      ? Math.min(
                          100,
                          (item.value / stats.totalEmployees) * 100
                        )
                      : 0;

                  return (
                    <div key={item.label}>
                      <div className="mb-2 flex justify-between text-sm">
                        <span className="text-slate-500">
                          {item.label}
                        </span>
                        <span className="font-semibold text-slate-800">
                          {loading ? "..." : item.value}
                        </span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${item.color}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-slate-900 p-6 text-white">
              <div>
                <div className="mb-5 inline-flex rounded-xl bg-white/10 p-3 text-blue-300">
                  <Building2 size={22} />
                </div>

                <p className="text-sm font-medium text-slate-400">
                  Organization
                </p>

                <h2 className="mt-2 text-3xl font-bold">
                  {loading ? "..." : stats.totalDepartments}
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  Active departments in your workspace
                </p>
              </div>

              <div className="mt-8 border-t border-white/10 pt-5">
                <p className="text-sm leading-6 text-slate-400">
                  Manage your employees, departments, attendance and leave
                  requests from one central workspace.
                </p>
              </div>
            </div>
          </section>
        </>
      )}

      {/* EMPLOYEE DASHBOARD */}
      {role === "EMPLOYEE" && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {employeeCards.map((card) => {
              const Icon = card.icon;

              return (
                <div
                  key={card.label}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div
                    className={`inline-flex rounded-xl p-3 ${colorStyles[card.color]}`}
                  >
                    <Icon size={21} />
                  </div>

                  <p className="mt-5 text-sm font-medium text-slate-500">
                    {card.label}
                  </p>

                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {loading ? "..." : card.value}
                  </p>
                </div>
              );
            })}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                <Activity size={21} />
              </div>

              <div>
                <h2 className="font-semibold text-slate-900">
                  My Recent Attendance
                </h2>
                <p className="text-xs text-slate-400">
                  Your personal clock-in and clock-out records
                </p>
              </div>
            </div>

            {loading ? (
              <p className="mt-6 text-sm text-slate-400">
                Loading your attendance...
              </p>
            ) : attendanceRecords.length === 0 ? (
              <div className="py-12 text-center">
                <ClipboardList
                  size={32}
                  className="mx-auto text-slate-300"
                />
                <p className="mt-3 font-medium text-slate-700">
                  No attendance records yet
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  Your attendance history will appear here after you clock in.
                </p>
              </div>
            ) : (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[500px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500">
                      <th className="px-3 py-3 font-medium">Date</th>
                      <th className="px-3 py-3 font-medium">Clock In</th>
                      <th className="px-3 py-3 font-medium">Clock Out</th>
                      <th className="px-3 py-3 font-medium">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {attendanceRecords.slice(0, 10).map((record) => (
                      <tr
                        key={record.id}
                        className="border-b border-slate-50 last:border-0"
                      >
                        <td className="px-3 py-4 text-slate-700">
                          {formatDate(record.clockInAt)}
                        </td>

                        <td className="px-3 py-4 text-slate-700">
                          {formatTime(record.clockInAt)}
                        </td>

                        <td className="px-3 py-4 text-slate-700">
                          {record.clockOutAt
                            ? formatTime(record.clockOutAt)
                            : "—"}
                        </td>

                        <td className="px-3 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              record.clockOutAt
                                ? "bg-slate-100 text-slate-600"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {record.clockOutAt
                              ? "Completed"
                              : "Clocked In"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
