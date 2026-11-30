
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Building2,
  CalendarCheck,
  CalendarDays,
  MessageSquare,
  LogOut,
  X,
  BriefcaseBusiness,
} from "lucide-react";

type AppSidebarProps = {
  role: string;
  mobileOpen: boolean;
  onClose: () => void;
};

const navigation = [
  {
    label: "OVERVIEW",
    items: [
      {
        name: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        roles: ["ADMIN", "HR_MANAGER", "EMPLOYEE"],
      },
    ],
  },
  {
    label: "PEOPLE MANAGEMENT",
    items: [
      {
        name: "Employees",
        href: "/employees",
        icon: Users,
        roles: ["ADMIN", "HR_MANAGER"],
      },
      {
        name: "Departments",
        href: "/departments",
        icon: Building2,
        roles: ["ADMIN", "HR_MANAGER"],
      },
    ],
  },
  {
    label: "WORKFORCE",
    items: [
      {
        name: "Attendance",
        href: "/attendance",
        icon: CalendarCheck,
        roles: ["ADMIN", "HR_MANAGER", "EMPLOYEE"],
      },
      {
        name: "Leave Management",
        href: "/leave",
        icon: CalendarDays,
        roles: ["ADMIN", "HR_MANAGER", "EMPLOYEE"],
      },
    ],
  },
  {
    label: "COMMUNICATION",
    items: [
      {
        name: "Messages",
        href: "/messages",
        icon: MessageSquare,
        roles: ["ADMIN", "HR_MANAGER", "EMPLOYEE"],
      },
    ],
  },
];

export default function AppSidebar({
  role,
  mobileOpen,
  onClose,
}: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      });

      router.replace("/login");
      router.refresh();
    } catch {
      alert("Unable to log out. Please try again.");
    }
  }

  return (
    <>
      {mobileOpen && (
        <button
          aria-label="Close sidebar"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-stone-950/40 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-stone-200 bg-white transition-transform duration-300 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b border-stone-200 px-6">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
              <BriefcaseBusiness size={22} />
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight text-stone-900">
                HRFlow
              </h1>
              <p className="text-[10px] font-semibold uppercase tracking-[2px] text-stone-500">
                Workforce platform
              </p>
            </div>
          </Link>

          <button onClick={onClose} className="lg:hidden">
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-7">
          {navigation.map((group) => {
            const visibleItems = group.items.filter((item) =>
              item.roles.includes(role)
            );

            if (!visibleItems.length) return null;

            return (
              <div key={group.label}>
                <p className="mb-3 px-3 text-[10px] font-bold tracking-[1.5px] text-stone-500">
                  {group.label}
                </p>

                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active =
                      pathname === item.href ||
                      (item.href !== "/dashboard" &&
                        pathname.startsWith(`${item.href}/`));

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onClose}
                        className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                          active
                            ? "bg-teal-50 font-semibold text-teal-700"
                            : "text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                        }`}
                      >
                        <Icon size={19} strokeWidth={1.8} />
                        {item.name}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-stone-200 p-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-stone-500 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
          >
            <LogOut size={19} />
            Sign out
          </button>

          <p className="mt-3 px-3 text-[11px] text-stone-500">
            HRFlow © 2026
          </p>
        </div>
      </aside>
    </>
  );
}
