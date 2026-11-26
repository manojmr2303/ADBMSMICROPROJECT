import React, { useEffect, useState } from 'react';
import { Search, Bell, User, ChevronDown } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { MobileMenuButton } from './Sidebar';
import api from '../../lib/api';
import { useBranch } from '../../lib/branchContext';

interface HeaderProps {
  onMobileMenuClick: () => void;
}

interface BranchOption {
  BRANCH_ID: number;
  BRANCH_CODE: string;
  BRANCH_NAME: string;
  CITY?: string;
}

export const Header: React.FC<HeaderProps> = ({ onMobileMenuClick }) => {
  const { branchId, setBranchId } = useBranch();
  const [branches, setBranches] = useState<BranchOption[]>([]);

  useEffect(() => {
    api.get<BranchOption[]>('/branches/directory')
      .then(setBranches)
      .catch(() => setBranches([]));
  }, []);

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 lg:px-6">
      <div className="flex items-center gap-4">
        <MobileMenuButton onClick={onMobileMenuClick} />
        <div className="relative hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search medicines, customers, branches..."
            className="w-80 pl-10 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Branch Selector */}
        <select
          className="text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
        >
          <option value="all">All Branches</option>
          {branches.map((b) => (
            <option key={b.BRANCH_ID} value={String(b.BRANCH_ID)}>
              {b.BRANCH_NAME}{b.CITY ? ` (${b.CITY})` : ''}
            </option>
          ))}
        </select>

        {/* Date Range */}
        <select className="text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="today">Today</option>
          <option value="week">This Week</option>
          <option value="month">This Month</option>
          <option value="year">This Year</option>
        </select>

        {/* Notifications */}
        <button className="relative p-2 hover:bg-gray-100 rounded-lg">
          <Bell className="w-5 h-5 text-gray-600" />
          <Badge variant="error" className="absolute -top-1 -right-1 px-1.5 py-0.5 text-xs">
            3
          </Badge>
        </button>

        {/* User Profile */}
        <div className="flex items-center gap-2 pl-4 border-l border-gray-200">
          <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
            <User className="w-4 h-4 text-primary-600" />
          </div>
          <div className="hidden md:block">
            <p className="text-sm font-medium text-navy">Admin User</p>
            <p className="text-xs text-gray-600">Administrator</p>
          </div>
          <ChevronDown className="w-4 h-4 text-gray-400 hidden md:block" />
        </div>
      </div>
    </header>
  );
};
