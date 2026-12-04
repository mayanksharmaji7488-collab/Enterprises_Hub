import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { isValidObjectId } from "../db";
import { EmployeeModel, UserModel } from "../schemas";

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: string;
    department: string | null;
  };
}

export const getJwtSecret = (): string | null => {
  const secret = process.env.JWT_SECRET?.trim();

  return secret || null;
};

const isPasswordChangeAllowedRequest = (req: Request) =>
  req.baseUrl === "/api/auth" &&
  ((req.method === "PATCH" && req.path === "/change-password") ||
    // The client must be able to refresh the verified password-change flag
    // before deciding which protected screen to show. No other account action
    // is available until the password has been changed.
    (req.method === "GET" && req.path === "/me"));

export const authenticateToken = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;

  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : undefined;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication token required",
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

  let decoded: { userId: string; role?: string };

  try {
    decoded = jwt.verify(token, jwtSecret) as {
      userId: string;
      role?: string;
    };
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }

  if (!isValidObjectId(decoded.userId)) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }

  void (async () => {
    const user = await UserModel.findById(decoded.userId)
      .populate("role_id", "name")
      .lean<any>();

    if (!user || !user.role_id) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token",
      });
    }

    const employee = await EmployeeModel.findOne({ user_id: user._id })
      .select("status department")
      .lean();

    if (employee?.status === "Inactive") {
      return res.status(403).json({
        success: false,
        message: "This account is inactive.",
      });
    }

    if (user.must_change_password && !isPasswordChangeAllowedRequest(req)) {
      return res.status(403).json({
        success: false,
        code: "PASSWORD_CHANGE_REQUIRED",
        message: "You must change your temporary password before continuing.",
      });
    }

    req.user = {
      userId: String(user._id),
      role: user.role_id.name,
      department: employee?.department ?? null,
    };

    return next();
  })().catch((error) => {
    console.error("Authentication lookup error:", error);

    return res.status(500).json({
      success: false,
      message: "Authentication is unavailable.",
    });
  });
};
