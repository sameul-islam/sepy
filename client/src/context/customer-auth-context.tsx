"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  loginCustomer,
  logoutCustomer,
  refreshCustomerSession,
  type CustomerLoginData,
} from "@/lib/customer-auth";

export type Customer = CustomerLoginData["customer"];

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type CustomerAuthContextValue = {
  customer: Customer | null;
  accessToken: string | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  login: (input: { email: string; password: string }) => Promise<void>;
  completeAuthentication: (data: CustomerLoginData) => void;
  logout: () => Promise<void>;
};

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(
  null,
);

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const [status, setStatus] = useState<AuthStatus>("loading");

  // Restore the session after a page reload.
  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        const response = await refreshCustomerSession();

        if (!isMounted) return;

        setAccessToken(response.data.accessToken);
        setCustomer(response.data.customer);
        setStatus("authenticated");
      } catch {
        if (!isMounted) return;

        setAccessToken(null);
        setCustomer(null);
        setStatus("unauthenticated");
      }
    };

    void restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      const response = await loginCustomer(input);

      setAccessToken(response.data.accessToken);
      setCustomer(response.data.customer);
      setStatus("authenticated");
    },
    [],
  );

  const completeAuthentication = useCallback((data: CustomerLoginData) => {
    setAccessToken(data.accessToken);
    setCustomer(data.customer);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutCustomer();
    } finally {
      setAccessToken(null);
      setCustomer(null);
      setStatus("unauthenticated");
    }
  }, []);

  const value: CustomerAuthContextValue = {
    customer,
    accessToken,
    status,
    isAuthenticated: status === "authenticated",
    login,
    completeAuthentication,
    logout,
  };

  return (
    <CustomerAuthContext.Provider value={value}>
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const context = useContext(CustomerAuthContext);

  if (!context) {
    throw new Error("useCustomerAuth must be used within CustomerAuthProvider");
  }

  return context;
}
