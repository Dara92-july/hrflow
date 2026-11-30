
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/permissions";
import { updateEmployeeSchema } from "@/lib/validations/employee";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET: Retrieve one employee
export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        department: true,
        attendanceRecords: {
          orderBy: { clockInAt: "desc" },
          take: 10,
        },
        leaveRequests: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });

    if (!employee) {
      return NextResponse.json(
        { message: "Employee not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Employee retrieved successfully",
      employee,
    });
  } catch (error) {
    console.error("Get employee error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve employee" },
      { status: 500 }
    );
  }
}

// PUT: Update employee information
export async function PUT(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;
    const body = await request.json();

    const result = updateEmployeeSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          message: "Validation failed",
          errors: result.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const existingEmployee = await prisma.employee.findUnique({
      where: { id },
    });

    if (!existingEmployee) {
      return NextResponse.json(
        { message: "Employee not found" },
        { status: 404 }
      );
    }

    const { departmentId, ...employeeData } = result.data;

    if (result.data.email) {
      const duplicateEmail = await prisma.employee.findFirst({
        where: {
          email: result.data.email,
          id: { not: id },
        },
      });

      if (duplicateEmail) {
        return NextResponse.json(
          { message: "This email is already assigned to another employee" },
          { status: 409 }
        );
      }

      // A login-linked employee must keep the same email
      // until account email changes are implemented together.
      if (
        existingEmployee.userId &&
        result.data.email !== existingEmployee.email
      ) {
        return NextResponse.json(
          {
            message: "Email changes for login-linked employees are not supported yet",
          },
          { status: 400 }
        );
      }
    }

    if (departmentId !== undefined && departmentId !== "") {
      const department = await prisma.department.findUnique({
        where: { id: departmentId },
      });

      if (!department) {
        return NextResponse.json(
          { message: "Department not found" },
          { status: 404 }
        );
      }
    }

    const updatedEmployee = await prisma.employee.update({
      where: { id },
      data: {
        ...employeeData,
        ...(departmentId !== undefined
          ? {
              department: departmentId
                ? { connect: { id: departmentId } }
                : { disconnect: true },
            }
          : {}),
      },
      include: {
        department: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json({
      message: "Employee updated successfully",
      employee: updatedEmployee,
    });
  } catch (error) {
    console.error("Update employee error:", error);

    return NextResponse.json(
      { message: "Unable to update employee" },
      { status: 500 }
    );
  }
}

// PATCH: Deactivate or reactivate employee
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;
    const body = await request.json();

    const statusSchema = z.object({
      status: z.enum(["ACTIVE", "INACTIVE"]),
    });

    const result = statusSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          message: "Status must be ACTIVE or INACTIVE",
        },
        { status: 400 }
      );
    }

    const employee = await prisma.employee.findUnique({
      where: { id },
    });

    if (!employee) {
      return NextResponse.json(
        { message: "Employee not found" },
        { status: 404 }
      );
    }

    const updatedEmployee = await prisma.employee.update({
      where: { id },
      data: {
        status: result.data.status,
      },
    });

    // Also deactivate the employee's login account
    if (employee.userId) {
      await prisma.user.update({
        where: { id: employee.userId },
        data: {
          isActive: result.data.status === "ACTIVE",
        },
      });

      // Revoke all existing sessions when deactivated
      if (result.data.status === "INACTIVE") {
        await prisma.session.deleteMany({
          where: { userId: employee.userId },
        });
      }
    }

    return NextResponse.json({
      message: `Employee ${result.data.status === "ACTIVE" ? "activated" : "deactivated"} successfully`,
      employee: updatedEmployee,
    });
  } catch (error) {
    console.error("Update employee status error:", error);

    return NextResponse.json(
      { message: "Unable to update employee status" },
      { status: 500 }
    );
  }
}
