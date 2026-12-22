"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useCustomerAuth } from "@/context/customer-auth-context";

import {
  updateCustomerProfile,
  changeCustomerPassword,
  requestCustomerEmailChange,
  getCustomerProfile,
  createCustomerPassword,
  startCustomerGoogleReauthentication,
  CustomerAuthError,
} from "@/lib/customer-auth";

import { FaOpencart } from "react-icons/fa6";
import { FiUser } from "react-icons/fi";
import { RiArrowRightLongFill } from "react-icons/ri";
import { TfiClose, TfiPackage } from "react-icons/tfi";

import { GrBookmark } from "react-icons/gr";
import { IoIosLogOut } from "react-icons/io";

export default function AccountPage() {
  const router = useRouter();
  const {
    customer,
    accessToken,
    status,
    logout,
    updateCustomerName,
    clearAuthentication,
  } = useCustomerAuth();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const [isNameModalOpen, setIsNameModalOpen] = useState(false);
  const [editedName, setEditedName] = useState("");
  const [isSavingName, setIsSavingName] = useState(false);
  const [nameError, setNameError] = useState("");
  const [nameSuccess, setNameSuccess] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [emailCurrentPassword, setEmailCurrentPassword] = useState("");
  const [isRequestingEmailChange, setIsRequestingEmailChange] = useState(false);
  const [emailChangeError, setEmailChangeError] = useState("");
  const [emailChangeSuccess, setEmailChangeSuccess] = useState("");

  const [authMethods, setAuthMethods] = useState<{
    password: boolean;
    google: boolean;
  } | null>(null);

  const [isStartingGoogleReauth, setIsStartingGoogleReauth] = useState(false);

  const [googleVerifiedEmail, setGoogleVerifiedEmail] = useState("");

  const [isCreatePasswordModalOpen, setIsCreatePasswordModalOpen] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("googleReauth") ===
        "success" &&
      new URLSearchParams(window.location.search).get("googleReauthPurpose") ===
        "create_password",
  );

  const [createPassword, setCreatePassword] = useState("");
  const [confirmCreatePassword, setConfirmCreatePassword] = useState("");

  const [isCreatingPassword, setIsCreatingPassword] = useState(false);
  const [createPasswordError, setCreatePasswordError] = useState("");

  const [googleReauthError, setGoogleReauthError] = useState(() =>
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("googleReauth") === "failed"
      ? "Google verification could not be completed. Please try again."
      : "",
  );

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) return;

    let isMounted = true;

    const loadCustomerProfile = async () => {
      try {
        const response = await getCustomerProfile(accessToken);

        if (isMounted) {
          setAuthMethods(response.data.customer.authMethods);
        }
      } catch (error) {
        if (isMounted) {
          setAuthMethods(null);
        }

        console.error("Unable to load customer authentication methods:", error);
      }
    };

    void loadCustomerProfile();

    return () => {
      isMounted = false;
    };
  }, [status, accessToken]);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);

    const googleReauth = searchParams.get("googleReauth");
    const reauthPurpose = searchParams.get("googleReauthPurpose");

    if (!googleReauth || status === "loading") {
      return;
    }

    if (
      googleReauth === "success" &&
      reauthPurpose === "change_email" &&
      (status !== "authenticated" || !accessToken)
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (googleReauth === "success" && reauthPurpose === "change_email") {
        const pendingEmail = sessionStorage.getItem(
          "sepy_pending_email_change",
        );

        if (pendingEmail) {
          setNewEmail(pendingEmail);
          setGoogleVerifiedEmail(pendingEmail);
          setEmailChangeError("");
          setEmailCurrentPassword("");
          setIsEmailModalOpen(true);

          sessionStorage.removeItem("sepy_pending_email_change");
        } else {
          setGoogleReauthError(
            "Your Google verification succeeded, but the email change request could not be resumed. Please try again.",
          );
        }
      }

      window.history.replaceState({}, "", "/account");
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [status, accessToken]);

  function handleEditName() {
    setEditedName(customer?.name ?? "");
    setNameError("");
    setNameSuccess("");
    setIsNameModalOpen(true);
  }

  function handleCloseNameModal() {
    if (isSavingName) return;

    setIsNameModalOpen(false);
    setEditedName(customer?.name ?? "");
    setNameError("");
  }

  async function handleSaveName() {
    if (!customer || !accessToken || isSavingName) return;

    const trimmedName = editedName.trim();

    if (!trimmedName) {
      setNameError("Name is required.");
      return;
    }

    if (trimmedName.length > 100) {
      setNameError("Name must not exceed 100 characters.");
      return;
    }

    if (trimmedName === customer.name) {
      setIsNameModalOpen(false);
      return;
    }

    setIsSavingName(true);
    setNameError("");
    setNameSuccess("");

    try {
      const response = await updateCustomerProfile(accessToken, {
        name: trimmedName,
      });

      updateCustomerName(response.data.customer.name);
      setIsNameModalOpen(false);
      setNameSuccess("Your name has been updated successfully.");
    } catch (error) {
      setNameError(
        error instanceof CustomerAuthError
          ? error.message
          : "Unable to update your name. Please try again.",
      );
    } finally {
      setIsSavingName(false);
    }
  }

  async function handleStartGoogleReauthentication() {
    if (!accessToken || isStartingGoogleReauth) return;

    setIsStartingGoogleReauth(true);
    setGoogleReauthError("");

    try {
      const response = await startCustomerGoogleReauthentication(accessToken);

      window.location.assign(response.data.authorizationUrl);
    } catch (error) {
      setGoogleReauthError(
        error instanceof CustomerAuthError
          ? error.message
          : "Unable to start Google verification. Please try again.",
      );

      setIsStartingGoogleReauth(false);
    }
  }

  async function handleStartEmailChangeGoogleReauthentication() {
    if (!customer || !accessToken || isStartingGoogleReauth) return;

    setEmailChangeError("");

    const normalizedEmail = newEmail.trim().toLowerCase();

    if (!normalizedEmail) {
      setEmailChangeError("Please enter your new email address.");
      return;
    }

    if (normalizedEmail.length > 254) {
      setEmailChangeError("Email must not exceed 254 characters.");
      return;
    }

    if (normalizedEmail === customer.email.toLowerCase()) {
      setEmailChangeError(
        "Your new email must be different from your current email.",
      );
      return;
    }

    if (!authMethods?.google || authMethods.password) {
      setEmailChangeError(
        "Google verification is not available for this account.",
      );
      return;
    }

    sessionStorage.setItem("sepy_pending_email_change", normalizedEmail);

    setIsStartingGoogleReauth(true);

    try {
      const response = await startCustomerGoogleReauthentication(
        accessToken,
        "change_email",
      );

      window.location.assign(response.data.authorizationUrl);
    } catch (error) {
      sessionStorage.removeItem("sepy_pending_email_change");

      setEmailChangeError(
        error instanceof CustomerAuthError
          ? error.message
          : "Unable to start Google verification. Please try again.",
      );

      setIsStartingGoogleReauth(false);
    }
  }

  async function handleCreatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accessToken || isCreatingPassword) return;

    setCreatePasswordError("");

    if (createPassword.length < 8) {
      setCreatePasswordError("Password must be at least 8 characters.");
      return;
    }

    if (new TextEncoder().encode(createPassword).length > 72) {
      setCreatePasswordError("Password must not exceed 72 bytes.");
      return;
    }

    if (createPassword !== confirmCreatePassword) {
      setCreatePasswordError("Passwords do not match.");
      return;
    }

    setIsCreatingPassword(true);

    try {
      await createCustomerPassword(accessToken, {
        newPassword: createPassword,
      });

      setCreatePassword("");
      setConfirmCreatePassword("");
      setIsCreatePasswordModalOpen(false);

      clearAuthentication();

      router.replace("/login?passwordCreated=true");
      router.refresh();
    } catch (error) {
      setCreatePasswordError(
        error instanceof CustomerAuthError
          ? error.message
          : "Unable to create your password. Please try again.",
      );
    } finally {
      setIsCreatingPassword(false);
    }
  }

  async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accessToken || isChangingPassword) return;

    setPasswordError("");

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }

    if (new TextEncoder().encode(newPassword).length > 72) {
      setPasswordError("New password must not exceed 72 bytes.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError(
        "New password must be different from your current password.",
      );
      return;
    }

    setIsChangingPassword(true);

    try {
      await changeCustomerPassword(accessToken, {
        currentPassword,
        newPassword,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setIsPasswordModalOpen(false);

      // Backend has already revoked every customer session.
      clearAuthentication();

      router.replace("/login?passwordChanged=true");
      router.refresh();
    } catch (error) {
      setPasswordError(
        error instanceof CustomerAuthError
          ? error.message
          : "Unable to change your password. Please try again.",
      );
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handleRequestEmailChange(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!customer || !accessToken || isRequestingEmailChange) return;

    setEmailChangeError("");

    const normalizedEmail = newEmail.trim().toLowerCase();

    if (!normalizedEmail) {
      setEmailChangeError("Please enter your new email address.");
      return;
    }

    if (normalizedEmail.length > 254) {
      setEmailChangeError("Email must not exceed 254 characters.");
      return;
    }

    if (normalizedEmail === customer.email.toLowerCase()) {
      setEmailChangeError(
        "Your new email must be different from your current email.",
      );
      return;
    }

    if (!authMethods) {
      setEmailChangeError(
        "Account authentication details are still loading. Please try again.",
      );
      return;
    }

    if (authMethods.password && !emailCurrentPassword) {
      setEmailChangeError("Please enter your current password.");
      return;
    }

    if (!authMethods.password && !authMethods.google) {
      setEmailChangeError(
        "Unable to verify your account. Please contact support.",
      );
      return;
    }

    setIsRequestingEmailChange(true);

    try {
      await requestCustomerEmailChange(accessToken, {
        email: normalizedEmail,
        ...(authMethods.password
          ? { currentPassword: emailCurrentPassword }
          : {}),
      });

      sessionStorage.removeItem("sepy_pending_email_change");

      setNewEmail("");
      setGoogleVerifiedEmail("");
      setEmailCurrentPassword("");
      setIsEmailModalOpen(false);

      setEmailChangeSuccess(
        "Verification link sent. Please check your new email address to confirm the change.",
      );
    } catch (error) {
      setEmailChangeError(
        error instanceof CustomerAuthError
          ? error.message
          : "Unable to request an email change. Please try again.",
      );
    } finally {
      setIsRequestingEmailChange(false);
    }
  }

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    setLogoutError("");

    try {
      await logout();
      router.replace("/login");
      router.refresh();
    } catch {
      setLogoutError(
        "We could not complete the sign-out request. Please try again.",
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (status !== "authenticated" || !customer) {
    return (
      <main className="flex min-h-[65vh] flex-1 items-center justify-center bg-white px-5">
        <div className="text-center">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />
          <p className="mt-4 text-[10px] uppercase tracking-[0.16em] text-[#85857e]">
            Loading account
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-white px-5 py-16 sm:px-8 sm:py-24">
      <div className="mx-auto w-full max-w-225">
        <div className="mb-5 pb-5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#71716c]">
            My SEPY
          </p>

          <h1 className="text-[30px] font-semibold tracking-[-0.04em] text-[#171717] sm:text-[36px]">
            Hello, {customer.name}
          </h1>

          <p className="mt-3 text-[12px] text-[#85857e] font-medium">
            Manage your account and shopping activity.
          </p>
        </div>

        <section className="mb-12">
          <div className="mb-5 flex items-center gap-3">
            <FiUser size={20} strokeWidth={2.5} className="text-[#171717]" />
            <h2 className="text-[15px] font-bold text-[#171717]">
              Personal information
            </h2>
          </div>

          <div className="grid grid-cols-1 border-y border-dotted border-[#e5e5e0] md:grid-cols-3">
            <div className="border-b border-dotted border-[#e5e5e0] px-2 py-5 md:border-b-0 md:border-r md:px-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#85857e] font-semibold">
                  Full name
                </p>

                {!isNameModalOpen && (
                  <button
                    type="button"
                    onClick={handleEditName}
                    className="text-[10px] font-semibold uppercase tracking-widest text-[#656560] transition-colors hover:text-[#171717] underline underline-offset-2 cursor-pointer"
                  >
                    Edit
                  </button>
                )}
              </div>

              <p className="mt-2 wrap-break-word text-[13px] text-[#171717] font-semibold">
                {customer.name}
              </p>

              {nameSuccess && (
                <p role="status" className="mt-2 text-[11px] text-[#47734d]">
                  {nameSuccess}
                </p>
              )}
            </div>

            <div className="border-b border-dotted border-[#e5e5e0] px-2 py-5 md:border-b-0 md:border-r md:px-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#85857e] font-semibold">
                  Email address
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setNewEmail("");
                    setGoogleVerifiedEmail("");
                    setEmailCurrentPassword("");
                    setEmailChangeError("");
                    setEmailChangeSuccess("");
                    setIsEmailModalOpen(true);
                  }}
                  className="text-[10px] font-semibold uppercase tracking-widest text-[#656560] transition-colors hover:text-[#171717] underline underline-offset-2 cursor-pointer"
                >
                  Edit
                </button>
              </div>

              <p className="mt-2 break-all text-[13px] text-[#171717] font-semibold">
                {customer.email}
              </p>

              {emailChangeSuccess && (
                <p
                  role="status"
                  className="mt-2 text-[11px] leading-5 text-[#47734d]"
                >
                  {emailChangeSuccess}
                </p>
              )}
            </div>

            <div className="px-2 py-5 md:px-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#85857e] font-semibold">
                  Password
                </p>

                {authMethods?.password ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPasswordError("");
                      setCurrentPassword("");
                      setNewPassword("");
                      setConfirmPassword("");
                      setIsPasswordModalOpen(true);
                    }}
                    className="text-[10px] font-semibold uppercase tracking-widest text-[#656560] transition-colors hover:text-[#171717] underline underline-offset-2 cursor-pointer"
                  >
                    Edit
                  </button>
                ) : authMethods?.google ? (
                  <button
                    type="button"
                    onClick={handleStartGoogleReauthentication}
                    disabled={isStartingGoogleReauth}
                    className="text-[10px] font-semibold uppercase tracking-widest text-[#656560] transition-colors hover:text-[#171717] underline underline-offset-2 cursor-pointer disabled:opacity-50"
                  >
                    {isStartingGoogleReauth ? "Connecting..." : "Create"}
                  </button>
                ) : null}
              </div>

              <p className="mt-2 text-[13px] font-semibold tracking-[0.12em] text-[#171717]">
                {authMethods === null
                  ? "Loading..."
                  : authMethods.password
                    ? "••••••••••••"
                    : authMethods.google
                      ? "Not set"
                      : "—"}
              </p>

              {googleReauthError && (
                <p role="alert" className="mt-2 text-[11px] text-[#a52a2a]">
                  {googleReauthError}
                </p>
              )}
            </div>
          </div>
        </section>

        {isNameModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5 py-8"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isSavingName) {
                handleCloseNameModal();
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-name-title"
              className="relative w-full max-w-md bg-white px-6 py-8 shadow-xl sm:px-9"
            >
              <div className="flex w-full items-center justify-between">
                <h2
                  id="edit-name-title"
                  className="text-[23px] font-semibold tracking-[-0.04em] text-[#171717]"
                >
                  Edit your name
                </h2>

                <button
                  type="button"
                  onClick={handleCloseNameModal}
                  disabled={isSavingName}
                  aria-label="Close name dialog"
                  className="cursor-pointer disabled:opacity-40"
                >
                  <TfiClose size={22} />
                </button>
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleSaveName();
                }}
                className="sepy-auth-form mt-7 space-y-5"
              >
                <div>
                  <input
                    type="text"
                    value={editedName}
                    onChange={(event) => setEditedName(event.target.value)}
                    autoComplete="name"
                    maxLength={100}
                    disabled={isSavingName}
                    required
                    autoFocus
                    placeholder="Full name"
                    className="h-10 w-full border-0 border-b border-[#e5e5e0] bg-transparent px-2 text-[13px] font-semibold text-[#171717] outline-none transition-colors focus:border-[#171717] disabled:opacity-50"
                  />
                </div>

                {nameError && (
                  <p
                    role="alert"
                    className="text-[11px] leading-5 text-[#a52a2a] font-semibold"
                  >
                    {nameError}
                  </p>
                )}

                <div className="flex items-center gap-5 pt-2">
                  <button
                    type="submit"
                    disabled={isSavingName || !editedName.trim()}
                    className="cursor-pointer text-[11px] font-bold text-[#171717] transition-opacity hover:opacity-60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSavingName ? "Saving..." : "Save changes"}
                  </button>

                  <button
                    type="button"
                    onClick={handleCloseNameModal}
                    disabled={isSavingName}
                    className="cursor-pointer text-[11px] font-bold text-[#171717] transition-opacity hover:opacity-60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isCreatePasswordModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5 py-8"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isCreatingPassword) {
                setIsCreatePasswordModalOpen(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-password-title"
              className="relative w-full max-w-md bg-white px-6 py-8 shadow-xl sm:px-9"
            >
              <div className="flex w-full items-center justify-between">
                <h2
                  id="create-password-title"
                  className="text-[23px] font-semibold tracking-[-0.04em] text-[#171717]"
                >
                  Create your password
                </h2>

                <button
                  type="button"
                  onClick={() => setIsCreatePasswordModalOpen(false)}
                  disabled={isCreatingPassword}
                  aria-label="Close password dialog"
                  className="cursor-pointer disabled:opacity-40"
                >
                  <TfiClose size={22} />
                </button>
              </div>

              <p className="mt-3 text-[12px] leading-5 text-[#85857e]">
                Create a SEPY password to sign in with either Google or your
                email and password.
              </p>

              <form
                onSubmit={handleCreatePassword}
                className="sepy-auth-form mt-7 space-y-5"
              >
                <div>
                  <input
                    type="password"
                    value={createPassword}
                    onChange={(event) => setCreatePassword(event.target.value)}
                    autoComplete="new-password"
                    maxLength={72}
                    disabled={isCreatingPassword}
                    required
                    placeholder="New password"
                    className="h-10 w-full border-0 border-b border-[#e5e5e0] bg-transparent px-2 text-[13px] font-semibold text-[#171717] outline-none transition-colors focus:border-[#171717] disabled:opacity-50"
                  />
                </div>

                <div>
                  <input
                    type="password"
                    value={confirmCreatePassword}
                    onChange={(event) =>
                      setConfirmCreatePassword(event.target.value)
                    }
                    autoComplete="new-password"
                    maxLength={72}
                    disabled={isCreatingPassword}
                    required
                    placeholder="Confirm password"
                    className="h-10 w-full border-0 border-b border-[#e5e5e0] bg-transparent px-2 text-[13px] font-semibold text-[#171717] outline-none transition-colors focus:border-[#171717] disabled:opacity-50"
                  />
                </div>

                {createPasswordError && (
                  <p
                    role="alert"
                    className="text-[11px] leading-5 text-[#a52a2a] font-semibold"
                  >
                    {createPasswordError}
                  </p>
                )}

                <div className="flex items-center gap-5 pt-2">
                  <button
                    type="submit"
                    disabled={
                      isCreatingPassword ||
                      !createPassword ||
                      !confirmCreatePassword
                    }
                    className="cursor-pointer text-[11px] font-bold text-[#171717] transition-opacity hover:opacity-60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isCreatingPassword ? "Creating..." : "Create password"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsCreatePasswordModalOpen(false)}
                    disabled={isCreatingPassword}
                    className="cursor-pointer text-[11px] font-bold text-[#171717] transition-opacity hover:opacity-60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isPasswordModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5 py-8"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isChangingPassword) {
                setIsPasswordModalOpen(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="change-password-title"
              className="relative w-full max-w-md bg-white px-6 py-8 shadow-xl sm:px-9"
            >
              <div className="flex justify-between w-full items-center">
                <h2
                  id="change-password-title"
                  className="text-[23px] font-semibold tracking-[-0.04em] text-[#171717]"
                >
                  Change your password
                </h2>
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  disabled={isChangingPassword}
                  aria-label="Close password dialog"
                  className="disabled:opacity-40 cursor-pointer"
                >
                  <TfiClose size={22} />
                </button>
              </div>

              <form
                onSubmit={handleChangePassword}
                className="sepy-auth-form mt-7 space-y-5"
              >
                <div>
                  <input
                    id="current-password"
                    type="password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    autoComplete="current-password"
                    maxLength={72}
                    disabled={isChangingPassword}
                    required
                    placeholder="Current password"
                    className="h-10 w-full border-0 border-b border-[#e5e5e0] bg-transparent px-2 text-[13px] text-[#171717] font-semibold outline-none transition-colors focus:border-[#171717] disabled:opacity-50"
                  />
                </div>

                <div>
                  <input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    maxLength={72}
                    disabled={isChangingPassword}
                    required
                    placeholder="New password"
                    className="h-10 w-full border-0 border-b border-[#e5e5e0] bg-transparent px-2 text-[13px] text-[#171717] font-semibold outline-none transition-colors focus:border-[#171717] disabled:opacity-50"
                  />
                </div>

                <div>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    maxLength={72}
                    disabled={isChangingPassword}
                    required
                    placeholder="Confirm new password"
                    className="h-10 w-full border-0 border-b border-[#e5e5e0] font-semibold bg-transparent px-2 text-[13px] text-[#171717] outline-none transition-colors focus:border-[#171717] disabled:opacity-50"
                  />
                </div>

                {passwordError && (
                  <p
                    role="alert"
                    className="text-[11px] leading-5 text-[#a52a2a] font-semibold"
                  >
                    {passwordError}
                  </p>
                )}

                <div className="flex items-center gap-5 pt-2">
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="text-[11px] font-bold text-[#171717] transition-opacity hover:opacity-60 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    {isChangingPassword ? "Updating..." : "Update password"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPasswordModalOpen(false)}
                    disabled={isChangingPassword}
                    className="text-[11px] font-bold text-[#171717] transition-opacity hover:opacity-60 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isEmailModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5 py-8"
            onMouseDown={(event) => {
              if (
                event.target === event.currentTarget &&
                !isRequestingEmailChange
              ) {
                setIsEmailModalOpen(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="change-email-title"
              className="relative w-full max-w-md bg-white px-6 py-8 shadow-xl sm:px-9"
            >
              <div className="flex w-full items-center justify-between">
                <h2
                  id="change-email-title"
                  className="text-[23px] font-semibold tracking-[-0.04em] text-[#171717]"
                >
                  Change your email
                </h2>

                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(false)}
                  disabled={isRequestingEmailChange}
                  aria-label="Close email dialog"
                  className="cursor-pointer disabled:opacity-40"
                >
                  <TfiClose size={22} />
                </button>
              </div>

              <form
                onSubmit={handleRequestEmailChange}
                className="sepy-auth-form mt-7 space-y-5"
              >
                <div>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(event) => {
                      const value = event.target.value;
                      setNewEmail(value);

                      if (value.trim().toLowerCase() !== googleVerifiedEmail) {
                        setGoogleVerifiedEmail("");
                      }
                    }}
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={254}
                    disabled={isRequestingEmailChange}
                    required
                    placeholder="New email address"
                    className="h-10 w-full border-0 border-b border-[#e5e5e0] bg-transparent px-2 text-[13px] font-semibold text-[#171717] outline-none transition-colors focus:border-[#171717] disabled:opacity-50"
                  />
                </div>

                {authMethods === null ? (
                  <p className="text-[11px] text-[#85857e]">
                    Loading account verification methods...
                  </p>
                ) : authMethods.password ? (
                  <div>
                    <input
                      type="password"
                      value={emailCurrentPassword}
                      onChange={(event) =>
                        setEmailCurrentPassword(event.target.value)
                      }
                      autoComplete="current-password"
                      maxLength={72}
                      disabled={isRequestingEmailChange}
                      required
                      placeholder="Current password"
                      className="h-10 w-full border-0 border-b border-[#e5e5e0] bg-transparent px-2 text-[13px] font-semibold text-[#171717] outline-none transition-colors focus:border-[#171717] disabled:opacity-50"
                    />
                  </div>
                ) : authMethods.google ? (
                  <div className="space-y-3">
                    <p className="text-[12px] leading-5 text-[#85857e]">
                      Verify your Google account before requesting an email
                      change.
                    </p>

                    <button
                      type="button"
                      onClick={handleStartEmailChangeGoogleReauthentication}
                      disabled={
                        isStartingGoogleReauth || isRequestingEmailChange
                      }
                      className="h-10 border border-[#e5e5e0] px-4 text-[11px] font-bold text-[#171717] transition-colors hover:border-[#171717] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isStartingGoogleReauth
                        ? "Connecting to Google..."
                        : "Verify with Google"}
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#a52a2a]">
                    No supported verification method is available for this
                    account.
                  </p>
                )}

                {emailChangeError && (
                  <p
                    role="alert"
                    className="text-[11px] leading-5 text-[#a52a2a] font-semibold"
                  >
                    {emailChangeError}
                  </p>
                )}

                <div className="flex items-center gap-5 pt-2">
                  <button
                    type="submit"
                    disabled={
                      isRequestingEmailChange ||
                      isStartingGoogleReauth ||
                      !newEmail.trim() ||
                      authMethods === null ||
                      (authMethods.password && !emailCurrentPassword) ||
                      (!authMethods.password && !authMethods.google) ||
                      (!authMethods.password &&
                        authMethods.google &&
                        googleVerifiedEmail !== newEmail.trim().toLowerCase())
                    }
                    className="cursor-pointer text-[11px] font-bold text-[#171717] transition-opacity hover:opacity-60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRequestingEmailChange
                      ? "Sending..."
                      : "Send verification"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsEmailModalOpen(false)}
                    disabled={isRequestingEmailChange}
                    className="cursor-pointer text-[11px] font-bold text-[#171717] transition-opacity hover:opacity-60 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <section>
          <div className="mb-5 flex items-center gap-3">
            <FaOpencart
              size={20}
              strokeWidth={2.5}
              className="text-[#171717]"
            />
            <h2 className="text-[15px] font-bold text-[#171717]">
              Your Shopping
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/orders"
              className="group flex min-h-22 items-center justify-between border border-border px-5 py-5 transition-colors hover:border-border-strong"
            >
              <div className="flex items-center gap-4">
                <TfiPackage
                  size={20}
                  strokeWidth={1}
                  className="text-[#85857e]"
                />
                <div>
                  <p className="text-[12px] font-semibold text-[#171717]">
                    My Orders
                  </p>
                  <p className="mt-1 text-[11px] text-[#85857e] font-medium">
                    View order history
                  </p>
                </div>
              </div>

              <RiArrowRightLongFill
                size={20}
                className="text-[#85857e] transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[#555454]"
              />
            </Link>

            <Link
              href="/wishlist"
              className="group flex min-h-22 items-center justify-between border border-border px-5 py-5 transition-colors hover:border-border-strong"
            >
              <div className="flex items-center gap-4">
                <GrBookmark
                  size={20}
                  strokeWidth={1}
                  className="text-[#85857e]"
                />
                <div>
                  <p className="text-[12px] font-semibold text-[#171717]">
                    My Wishlist
                  </p>
                  <p className="mt-1 text-[11px] text-[#85857e] font-medium">
                    View saved items
                  </p>
                </div>
              </div>

              <RiArrowRightLongFill
                size={20}
                className="text-[#85857e] transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[#555454]"
              />
            </Link>
          </div>
        </section>

        <div className="mt-12 border-t border-[#e5e5e0] pt-7">
          {logoutError && (
            <p role="alert" className="mb-4 text-[12px] text-[#a52a2a]">
              {logoutError}
            </p>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex h-11 items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#656560] transition-colors hover:text-[#171717] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <IoIosLogOut size={20} strokeWidth={1} />
            {isLoggingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </div>
    </main>
  );
}
