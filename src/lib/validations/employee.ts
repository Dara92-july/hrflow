
import { z } from "zod";

export const createEmployeeSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  email: z.string().trim().email("Enter a valid email").transform(
    (value) => value.toLowerCase()
  ),
  phone: z.string().trim().optional(),
  position: z.string().trim().min(2, "Position is required"),
  departmentId: z.string().optional(),
  dateJoined: z.coerce.date().optional(),
});

export const updateEmployeeSchema = createEmployeeSchema.partial().extend({
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});
