
import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { hash } from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/permissions";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["ADMIN", "HR_MANAGER"]);

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    const employee = await prisma.employee.findUnique({
      where: { id },
    });

    if (!employee) {
      return NextResponse.json(
        { message: "Employee not found" },
        { status: 404 }
      );
    }

    if (employee.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "Only active employees can receive login accounts" },
        { status: 400 }
      );
    }

    if (employee.userId) {
      return NextResponse.json(
        { message: "This employee already has a login account" },
        { status: 409 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: employee.email },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "A login account with this email already exists" },
        { status: 409 }
      );
    }

    const temporaryPassword = randomBytes(12).toString("base64url");
    const passwordHash = await hash(temporaryPassword, 12);

    const user = await prisma.user.create({
      data: {
        email: employee.email,
        passwordHash,
        role: "EMPLOYEE",
        mustChangePassword: true,
        employee: {
          connect: { id: employee.id },
        },
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    return NextResponse.json(
      {
        message: "Employee login account created successfully",
        account: {
          email: user.email,
          role: user.role,
          temporaryPassword,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create employee account error:", error);

    return NextResponse.json(
      { message: "Unable to create employee login account" },
      { status: 500 }
    );
  }
}
