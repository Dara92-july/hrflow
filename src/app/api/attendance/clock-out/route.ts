
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/permissions";

// POST: Employee clock-out
export async function POST() {
  try {
    const auth = await requireAuth();

    if (!auth.authorized) {
      return auth.response;
    }

    const employee = auth.user.employee;

    if (!employee) {
      return NextResponse.json(
        { message: "No employee profile is linked to this account" },
        { status: 404 }
      );
    }

    if (employee.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "Inactive employees cannot clock out" },
        { status: 403 }
      );
    }

    // Find the employee's active attendance record
    const activeAttendance = await prisma.attendance.findFirst({
      where: {
        employeeId: employee.id,
        OR: [
          { clockOutAt: null },
          { clockOutAt: { isSet: false } },
        ],
      },
      orderBy: {
        clockInAt: "desc",
      },
    });

    if (!activeAttendance) {
      return NextResponse.json(
        {
          message: "You have not clocked in. Please clock in first.",
        },
        { status: 400 }
      );
    }

    // Record clock-out time
    const attendance = await prisma.attendance.update({
      where: {
        id: activeAttendance.id,
      },
      data: {
        clockOutAt: new Date(),
      },
    });

    return NextResponse.json({
      message: "Clock-out successful",
      attendance,
    });
  } catch (error) {
    console.error("Clock-out error:", error);

    return NextResponse.json(
      { message: "Unable to clock out" },
      { status: 500 }
    );
  }
}
