import { useEffect, useState } from "react";
import axios from "axios";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import API_BASE_URL from "../config/api";

interface StoredUser {
  id: number;
  name: string;
  email: string;
  role: string;
  mustChangePassword?: boolean;
}

const clearSession = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};

const ProtectedRoute = () => {
  const location = useLocation();
  const [user, setUser] = useState<StoredUser | null | undefined>(undefined);

  useEffect(() => {
    let active = true;

    const loadVerifiedUser = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        if (active) {
          setUser(null);
        }
        return;
      }

      try {
        const response = await axios.get(`${API_BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const verifiedUser = response.data?.user as StoredUser | undefined;

        if (!verifiedUser?.id || !verifiedUser.role) {
          throw new Error("Incomplete user profile");
        }

        localStorage.setItem("user", JSON.stringify(verifiedUser));

        if (active) {
          setUser(verifiedUser);
        }
      } catch {
        clearSession();

        if (active) {
          setUser(null);
        }
      }
    };

    void loadVerifiedUser();
    window.addEventListener("enterprisehub-auth-updated", loadVerifiedUser);

    return () => {
      active = false;
      window.removeEventListener(
        "enterprisehub-auth-updated",
        loadVerifiedUser,
      );
    };
  }, []);

  if (user === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Verifying your session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login?direct=true" replace />;
  }

  if (user.mustChangePassword && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  if (!user.mustChangePassword && location.pathname === "/change-password") {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
