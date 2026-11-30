
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/permissions";

// GET: Retrieve the logged-in employee's attendance history
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();

    if (!auth.authorized) {
      return auth.response;
    }

    // Get the employee profile linked to the logged-in user
    const employee = auth.user.employee;

    if (!employee) {
      return NextResponse.json(
        { message: "No employee profile is linked to this account" },
        { status: 404 }
      );
    }

    // Read pagination parameters from the URL
    const { searchParams } = new URL(request.url);

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1
    );

    const limit = Math.min(
      50,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") || "10", 10) || 10
      )
    );

    const skip = (page - 1) * limit;

    // Retrieve attendance records and total count
    const [attendanceRecords, totalRecords] = await Promise.all([
      prisma.attendance.findMany({
        where: {
          employeeId: employee.id,
        },
        orderBy: {
          clockInAt: "desc",
        },
        skip,
        take: limit,
      }),

      prisma.attendance.count({
        where: {
          employeeId: employee.id,
        },
      }),
    ]);

    const totalPages = Math.ceil(totalRecords / limit);

    return NextResponse.json({
      message: "Attendance history retrieved successfully",

      employee: {
        id: employee.id,
        fullName: employee.fullName,
      },

      pagination: {
        currentPage: page,
        limit,
        totalRecords,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },

      attendanceRecords,
    });
  } catch (error) {
    console.error("Get attendance history error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve attendance history" },
      { status: 500 }
    );
  }
}
