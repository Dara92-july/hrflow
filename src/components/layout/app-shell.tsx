
"use client";

import { useState } from "react";
import { Menu, Bell, ChevronDown } from "lucide-react";
import AppSidebar from "./app-sidebar";

type AppShellProps = {
  children: React.ReactNode;
  user: {
    fullName: string;
    email: string;
    role: string;
  };
};

export default function AppShell({ children, user }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = user.fullName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-stone-50">
      <AppSidebar
        role={user.role}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-stone-200 bg-white/95 px-5 backdrop-blur sm:px-8">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </button>

            <div>
              <p className="text-sm font-semibold text-stone-800">
                Welcome back, {user.fullName.split(" ")[0]}
              </p>
              <p className="hidden text-xs text-stone-500 sm:block">
                Here's what's happening in your workspace.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              aria-label="Notifications"
              className="relative rounded-full p-2.5 text-stone-500 transition hover:bg-stone-100"
            >
              <Bell size={20} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-white bg-teal-600" />
            </button>

            <div className="hidden h-8 w-px bg-stone-200 sm:block" />

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-700">
                {initials}
              </div>

              <div className="hidden sm:block">
                <p className="text-sm font-semibold text-stone-800">
                  {user.fullName}
                </p>
                <p className="text-xs text-stone-500">
                  {user.role.replace("_", " ")}
                </p>
              </div>

              <ChevronDown
                size={16}
                className="hidden text-stone-500 sm:block"
              />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] p-5 sm:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
