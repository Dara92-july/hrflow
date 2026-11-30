
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AppShell from "@/components/layout/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!user.employee || user.employee.status !== "ACTIVE") {
    redirect("/login");
  }

  // Force employees with temporary passwords to change them first.
  if (user.mustChangePassword) {
    redirect("/change-password");
  }

  return (
    <AppShell
      user={{
        fullName: user.employee.fullName,
        email: user.email,
        role: user.role,
      }}
    >
      {children}
    </AppShell>
  );
}
