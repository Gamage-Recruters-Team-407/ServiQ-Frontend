import Link from "next/link";
import LogoutButton from "@/components/auth/LogoutButton";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import { USER_ROLES } from "@/utils/constants";

export default function CustomerLayout({ children }) {
  return (
    <ProtectedRoute allowedRoles="{[USER_ROLES.CUSTOMER]}">
      <div className="portal-layout">
        <aside className="portal-sidebar">
          <div className="portal-sidebar-title">Customer Portal (SRS §8)</div>
          <nav style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <Link className="portal-nav-link" href="/customer/dashboard">Dashboard</Link>
            <Link className="portal-nav-link" href="/customer/bookings">My Bookings</Link>
            <Link className="portal-nav-link" href="/customer/messages">Messages</Link>
            <Link className="portal-nav-link" href="/customer/reviews">My Reviews</Link>
            <Link className="portal-nav-link" href="/customer/disputes">Disputes</Link>
            <Link className="portal-nav-link" href="/customer/profile">Profile</Link>
          </nav>
          <div style={{ marginTop: "auto", paddingTop: "1rem", borderTop: "1px solid var(--border-subtle)" }}>
            <LogoutButton variant="sidebar"/>
          </div>
        </aside>
        <main className="portal-main">{children}</main>
      </div>
    </ProtectedRoute>
  );
}