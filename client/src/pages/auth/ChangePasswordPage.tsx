import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { KeyRound } from "lucide-react";

import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Logo from "../../components/ui/Logo";
import API_BASE_URL from "../../config/api";

const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message || "Unable to change your password.";
  }

  return "Something went wrong. Please try again.";
};

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMessage("Complete all password fields.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage("New password and confirmation do not match.");
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage("New password must be at least 8 characters long.");
      return;
    }

    try {
      setIsSubmitting(true);
      await axios.patch(
        `${API_BASE_URL}/auth/change-password`,
        { currentPassword, newPassword },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
          },
        }
      );

      const storedUser = localStorage.getItem("user");

      if (storedUser) {
        const user = JSON.parse(storedUser) as Record<string, unknown>;
        localStorage.setItem(
          "user",
          JSON.stringify({ ...user, mustChangePassword: false })
        );
      }

      window.dispatchEvent(new Event("enterprisehub-auth-updated"));
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="relative flex min-h-[100dvh] items-center justify-center overflow-y-auto bg-cover bg-center bg-no-repeat p-3 sm:p-4 lg:p-6"
      style={{ backgroundImage: "url('/enterprisehub-midnight-gold.webp')" }}
    >
      <div className="w-full max-w-md py-3">
        <Card>
          <form
            className="rounded-xl border border-amber-400/20 bg-slate-950/60 p-6 backdrop-blur-md sm:p-8"
            onSubmit={handleSubmit}
          >
          <div className="flex justify-center">
            <Logo />
          </div>

          <div className="mt-5 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10">
              <KeyRound className="text-amber-400" size={28} />
            </div>
            <h1 className="text-2xl font-bold text-white">Set a new password</h1>
            <p className="mt-2 text-sm text-slate-400">
              Your administrator-issued temporary password must be changed before continuing.
            </p>
          </div>

          <div className="mt-6 space-y-4">
            <Input
              label="Temporary Password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
            <Input
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
              >
                {errorMessage}
              </div>
            )}

            <Button fullWidth type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Updating password..." : "Update Password"}
            </Button>
          </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
