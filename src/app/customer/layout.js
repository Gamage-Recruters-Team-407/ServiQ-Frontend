"use client";

import Sidebar from "@/components/common/Sidebar";
import Navbar from "@/components/common/Navbar";
import Footer from "@/components/common/Footer";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import AIServiceAssistant from "@/components/ai/AIServiceAssistant";
import { NotificationProvider } from "@/context/NotificationContext";
import { USER_ROLES } from "@/utils/constants";

export default function CustomerLayout({ children }) {
  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.CUSTOMER]}>
      <NotificationProvider>
        <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFF7ED] text-[#0F172A]">
          <Sidebar variant="customer" />
          <div className="flex-1 min-w-0 flex flex-col">
            <Navbar variant="customer" />
            <main className="flex-1 p-5 sm:p-8">{children}</main>
            <Footer />
          </div>
          <AIServiceAssistant />
        </div>
      </NotificationProvider>
    </ProtectedRoute>
  );
}
