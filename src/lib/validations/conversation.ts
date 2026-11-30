
import { z } from "zod";

export const createConversationSchema = z.discriminatedUnion("type", [
  // Employee-to-employee
  z.object({
    type: z.literal("DIRECT"),
    targetEmployeeId: z.string().min(1, "Target employee is required"),
  }),

  // Employee-to-department
  z.object({
    type: z.literal("EMPLOYEE_DEPARTMENT"),
    departmentId: z.string().min(1, "Department is required"),
  }),

  // Department-to-department
  z.object({
    type: z.literal("DEPARTMENT_DEPARTMENT"),
    targetDepartmentId: z.string().min(1, "Target department is required"),
  }),

  // Group conversation
  z.object({
    type: z.literal("GROUP"),
    employeeIds: z.array(z.string()).default([]),
    departmentIds: z.array(z.string()).default([]),
  }).refine(
    (data) =>
      data.employeeIds.length + data.departmentIds.length >= 2,
    {
      message: "A group conversation requires at least two other participants",
    }
  ),
]);
