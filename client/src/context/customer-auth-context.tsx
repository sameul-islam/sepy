"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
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
  updateCustomerName: (name: string) => void;
  clearAuthentication: () => void;
  logout: () => Promise<void>;
};

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(
  null,
);

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const [status, setStatus] = useState<AuthStatus>("loading");

  // Prevent stale authentication requests from overwriting newer auth state.
  const authRevision = useRef(0);

  // Restore the session after a page reload.
  useEffect(() => {
    let isMounted = true;

    const currentRevision = authRevision.current;

    const restoreSession = async () => {
      try {
        const response = await refreshCustomerSession();

        if (!isMounted || authRevision.current !== currentRevision) {
          return;
        }

        setAccessToken(response.data.accessToken);
        setCustomer(response.data.customer);
        setStatus("authenticated");
      } catch {
        if (!isMounted || authRevision.current !== currentRevision) {
          return;
        }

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

      authRevision.current += 1;

      setAccessToken(response.data.accessToken);
      setCustomer(response.data.customer);
      setStatus("authenticated");
    },
    [],
  );

  const completeAuthentication = useCallback((data: CustomerLoginData) => {
    authRevision.current += 1;

    setAccessToken(data.accessToken);
    setCustomer(data.customer);
    setStatus("authenticated");
  }, []);

  const updateCustomerName = useCallback((name: string) => {
    setCustomer((currentCustomer) =>
      currentCustomer ? { ...currentCustomer, name } : currentCustomer,
    );
  }, []);

  const clearAuthentication = useCallback(() => {
    authRevision.current += 1;

    setAccessToken(null);
    setCustomer(null);
    setStatus("unauthenticated");
  }, []);

  const logout = useCallback(async () => {
    // Invalidate any pending session restoration immediately.
    authRevision.current += 1;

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
    updateCustomerName,
    clearAuthentication,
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
