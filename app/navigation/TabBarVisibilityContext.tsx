import React, { createContext, useContext, useMemo, useState } from 'react';

export interface TabBarVisibilityValue {
  tabBarVisible: boolean;
  setTabBarVisible: (visible: boolean) => void;
}

const TabBarVisibilityContext = createContext<TabBarVisibilityValue | null>(null);

export interface TabBarVisibilityProviderProps {
  initialVisible?: boolean;
  children: React.ReactNode;
}

export function TabBarVisibilityProvider({
  initialVisible = true,
  children,
}: TabBarVisibilityProviderProps): React.JSX.Element {
  const [tabBarVisible, setTabBarVisible] = useState<boolean>(initialVisible);
  const value = useMemo(
    () => ({ tabBarVisible, setTabBarVisible }),
    [tabBarVisible]
  );

  return (
    <TabBarVisibilityContext.Provider value={value}>
      {children}
    </TabBarVisibilityContext.Provider>
  );
}

export function useTabBarVisibility(): TabBarVisibilityValue {
  const ctx = useContext(TabBarVisibilityContext);
  if (!ctx) {
    throw new Error('useTabBarVisibility must be used within TabBarVisibilityProvider');
  }
  return ctx;
}
