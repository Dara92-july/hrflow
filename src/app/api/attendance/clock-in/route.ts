
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/permissions";

// POST: Employee clock-in
export async function POST() {
  try {
    // Authenticate the logged-in user
    const auth = await requireAuth();

    if (!auth.authorized) {
      return auth.response;
    }

    // Get the employee profile linked to the user
    const employee = auth.user.employee;

    if (!employee) {
      return NextResponse.json(
        { message: "No employee profile is linked to this account" },
        { status: 404 }
      );
    }

    if (employee.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "Inactive employees cannot clock in" },
        { status: 403 }
      );
    }

    // Check whether the employee already has an open attendance record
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

    if (activeAttendance) {
      return NextResponse.json(
        {
          message:
            "You are already clocked in. Please clock out before clocking in again.",
          attendance: activeAttendance,
        },
        { status: 409 }
      );
    }

    // Create a new attendance record
    const attendance = await prisma.attendance.create({
      data: {
        employeeId: employee.id,
      },
    });

    return NextResponse.json(
      {
        message: "Clock-in successful",
        attendance,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Clock-in error:", error);

    return NextResponse.json(
      { message: "Unable to clock in" },
      { status: 500 }
    );
  }
}
