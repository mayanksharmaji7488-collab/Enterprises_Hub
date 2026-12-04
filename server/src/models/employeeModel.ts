import { isValidObjectId, runInTransaction, toObjectId } from "../db";
import {
  AttendanceModel,
  CounterModel,
  DepartmentModel,
  EmployeeModel,
  PayrollModel,
  RoleModel,
  UserModel,
  serializeDoc,
  serializeId,
} from "../schemas";

export interface EmployeeInput {
  user_id: string | null;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  joining_date: string;
  salary: number;
  status: "Active" | "Inactive";
}

export type ProvisionedAccountRole = "Employee" | "Manager";

export interface ProvisionedEmployeeInput
  extends Omit<EmployeeInput, "user_id" | "employee_code" | "email"> {
  role: ProvisionedAccountRole;
  password_hash: string;
}

const serializeEmployee = (doc: Record<string, any>, role: string | null = null) => {
  const serialized = serializeDoc(doc)!;
  return {
    ...serialized,
    user_id: serializeId(serialized.user_id),
    ...(role !== undefined ? { role } : {}),
  };
};

const attachRolesToEmployees = async (docs: Record<string, any>[]) => {
  const userIds = docs
    .map((doc) => doc.user_id)
    .filter((id): id is NonNullable<typeof id> => id !== null && id !== undefined);

  const roleByUserId = new Map<string, string>();
  if (userIds.length > 0) {
    const users = await UserModel.find({ _id: { $in: userIds } })
      .populate("role_id", "name")
      .lean<any[]>();
    for (const user of users) {
      if (user.role_id?.name) {
        roleByUserId.set(String(user._id), user.role_id.name);
      }
    }
  }

  return docs.map((doc) => {
    const uid = doc.user_id ? String(doc.user_id) : null;
    return serializeEmployee(doc, uid ? roleByUserId.get(uid) ?? null : null);
  });
};

export const getEmployees = async () => {
  const docs = await EmployeeModel.find()
    .sort({ created_at: -1, _id: -1 })
    .lean();

  return {
    rows: await attachRolesToEmployees(docs),
  };
};

export const getEmployeeById = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const doc = await EmployeeModel.findById(id).lean();
  if (!doc) {
    return { rows: [] };
  }

  return {
    rows: await attachRolesToEmployees([doc]),
  };
};

export const getDepartments = async () => {
  const docs = await DepartmentModel.find()
    .select("name")
    .sort({ normalized_name: 1, name: 1 })
    .lean();

  return {
    rows: docs.map((doc) => ({ name: doc.name })),
  };
};

export const createDepartment = async (name: string) => {
  const trimmed = name.trim();
  const created = await DepartmentModel.create({
    name: trimmed,
    normalized_name: trimmed.toLowerCase(),
  });

  return {
    rows: [{ name: created.name }],
  };
};

export const createEmployee = async (employee: EmployeeInput) => {
  const created = await EmployeeModel.create({
    user_id: employee.user_id ? toObjectId(employee.user_id) : null,
    employee_code: employee.employee_code,
    first_name: employee.first_name,
    last_name: employee.last_name,
    email: employee.email.trim().toLowerCase(),
    phone: employee.phone,
    department: employee.department,
    position: employee.position,
    joining_date: employee.joining_date,
    salary: employee.salary,
    status: employee.status,
  });

  return {
    rows: [serializeEmployee(created.toJSON())],
  };
};

const COMPANY_EMAIL_DOMAIN = "eh.ac.in";

export const createProvisionedEmployee = async (
  employee: ProvisionedEmployeeInput
) => {
  return runInTransaction(async (session) => {
    const role = await RoleModel.findOne({ name: employee.role })
      .session(session)
      .lean();

    if (!role) {
      throw new Error(`Required role ${employee.role} does not exist.`);
    }

    const empCounter = await CounterModel.findOneAndUpdate(
      { _id: "employee_code" },
      { $inc: { seq: 1 } },
      { upsert: true, new: true, session }
    );

    const emailPrefix = employee.role === "Manager" ? "manager" : "employee";
    const emailCounter = await CounterModel.findOneAndUpdate(
      { _id: `email_${emailPrefix}` },
      { $inc: { seq: 1 } },
      { upsert: true, new: true, session }
    );

    const employeeCode = `EH_EMP_${String(empCounter.seq).padStart(3, "0")}`;
    const generatedEmail = `${emailPrefix}${String(emailCounter.seq).padStart(
      3,
      "0"
    )}@${COMPANY_EMAIL_DOMAIN}`;

    const accountName = `${employee.first_name} ${employee.last_name}`.trim();

    const [createdUser] = await UserModel.create(
      [
        {
          name: accountName,
          email: generatedEmail,
          password_hash: employee.password_hash,
          role_id: role._id,
          must_change_password: true,
        },
      ],
      { session }
    );

    const [createdEmployee] = await EmployeeModel.create(
      [
        {
          user_id: createdUser._id,
          employee_code: employeeCode,
          first_name: employee.first_name,
          last_name: employee.last_name,
          email: generatedEmail,
          phone: employee.phone,
          department: employee.department,
          position: employee.position,
          joining_date: employee.joining_date,
          salary: employee.salary,
          status: employee.status,
        },
      ],
      { session }
    );

    return {
      employee: serializeEmployee(createdEmployee.toJSON(), role.name),
      account: {
        id: String(createdUser._id),
        name: createdUser.name,
        email: createdUser.email,
        role: role.name,
        must_change_password: true,
      },
    };
  });
};

export const createAccountForExistingEmployee = async (
  employeeId: string,
  roleName: ProvisionedAccountRole,
  passwordHash: string
) => {
  if (!isValidObjectId(employeeId)) {
    throw new Error("EMPLOYEE_NOT_FOUND");
  }

  return runInTransaction(async (session) => {
    const employee = await EmployeeModel.findById(employeeId)
      .session(session)
      .lean();

    if (!employee) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    if (employee.user_id !== null && employee.user_id !== undefined) {
      throw new Error("EMPLOYEE_ACCOUNT_ALREADY_LINKED");
    }

    const role = await RoleModel.findOne({ name: roleName })
      .session(session)
      .lean();

    if (!role) {
      throw new Error("ROLE_NOT_FOUND");
    }

    const email = employee.email.trim().toLowerCase();
    if (!email) {
      throw new Error("EMPLOYEE_EMAIL_MISSING");
    }

    const existingUser = await UserModel.findOne({ email })
      .select("_id")
      .session(session)
      .lean();

    if (existingUser) {
      throw new Error("LOGIN_EMAIL_ALREADY_EXISTS");
    }

    const accountName = `${employee.first_name} ${employee.last_name}`.trim();

    const [createdUser] = await UserModel.create(
      [
        {
          name: accountName,
          email,
          password_hash: passwordHash,
          role_id: role._id,
          must_change_password: true,
        },
      ],
      { session }
    );

    const updatedEmployee = await EmployeeModel.findOneAndUpdate(
      { _id: employeeId, user_id: null },
      { user_id: createdUser._id },
      { new: true, session }
    ).lean();

    if (!updatedEmployee) {
      throw new Error("EMPLOYEE_ACCOUNT_LINK_FAILED");
    }

    return {
      employee: serializeEmployee(updatedEmployee, role.name),
      account: {
        id: String(createdUser._id),
        name: createdUser.name,
        email: createdUser.email,
        role: role.name,
        must_change_password: true,
      },
    };
  });
};

export const updateEmployee = async (id: string, employee: EmployeeInput) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const updated = await EmployeeModel.findByIdAndUpdate(
    id,
    {
      user_id: employee.user_id ? toObjectId(employee.user_id) : null,
      employee_code: employee.employee_code,
      first_name: employee.first_name,
      last_name: employee.last_name,
      email: employee.email.trim().toLowerCase(),
      phone: employee.phone,
      department: employee.department,
      position: employee.position,
      joining_date: employee.joining_date,
      salary: employee.salary,
      status: employee.status,
    },
    { new: true, runValidators: true }
  ).lean();

  return {
    rows: updated ? await attachRolesToEmployees([updated]) : [],
  };
};

export const updateEmployeeAccountRole = async (
  employeeId: string,
  roleName: ProvisionedAccountRole
) => {
  if (!isValidObjectId(employeeId)) {
    throw new Error("EMPLOYEE_NOT_FOUND");
  }

  return runInTransaction(async (session) => {
    const employee = await EmployeeModel.findById(employeeId)
      .session(session)
      .lean();

    if (!employee) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    if (!employee.user_id) {
      throw new Error("EMPLOYEE_ACCOUNT_NOT_LINKED");
    }

    const role = await RoleModel.findOne({ name: roleName })
      .session(session)
      .lean();

    if (!role) {
      throw new Error("ROLE_NOT_FOUND");
    }

    await UserModel.findByIdAndUpdate(
      employee.user_id,
      { role_id: role._id },
      { session }
    );

    return {
      rows: [serializeEmployee(employee, role.name)],
    };
  });
};

export interface EmployeeDeletionDependencies {
  has_attendance_records: boolean;
  has_payroll_records: boolean;
}

export const getEmployeeDeletionDependencies = async (id: string) => {
  if (!isValidObjectId(id)) {
    return {
      rows: [{ has_attendance_records: false, has_payroll_records: false }],
    };
  }

  const [hasAttendance, hasPayroll] = await Promise.all([
    AttendanceModel.exists({ employee_id: id }),
    PayrollModel.exists({ employee_id: id }),
  ]);

  return {
    rows: [
      {
        has_attendance_records: Boolean(hasAttendance),
        has_payroll_records: Boolean(hasPayroll),
      },
    ],
  };
};

export const deleteEmployee = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const deleted = await EmployeeModel.findByIdAndDelete(id)
    .select("_id")
    .lean();

  return {
    rows: deleted ? [{ id: String(deleted._id) }] : [],
  };
};
