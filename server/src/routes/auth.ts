import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import {
  authenticateToken,
  AuthRequest,
  getJwtSecret,
} from "../middleware/auth";
import { EmployeeModel, UserModel } from "../schemas";

const router = Router();

router.post("/register", async (_req, res) => {
  return res.status(403).json({
    success: false,
    message:
      "Public registration is disabled. Please contact your EnterpriseHub administrator.",
  });
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const jwtSecret = getJwtSecret();

    if (!jwtSecret) {
      console.error("JWT_SECRET is not configured.");

      return res.status(500).json({
        success: false,
        message: "Authentication is unavailable.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await UserModel.findOne({ email: normalizedEmail })
      .populate("role_id", "name")
      .lean<any>();

    if (!user || !user.role_id) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const employee = await EmployeeModel.findOne({ user_id: user._id })
      .select("status department")
      .lean();

    if (employee?.status === "Inactive") {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const userId = String(user._id);
    const roleName = user.role_id.name;

    const token = jwt.sign(
      {
        userId,
        role: roleName,
      },
      jwtSecret,
      {
        expiresIn: "1h",
      }
    );

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: userId,
        name: user.name,
        email: user.email,
        role: roleName,
        department: employee?.department ?? null,
        mustChangePassword: user.must_change_password,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

router.get("/me", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await UserModel.findById(userId)
      .populate("role_id", "name")
      .lean<any>();

    if (!user || !user.role_id) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const employee = await EmployeeModel.findOne({ user_id: user._id })
      .select("department")
      .lean();

    return res.json({
      success: true,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        mustChangePassword: user.must_change_password,
        role: user.role_id.name,
        department: employee?.department ?? null,
      },
    });
  } catch (error) {
    console.error("Fetch current user error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch user profile.",
    });
  }
});

router.patch("/me", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user?.userId;
    const { name } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (typeof name !== "string" || name.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: "Name is required.",
      });
    }

    const normalizedName = name.trim().replace(/\s+/g, " ");
    const [firstName, ...lastNameParts] = normalizedName.split(" ");
    const lastName = lastNameParts.join(" ");

    const updatedUser = await UserModel.findByIdAndUpdate(
      userId,
      { name: normalizedName },
      { new: true }
    )
      .populate("role_id", "name")
      .lean<any>();

    if (!updatedUser || !updatedUser.role_id) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Keep linked employee profile in sync with the account profile.
    const updatedEmployee = await EmployeeModel.findOneAndUpdate(
      { user_id: updatedUser._id },
      { first_name: firstName, last_name: lastName },
      { new: true }
    )
      .select("department")
      .lean();

    return res.json({
      success: true,
      message: "Profile updated successfully.",
      user: {
        id: String(updatedUser._id),
        name: updatedUser.name,
        email: updatedUser.email,
        mustChangePassword: updatedUser.must_change_password,
        role: updatedUser.role_id.name,
        department: updatedEmployee?.department ?? null,
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update profile.",
    });
  }
});

router.patch(
  "/change-password",
  authenticateToken,
  async (req: AuthRequest, res) => {
    try {
      const userId = req.user?.userId;
      const { currentPassword, newPassword } = req.body;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }

      if (typeof currentPassword !== "string" || currentPassword.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Current password is required.",
        });
      }

      if (typeof newPassword !== "string" || newPassword.length < 8) {
        return res.status(400).json({
          success: false,
          message: "New password must be at least 8 characters long.",
        });
      }

      const user = await UserModel.findById(userId)
        .select("password_hash")
        .lean();

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found.",
        });
      }

      const currentPasswordMatches = await bcrypt.compare(
        currentPassword,
        user.password_hash
      );

      if (!currentPasswordMatches) {
        return res.status(400).json({
          success: false,
          message: "Current password is incorrect.",
        });
      }

      const newPasswordMatches = await bcrypt.compare(
        newPassword,
        user.password_hash
      );

      if (newPasswordMatches) {
        return res.status(400).json({
          success: false,
          message: "New password must be different from the current password.",
        });
      }

      const newPasswordHash = await bcrypt.hash(newPassword, 10);

      await UserModel.findByIdAndUpdate(userId, {
        password_hash: newPasswordHash,
        must_change_password: false,
      });

      return res.json({
        success: true,
        message: "Password changed successfully.",
      });
    } catch (error) {
      console.error("Change password error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to change password.",
      });
    }
  }
);

export default router;
