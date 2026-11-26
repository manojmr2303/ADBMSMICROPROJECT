import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Pill,
  Package,
  Truck,
  Users,
  UserCog,
  ShoppingCart,
  CreditCard,
  Database,
  GitBranch,
  Activity,
  BarChart3,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
  Menu
} from 'lucide-react';
import { cn } from '../../lib/utils';

interface SidebarItem {
  title: string;
  path: string;
  icon: React.ElementType;
}

const sidebarItems: SidebarItem[] = [
  { title: 'Overview', path: '/', icon: LayoutDashboard },
  { title: 'Branches', path: '/branches', icon: Building2 },
  { title: 'Medicine Inventory', path: '/medicines', icon: Pill },
  { title: 'Stock Management', path: '/stock', icon: Package },
  { title: 'Suppliers', path: '/suppliers', icon: Truck },
  { title: 'Customers', path: '/customers', icon: Users },
  { title: 'Employees', path: '/employees', icon: UserCog },
  { title: 'Purchases', path: '/purchases', icon: ShoppingCart },
  { title: 'Sales & Billing', path: '/sales', icon: ShoppingCart },
  { title: 'Payments', path: '/payments', icon: CreditCard },
  { title: 'Distributed Database', path: '/distributed-db', icon: Database },
  { title: 'Replication Monitor', path: '/replication', icon: GitBranch },
  { title: 'Performance Analytics', path: '/performance', icon: Activity },
  { title: 'Reports', path: '/reports', icon: BarChart3 },
  { title: 'Settings', path: '/settings', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle, mobileOpen, onMobileClose }) => {
  const location = useLocation();

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onMobileClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed left-0 top-0 h-full bg-white border-r border-gray-200 z-50 transition-all duration-300',
          collapsed ? 'w-16' : 'w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-200">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
                <Pill className="w-5 h-5 text-white" />
              </div>
              <span className="font-semibold text-lg text-navy">MediBranch</span>
            </div>
          )}
          {collapsed && (
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center mx-auto">
              <Pill className="w-5 h-5 text-white" />
            </div>
          )}
          <button
            onClick={onToggle}
            className="hidden lg:flex p-1 hover:bg-gray-100 rounded-lg"
          >
            {collapsed ? (
              <ChevronRight className="w-5 h-5 text-gray-600" />
            ) : (
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            )}
          </button>
          <button
            onClick={onMobileClose}
            className="lg:hidden p-1 hover:bg-gray-100 rounded-lg"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="p-2 space-y-1 overflow-y-auto h-[calc(100vh-4rem)]">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onMobileClose}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors',
                  isActive
                    ? 'bg-primary-50 text-primary-600'
                    : 'text-gray-700 hover:bg-gray-100'
                )}
              >
                <Icon className={cn('w-5 h-5 flex-shrink-0', collapsed && 'mx-auto')} />
                {!collapsed && <span className="text-sm font-medium">{item.title}</span>}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
};

export const MobileMenuButton: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  return (
    <button
      onClick={onClick}
      className="lg:hidden p-2 hover:bg-gray-100 rounded-lg"
    >
      <Menu className="w-6 h-6 text-gray-700" />
    </button>
  );
};
