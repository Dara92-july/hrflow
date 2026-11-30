
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/permissions";
import { createLeaveSchema } from "@/lib/validations/leave";

// ==========================================
// GET: Retrieve leave requests
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();

    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);

    const page = Math.max(
      1,
      Number(searchParams.get("page")) || 1
    );

    const limit = Math.min(
      50,
      Math.max(1, Number(searchParams.get("limit")) || 10)
    );

    const status = searchParams.get("status");
    const employeeId = searchParams.get("employeeId");

    const allowedStatuses = [
      "PENDING",
      "APPROVED",
      "REJECTED",
    ];

    if (status && !allowedStatuses.includes(status)) {
      return NextResponse.json(
        { message: "Invalid leave status" },
        { status: 400 }
      );
    }

    const isHR =
      auth.user.role === "ADMIN" ||
      auth.user.role === "HR_MANAGER";

    // Employees can only retrieve their own requests.
    if (!isHR && !auth.user.employee) {
      return NextResponse.json(
        { message: "Employee profile not found" },
        { status: 404 }
      );
    }

    const where = {
      ...(isHR
        ? employeeId
          ? { employeeId }
          : {}
        : { employeeId: auth.user.employee!.id }),

      ...(status
        ? {
            status: status as
              | "PENDING"
              | "APPROVED"
              | "REJECTED",
          }
        : {}),
    };

    const [leaveRequests, total] = await Promise.all([
      prisma.leaveRequest.findMany({
        where,
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              email: true,
              position: true,
              department: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          reviewedBy: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
        orderBy: {
          submittedAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.leaveRequest.count({ where }),
    ]);

    return NextResponse.json({
      message: "Leave requests retrieved successfully",
      count: leaveRequests.length,
      total,
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      leaveRequests,
    });
  } catch (error) {
    console.error("Get leave requests error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve leave requests" },
      { status: 500 }
    );
  }
}

// ==========================================
// POST: Submit a leave request
// ==========================================

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();

    if (!auth.authorized) {
      return auth.response;
    }

    const employee = auth.user.employee;

    if (!employee) {
      return NextResponse.json(
        { message: "Employee profile not found" },
        { status: 404 }
      );
    }

    if (employee.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "Inactive employees cannot submit leave requests" },
        { status: 403 }
      );
    }

    const body = await request.json();

    const validation = createLeaveSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Validation failed",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { leaveType, startDate, endDate, reason } =
      validation.data;

    // Check for overlapping pending or approved leave.
    const overlappingLeave = await prisma.leaveRequest.findFirst({
      where: {
        employeeId: employee.id,
        status: {
          in: ["PENDING", "APPROVED"],
        },
        startDate: {
          lte: endDate,
        },
        endDate: {
          gte: startDate,
        },
      },
    });

    if (overlappingLeave) {
      return NextResponse.json(
        {
          message:
            "You already have a pending or approved leave request that overlaps these dates.",
        },
        { status: 409 }
      );
    }

    const leaveRequest = await prisma.leaveRequest.create({
      data: {
        employeeId: employee.id,
        leaveType,
        startDate,
        endDate,
        reason,
      },
      include: {
        employee: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: "Leave request submitted successfully",
        leaveRequest,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Submit leave request error:", error);

    return NextResponse.json(
      { message: "Failed to submit leave request" },
      { status: 500 }
    );
  }
}
