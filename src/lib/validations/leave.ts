
import { z } from "zod";

export const createLeaveSchema = z
  .object({
    leaveType: z.enum([
      "ANNUAL",
      "SICK",
      "PERSONAL",
      "MATERNITY",
      "PATERNITY",
      "UNPAID",
      "OTHER",
    ]),

    startDate: z.coerce.date({
      error: "Please provide a valid start date",
    }),

    endDate: z.coerce.date({
      error: "Please provide a valid end date",
    }),

    reason: z
      .string()
      .trim()
      .min(10, "Please provide a reason of at least 10 characters")
      .max(1000, "Reason cannot exceed 1000 characters"),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date cannot be before the start date",
    path: ["endDate"],
  });

export const reviewLeaveSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),

  reviewNote: z
    .string()
    .trim()
    .max(500, "Review note cannot exceed 500 characters")
    .optional(),
});
