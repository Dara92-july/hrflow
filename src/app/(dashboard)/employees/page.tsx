
"use client";

import { useCallback, useEffect, useState, FormEvent } from "react";
import {
  Users,
  Search,
  Plus,
  Pencil,
  UserCheck,
  UserX,
  X,
  LoaderCircle,
  RefreshCw,
  Mail,
  Phone,
  Building2,
  KeyRound,
  Copy,
} from "lucide-react";

type Department = {
  id: string;
  name: string;
};

type Employee = {
  id: string;
  userId?: string | null;
  fullName: string;
  email: string;
  phone?: string | null;
  position: string;
  status: "ACTIVE" | "INACTIVE";
  dateJoined: string;
  departmentId?: string | null;
  department?: Department | null;
};

type EmployeeForm = {
  fullName: string;
  email: string;
  phone: string;
  position: string;
  departmentId: string;
  dateJoined: string;
};

const emptyForm: EmployeeForm = {
  fullName: "",
  email: "",
  phone: "",
  position: "",
  departmentId: "",
  dateJoined: "",
};

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [form, setForm] = useState<EmployeeForm>(emptyForm);

  // Temporary login credentials
  const [credentials, setCredentials] = useState<{
    fullName: string;
    email: string;
    temporaryPassword: string;
  } | null>(null);

  const [creatingAccountId, setCreatingAccountId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Employee status confirmation
  const [statusConfirmation, setStatusConfirmation] =
    useState<Employee | null>(null);

  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Fetch employees
  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (departmentFilter) params.set("departmentId", departmentFilter);
      if (statusFilter) params.set("status", statusFilter);

      const response = await fetch(`/api/employees?${params.toString()}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to retrieve employees");
      }

      setEmployees(result.employees || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  }, [search, departmentFilter, statusFilter]);

  // Fetch departments
  const fetchDepartments = useCallback(async () => {
    try {
      const response = await fetch("/api/departments");
      const result = await response.json();

      if (response.ok) {
        setDepartments(result.departments || []);
      }
    } catch {
      setError("Unable to load departments");
    }
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  // Open create modal
  function openCreateModal() {
    setEditingEmployee(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  // Open edit modal
  function openEditModal(employee: Employee) {
    setEditingEmployee(employee);

    setForm({
      fullName: employee.fullName,
      email: employee.email,
      phone: employee.phone || "",
      position: employee.position,
      departmentId: employee.departmentId || "",
      dateJoined: employee.dateJoined
        ? new Date(employee.dateJoined).toISOString().slice(0, 10)
        : "",
    });

    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  // Close modal
  function closeModal() {
    if (saving) return;

    setModalOpen(false);
    setEditingEmployee(null);
    setForm(emptyForm);
  }

  // Update form fields
  function updateField(field: keyof EmployeeForm, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // Create or update employee
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload: Record<string, string> = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        position: form.position.trim(),
        phone: form.phone.trim(),
      };

      if (form.departmentId) {
        payload.departmentId = form.departmentId;
      } else if (editingEmployee) {
        payload.departmentId = "";
      }

      if (form.dateJoined) {
        payload.dateJoined = form.dateJoined;
      }

      const url = editingEmployee
        ? `/api/employees/${editingEmployee.id}`
        : "/api/employees";

      const response = await fetch(url, {
        method: editingEmployee ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save employee");
      }

      // Capture temporary credentials
      if (!editingEmployee && result.account?.temporaryPassword) {
        setCredentials({
          fullName: result.employee.fullName,
          email: result.account.email,
          temporaryPassword: result.account.temporaryPassword,
        });

        setCopied(false);
      }

      setSuccess(
        editingEmployee
          ? "Employee updated successfully."
          : "Employee and login account created successfully."
      );

      setModalOpen(false);
      setEditingEmployee(null);
      setForm(emptyForm);

      await fetchEmployees();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save employee"
      );
    } finally {
      setSaving(false);
    }
  }

  // Create login account for existing employee
  async function createLoginAccount(employee: Employee) {
    setCreatingAccountId(employee.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/employees/${employee.id}/account`,
        { method: "POST" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to create login account");
      }

      setCredentials({
        fullName: employee.fullName,
        email: result.account.email,
        temporaryPassword: result.account.temporaryPassword,
      });

      setCopied(false);
      setSuccess("Employee login account created successfully.");

      await fetchEmployees();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create login account"
      );
    } finally {
      setCreatingAccountId(null);
    }
  }

  // Open employee status confirmation
  function openStatusConfirmation(employee: Employee) {
    setStatusConfirmation(employee);
    setError("");
    setSuccess("");
  }

  // Activate or deactivate employee
  async function toggleEmployeeStatus() {
    if (!statusConfirmation || updatingStatus) return;

    const employee = statusConfirmation;

    const newStatus =
      employee.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    const action =
      newStatus === "INACTIVE" ? "deactivated" : "reactivated";

    setUpdatingStatus(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to update employee status"
        );
      }

      setStatusConfirmation(null);

      setSuccess(
        `${employee.fullName} has been ${action} successfully.`
      );

      await fetchEmployees();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update employee status"
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  // Copy temporary credentials
  async function copyCredentials() {
    if (!credentials) return;

    try {
      await navigator.clipboard.writeText(
        `HRFlow Login Details
Name: ${credentials.fullName}
Email: ${credentials.email}
Temporary Password: ${credentials.temporaryPassword}`
      );

      setCopied(true);
      setError("");
    } catch {
      setError(
        "Unable to copy credentials. Please copy them manually."
      );
    }
  }

  const activeCount = employees.filter(
    (employee) => employee.status === "ACTIVE"
  ).length;

  const inactiveCount = employees.filter(
    (employee) => employee.status === "INACTIVE"
  ).length;

  return (
    <div className="space-y-7">

      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-teal-700">
            People management
          </p>

          <h1 className="mt-2 text-2xl font-bold text-stone-900 sm:text-3xl">
            Employees
          </h1>

          <p className="mt-2 text-sm text-stone-500">
            Manage your organization's employee records.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white transition hover:bg-teal-700"
        >
          <Plus size={18} />
          Add employee
        </button>
      </div>

      {/* Feedback */}
      {error && !modalOpen && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}

          <button onClick={() => setError("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}

          <button onClick={() => setSuccess("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {/* Summary cards */}
      <section className="grid gap-4 sm:grid-cols-3">

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-stone-500">
              Employees shown
            </p>

            <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700">
              <Users size={19} />
            </div>
          </div>

          <p className="mt-3 text-3xl font-bold text-stone-900">
            {loading ? "..." : employees.length}
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-stone-500">
              Active employees
            </p>

            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
              <UserCheck size={19} />
            </div>
          </div>

          <p className="mt-3 text-3xl font-bold text-stone-900">
            {loading ? "..." : activeCount}
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-stone-500">
              Inactive employees
            </p>

            <div className="rounded-xl bg-rose-50 p-2.5 text-rose-600">
              <UserX size={19} />
            </div>
          </div>

          <p className="mt-3 text-3xl font-bold text-stone-900">
            {loading ? "..." : inactiveCount}
          </p>
        </div>

      </section>

      {/* Filters */}
      <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_210px_180px_auto]">

          <div className="relative">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500"
            />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name or email..."
              className="h-11 w-full rounded-xl border border-stone-200 bg-white pl-10 pr-4 text-sm text-stone-700 outline-none transition placeholder:text-stone-500 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(event) => setDepartmentFilter(event.target.value)}
            className="h-11 rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-600 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
          >
            <option value="">All departments</option>

            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="h-11 rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-600 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <button
            onClick={() => {
              setSearch("");
              setDepartmentFilter("");
              setStatusFilter("");
            }}
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 text-sm font-medium text-stone-600 hover:bg-stone-50"
          >
            <RefreshCw size={16} />
            Reset
          </button>

        </div>
      </section>

      {/* Employee table */}
      <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">

        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-stone-900">
              Employee directory
            </h2>

            <p className="mt-1 text-xs text-stone-500">
              {employees.length} employee record(s) found
            </p>
          </div>

          <Users size={20} className="text-stone-500" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left">

            <thead className="bg-stone-50">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <th className="px-5 py-4">Employee</th>
                <th className="px-5 py-4">Contact</th>
                <th className="px-5 py-4">Department</th>
                <th className="px-5 py-4">Position</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-stone-100">

              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <LoaderCircle
                      className="mx-auto animate-spin text-teal-700"
                      size={25}
                    />

                    <p className="mt-3 text-sm text-stone-500">
                      Loading employees...
                    </p>
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <Users
                      size={32}
                      className="mx-auto text-stone-300"
                    />

                    <p className="mt-3 font-medium text-stone-700">
                      No employees found
                    </p>

                    <p className="mt-1 text-sm text-stone-500">
                      Try changing your filters or add a new employee.
                    </p>
                  </td>
                </tr>
              ) : (
                employees.map((employee) => (
                  <tr
                    key={employee.id}
                    className="transition hover:bg-stone-50/70"
                  >

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 text-sm font-bold text-teal-700">
                          {employee.fullName
                            .split(" ")
                            .map((part) => part[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()}
                        </div>

                        <div>
                          <p className="text-sm font-semibold text-stone-800">
                            {employee.fullName}
                          </p>

                          <p className="mt-1 text-xs text-stone-500">
                            Joined{" "}
                            {employee.dateJoined
                              ? new Date(employee.dateJoined).toLocaleDateString()
                              : "Not specified"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <p className="flex items-center gap-2 text-sm text-stone-600">
                        <Mail size={14} className="text-stone-500" />
                        {employee.email}
                      </p>

                      <p className="mt-1 flex items-center gap-2 text-xs text-stone-500">
                        <Phone size={13} />
                        {employee.phone || "No phone"}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="flex items-center gap-2 text-sm text-stone-600">
                        <Building2 size={15} className="text-stone-500" />
                        {employee.department?.name || "Unassigned"}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-stone-600">
                      {employee.position}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                          employee.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {employee.status}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">

                        {!employee.userId &&
                          employee.status === "ACTIVE" && (
                            <button
                              onClick={() => createLoginAccount(employee)}
                              disabled={creatingAccountId === employee.id}
                              title="Create login account"
                              className="rounded-lg border border-teal-200 p-2 text-teal-700 transition hover:bg-teal-50 disabled:opacity-50"
                            >
                              {creatingAccountId === employee.id ? (
                                <LoaderCircle
                                  size={16}
                                  className="animate-spin"
                                />
                              ) : (
                                <KeyRound size={16} />
                              )}
                            </button>
                          )}

                        <button
                          onClick={() => openEditModal(employee)}
                          title="Edit employee"
                          className="rounded-lg border border-stone-200 p-2 text-stone-500 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => openStatusConfirmation(employee)}
                          title={
                            employee.status === "ACTIVE"
                              ? "Deactivate employee"
                              : "Reactivate employee"
                          }
                          className={`rounded-lg border border-stone-200 p-2 transition ${
                            employee.status === "ACTIVE"
                              ? "text-stone-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                              : "text-emerald-600 hover:bg-emerald-50"
                          }`}
                        >
                          {employee.status === "ACTIVE" ? (
                            <UserX size={16} />
                          ) : (
                            <UserCheck size={16} />
                          )}
                        </button>

                      </div>
                    </td>

                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-stone-950/50 p-4">

          <div className="my-auto w-full max-w-xl rounded-xl bg-white shadow-xl">

            <div className="flex items-center justify-between border-b border-stone-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  {editingEmployee ? "Edit employee" : "Add new employee"}
                </h2>

                <p className="mt-1 text-xs text-stone-500">
                  {editingEmployee
                    ? "Update employee information."
                    : "Enter the employee's information below."}
                </p>
              </div>

              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-700"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">

                <div className="sm:col-span-2">
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    Full name *
                  </label>

                  <input
                    required
                    value={form.fullName}
                    onChange={(event) =>
                      updateField("fullName", event.target.value)
                    }
                    placeholder="Enter full name"
                    className="h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    Email address *
                  </label>

                  <input
                    required
                    type="email"
                    value={form.email}
                    disabled={Boolean(editingEmployee?.userId)}
                    onChange={(event) =>
                      updateField("email", event.target.value)
                    }
                    placeholder="employee@company.com"
                    className="h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 disabled:bg-stone-50"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    Phone number
                  </label>

                  <input
                    value={form.phone}
                    onChange={(event) =>
                      updateField("phone", event.target.value)
                    }
                    placeholder="Phone number"
                    className="h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    Position *
                  </label>

                  <input
                    required
                    value={form.position}
                    onChange={(event) =>
                      updateField("position", event.target.value)
                    }
                    placeholder="e.g. Software Engineer"
                    className="h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    Department
                  </label>

                  <select
                    value={form.departmentId}
                    onChange={(event) =>
                      updateField("departmentId", event.target.value)
                    }
                    className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  >
                    <option value="">Unassigned</option>

                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-2 block text-sm font-semibold text-stone-700">
                    Date joined
                  </label>

                  <input
                    type="date"
                    value={form.dateJoined}
                    onChange={(event) =>
                      updateField("dateJoined", event.target.value)
                    }
                    className="h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  />
                </div>

              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-stone-100 pt-5 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="h-11 rounded-xl border border-stone-200 px-5 text-sm font-semibold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {saving && (
                    <LoaderCircle size={16} className="animate-spin" />
                  )}

                  {saving
                    ? "Saving..."
                    : editingEmployee
                      ? "Save changes"
                      : "Create employee"}
                </button>

              </div>
            </form>
          </div>
        </div>
      )}

      {/* One-time employee login credentials */}
      {credentials && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/50 p-4">

          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">

            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  Login credentials created
                </h2>

                <p className="mt-1 text-sm text-stone-500">
                  Share these details securely with the employee.
                </p>
              </div>

              <button
                onClick={() => {
                  setCredentials(null);
                  setCopied(false);
                }}
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
                aria-label="Close credentials"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 rounded-xl border border-stone-200 bg-stone-50 p-4">

              <div>
                <p className="text-xs font-medium text-stone-500">
                  Employee
                </p>

                <p className="mt-1 font-semibold text-stone-800">
                  {credentials.fullName}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-stone-500">
                  Email address
                </p>

                <p className="mt-1 text-sm font-medium text-stone-800">
                  {credentials.email}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-stone-500">
                  Temporary password
                </p>

                <p className="mt-1 break-all rounded-lg border border-stone-200 bg-white p-3 font-mono text-sm text-stone-800">
                  {credentials.temporaryPassword}
                </p>
              </div>

            </div>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              This password is displayed only once. Copy it before closing this
              window and share it securely with the employee.
            </div>

            <div className="mt-5 flex gap-3">

              <button
                onClick={copyCredentials}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Copy size={16} />
                {copied ? "Copied!" : "Copy credentials"}
              </button>

              <button
                onClick={() => {
                  setCredentials(null);
                  setCopied(false);
                }}
                className="h-11 rounded-xl border border-stone-200 px-4 text-sm font-semibold text-stone-600 hover:bg-stone-50"
              >
                Close
              </button>

            </div>
          </div>
        </div>
      )}

      {/* Professional employee status confirmation */}
      {statusConfirmation && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-stone-950/50 p-4">

          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">

            <div className="flex items-start gap-4">

              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                  statusConfirmation.status === "ACTIVE"
                    ? "bg-red-50 text-red-600"
                    : "bg-emerald-50 text-emerald-600"
                }`}
              >
                {statusConfirmation.status === "ACTIVE" ? (
                  <UserX size={23} />
                ) : (
                  <UserCheck size={23} />
                )}
              </div>

              <div className="flex-1">

                <h2 className="text-lg font-bold text-stone-900">
                  {statusConfirmation.status === "ACTIVE"
                    ? "Deactivate employee?"
                    : "Reactivate employee?"}
                </h2>

                <p className="mt-2 text-sm leading-6 text-stone-500">
                  Are you sure you want to{" "}
                  {statusConfirmation.status === "ACTIVE"
                    ? "deactivate"
                    : "reactivate"}{" "}
                  <span className="font-semibold text-stone-800">
                    {statusConfirmation.fullName}
                  </span>
                  ?
                </p>

                {statusConfirmation.status === "ACTIVE" && (
                  <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                    This employee will lose access to their HRFlow account
                    until they are reactivated.
                  </p>
                )}

              </div>
            </div>

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">

              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => setStatusConfirmation(null)}
                className="h-11 rounded-xl border border-stone-200 px-5 text-sm font-semibold text-stone-600 transition hover:bg-stone-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={updatingStatus}
                onClick={toggleEmployeeStatus}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  statusConfirmation.status === "ACTIVE"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {updatingStatus ? (
                  <>
                    <LoaderCircle size={16} className="animate-spin" />
                    Processing...
                  </>
                ) : statusConfirmation.status === "ACTIVE" ? (
                  "Deactivate employee"
                ) : (
                  "Reactivate employee"
                )}
              </button>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}
