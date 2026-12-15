"use client";

import Sidebar from "@/components/common/Sidebar";
import Navbar from "@/components/common/Navbar";
import Footer from "@/components/common/Footer";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import { NotificationProvider } from "@/context/NotificationContext";
import { USER_ROLES } from "@/utils/constants";

export default function AdminLayout({ children }) {
  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
      <NotificationProvider>
        <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFF7ED] text-[#0F172A]">
          <Sidebar variant="admin" />
          <div className="flex-1 min-w-0 flex flex-col">
            <Navbar variant="admin" />
            <main className="flex-1 p-5 pb-20 sm:p-8 sm:pb-24">{children}</main>
            <Footer />
          </div>
        </div>
      </NotificationProvider>
    </ProtectedRoute>
  );
}
