"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorizeSalesRead = exports.authorizeSalesManagement = exports.authorizeSalesOperations = void 0;
const isSalesDepartment = (department) => department?.trim().toLowerCase().replace(/\s+department$/, "") ===
    "sales";
const deny = (res) => res.status(403).json({
    success: false,
    message: "You do not have permission to perform this sales action",
});
const hasSalesRole = (req, allowedRoles) => {
    const role = req.user?.role;
    // Admin retains full access to existing Sales and Inventory routes.
    if (role === "Admin") {
        return true;
    }
    // All other users must have an explicitly permitted role
    // and a trusted Sales department from authentication middleware.
    return (!!role &&
        allowedRoles.includes(role) &&
        isSalesDepartment(req.user?.department));
};
const authorizeSales = (...roles) => (req, res, next) => {
    if (!hasSalesRole(req, roles)) {
        return deny(res);
    }
    return next();
};
/** Sales Managers and Employees can access operational sales records. */
exports.authorizeSalesOperations = authorizeSales("Manager", "Employee");
/** Sales Managers can manage catalogue and supplier records. */
exports.authorizeSalesManagement = authorizeSales("Manager");
/** Sales Managers and Employees can read the catalogue. */
exports.authorizeSalesRead = authorizeSales("Manager", "Employee");
