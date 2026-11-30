
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/permissions";

// GET: Retrieve organisation-wide attendance records
export async function GET(request: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);

    // Pagination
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

    // Filters
    const search = searchParams.get("search")?.trim();
    const departmentId = searchParams.get("departmentId");
    const employeeId = searchParams.get("employeeId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    // Validate date filters
    let start: Date | undefined;
    let end: Date | undefined;

    if (startDate) {
      start = new Date(`${startDate}T00:00:00.000Z`);

      if (Number.isNaN(start.getTime())) {
        return NextResponse.json(
          { message: "Invalid start date" },
          { status: 400 }
        );
      }
    }

    if (endDate) {
      end = new Date(`${endDate}T23:59:59.999Z`);

      if (Number.isNaN(end.getTime())) {
        return NextResponse.json(
          { message: "Invalid end date" },
          { status: 400 }
        );
      }
    }

    if (start && end && start > end) {
      return NextResponse.json(
        { message: "Start date cannot be after end date" },
        { status: 400 }
      );
    }

    // Find employees matching the supplied filters
    const employeeWhere: Record<string, unknown> = {};

    if (employeeId) {
      employeeWhere.id = employeeId;
    }

    if (departmentId) {
      employeeWhere.departmentId = departmentId;
    }

    if (search) {
      employeeWhere.OR = [
        {
          fullName: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          email: {
            contains: search,
            mode: "insensitive",
          },
        },
      ];
    }

    const employees = await prisma.employee.findMany({
      where: employeeWhere,
      select: {
        id: true,
      },
    });

    const employeeIds = employees.map((employee) => employee.id);

    // Build attendance filters
    const attendanceWhere = {
      employeeId: {
        in: employeeIds,
      },
      ...(start || end
        ? {
            clockInAt: {
              ...(start ? { gte: start } : {}),
              ...(end ? { lte: end } : {}),
            },
          }
        : {}),
    };

    // Retrieve attendance and total count
    const [attendanceRecords, totalRecords] = await Promise.all([
      prisma.attendance.findMany({
        where: attendanceWhere,
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              position: true,
              department: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
        orderBy: {
          clockInAt: "desc",
        },
        skip,
        take: limit,
      }),

      prisma.attendance.count({
        where: attendanceWhere,
      }),
    ]);

    const totalPages = Math.ceil(totalRecords / limit);

    return NextResponse.json({
      message: "Attendance records retrieved successfully",

      filters: {
        search: search || null,
        employeeId: employeeId || null,
        departmentId: departmentId || null,
        startDate: startDate || null,
        endDate: endDate || null,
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
    console.error("Get attendance records error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve attendance records" },
      { status: 500 }
    );
  }
}
