
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/permissions";
import { updateDepartmentSchema } from "@/lib/validations/department";

// GET: Retrieve one department
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    const department = await prisma.department.findUnique({
      where: { id },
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
        employees: {
          select: {
            id: true,
            fullName: true,
            email: true,
            position: true,
            status: true,
          },
        },
        _count: {
          select: {
            employees: true,
            children: true,
          },
        },
      },
    });

    if (!department) {
      return NextResponse.json(
        { message: "Department not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Department retrieved successfully",
      department,
    });
  } catch (error) {
    console.error("Get department error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve department" },
      { status: 500 }
    );
  }
}

// PUT: Update a department
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    const existingDepartment = await prisma.department.findUnique({
      where: { id },
    });

    if (!existingDepartment) {
      return NextResponse.json(
        { message: "Department not found" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const result = updateDepartmentSchema.safeParse(body);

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
    if (name) {
      const duplicateDepartment = await prisma.department.findFirst({
        where: {
          name: {
            equals: name,
          },
          id: {
            not: id,
          },
        },
      });

      if (duplicateDepartment) {
        return NextResponse.json(
          { message: "A department with this name already exists" },
          { status: 409 }
        );
      }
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

      if (headEmployee.departmentId !== id) {
        return NextResponse.json(
          {
            message:
              "The department head must belong to this department. Assign the employee to the department first.",
          },
          { status: 400 }
        );
      }
    }

    // Validate parent department and prevent circular hierarchy
    if (parentId) {
      if (parentId === id) {
        return NextResponse.json(
          { message: "A department cannot be its own parent" },
          { status: 400 }
        );
      }

      let currentParentId: string | null = parentId;

      while (currentParentId) {
        if (currentParentId === id) {
          return NextResponse.json(
            {
              message:
                "Invalid hierarchy. A department cannot be moved under one of its descendants.",
            },
            { status: 400 }
          );
        }

        const parentDepartment: {
        id: string;
        parentId: string | null;
        } | null = await prisma.department.findUnique({
        where: { id: currentParentId },
        select: {
            id: true,
            parentId: true,
        },
        });

        if (!parentDepartment) {
          return NextResponse.json(
            { message: "Parent department not found" },
            { status: 404 }
          );
        }

        currentParentId = parentDepartment.parentId;
      }
    }

    const department = await prisma.department.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(headEmployeeId !== undefined
          ? { headEmployeeId: headEmployeeId || null }
          : {}),
        ...(parentId !== undefined
          ? { parentId: parentId || null }
          : {}),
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
    });

    return NextResponse.json({
      message: "Department updated successfully",
      department,
    });
  } catch (error) {
    console.error("Update department error:", error);

    return NextResponse.json(
      { message: "Unable to update department" },
      { status: 500 }
    );
  }
}

// DELETE: Delete a department
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    const department = await prisma.department.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            employees: true,
            children: true,
          },
        },
      },
    });

    if (!department) {
      return NextResponse.json(
        { message: "Department not found" },
        { status: 404 }
      );
    }

    if (department._count.employees > 0) {
      return NextResponse.json(
        {
          message:
            "This department cannot be deleted because it still has employees assigned to it.",
        },
        { status: 400 }
      );
    }

    if (department._count.children > 0) {
      return NextResponse.json(
        {
          message:
            "This department cannot be deleted because it has child departments.",
        },
        { status: 400 }
      );
    }

    await prisma.department.delete({
      where: { id },
    });

    return NextResponse.json({
      message: "Department deleted successfully",
    });
  } catch (error) {
    console.error("Delete department error:", error);

    return NextResponse.json(
      { message: "Unable to delete department" },
      { status: 500 }
    );
  }
}
