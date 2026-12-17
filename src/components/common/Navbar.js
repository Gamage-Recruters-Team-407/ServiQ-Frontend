"use client";

import { useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useOptionalNotifications } from "@/context/NotificationContext";
import { USER_ROLES } from "@/utils/constants";
import LogoutButton from "@/components/auth/LogoutButton";
import NotificationCenter from "@/components/common/NotificationCenter";

export default function Navbar({ variant = "admin" }) {
  const pathname = usePathname();
  const { user, role } = useAuth();
  const notifications = useOptionalNotifications();
  const notificationButtonRef = useRef(null);
  const unreadCount = Math.max(0, Number(notifications?.unreadCount) || 0);
  const setIsOpen = notifications?.setIsOpen;

  const getProfileLink = () => {
    const segments = pathname.split("/").filter(Boolean);
    const activeRole = role || user?.role;

    if (
      variant === "provider" ||
      segments[0] === "provider" ||
      activeRole === USER_ROLES.PROVIDER
    ) {
      return "/provider/profile";
    }
    if (
      variant === "customer" ||
      segments[0] === "customer" ||
      activeRole === USER_ROLES.CUSTOMER
    ) {
      return "/customer/profile";
    }
    if (
      variant === "admin" ||
      segments[0] === "admin" ||
      activeRole === USER_ROLES.ADMIN
    ) {
      return "/admin/dashboard";
    }
    return "/";
  };

  const getBreadcrumb = () => {
    const segments = pathname.split("/").filter(Boolean);
    const formatWord = (str) =>
      str.replace(/-/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

    if (variant === "admin" || segments[0] === "admin") {
      return {
        section: "Administration",
        sectionHref: "/admin/analytics",
        page:
          segments[1] === "analytics"
            ? "Analytics & Reports"
            : segments[1] === "dashboard"
              ? "Admin Dashboard"
              : segments[1]
                ? formatWord(segments[1])
                : "Admin Dashboard",
        initials: "AD",
      };
    }

    if (variant === "provider" || segments[0] === "provider") {
      const page =
        segments[1] === "progress" && segments[2] === "update"
          ? "Update Status"
          : segments[1]
            ? formatWord(segments[1])
            : "Dashboard";
      return {
        section: "Provider Portal",
        sectionHref: "/provider/dashboard",
        page,
        initials: "PR",
      };
    }

    if (variant === "customer" || segments[0] === "customer") {
      const page =
        segments[1] === "bookings" && segments[2]
          ? segments[3] === "track"
            ? "Track Service"
            : segments[3] === "completion" && segments[4] === "confirm"
              ? "Confirm Completion"
              : segments[3] === "completion"
                ? "Service Completion Details"
                : "Booking Details"
          : segments[1]
            ? formatWord(segments[1])
            : "Dashboard";
      return {
        section: "Customer Portal",
        sectionHref: "/customer/dashboard",
        page,
        initials: "CU",
      };
    }

    return {
      section: "ServiQ",
      sectionHref: "/",
      page: segments.length
        ? formatWord(segments[segments.length - 1])
        : "Home",
      initials: "SQ",
    };
  };

  const info = getBreadcrumb();

  return (
    <>
      <div className="h-16 shrink-0" aria-hidden="true" />
      <header className="fixed top-0 left-0 lg:left-72 right-0 z-30 h-16 bg-[#FFFFFF] border-b border-[#E2E8F0] px-5 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href={info.sectionHref}
            className="text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#F97316] transition-colors truncate"
          >
            {info.section}
          </Link>
          <span className="text-xs sm:text-sm text-[#64748B]">/</span>
          <span className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
            {info.page}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            ref={notificationButtonRef}
            type="button"
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
            aria-expanded={notifications?.isOpen || false}
            aria-controls="notification-center"
            aria-haspopup="dialog"
            onClick={() => setIsOpen?.((prev) => !prev)}
            className="relative w-9 h-9 rounded-xl bg-[#FFFFFF] hover:bg-[#FFF7ED] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#F97316] transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4 stroke-[2]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold leading-4 text-center ring-2 ring-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {/* Auth State */}
          {user ? (
            <div className="flex items-center gap-3">
              <Link
                href={getProfileLink()}
                aria-label="Profile"
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FFF7ED] hover:bg-[#FFEDD5] border border-[#E2E8F0] text-xs sm:text-sm font-semibold text-[#0F172A] transition-colors"
              >
                <span className="w-6 h-6 rounded-full bg-[#F97316] text-[#FFFFFF] flex items-center justify-center shrink-0">
                  <User className="w-3.5 h-3.5 stroke-[2.2]" />
                </span>
                <span className="hidden sm:inline">
                  {user.first_name || info.initials || "User"}
                </span>
              </Link>
              <LogoutButton variant="navbar" />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login" className="btn btn-secondary btn-sm">
                Sign In
              </Link>
              <Link href="/register" className="btn btn-primary btn-sm">
                Get Started
              </Link>
            </div>
          )}
        </div>
      </header>
      {notifications && <NotificationCenter triggerRef={notificationButtonRef} />}
    </>
  );
}
