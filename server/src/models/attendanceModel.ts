import { isValidObjectId, toObjectId } from "../db";
import {
  AttendanceModel,
  EmployeeModel,
  serializeDoc,
  serializeId,
} from "../schemas";

export type AttendanceStatus = "Present" | "Absent" | "Leave" | "Half Day";

export interface AttendanceInput {
  employee_id: string;
  attendance_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  status: AttendanceStatus;
  notes: string | null;
}

export interface AttendanceFilters {
  date?: string;
  employee_id?: string;
  status?: AttendanceStatus;
  date_from?: string;
  date_to?: string;
}

const buildAttendanceMatch = (filters: AttendanceFilters) => {
  const match: Record<string, any> = {};

  if (filters.date) {
    match.attendance_date = filters.date;
  }

  if (filters.employee_id) {
    if (!isValidObjectId(filters.employee_id)) {
      match.employee_id = null;
    } else {
      match.employee_id = toObjectId(filters.employee_id);
    }
  }

  if (filters.status) {
    match.status = filters.status;
  }

  if (filters.date_from || filters.date_to) {
    match.attendance_date = {};
    if (filters.date_from) {
      match.attendance_date.$gte = filters.date_from;
    }
    if (filters.date_to) {
      match.attendance_date.$lte = filters.date_to;
    }
  }

  return match;
};

const serializePopulatedAttendance = (doc: Record<string, any>): Record<string, any> => {
  const emp = doc.employee_id && typeof doc.employee_id === "object"
    ? doc.employee_id
    : null;
  const serialized = serializeDoc(doc)!;
  return {
    ...serialized,
    employee_id: emp ? String(emp._id) : serializeId(serialized.employee_id)!,
    employee_code: emp?.employee_code ?? null,
    first_name: emp?.first_name ?? null,
    last_name: emp?.last_name ?? null,
    department: emp?.department ?? null,
    position: emp?.position ?? null,
  };
};

export const listAttendance = async (filters: AttendanceFilters) => {
  const match = buildAttendanceMatch(filters);
  const docs = await AttendanceModel.find(match)
    .populate("employee_id", "employee_code first_name last_name department position")
    .lean();

  const rows = docs.map(serializePopulatedAttendance).sort((a, b) => {
    if (a.attendance_date !== b.attendance_date) {
      return a.attendance_date < b.attendance_date ? 1 : -1;
    }
    const firstCmp = (a.first_name || "").localeCompare(b.first_name || "");
    if (firstCmp !== 0) return firstCmp;
    return (a.last_name || "").localeCompare(b.last_name || "");
  });

  return { rows };
};

export const getAttendanceById = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const doc = await AttendanceModel.findById(id)
    .populate("employee_id", "employee_code first_name last_name department position")
    .lean();

  return {
    rows: doc ? [serializePopulatedAttendance(doc)] : [],
  };
};

export const createAttendance = async (attendance: AttendanceInput) => {
  if (!isValidObjectId(attendance.employee_id)) {
    const error = new Error("Employee not found.") as Error & { code: string };
    error.code = "FOREIGN_KEY_VIOLATION";
    throw error;
  }

  const employeeExists = await EmployeeModel.exists({
    _id: attendance.employee_id,
  });
  if (!employeeExists) {
    const error = new Error("Employee not found.") as Error & { code: string };
    error.code = "FOREIGN_KEY_VIOLATION";
    throw error;
  }

  const created = await AttendanceModel.create({
    employee_id: toObjectId(attendance.employee_id),
    attendance_date: attendance.attendance_date,
    check_in_at: attendance.check_in_at ? new Date(attendance.check_in_at) : null,
    check_out_at: attendance.check_out_at
      ? new Date(attendance.check_out_at)
      : null,
    status: attendance.status,
    notes: attendance.notes,
  });

  return {
    rows: [{ id: String(created._id) }],
  };
};

export const updateAttendance = async (
  id: string,
  attendance: AttendanceInput
) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  if (!isValidObjectId(attendance.employee_id)) {
    const error = new Error("Employee not found.") as Error & { code: string };
    error.code = "FOREIGN_KEY_VIOLATION";
    throw error;
  }

  const employeeExists = await EmployeeModel.exists({
    _id: attendance.employee_id,
  });
  if (!employeeExists) {
    const error = new Error("Employee not found.") as Error & { code: string };
    error.code = "FOREIGN_KEY_VIOLATION";
    throw error;
  }

  const updated = await AttendanceModel.findByIdAndUpdate(
    id,
    {
      employee_id: toObjectId(attendance.employee_id),
      attendance_date: attendance.attendance_date,
      check_in_at: attendance.check_in_at
        ? new Date(attendance.check_in_at)
        : null,
      check_out_at: attendance.check_out_at
        ? new Date(attendance.check_out_at)
        : null,
      status: attendance.status,
      notes: attendance.notes,
    },
    { new: true, runValidators: true }
  )
    .select("_id")
    .lean();

  return {
    rows: updated ? [{ id: String(updated._id) }] : [],
  };
};

export const deleteAttendance = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const deleted = await AttendanceModel.findByIdAndDelete(id)
    .select("_id")
    .lean();

  return {
    rows: deleted ? [{ id: String(deleted._id) }] : [],
  };
};

export const getAttendanceSummary = async (filters: AttendanceFilters) => {
  const match = buildAttendanceMatch(filters);

  const [totalsAgg, activeEmployees] = await Promise.all([
    AttendanceModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          present: {
            $sum: { $cond: [{ $eq: ["$status", "Present"] }, 1, 0] },
          },
          absent: {
            $sum: { $cond: [{ $eq: ["$status", "Absent"] }, 1, 0] },
          },
          leave: {
            $sum: { $cond: [{ $eq: ["$status", "Leave"] }, 1, 0] },
          },
          half_day: {
            $sum: { $cond: [{ $eq: ["$status", "Half Day"] }, 1, 0] },
          },
          marked: { $sum: 1 },
        },
      },
    ]),
    EmployeeModel.countDocuments({
      status: "Active",
      ...(filters.employee_id && isValidObjectId(filters.employee_id)
        ? { _id: toObjectId(filters.employee_id) }
        : {}),
    }),
  ]);

  const totals = totalsAgg[0]
    ? {
        present: totalsAgg[0].present,
        absent: totalsAgg[0].absent,
        leave: totalsAgg[0].leave,
        half_day: totalsAgg[0].half_day,
        marked: totalsAgg[0].marked,
      }
    : {
        present: 0,
        absent: 0,
        leave: 0,
        half_day: 0,
        marked: 0,
      };

  return {
    totals,
    activeEmployees,
  };
};

export const getAttendanceForEmployee = async (
  employeeId: string,
  filters: Omit<AttendanceFilters, "employee_id">
) => {
  return listAttendance({ ...filters, employee_id: employeeId });
};

export const findTodayAttendance = async (
  employeeId: string,
  attendanceDate: string
) => {
  if (!isValidObjectId(employeeId)) {
    return { rows: [] };
  }

  const doc = await AttendanceModel.findOne({
    employee_id: employeeId,
    attendance_date: attendanceDate,
  })
    .select("employee_id attendance_date check_in_at check_out_at status")
    .lean();

  if (!doc) {
    return { rows: [] };
  }

  return {
    rows: [
      {
        id: String(doc._id),
        employee_id: String(doc.employee_id),
        attendance_date: doc.attendance_date,
        check_in_at: doc.check_in_at,
        check_out_at: doc.check_out_at,
        status: doc.status,
      },
    ],
  };
};

export const findEmployeeByUserId = async (userId: string) => {
  if (!isValidObjectId(userId)) {
    return { rows: [] };
  }

  const doc = await EmployeeModel.findOne({ user_id: userId })
    .select("employee_code first_name last_name")
    .lean();

  if (!doc) {
    return { rows: [] };
  }

  return {
    rows: [
      {
        id: String(doc._id),
        employee_code: doc.employee_code,
        first_name: doc.first_name,
        last_name: doc.last_name,
      },
    ],
  };
};

export const checkInAttendance = async (id: string, checkInAt: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const updated = await AttendanceModel.findOneAndUpdate(
    {
      _id: id,
      check_in_at: null,
      check_out_at: null,
    },
    {
      status: "Present",
      check_in_at: new Date(checkInAt),
    },
    { new: true }
  )
    .select("_id")
    .lean();

  return {
    rows: updated ? [{ id: String(updated._id) }] : [],
  };
};

export const checkOutAttendance = async (
  id: string,
  checkOutAt: string,
  status: Extract<AttendanceStatus, "Present" | "Half Day">
) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const checkOutDate = new Date(checkOutAt);
  const updated = await AttendanceModel.findOneAndUpdate(
    {
      _id: id,
      check_in_at: { $ne: null, $lt: checkOutDate },
      check_out_at: null,
    },
    {
      check_out_at: checkOutDate,
      status,
    },
    { new: true }
  )
    .select("_id")
    .lean();

  return {
    rows: updated ? [{ id: String(updated._id) }] : [],
  };
};
