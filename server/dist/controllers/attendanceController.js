"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMyAttendance = exports.employeeCheckOut = exports.employeeCheckIn = exports.getAttendanceSummary = exports.deleteAttendance = exports.updateAttendance = exports.createAttendance = exports.getAttendance = exports.listAttendance = void 0;
const attendanceModel_1 = require("../models/attendanceModel");
const attendanceStatuses = [
    "Present",
    "Absent",
    "Leave",
    "Half Day",
];
const isDatabaseError = (error) => {
    return typeof error === "object" && error !== null && "code" in error;
};
const isValidDate = (value) => {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
};
const isValidDateTime = (value) => {
    return typeof value === "string" && !Number.isNaN(Date.parse(value));
};
const getBusinessDate = () => {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());
    const getPart = (type) => parts.find((part) => part.type === type)?.value || "";
    return `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
};
const getAttendanceId = (id) => {
    if (typeof id !== "string") {
        return null;
    }
    const attendanceId = Number(id);
    return Number.isInteger(attendanceId) && attendanceId > 0
        ? attendanceId
        : null;
};
const getAttendanceInput = (body) => {
    const employeeId = Number(body.employee_id);
    const attendanceDate = String(body.attendance_date || "");
    const status = String(body.status || "");
    const checkInAt = body.check_in_at ?? null;
    const checkOutAt = body.check_out_at ?? null;
    if (!Number.isInteger(employeeId) || employeeId <= 0) {
        return { message: "employee id must be a positive integer" };
    }
    if (!isValidDate(attendanceDate)) {
        return { message: "attendance date must be a valid date in YYYY-MM-DD format" };
    }
    if (!attendanceStatuses.includes(status)) {
        return { message: "status must be Present, Absent, Leave, or Half Day" };
    }
    if (checkInAt !== null && !isValidDateTime(checkInAt)) {
        return { message: "check in time must be a valid date-time" };
    }
    if (checkOutAt !== null && !isValidDateTime(checkOutAt)) {
        return { message: "check out time must be a valid date-time" };
    }
    const normalizedCheckIn = checkInAt === null ? null : new Date(checkInAt).toISOString();
    const normalizedCheckOut = checkOutAt === null ? null : new Date(checkOutAt).toISOString();
    if (normalizedCheckIn &&
        normalizedCheckOut &&
        new Date(normalizedCheckOut) < new Date(normalizedCheckIn)) {
        return { message: "check out time cannot be earlier than check in time" };
    }
    const notes = typeof body.notes === "string" && body.notes.trim()
        ? body.notes.trim()
        : null;
    return {
        attendance: {
            employee_id: employeeId,
            attendance_date: attendanceDate,
            check_in_at: normalizedCheckIn,
            check_out_at: normalizedCheckOut,
            status: status,
            notes,
        },
    };
};
const getFilters = (query) => {
    const getValue = (name) => {
        const value = query[name];
        return typeof value === "string" ? value : undefined;
    };
    const date = getValue("date");
    const employeeId = getValue("employee_id");
    const status = getValue("status");
    const dateFrom = getValue("date_from");
    const dateTo = getValue("date_to");
    for (const value of [date, dateFrom, dateTo]) {
        if (value && !isValidDate(value)) {
            return { message: "date filters must use YYYY-MM-DD format" };
        }
    }
    if (dateFrom && dateTo && dateFrom > dateTo) {
        return { message: "date from cannot be later than date to" };
    }
    const normalizedEmployeeId = employeeId ? Number(employeeId) : undefined;
    if (normalizedEmployeeId !== undefined &&
        (!Number.isInteger(normalizedEmployeeId) || normalizedEmployeeId <= 0)) {
        return { message: "employee id filter must be a positive integer" };
    }
    if (status && !attendanceStatuses.includes(status)) {
        return { message: "invalid attendance status filter" };
    }
    return {
        filters: {
            date,
            employee_id: normalizedEmployeeId,
            status: status,
            date_from: dateFrom,
            date_to: dateTo,
        },
    };
};
const handleDatabaseError = (error, res) => {
    if (isDatabaseError(error)) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Attendance has already been recorded for this employee and date",
            });
        }
        if (error.code === "23503") {
            return res.status(400).json({
                success: false,
                message: "The selected employee does not exist",
            });
        }
        if (error.code === "23514") {
            return res.status(400).json({
                success: false,
                message: "Attendance data does not meet the required constraints",
            });
        }
    }
    console.error("Attendance database error:", error);
    return res.status(500).json({
        success: false,
        message: "Server error",
    });
};
const getLinkedEmployee = async (req, res) => {
    if (!req.user) {
        res.status(401).json({
            success: false,
            message: "Authentication token required",
        });
        return null;
    }
    const result = await (0, attendanceModel_1.findEmployeeByUserId)(req.user.userId);
    if (result.rows.length === 0) {
        res.status(404).json({
            success: false,
            message: "No employee profile is linked to this user account",
        });
        return null;
    }
    return result.rows[0];
};
const listAttendance = async (req, res) => {
    const { filters, message } = getFilters(req.query);
    if (!filters) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const result = await (0, attendanceModel_1.listAttendance)(filters);
        return res.json({ success: true, attendance: result.rows });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.listAttendance = listAttendance;
const getAttendance = async (req, res) => {
    const attendanceId = getAttendanceId(req.params.id);
    if (!attendanceId) {
        return res.status(400).json({ success: false, message: "Invalid attendance id" });
    }
    try {
        const result = await (0, attendanceModel_1.getAttendanceById)(attendanceId);
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Attendance record not found" });
        }
        return res.json({ success: true, attendance: result.rows[0] });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getAttendance = getAttendance;
const createAttendance = async (req, res) => {
    const { attendance, message } = getAttendanceInput(req.body);
    if (!attendance) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const result = await (0, attendanceModel_1.createAttendance)(attendance);
        const created = await (0, attendanceModel_1.getAttendanceById)(result.rows[0].id);
        return res.status(201).json({
            success: true,
            message: "Attendance recorded successfully",
            attendance: created.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.createAttendance = createAttendance;
const updateAttendance = async (req, res) => {
    const attendanceId = getAttendanceId(req.params.id);
    const { attendance, message } = getAttendanceInput(req.body);
    if (!attendanceId) {
        return res.status(400).json({ success: false, message: "Invalid attendance id" });
    }
    if (!attendance) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const result = await (0, attendanceModel_1.updateAttendance)(attendanceId, attendance);
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Attendance record not found" });
        }
        const updated = await (0, attendanceModel_1.getAttendanceById)(attendanceId);
        return res.json({
            success: true,
            message: "Attendance updated successfully",
            attendance: updated.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.updateAttendance = updateAttendance;
const deleteAttendance = async (req, res) => {
    const attendanceId = getAttendanceId(req.params.id);
    if (!attendanceId) {
        return res.status(400).json({ success: false, message: "Invalid attendance id" });
    }
    try {
        const result = await (0, attendanceModel_1.deleteAttendance)(attendanceId);
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Attendance record not found" });
        }
        return res.json({ success: true, message: "Attendance deleted successfully" });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.deleteAttendance = deleteAttendance;
const getAttendanceSummary = async (req, res) => {
    const { filters, message } = getFilters(req.query);
    if (!filters) {
        return res.status(400).json({ success: false, message });
    }
    const selectedFilters = { ...filters };
    if (!selectedFilters.date && !selectedFilters.date_from && !selectedFilters.date_to) {
        selectedFilters.date = getBusinessDate();
    }
    const startDate = selectedFilters.date_from || selectedFilters.date || selectedFilters.date_to;
    const endDate = selectedFilters.date_to || selectedFilters.date || selectedFilters.date_from;
    const numberOfDays = Math.floor((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) /
        86_400_000) + 1;
    try {
        const { totals, activeEmployees } = await (0, attendanceModel_1.getAttendanceSummary)(selectedFilters);
        const marked = Number(totals.marked);
        return res.json({
            success: true,
            summary: {
                present: Number(totals.present),
                absent: Number(totals.absent),
                leave: Number(totals.leave),
                halfDay: Number(totals.half_day),
                notMarked: Math.max(activeEmployees * numberOfDays - marked, 0),
            },
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getAttendanceSummary = getAttendanceSummary;
const employeeCheckIn = async (req, res) => {
    try {
        const employee = await getLinkedEmployee(req, res);
        if (!employee) {
            return;
        }
        const attendanceDate = getBusinessDate();
        const existing = await (0, attendanceModel_1.findTodayAttendance)(employee.id, attendanceDate);
        if (existing.rows.length > 0) {
            const record = existing.rows[0];
            if (record.check_in_at) {
                return res.status(409).json({ success: false, message: "You have already checked in today" });
            }
            if (record.check_out_at) {
                return res.status(400).json({ success: false, message: "This attendance record has an invalid check-out state" });
            }
            const checkInResult = await (0, attendanceModel_1.checkInAttendance)(record.id, new Date().toISOString());
            if (checkInResult.rows.length === 0) {
                return res.status(409).json({
                    success: false,
                    message: "You have already checked in today",
                });
            }
            const updated = await (0, attendanceModel_1.getAttendanceById)(record.id);
            return res.json({ success: true, message: "Check-in recorded successfully", attendance: updated.rows[0] });
        }
        const created = await (0, attendanceModel_1.createAttendance)({
            employee_id: employee.id,
            attendance_date: attendanceDate,
            check_in_at: new Date().toISOString(),
            check_out_at: null,
            status: "Present",
            notes: null,
        });
        const attendance = await (0, attendanceModel_1.getAttendanceById)(created.rows[0].id);
        return res.status(201).json({ success: true, message: "Check-in recorded successfully", attendance: attendance.rows[0] });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.employeeCheckIn = employeeCheckIn;
const employeeCheckOut = async (req, res) => {
    const status = req.body?.status;
    if (status !== "Present" && status !== "Half Day") {
        return res.status(400).json({
            success: false,
            message: "check-out status must be Present or Half Day",
        });
    }
    try {
        const employee = await getLinkedEmployee(req, res);
        if (!employee) {
            return;
        }
        const existing = await (0, attendanceModel_1.findTodayAttendance)(employee.id, getBusinessDate());
        if (existing.rows.length === 0 || !existing.rows[0].check_in_at) {
            return res.status(400).json({ success: false, message: "You must check in before checking out" });
        }
        const record = existing.rows[0];
        if (record.check_out_at) {
            return res.status(409).json({ success: false, message: "You have already checked out today" });
        }
        const checkOutAt = new Date();
        if (checkOutAt <= new Date(record.check_in_at)) {
            return res.status(400).json({ success: false, message: "Check-out time cannot be earlier than check-in time" });
        }
        const checkOutResult = await (0, attendanceModel_1.checkOutAttendance)(record.id, checkOutAt.toISOString(), status);
        if (checkOutResult.rows.length === 0) {
            return res.status(409).json({
                success: false,
                message: "This attendance record has already been completed",
            });
        }
        const updated = await (0, attendanceModel_1.getAttendanceById)(record.id);
        return res.json({ success: true, message: "Check-out recorded successfully", attendance: updated.rows[0] });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.employeeCheckOut = employeeCheckOut;
const getMyAttendance = async (req, res) => {
    const { filters, message } = getFilters(req.query);
    if (!filters) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const employee = await getLinkedEmployee(req, res);
        if (!employee) {
            return;
        }
        const result = await (0, attendanceModel_1.getAttendanceForEmployee)(employee.id, filters);
        return res.json({ success: true, employee, attendance: result.rows });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getMyAttendance = getMyAttendance;
