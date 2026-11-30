
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/permissions";

// GET: Attendance dashboard statistics
export async function GET() {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    // Get today's date in Lagos
    const dateParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Lagos",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const year = Number(
      dateParts.find((part) => part.type === "year")?.value
    );

    const month = Number(
      dateParts.find((part) => part.type === "month")?.value
    );

    const day = Number(
      dateParts.find((part) => part.type === "day")?.value
    );

    // Lagos is UTC+1
    const startOfDay = new Date(
      Date.UTC(year, month - 1, day) - 60 * 60 * 1000
    );

    const endOfDay = new Date(
      startOfDay.getTime() + 24 * 60 * 60 * 1000 - 1
    );

    // Get active employees and department count
    const [employees, totalDepartments] = await Promise.all([
      prisma.employee.findMany({
        where: {
          status: "ACTIVE",
        },
        select: {
          id: true,
        },
      }),

      prisma.department.count(),
    ]);

    const employeeIds = employees.map((employee) => employee.id);

    // Get today's attendance and currently open attendance records
    const [todayRecords, openRecords] = await Promise.all([
      prisma.attendance.findMany({
        where: {
          employeeId: {
            in: employeeIds,
          },
          clockInAt: {
            gte: startOfDay,
            lte: endOfDay,
          },
        },
        select: {
          employeeId: true,
        },
      }),

      prisma.attendance.findMany({
        where: {
          employeeId: {
            in: employeeIds,
          },
          OR: [
            { clockOutAt: null },
            { clockOutAt: { isSet: false } },
          ],
        },
        select: {
          employeeId: true,
        },
      }),
    ]);

    // Count each employee only once
    const presentEmployeeIds = new Set(
      todayRecords.map((record) => record.employeeId)
    );

    const currentlyClockedInIds = new Set(
      openRecords.map((record) => record.employeeId)
    );

    const totalEmployees = employees.length;
    const presentToday = presentEmployeeIds.size;
    const absentToday = Math.max(
      totalEmployees - presentToday,
      0
    );

    return NextResponse.json({
      message: "Attendance statistics retrieved successfully",

      date: startOfDay.toISOString(),

      statistics: {
        totalEmployees,
        presentToday,
        absentToday,
        currentlyClockedIn: currentlyClockedInIds.size,
        totalDepartments,
      },
    });
  } catch (error) {
    console.error("Attendance statistics error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve attendance statistics" },
      { status: 500 }
    );
  }
}
