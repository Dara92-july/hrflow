
import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { registerSchema } from "@/lib/validations/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate registration data
    const result = registerSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          message: "Validation failed",
          errors: result.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { fullName, email, password } = result.data;

    // Check whether the email is already registered
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "An account with this email already exists" },
        { status: 409 }
      );
    }

    // Hash the password before storing it
    const passwordHash = await hash(password, 12);

    // Create the user and employee record together
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,

        // Public registration must never assign privileged roles.
        role: "EMPLOYEE",

        employee: {
          create: {
            fullName,
            email,
            position: "Employee",
          },
        },
      },
      select: {
        id: true,
        email: true,
        role: true,
        employee: {
          select: {
            id: true,
            fullName: true,
            position: true,
          },
        },
      },
    });

    // Create a persistent login session
    await createSession(user.id);

    return NextResponse.json(
      {
        message: "Account created successfully",
        user,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);

    return NextResponse.json(
      { message: "Something went wrong during registration" },
      { status: 500 }
    );
  }
}
