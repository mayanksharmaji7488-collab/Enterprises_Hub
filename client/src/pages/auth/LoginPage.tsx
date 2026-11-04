
import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Logo from "../../components/ui/Logo";
import API_BASE_URL from "../../config/api";

type UserRole = "Admin" | "Manager" | "Employee";

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const roleFromUrl = searchParams.get("role");
  const savedRole = sessionStorage.getItem("selectedRole");
  const isDirectLogin = searchParams.get("direct") === "true";

  const selectedRole: UserRole | null =
    isDirectLogin
      ? null
      : roleFromUrl === "Admin" ||
          roleFromUrl === "Manager" ||
          roleFromUrl === "Employee"
        ? roleFromUrl
        : savedRole === "Admin" ||
            savedRole === "Manager" ||
            savedRole === "Employee"
          ? savedRole
          : null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const verifyRoleAndLogin = (
    token: string,
    user: {
      id: number;
      name: string;
      email: string;
      role: string;
      mustChangePassword?: boolean;
    }
  ) => {
    if (!token || !user || !user.role) {
      setErrorMessage(
        "The server returned incomplete login details. Please contact support."
      );
      return false;
    }

    const actualRole = String(user.role).trim().toLowerCase();
    const requestedRole = selectedRole?.toLowerCase();

    if (requestedRole && actualRole !== requestedRole) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      setErrorMessage(
        `This account does not have the ${selectedRole} role. Please select the correct role for your account.`
      );
      return false;
    }

    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));

    navigate(user.mustChangePassword ? "/change-password" : "/dashboard");
    return true;
  };

  const handleLogin = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    setErrorMessage("");

    if (!email.trim() || !password) {
      setErrorMessage("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      const response = await axios.post(
        `${API_BASE_URL}/auth/login`,
        {
          email: email.trim(),
          password,
        }
      );

      const { token, user } = response.data;
      verifyRoleAndLogin(token, user);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setErrorMessage(
          error.response?.data?.message ||
            "Login failed. Please check your email and password."
        );
      } else {
        setErrorMessage("Something went wrong. Please try again.");
      }

      console.error("Login failed:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="relative flex min-h-screen items-center justify-end bg-cover bg-center bg-no-repeat p-3 sm:p-4 lg:p-6"
      style={{
        backgroundImage: "url('/enterprisehub-midnight-gold.webp')",
        backgroundSize: "100% 100%",
        backgroundPosition: "center",
      }}
    >
      <div className="w-full max-w-md space-y-3">
        {selectedRole && (
          <button
            type="button"
            onClick={() => navigate("/select-role")}
            className="mb-5 inline-flex items-center gap-2 text-sm text-slate-300 transition hover:text-amber-400"
          >
            <ArrowLeft size={18} />
            Change role
          </button>
        )}

        <Card>
          <div className="rounded-xl border border-amber-400/20 bg-slate-950/60 p-8 backdrop-blur-md sm:p-10">
            <div className="flex justify-center">
              <Logo />
            </div>

            <div className="text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10">
                <ShieldCheck className="text-amber-400" size={28} />
              </div>

              <h1 className="text-2xl font-bold text-white">
                Welcome Back
              </h1>

              <p className="mt-2 text-sm text-slate-400">
                Sign in to your EnterpriseHub account
              </p>

              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-sm font-medium text-amber-300">
                <ShieldCheck size={16} />
                {selectedRole ?? "Company account"}
              </div>
            </div>

            <form className="mt-6 space-y-4" onSubmit={handleLogin}>
              <Input
                label="Email"
                type="email"
                placeholder="Enter your email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <Input
                label="Password"
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
                >
                  {errorMessage}
                </div>
              )}

              <Button fullWidth type="submit" disabled={loading}>
                {loading ? "Signing in..." : "Login"}
              </Button>
            </form>

            <p className="mt-5 text-center text-xs leading-5 text-slate-500">
              Your account permissions are determined by your verified
              account role.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
