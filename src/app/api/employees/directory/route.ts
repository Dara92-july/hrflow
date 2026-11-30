
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/permissions";

export async function GET() {
  try {
    const auth = await requireAuth();

    if (!auth.authorized) {
      return auth.response;
    }

    const employee = auth.user.employee;

    if (!employee || employee.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "An active employee profile is required" },
        { status: 403 }
      );
    }

    const [employees, departments] = await Promise.all([
      prisma.employee.findMany({
        where: {
          status: "ACTIVE",
          id: { not: employee.id },
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          position: true,
          profileImage: true,
          department: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          fullName: "asc",
        },
      }),

      prisma.department.findMany({
        select: {
          id: true,
          name: true,
        },
        orderBy: {
          name: "asc",
        },
      }),
    ]);

    return NextResponse.json({
      message: "Employee directory retrieved successfully",
      employees,
      departments,
    });
  } catch (error) {
    console.error("Employee directory error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve employee directory" },
      { status: 500 }
    );
  }
}
