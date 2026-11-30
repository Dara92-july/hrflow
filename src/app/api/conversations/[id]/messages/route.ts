import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/permissions";

const objectIdRegex = /^[a-f\d]{24}$/i;

const messageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(5000, "Message cannot exceed 5000 characters"),
});

type RouteContext = {
  params: Promise<{ id: string }>;
};

// Check whether the logged-in employee can access this conversation
async function canAccessConversation(
  conversationId: string,
  employeeId: string,
  departmentId: string | null
) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      participants: {
        select: {
          employeeId: true,
          departmentId: true,
        },
      },
    },
  });

  if (!conversation) {
    return false;
  }

  return conversation.participants.some((participant) => {
    // Explicit employee participation
    if (participant.employeeId === employeeId) {
      return true;
    }

    // Department participation
    if (
      departmentId &&
      participant.departmentId === departmentId
    ) {
      return true;
    }

    return false;
  });
}

// GET: Retrieve messages in a conversation
export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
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

    const { id } = await params;

    if (!objectIdRegex.test(id)) {
      return NextResponse.json(
        { message: "Invalid conversation ID" },
        { status: 400 }
      );
    }

    const hasAccess = await canAccessConversation(
      id,
      employee.id,
      employee.departmentId
    );

    if (!hasAccess) {
      return NextResponse.json(
        { message: "You do not have access to this conversation" },
        { status: 403 }
      );
    }

    const searchParams = request.nextUrl.searchParams;

    const page = Math.max(
      1,
      Number(searchParams.get("page")) || 1
    );

    const limit = Math.min(
      100,
      Math.max(1, Number(searchParams.get("limit")) || 30)
    );

    const skip = (page - 1) * limit;

    const where = {
      conversationId: id,
      OR: [
        { deletedAt: null },
        { deletedAt: { isSet: false } },
      ],
    };

    const [messages, total] = await Promise.all([
      prisma.message.findMany({
        where,
        include: {
          senderEmployee: {
            select: {
              id: true,
              fullName: true,
              position: true,
              profileImage: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        skip,
        take: limit,
      }),

      prisma.message.count({ where }),
    ]);

    return NextResponse.json(
      {
        message: "Messages retrieved successfully",
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
        messages: messages.reverse(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get messages error:", error);

    return NextResponse.json(
      { message: "Something went wrong while retrieving messages" },
      { status: 500 }
    );
  }
}

// POST: Send a message
export async function POST(
  request: NextRequest,
  { params }: RouteContext
) {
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

    const { id } = await params;

    if (!objectIdRegex.test(id)) {
      return NextResponse.json(
        { message: "Invalid conversation ID" },
        { status: 400 }
      );
    }

    const hasAccess = await canAccessConversation(
      id,
      employee.id,
      employee.departmentId
    );

    if (!hasAccess) {
      return NextResponse.json(
        { message: "You do not have access to this conversation" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validation = messageSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Validation failed",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const newMessage = await prisma.message.create({
      data: {
        conversationId: id,
        senderEmployeeId: employee.id,
        content: validation.data.content,
      },
      include: {
        senderEmployee: {
          select: {
            id: true,
            fullName: true,
            position: true,
            profileImage: true,
          },
        },
      },
    });

    await prisma.conversation.update({
      where: { id },
      data: {
        lastMessageAt: new Date(),
      },
    });

    return NextResponse.json(
      {
        message: "Message sent successfully",
        data: newMessage,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Send message error:", error);

    return NextResponse.json(
      { message: "Something went wrong while sending the message" },
      { status: 500 }
    );
  }
}