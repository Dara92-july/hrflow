
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { message: "Not authenticated" },
        { status: 401 }
      );
    }

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        employee: user.employee
          ? {
              id: user.employee.id,
              fullName: user.employee.fullName,
              position: user.employee.position,
              departmentId: user.employee.departmentId,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Current user error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve user" },
      { status: 500 }
    );
  }
}
