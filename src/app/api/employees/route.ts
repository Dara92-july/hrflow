
import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/permissions";
import { createEmployeeSchema } from "@/lib/validations/employee";

// GET: Retrieve and search employees
export async function GET(request: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search");
    const departmentId = searchParams.get("departmentId");
    const status = searchParams.get("status");

    const employees = await prisma.employee.findMany({
      where: {
        ...(search
          ? {
              OR: [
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
                {
                  position: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),

        ...(departmentId ? { departmentId } : {}),

        ...(status === "ACTIVE" || status === "INACTIVE"
          ? { status }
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

      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      message: "Employees retrieved successfully",
      count: employees.length,
      employees,
    });
  } catch (error) {
    console.error("Get employees error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve employees" },
      { status: 500 }
    );
  }
}

// POST: Create an employee

export async function POST(request: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const body = await request.json();
    const result = createEmployeeSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          message: "Validation failed",
          errors: result.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      fullName,
      email,
      phone,
      position,
      departmentId,
      dateJoined,
    } = result.data;

    const existingEmployee = await prisma.employee.findUnique({
      where: { email },
    });

    if (existingEmployee) {
      return NextResponse.json(
        { message: "An employee with this email already exists" },
        { status: 409 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "A login account with this email already exists" },
        { status: 409 }
      );
    }

    if (departmentId) {
      const department = await prisma.department.findUnique({
        where: { id: departmentId },
      });

      if (!department) {
        return NextResponse.json(
          { message: "Selected department was not found" },
          { status: 404 }
        );
      }
    }

    const temporaryPassword = randomBytes(12).toString("base64url");
    const passwordHash = await hash(temporaryPassword, 12);

    const user = await prisma.user.create({
      data: {
          email,
          passwordHash,
          role: "EMPLOYEE",
          mustChangePassword: true,
          employee: {
          create: {
            fullName,
            email,
            phone,
            position,
            ...(departmentId ? { departmentId } : {}),
            ...(dateJoined ? { dateJoined } : {}),
          },
        },
      },
      select: {
        id: true,
        email: true,
        role: true,
        employee: {
          include: {
            department: {
              select: { id: true, name: true },
            },
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: "Employee and login account created successfully",
        employee: user.employee,
        account: {
          email: user.email,
          role: user.role,
          temporaryPassword,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create employee error:", error);

    return NextResponse.json(
      { message: "Unable to create employee and login account" },
      { status: 500 }
    );
  }
}
