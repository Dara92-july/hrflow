
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/permissions";
import { reviewLeaveSchema } from "@/lib/validations/leave";

// ==========================================
// PATCH: Approve or reject a leave request
// ==========================================

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Only Admin and HR Manager can review leave requests.
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    // Reviewer must have an employee profile.
    const reviewer = auth.user.employee;

    if (!reviewer) {
      return NextResponse.json(
        { message: "Reviewer employee profile not found" },
        { status: 404 }
      );
    }

    if (reviewer.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "Inactive employees cannot review leave requests" },
        { status: 403 }
      );
    }

    // Validate request body.
    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const validation = reviewLeaveSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Validation failed",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { status, reviewNote } = validation.data;

    // Find the leave request.
    const existingRequest = await prisma.leaveRequest.findUnique({
      where: { id },
      include: {
        employee: true,
      },
    });

    if (!existingRequest) {
      return NextResponse.json(
        { message: "Leave request not found" },
        { status: 404 }
      );
    }

    // Prevent an employee from reviewing their own request.
    if (existingRequest.employeeId === reviewer.id) {
      return NextResponse.json(
        { message: "You cannot review your own leave request" },
        { status: 403 }
      );
    }

    // Only pending requests can be reviewed.
    if (existingRequest.status !== "PENDING") {
      return NextResponse.json(
        {
          message: `This leave request has already been ${existingRequest.status.toLowerCase()}.`,
        },
        { status: 409 }
      );
    }

    // Save the review decision.
    const updatedRequest = await prisma.leaveRequest.update({
      where: { id },
      data: {
        status,
        reviewedById: reviewer.id,
        reviewedAt: new Date(),
        reviewNote: reviewNote ?? null,
      },
      include: {
        employee: {
          select: {
            id: true,
            fullName: true,
            email: true,
            position: true,
          },
        },
        reviewedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    return NextResponse.json({
      message: `Leave request ${status.toLowerCase()} successfully`,
      leaveRequest: updatedRequest,
    });
  } catch (error) {
    console.error("Review leave request error:", error);

    return NextResponse.json(
      { message: "Failed to review leave request" },
      { status: 500 }
    );
  }
}
