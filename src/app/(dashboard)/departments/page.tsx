
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Plus,
  Search,
  Pencil,
  Trash2,
  Users,
  X,
  Loader2,
  UserRound,
  ChevronDown,
} from "lucide-react";

type Employee = {
  id: string;
  fullName: string;
  email: string;
  position: string;
  status: "ACTIVE" | "INACTIVE";
  departmentId: string | null;
};

type Department = {
  id: string;
  name: string;
  description: string | null;
  parentId: string | null;
  headEmployeeId: string | null;
  headEmployee: {
    id: string;
    fullName: string;
    email?: string;
  } | null;
  parent: {
    id: string;
    name: string;
  } | null;
  children: {
    id: string;
    name: string;
  }[];
  _count: {
    employees: number;
    children: number;
  };
};

type DepartmentForm = {
  name: string;
  description: string;
  parentId: string;
  headEmployeeId: string;
};

const initialForm: DepartmentForm = {
  name: "",
  description: "",
  parentId: "",
  headEmployeeId: "",
};

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingDepartment, setEditingDepartment] =
    useState<Department | null>(null);
  const [form, setForm] = useState<DepartmentForm>(initialForm);

  const [viewingDepartment, setViewingDepartment] =
    useState<Department | null>(null);

  const [deletingDepartment, setDeletingDepartment] =
    useState<Department | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);

    try {
      const [departmentResponse, employeeResponse] = await Promise.all([
        fetch("/api/departments"),
        fetch("/api/employees"),
      ]);

      const departmentResult = await departmentResponse.json();
      const employeeResult = await employeeResponse.json();

      if (!departmentResponse.ok) {
        throw new Error(
          departmentResult.message || "Unable to load departments"
        );
      }

      if (!employeeResponse.ok) {
        throw new Error(
          employeeResult.message || "Unable to load employees"
        );
      }

      setDepartments(departmentResult.departments || []);
      setEmployees(employeeResult.employees || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load department data"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredDepartments = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return departments;

    return departments.filter(
      (department) =>
        department.name.toLowerCase().includes(term) ||
        department.description?.toLowerCase().includes(term)
    );
  }, [departments, search]);

  const totalEmployees = departments.reduce(
    (total, department) => total + department._count.employees,
    0
  );

  function openCreateForm() {
    setEditingDepartment(null);
    setForm(initialForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEditForm(department: Department) {
    setEditingDepartment(department);

    setForm({
      name: department.name,
      description: department.description || "",
      parentId: department.parentId || "",
      headEmployeeId: department.headEmployeeId || "",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;
    setShowForm(false);
    setEditingDepartment(null);
    setForm(initialForm);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const body: Record<string, string> = {
        name: form.name.trim(),
        description: form.description.trim(),
        parentId: form.parentId,
        headEmployeeId: form.headEmployeeId,
      };

      const response = await fetch(
        editingDepartment
          ? `/api/departments/${editingDepartment.id}`
          : "/api/departments",
        {
          method: editingDepartment ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save department");
      }

      setShowForm(false);
      setEditingDepartment(null);
      setForm(initialForm);

      setSuccess(
        editingDepartment
          ? "Department updated successfully."
          : "Department created successfully."
      );

      await fetchData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save department"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deletingDepartment) return;

    setDeleting(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/departments/${deletingDepartment.id}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to delete department");
      }

      setDeletingDepartment(null);
      setSuccess("Department deleted successfully.");

      await fetchData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete department"
      );
      setDeletingDepartment(null);
    } finally {
      setDeleting(false);
    }
  }

  const availableHeadEmployees = employees.filter(
    (employee) =>
      employee.departmentId ===
        (editingDepartment?.id || viewingDepartment?.id) &&
      employee.status === "ACTIVE"
  );

  const formHeadEmployees = employees.filter(
    (employee) =>
      employee.departmentId === editingDepartment?.id &&
      employee.status === "ACTIVE"
  );

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Departments
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Organise your workforce and manage department structures.
          </p>
        </div>

        <button
          onClick={openCreateForm}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
        >
          <Plus size={18} />
          Add Department
        </button>
      </div>

      {/* Notifications */}
      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={() => setError("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {success}
          <button onClick={() => setSuccess("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-stone-500">
                Total Departments
              </p>
              <p className="mt-2 text-2xl font-bold text-stone-900">
                {departments.length}
              </p>
            </div>
            <div className="rounded-lg bg-teal-50 p-3 text-teal-700">
              <Building2 size={22} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-stone-500">
                Assigned Employees
              </p>
              <p className="mt-2 text-2xl font-bold text-stone-900">
                {totalEmployees}
              </p>
            </div>
            <div className="rounded-lg bg-teal-50 p-3 text-teal-700">
              <Users size={22} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-stone-500">
                Unassigned Employees
              </p>
              <p className="mt-2 text-2xl font-bold text-stone-900">
                {employees.filter(
                  (employee) => !employee.departmentId
                ).length}
              </p>
            </div>
            <div className="rounded-lg bg-amber-50 p-3 text-amber-600">
              <UserRound size={22} />
            </div>
          </div>
        </div>
      </div>

      {/* Department table */}
      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-stone-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-stone-900">
              All Departments
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              View and manage your organisation's departments.
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search departments..."
              className="w-full rounded-lg border border-stone-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-stone-500">
            <Loader2 className="animate-spin" size={20} />
            Loading departments...
          </div>
        ) : filteredDepartments.length === 0 ? (
          <div className="py-16 text-center">
            <Building2
              size={36}
              className="mx-auto text-stone-300"
            />
            <p className="mt-3 font-medium text-stone-700">
              No departments found
            </p>
            <p className="mt-1 text-sm text-stone-500">
              Create a department or adjust your search.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left">
              <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Department</th>
                  <th className="px-5 py-4 font-semibold">Department Head</th>
                  <th className="px-5 py-4 font-semibold">Employees</th>
                  <th className="px-5 py-4 font-semibold">Parent</th>
                  <th className="px-5 py-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-stone-100">
                {filteredDepartments.map((department) => (
                  <tr
                    key={department.id}
                    className="transition hover:bg-stone-50"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-teal-50 p-2 text-teal-700">
                          <Building2 size={19} />
                        </div>
                        <div>
                          <p className="font-medium text-stone-900">
                            {department.name}
                          </p>
                          <p className="mt-0.5 max-w-xs truncate text-xs text-stone-500">
                            {department.description || "No description"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-sm text-stone-600">
                      {department.headEmployee?.fullName || (
                        <span className="text-stone-500">
                          Not assigned
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700">
                        <Users size={13} />
                        {department._count.employees}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-sm text-stone-600">
                      {department.parent?.name || "—"}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setViewingDepartment(department)}
                          title="View department"
                          className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:bg-stone-100"
                        >
                          <Search size={16} />
                        </button>

                        <button
                          onClick={() => openEditForm(department)}
                          title="Edit department"
                          className="rounded-lg border border-stone-200 p-2 text-teal-700 hover:bg-teal-50"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => {
                            setError("");
                            setDeletingDepartment(department);
                          }}
                          title="Delete department"
                          className="rounded-lg border border-stone-200 p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/50 p-4">
          <div className="my-8 w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-semibold text-stone-900">
                  {editingDepartment ? "Edit Department" : "Create Department"}
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Enter the department information below.
                </p>
              </div>
              <button
                onClick={closeForm}
                disabled={saving}
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              {error && (
                <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">
                  Department Name *
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  placeholder="e.g. Engineering"
                  className="w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">
                  Description
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="What does this department do?"
                  className="w-full resize-none rounded-lg border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">
                  Parent Department
                </label>
                <div className="relative">
                  <select
                    value={form.parentId}
                    onChange={(e) =>
                      setForm({ ...form, parentId: e.target.value })
                    }
                    className="w-full appearance-none rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  >
                    <option value="">No parent department</option>
                    {departments
                      .filter(
                        (department) =>
                          department.id !== editingDepartment?.id
                      )
                      .map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                  </select>
                  <ChevronDown
                    size={16}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-stone-500"
                  />
                </div>
                <p className="mt-1 text-xs text-stone-500">
                  Optional. Places this department under another department.
                </p>
              </div>

              {editingDepartment && (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-stone-700">
                    Department Head
                  </label>
                  <div className="relative">
                    <select
                      value={form.headEmployeeId}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          headEmployeeId: e.target.value,
                        })
                      }
                      className="w-full appearance-none rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                    >
                      <option value="">No department head</option>
                      {formHeadEmployees.map((employee) => (
                        <option key={employee.id} value={employee.id}>
                          {employee.fullName} — {employee.position}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={16}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-stone-500"
                    />
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    Only active employees already assigned to this department
                    can be selected.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-stone-100 pt-5">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-lg border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  {saving
                    ? "Saving..."
                    : editingDepartment
                      ? "Save Changes"
                      : "Create Department"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View department modal */}
      {viewingDepartment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/50 p-4">
          <div className="my-8 w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-semibold text-stone-900">
                  {viewingDepartment.name}
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Department details and assigned employees
                </p>
              </div>
              <button
                onClick={() => setViewingDepartment(null)}
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  Description
                </p>
                <p className="mt-1 text-sm text-stone-700">
                  {viewingDepartment.description || "No description provided."}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg bg-stone-50 p-3">
                  <p className="text-xs text-stone-500">Employees</p>
                  <p className="mt-1 text-xl font-bold text-stone-900">
                    {viewingDepartment._count.employees}
                  </p>
                </div>
                <div className="rounded-lg bg-stone-50 p-3">
                  <p className="text-xs text-stone-500">Sub-departments</p>
                  <p className="mt-1 text-xl font-bold text-stone-900">
                    {viewingDepartment._count.children}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-stone-800">
                  Department Head
                </p>
                <p className="text-sm text-stone-600">
                  {viewingDepartment.headEmployee?.fullName ||
                    "No department head assigned"}
                </p>
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-stone-800">
                  Assigned Employees
                </p>
                {employees.filter(
                  (employee) =>
                    employee.departmentId === viewingDepartment.id
                ).length === 0 ? (
                  <p className="text-sm text-stone-500">
                    No employees assigned yet.
                  </p>
                ) : (
                  <div className="max-h-48 space-y-2 overflow-y-auto">
                    {employees
                      .filter(
                        (employee) =>
                          employee.departmentId === viewingDepartment.id
                      )
                      .map((employee) => (
                        <div
                          key={employee.id}
                          className="flex items-center justify-between rounded-lg border border-stone-100 p-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-stone-800">
                              {employee.fullName}
                            </p>
                            <p className="text-xs text-stone-500">
                              {employee.position}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-medium ${
                              employee.status === "ACTIVE"
                                ? "bg-green-50 text-green-700"
                                : "bg-stone-100 text-stone-500"
                            }`}
                          >
                            {employee.status}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end border-t border-stone-100 pt-4">
                <button
                  onClick={() => setViewingDepartment(null)}
                  className="rounded-lg bg-stone-100 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-200"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deletingDepartment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 size={22} />
            </div>

            <h2 className="mt-4 text-lg font-semibold text-stone-900">
              Delete Department?
            </h2>

            <p className="mt-2 text-sm leading-6 text-stone-500">
              Are you sure you want to delete{" "}
              <strong className="text-stone-800">
                {deletingDepartment.name}
              </strong>
              ? This action cannot be undone. Departments with assigned
              employees or sub-departments cannot be deleted.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeletingDepartment(null)}
                disabled={deleting}
                className="rounded-lg border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting && <Loader2 size={16} className="animate-spin" />}
                {deleting ? "Deleting..." : "Delete Department"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
