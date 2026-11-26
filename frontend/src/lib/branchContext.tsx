import React, { createContext, useContext, useState, useCallback } from 'react';

export const BRANCH_FILTER_KEY = 'medibranch.branchFilter';

interface BranchContextValue {
  branchId: string; // 'all' or a numeric branch id as string
  setBranchId: (value: string) => void;
}

const BranchContext = createContext<BranchContextValue>({
  branchId: 'all',
  setBranchId: () => {},
});

export const BranchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [branchId, setBranchIdState] = useState<string>(
    () => localStorage.getItem(BRANCH_FILTER_KEY) || 'all'
  );

  const setBranchId = useCallback((value: string) => {
    setBranchIdState(value);
    if (value === 'all') {
      localStorage.removeItem(BRANCH_FILTER_KEY);
    } else {
      localStorage.setItem(BRANCH_FILTER_KEY, value);
    }
  }, []);

  return (
    <BranchContext.Provider value={{ branchId, setBranchId }}>
      {children}
    </BranchContext.Provider>
  );
};

export const useBranch = () => useContext(BranchContext);
