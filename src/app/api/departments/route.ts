
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/permissions";
import { createDepartmentSchema } from "@/lib/validations/department";

// GET: Retrieve all departments
export async function GET() {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const departments = await prisma.department.findMany({
      include: {
        headEmployee: {
          select: {
            id: true,
            fullName: true,
            email: true,
            position: true,
          },
        },

        parent: {
          select: {
            id: true,
            name: true,
          },
        },

        children: {
          select: {
            id: true,
            name: true,
          },
        },

        _count: {
          select: {
            employees: true,
            children: true,
          },
        },
      },

      orderBy: {
        name: "asc",
      },
    });

    return NextResponse.json({
      message: "Departments retrieved successfully",
      count: departments.length,
      departments,
    });
  } catch (error) {
    console.error("Get departments error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve departments" },
      { status: 500 }
    );
  }
}

// POST: Create a department
export async function POST(request: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const body = await request.json();

    const result = createDepartmentSchema.safeParse(body);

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
      name,
      description,
      headEmployeeId,
      parentId,
    } = result.data;

    // Check for duplicate department names
  const existingDepartment = await prisma.department.findFirst({
  where: {
    name: {
      equals: name,
    },
  },
});

    if (existingDepartment) {
      return NextResponse.json(
        { message: "A department with this name already exists" },
        { status: 409 }
      );
    }

    // Validate department head
    if (headEmployeeId) {
      const headEmployee = await prisma.employee.findUnique({
        where: { id: headEmployeeId },
      });

      if (!headEmployee) {
        return NextResponse.json(
          { message: "Department head employee not found" },
          { status: 404 }
        );
      }

      if (headEmployee.status !== "ACTIVE") {
        return NextResponse.json(
          { message: "Department head must be an active employee" },
          { status: 400 }
        );
      }
    }

    // Validate parent department
    if (parentId) {
      const parentDepartment = await prisma.department.findUnique({
        where: { id: parentId },
      });

      if (!parentDepartment) {
        return NextResponse.json(
          { message: "Parent department not found" },
          { status: 404 }
        );
      }
    }

    // Create department
    const department = await prisma.department.create({
      data: {
        name,
        description,
        ...(headEmployeeId ? { headEmployeeId } : {}),
        ...(parentId ? { parentId } : {}),
      },

      include: {
        headEmployee: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },

        parent: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: "Department created successfully",
        department,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create department error:", error);

    return NextResponse.json(
      { message: "Unable to create department" },
      { status: 500 }
    );
  }
}
