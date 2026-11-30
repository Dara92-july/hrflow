
import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";

import { getCurrentUser } from "@/lib/auth";

// Check whether a user is logged in
export async function requireAuth() {
  const user = await getCurrentUser();

  if (!user) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        { message: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  return {
    authorized: true as const,
    user,
  };
}

// Check whether a user has one of the allowed roles
export async function requireRole(allowedRoles: UserRole[]) {
  const auth = await requireAuth();

  // Stop if the user is not logged in
  if (!auth.authorized) {
    return auth;
  }

  // Check the user's role from the database
  if (!allowedRoles.includes(auth.user.role)) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        { message: "You do not have permission to perform this action" },
        { status: 403 }
      ),
    };
  }

  return auth;
}
