import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  UserCircle, 
  ChevronDown, 
  Shield, 
  ShieldCheck, 
  BarChart3, 
  LogOut,
  ListChecks,
  Workflow
} from "lucide-react";
import { cn } from "../../lib/utils";
import { getAccessTokenPayload } from "../../lib/session";

interface UserMenuProps {
  onLogout: () => void;
}

export default function UserMenu({ onLogout }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const session = getAccessTokenPayload();

  useEffect(() => {
    console.log("[UserMenu] Component mounted. Session:", !!session);
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [session]);

  if (!session) return null;

  const isAdmin = session.role === "super_admin";
  const userName = session.name || session.email.split('@')[0];
  const userRole = (session.role || 'user').replace('_', ' ');

  const toggleMenu = () => {
    console.log("[UserMenu] Toggling menu. Previous state:", isOpen);
    setIsOpen(!isOpen);
  };

  return (
    <div className="relative inline-block text-left" ref={menuRef} id="user-menu-root">
      <button
        type="button"
        onClick={toggleMenu}
        id="user-menu-button"
        className={cn(
          "flex items-center gap-2 rounded-2xl p-1.5 pr-3 transition-all duration-200 focus:outline-none border border-transparent",
          isOpen 
            ? "bg-brand-blue/10 text-brand-blue border-brand-blue/20" 
            : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        )}
      >
        <div className="h-8 w-8 rounded-xl bg-brand-gradient flex items-center justify-center text-white font-bold text-sm shadow-sm">
          {userName.charAt(0).toUpperCase()}
        </div>
        <div className="hidden lg:block text-left">
          <p className="text-xs font-bold leading-none">{userName}</p>
          <p className="text-[10px] text-slate-500 font-medium leading-none mt-1 uppercase tracking-wider">{userRole}</p>
        </div>
        <ChevronDown className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <div 
          className="absolute right-0 top-full z-[99999] mt-2 w-64 origin-top-right rounded-3xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          id="user-menu-dropdown"
        >
          <div className="mb-2 border-b border-slate-100 p-3 dark:border-slate-800">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Account Access</p>
            <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">{userName}</p>
            <p className="truncate text-xs text-slate-500">{session.email}</p>
          </div>

          <div className="space-y-1">
            <Link
              to="/settings"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <UserCircle className="h-4 w-4" />
              Profile Settings
            </Link>
            <Link
              to="/workflows"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Workflow className="h-4 w-4" />
              Workflow Center
            </Link>
            <Link
              to="/audit-trail"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ListChecks className="h-4 w-4" />
              Audit Trail
            </Link>

            {isAdmin && (
              <>
                <div className="my-2 border-t border-slate-100 dark:border-slate-800" />
                <p className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-brand-blue">Admin Control</p>
                <Link
                  to="/admin/users"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Shield className="h-4 w-4" />
                  User Directory
                </Link>
                <Link
                  to="/admin/onboarding"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Network Requests
                </Link>
                <Link
                  to="/admin/analytics"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <BarChart3 className="h-4 w-4" />
                  Analytics Hub
                </Link>
              </>
            )}

            <div className="my-2 border-t border-slate-100 dark:border-slate-800" />
            <button
              onClick={() => {
                setIsOpen(false);
                onLogout();
              }}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
