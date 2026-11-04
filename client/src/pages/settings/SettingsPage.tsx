
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  Mail,
  Monitor,
  Moon,
  Pencil,
  RefreshCw,
  Save,
  ShieldCheck,
  Sun,
  UserRound,
  X,
} from "lucide-react";

import DashboardLayout from "../../components/layout/DashboardLayout";
import {
  useTheme,
  type AccentColor,
  type ThemeMode,
} from "../../components/ThemeProvider";
import API_BASE_URL from "../../config/api";

interface UserProfile {
  id: number;
  name: string;
  email: string;
  role: string;
}

interface ProfileResponse {
  success: boolean;
  user?: UserProfile;
  message?: string;
}

interface ApiResponse {
  success: boolean;
  message?: string;
}

const getAuthHeaders = (): Record<string, string> => {
  const token = localStorage.getItem("token");

  return token
    ? {
        Authorization: `Bearer ${token}`,
      }
    : {};
};

const themeModeOptions: {
  value: ThemeMode;
  label: string;
  Icon: typeof Sun;
}[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

const accentColorOptions: {
  value: AccentColor;
  label: string;
  color: string;
}[] = [
  { value: "zinc", label: "Zinc", color: "#71717a" },
  { value: "rose", label: "Rose", color: "#f43f5e" },
  { value: "blue", label: "Blue", color: "#3b82f6" },
  { value: "green", label: "Green", color: "#22c55e" },
  { value: "orange", label: "Orange", color: "#f97316" },
];

export default function SettingsPage() {
  const { mode, setMode, accent, setAccent } = useTheme();

  // Profile state
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Change password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  // Fetch authenticated user profile
  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        headers: getAuthHeaders(),
      });

      const result = (await response.json()) as ProfileResponse;

      if (!response.ok || !result.success || !result.user) {
        throw new Error(
          result.message || "Failed to load account profile."
        );
      }

      setProfile(result.user);
      setName(result.user.name);
    } catch (err) {
      console.error("Settings profile error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to load account profile."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  // Start editing profile
  const handleEdit = () => {
    if (!profile) {
      return;
    }

    setName(profile.name);
    setError("");
    setSuccess("");
    setIsEditing(true);
  };

  // Cancel profile editing
  const handleCancel = () => {
    setName(profile?.name ?? "");
    setError("");
    setSuccess("");
    setIsEditing(false);
  };

  // Save profile changes
  const handleSave = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!profile) {
      return;
    }

    const normalizedName = name.trim();

    if (!normalizedName) {
      setError("Name is required.");
      return;
    }

    if (normalizedName.length > 100) {
      setError("Name cannot exceed 100 characters.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          name: normalizedName,
        }),
      });

      const result = (await response.json()) as ProfileResponse;

      if (!response.ok || !result.success || !result.user) {
        throw new Error(
          result.message || "Failed to update profile."
        );
      }

      setProfile(result.user);
      setName(result.user.name);
      setIsEditing(false);
      setSuccess("Profile updated successfully.");

      // Keep cached account information synchronized.
      try {
        localStorage.setItem("user", JSON.stringify(result.user));
        window.dispatchEvent(new Event("enterprisehub-auth-updated"));
      } catch (storageError) {
        console.warn(
          "Could not update cached user profile:",
          storageError
        );
      }
    } catch (err) {
      console.error("Update profile error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to update profile."
      );
    } finally {
      setSaving(false);
    }
  };

  // Change account password
  const handleChangePassword = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError(
        "New password must be at least 8 characters long."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(
        "New password and confirmation do not match."
      );
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError(
        "New password must be different from your current password."
      );
      return;
    }

    setPasswordLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const result = (await response.json()) as ApiResponse;

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to change password."
        );
      }

      setPasswordSuccess(
        result.message || "Password changed successfully."
      );

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      console.error("Change password request failed.");

      setPasswordError(
        err instanceof Error
          ? err.message
          : "Something went wrong while changing your password."
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  const initials =
    profile?.name?.trim().charAt(0).toUpperCase() || "U";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Settings
            </h1>

            <p className="mt-1 text-sm text-slate-400">
              Manage your account information and security.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void fetchProfile()}
            disabled={loading || saving}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-indigo-500 hover:text-indigo-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            {loading ? "Loading..." : "Refresh Profile"}
          </button>
        </div>

        {/* Profile Error Message */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
          >
            {error}
          </div>
        )}

        {/* Profile Success Message */}
        {success && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300"
          >
            <CheckCircle2 size={18} />
            {success}
          </div>
        )}

        {/* Appearance / Theme */}
        <section className="eh-theme-panel overflow-hidden rounded-2xl border p-5 sm:p-6">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-white">Appearance</h2>
            <p className="mt-1 text-sm text-slate-400">
              Customize your theme and accent colors across EnterpriseHub.
            </p>
          </div>

          <div>
            <h3 className="mb-3 text-base font-semibold text-white">Theme Mode</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {themeModeOptions.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => setMode(value)}
                  className={`eh-theme-choice inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                    mode === value ? "is-active" : ""
                  }`}
                >
                  <Icon size={18} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <h3 className="mb-3 text-base font-semibold text-white">Accent Color</h3>
            <div className="flex flex-wrap gap-3">
              {accentColorOptions.map(({ value, label, color }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={accent === value}
                  onClick={() => setAccent(value)}
                  className={`eh-accent-choice inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                    accent === value ? "is-active" : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Account Profile */}
        <section className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-800">
          <div className="flex flex-col gap-4 border-b border-slate-700 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-500/10 p-3">
                <UserRound
                  size={21}
                  className="text-indigo-300"
                />
              </div>

              <div>
                <h2 className="text-lg font-semibold text-white">
                  Account Profile
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  Your authenticated account information.
                </p>
              </div>
            </div>

            {profile && !isEditing && (
              <button
                type="button"
                onClick={handleEdit}
                disabled={loading || saving}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                <Pencil size={16} />
                Edit Profile
              </button>
            )}
          </div>

          {loading && !profile ? (
            <div className="flex h-48 items-center justify-center gap-3 text-sm text-slate-400">
              <RefreshCw size={18} className="animate-spin" />
              Loading profile...
            </div>
          ) : profile ? (
            <div className="p-5 sm:p-6">
              {/* Profile Identity */}
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-2xl font-bold text-white">
                  {initials}
                </div>

                <div className="min-w-0">
                  <h3 className="wrap-break-words text-xl font-bold text-white">
                    {profile.name}
                  </h3>

                  <p className="mt-1 break-all text-sm text-slate-400">
                    {profile.email}
                  </p>

                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                    <ShieldCheck size={14} />
                    {profile.role}
                  </span>
                </div>
              </div>

              {/* Edit Profile Form */}
              {isEditing ? (
                <form
                  onSubmit={handleSave}
                  className="mt-6 space-y-5 border-t border-slate-700 pt-6"
                >
                  <div>
                    <label
                      htmlFor="profile-name"
                      className="mb-2 block text-sm font-medium text-slate-300"
                    >
                      Full Name
                    </label>

                    <input
                      id="profile-name"
                      type="text"
                      value={name}
                      onChange={(event) =>
                        setName(event.target.value)
                      }
                      maxLength={100}
                      required
                      disabled={saving}
                      autoComplete="name"
                      placeholder="Enter your full name"
                      className="w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-500 disabled:opacity-60"
                    />

                    <p className="mt-2 text-xs text-slate-500">
                      Enter the name you want displayed on your
                      account.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-email"
                      className="mb-2 block text-sm font-medium text-slate-300"
                    >
                      Email Address
                    </label>

                    <input
                      id="profile-email"
                      type="email"
                      value={profile.email}
                      readOnly
                      className="w-full cursor-not-allowed rounded-xl border border-slate-700 bg-slate-900/50 px-4 py-3 text-sm text-slate-400 outline-none"
                    />

                    <p className="mt-2 text-xs text-slate-500">
                      Email changes are not enabled.
                    </p>
                  </div>

                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={saving}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-600 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-700 disabled:opacity-50"
                    >
                      <X size={16} />
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={saving || !name.trim()}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {saving ? (
                        <RefreshCw
                          size={16}
                          className="animate-spin"
                        />
                      ) : (
                        <Save size={16} />
                      )}

                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </form>
              ) : (
                /* Profile Details */
                <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-700 pt-6 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex items-center gap-2 text-slate-400">
                      <UserRound size={16} />
                      <span className="text-xs font-medium">
                        Full Name
                      </span>
                    </div>

                    <p className="mt-2 wrap-break-words text-sm font-medium text-white">
                      {profile.name}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex items-center gap-2 text-slate-400">
                      <Mail size={16} />
                      <span className="text-xs font-medium">
                        Email Address
                      </span>
                    </div>

                    <p className="mt-2 break-all text-sm font-medium text-white">
                      {profile.email}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex items-center gap-2 text-slate-400">
                      <ShieldCheck size={16} />
                      <span className="text-xs font-medium">
                        Access Role
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-medium text-white">
                      {profile.role}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                    <div className="flex items-center gap-2 text-slate-400">
                      <UserRound size={16} />
                      <span className="text-xs font-medium">
                        User ID
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-medium text-white">
                      {profile.id}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 text-sm text-slate-400">
              Profile information is unavailable. Try refreshing
              the profile.
            </div>
          )}
        </section>

        {/* Change Password */}
        <section className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-800">
          <div className="flex items-center gap-3 border-b border-slate-700 p-5">
            <div className="rounded-xl bg-amber-500/10 p-3">
              <KeyRound
                size={21}
                className="text-amber-300"
              />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-white">
                Change Password
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Update your password to keep your account secure.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleChangePassword}
            className="space-y-5 p-5 sm:p-6"
          >
            <div>
              <label
                htmlFor="current-password"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Current Password
              </label>

              <input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(event) =>
                  setCurrentPassword(event.target.value)
                }
                required
                disabled={passwordLoading}
                autoComplete="current-password"
                placeholder="Enter your current password"
                className="w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                New Password
              </label>

              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(event) =>
                  setNewPassword(event.target.value)
                }
                required
                minLength={8}
                disabled={passwordLoading}
                autoComplete="new-password"
                placeholder="Enter your new password"
                className="w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-500 disabled:opacity-60"
              />

              <p className="mt-2 text-xs text-slate-500">
                Use at least 8 characters.
              </p>
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Confirm New Password
              </label>

              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                required
                minLength={8}
                disabled={passwordLoading}
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                className="w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-500 disabled:opacity-60"
              />
            </div>

            {/* Password Error */}
            {passwordError && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
              >
                {passwordError}
              </div>
            )}

            {/* Password Success */}
            {passwordSuccess && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300"
              >
                <CheckCircle2 size={18} />
                {passwordSuccess}
              </div>
            )}

            <div className="flex justify-end border-t border-slate-700 pt-5">
              <button
                type="submit"
                disabled={
                  passwordLoading ||
                  !currentPassword ||
                  !newPassword ||
                  !confirmPassword
                }
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {passwordLoading ? (
                  <RefreshCw
                    size={16}
                    className="animate-spin"
                  />
                ) : (
                  <LockKeyhole size={16} />
                )}

                {passwordLoading
                  ? "Updating Password..."
                  : "Update Password"}
              </button>
            </div>
          </form>
        </section>

        {/* Account Access Information */}
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-blue-500/10 p-3">
              <ShieldCheck
                size={21}
                className="text-blue-300"
              />
            </div>

            <div>
              <h2 className="text-base font-semibold text-white">
                Account Access
              </h2>

              <p className="mt-1 text-sm leading-6 text-slate-400">
                Your role is managed by the application's
                access-control system. You can update your display
                name and change your password here. Email changes
                and role management are not enabled.
              </p>
            </div>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
