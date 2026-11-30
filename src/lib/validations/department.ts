
import { z } from "zod";

export const createDepartmentSchema = z.object({
  name: z.string()
    .trim()
    .min(2, "Department name is required")
    .max(100, "Department name is too long"),

  description: z.string()
    .trim()
    .max(500, "Description is too long")
    .optional(),

  headEmployeeId: z.string().optional(),

  parentId: z.string().optional(),
});

export const updateDepartmentSchema =
  createDepartmentSchema.partial();
