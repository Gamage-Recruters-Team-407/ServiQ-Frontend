import React from "react";

export default function Footer() {
  return (
    <footer className="fixed bottom-0 left-0 lg:left-72 right-0 z-30 h-12 bg-[#FFFFFF] border-t border-[#E2E8F0] px-5 sm:px-8 flex items-center text-xs text-[#64748B]">
      <div className="w-full max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
        <div className="truncate">
          © 2026 Gamage Recruiters (Pvt) Ltd. All rights reserved. ServiQ
          Marketplace.
        </div>
        <div className="flex items-center gap-6 shrink-0">
          <span className="hover:text-[#0F172A] transition-colors cursor-pointer">
            Privacy Policy
          </span>
          <span className="hover:text-[#0F172A] transition-colors cursor-pointer">
            Terms of Service
          </span>
          <span className="hover:text-[#0F172A] transition-colors cursor-pointer">
            Dispute Policies
          </span>
        </div>
      </div>
    </footer>
  );
}
