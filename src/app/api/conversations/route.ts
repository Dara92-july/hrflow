
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/permissions";
import { createConversationSchema } from "@/lib/validations/conversation";



// ==========================================
// GET: Retrieve conversations for logged-in employee
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();

    if (!auth.authorized) {
      return auth.response;
    }

    const employee = auth.user.employee;

    if (!employee) {
      return NextResponse.json(
        { message: "Employee profile not found" },
        { status: 404 }
      );
    }

    if (employee.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "Inactive employees cannot access conversations" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1
    );

    const limit = Math.min(
      50,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") || "30", 10) || 30
      )
    );

    const skip = (page - 1) * limit;

    // Employees can access:
    // 1. Conversations where they are explicit participants.
    // 2. Conversations involving their own department.
    //
    // Department membership does not grant access to DIRECT
    // conversations because those have employee participants only.

    const participantConditions = [
      { employeeId: employee.id },
      ...(employee.departmentId
        ? [{ departmentId: employee.departmentId }]
        : []),
    ];

    const where = {
      participants: {
        some: {
          OR: participantConditions,
        },
      },
    };

    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        include: {
          participants: {
            include: {
              employee: {
                select: {
                  id: true,
                  fullName: true,
                  email: true,
                  position: true,
                  profileImage: true,
                },
              },
              department: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },

          messages: {
            orderBy: {
              createdAt: "desc",
            },
            take: 1,
            include: {
              senderEmployee: {
                select: {
                  id: true,
                  fullName: true,
                  profileImage: true,
                },
              },
            },
          },
        },

        orderBy: [
          { lastMessageAt: "desc" },
          { createdAt: "desc" },
        ],

        skip,
        take: limit,
      }),

      prisma.conversation.count({ where }),
    ]);

    return NextResponse.json({
      message: "Conversations retrieved successfully",
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      conversations,
    });
  } catch (error) {
    console.error("Get conversations error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve conversations" },
      { status: 500 }
    );
  }
}


// ==========================================
// POST: Create a conversation
// ==========================================

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();

    if (!auth.authorized) {
      return auth.response;
    }

    const employee = auth.user.employee;

    if (!employee) {
      return NextResponse.json(
        { message: "Employee profile not found" },
        { status: 404 }
      );
    }

    if (employee.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "Inactive employees cannot create conversations" },
        { status: 403 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const validation = createConversationSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Validation failed",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    // Creator is always the first participant.
    const participants: {
      participantKey: string;
      employeeId?: string;
      departmentId?: string;
    }[] = [
      {
        employeeId: employee.id,
        participantKey: `employee:${employee.id}`,
      },
    ];

    // ==========================================
    // DIRECT CONVERSATION
    // ==========================================

    if (data.type === "DIRECT") {
      if (data.targetEmployeeId === employee.id) {
        return NextResponse.json(
          { message: "You cannot create a conversation with yourself" },
          { status: 400 }
        );
      }

      const targetEmployee = await prisma.employee.findUnique({
        where: { id: data.targetEmployeeId },
        select: {
          id: true,
          fullName: true,
          status: true,
        },
      });

      if (!targetEmployee) {
        return NextResponse.json(
          { message: "Target employee not found" },
          { status: 404 }
        );
      }

      if (targetEmployee.status !== "ACTIVE") {
        return NextResponse.json(
          { message: "Cannot message an inactive employee" },
          { status: 400 }
        );
      }

      participants.push({
        employeeId: targetEmployee.id,
        participantKey: `employee:${targetEmployee.id}`,
      });
    }

    // ==========================================
    // EMPLOYEE-TO-DEPARTMENT
    // ==========================================

    if (data.type === "EMPLOYEE_DEPARTMENT") {
      const department = await prisma.department.findUnique({
        where: { id: data.departmentId },
        select: {
          id: true,
          name: true,
        },
      });

      if (!department) {
        return NextResponse.json(
          { message: "Department not found" },
          { status: 404 }
        );
      }

      participants.push({
        departmentId: department.id,
        participantKey: `department:${department.id}`,
      });
    }

    // ==========================================
    // DEPARTMENT-TO-DEPARTMENT
    // ==========================================

    if (data.type === "DEPARTMENT_DEPARTMENT") {
      if (!employee.departmentId) {
        return NextResponse.json(
          {
            message:
              "You must belong to a department to initiate department communication",
          },
          { status: 400 }
        );
      }

      if (employee.departmentId === data.targetDepartmentId) {
        return NextResponse.json(
          { message: "You cannot create a conversation with your own department" },
          { status: 400 }
        );
      }

      const targetDepartment = await prisma.department.findUnique({
        where: { id: data.targetDepartmentId },
        select: {
          id: true,
          name: true,
        },
      });

      if (!targetDepartment) {
        return NextResponse.json(
          { message: "Target department not found" },
          { status: 404 }
        );
      }

      // Add the creator's department.
      participants.push({
        departmentId: employee.departmentId,
        participantKey: `department:${employee.departmentId}`,
      });

      // Add the target department.
      participants.push({
        departmentId: targetDepartment.id,
        participantKey: `department:${targetDepartment.id}`,
      });
    }

    // ==========================================
    // GROUP CONVERSATION
    // ==========================================

    if (data.type === "GROUP") {
      const employeeIds = [...new Set(data.employeeIds)];
      const departmentIds = [...new Set(data.departmentIds)];

      // Reject duplicate participant IDs.
      if (
        employeeIds.length !== data.employeeIds.length ||
        departmentIds.length !== data.departmentIds.length
      ) {
        return NextResponse.json(
          { message: "Duplicate participants are not allowed" },
          { status: 400 }
        );
      }

      // Check all employee participants.
      if (employeeIds.length > 0) {
        if (employeeIds.includes(employee.id)) {
          return NextResponse.json(
            { message: "You are already included as the conversation creator" },
            { status: 400 }
          );
        }

        const employees = await prisma.employee.findMany({
          where: {
            id: { in: employeeIds },
            status: "ACTIVE",
          },
          select: { id: true },
        });

        if (employees.length !== employeeIds.length) {
          return NextResponse.json(
            { message: "One or more employees do not exist or are inactive" },
            { status: 400 }
          );
        }

        for (const participant of employees) {
          participants.push({
            employeeId: participant.id,
            participantKey: `employee:${participant.id}`,
          });
        }
      }

      // Check all department participants.
      if (departmentIds.length > 0) {
        const departments = await prisma.department.findMany({
          where: {
            id: { in: departmentIds },
          },
          select: { id: true },
        });

        if (departments.length !== departmentIds.length) {
          return NextResponse.json(
            { message: "One or more departments do not exist" },
            { status: 400 }
          );
        }

        for (const department of departments) {
          participants.push({
            departmentId: department.id,
            participantKey: `department:${department.id}`,
          });
        }
      }
    }

    // ==========================================
    // CREATE CONVERSATION
    // ==========================================

    const conversation = await prisma.conversation.create({
      data: {
        type: data.type,
        createdByEmployeeId: employee.id,

        participants: {
          create: participants,
        },
      },

      include: {
        participants: {
          include: {
            employee: {
              select: {
                id: true,
                fullName: true,
                email: true,
                position: true,
              },
            },
            department: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: "Conversation created successfully",
        conversation,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create conversation error:", error);

    return NextResponse.json(
      { message: "Failed to create conversation" },
      { status: 500 }
    );
  }
}
