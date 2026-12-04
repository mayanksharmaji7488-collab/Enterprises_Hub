import {
  AttendanceModel,
  EmployeeModel,
  InventoryItemModel,
  InventoryMovementModel,
  InvoiceModel,
  PayrollModel,
} from "../schemas";

export interface AnalyticsFilters {
  fromDate: string;
  toDate: string;
}

const getMonthRange = (fromDate: string, toDate: string) => ({
  fromMonth: `${fromDate.slice(0, 7)}-01`,
  toMonth: `${toDate.slice(0, 7)}-31`,
});

/* =========================================================
   BUSINESS SUMMARY
   ========================================================= */

export const getAnalyticsSummary = async ({
  fromDate,
  toDate,
}: AnalyticsFilters) => {
  const { fromMonth, toMonth } = getMonthRange(fromDate, toDate);

  const [
    invoiceTotalsAgg,
    totalInvoices,
    inventoryDocs,
    payrollAgg,
    activeEmployees,
  ] = await Promise.all([
    InvoiceModel.aggregate([
      {
        $match: {
          invoice_date: { $gte: fromDate, $lte: toDate },
          status: { $ne: "Cancelled" },
        },
      },
      {
        $group: {
          _id: null,
          total_revenue: { $sum: "$total_amount" },
          total_collected: { $sum: "$paid_amount" },
          total_outstanding: { $sum: "$outstanding_amount" },
        },
      },
    ]),
    InvoiceModel.countDocuments({
      invoice_date: { $gte: fromDate, $lte: toDate },
    }),
    InventoryItemModel.find()
      .populate("product_service_id", "unit_price")
      .lean<any[]>(),
    PayrollModel.aggregate([
      {
        $match: {
          payroll_month: { $gte: fromMonth, $lte: toMonth },
          status: { $in: ["Processed", "Paid"] },
        },
      },
      {
        $group: {
          _id: null,
          payroll_cost: { $sum: "$net_salary" },
        },
      },
    ]),
    EmployeeModel.countDocuments({ status: "Active" }),
  ]);

  let inventoryValue = 0;
  let lowStockItems = 0;
  let outOfStockItems = 0;

  for (const item of inventoryDocs) {
    const stock = Number(item.current_stock ?? 0);
    const reorder = Number(item.reorder_level ?? 0);
    const price = Number(item.product_service_id?.unit_price ?? 0);

    inventoryValue += stock * price;
    if (reorder > 0 && stock <= reorder) {
      lowStockItems += 1;
    }
    if (stock === 0) {
      outOfStockItems += 1;
    }
  }

  const invTotals = invoiceTotalsAgg[0] || {};
  const payrollTotals = payrollAgg[0] || {};

  return {
    rows: [
      {
        total_revenue: Number((invTotals.total_revenue ?? 0).toFixed(2)),
        total_collected: Number((invTotals.total_collected ?? 0).toFixed(2)),
        total_outstanding: Number(
          (invTotals.total_outstanding ?? 0).toFixed(2)
        ),
        total_invoices: totalInvoices,
        inventory_value: Number(inventoryValue.toFixed(2)),
        low_stock_items: lowStockItems,
        out_of_stock_items: outOfStockItems,
        payroll_cost: Number((payrollTotals.payroll_cost ?? 0).toFixed(2)),
        active_employees: activeEmployees,
      },
    ],
  };
};

/* =========================================================
   REVENUE TREND
   ========================================================= */

export const getRevenueTrend = async ({
  fromDate,
  toDate,
}: AnalyticsFilters) => {
  const rows = await InvoiceModel.aggregate([
    {
      $match: {
        invoice_date: { $gte: fromDate, $lte: toDate },
        status: { $ne: "Cancelled" },
      },
    },
    {
      $group: {
        _id: { $substrBytes: ["$invoice_date", 0, 7] },
        revenue: { $sum: "$total_amount" },
        collected: { $sum: "$paid_amount" },
        outstanding: { $sum: "$outstanding_amount" },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0,
        month: "$_id",
        revenue: 1,
        collected: 1,
        outstanding: 1,
      },
    },
  ]);

  return { rows };
};

/* =========================================================
   INVOICE STATUS
   ========================================================= */

export const getInvoiceStatusBreakdown = async ({
  fromDate,
  toDate,
}: AnalyticsFilters) => {
  const rows = await InvoiceModel.aggregate([
    {
      $match: {
        invoice_date: { $gte: fromDate, $lte: toDate },
      },
    },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
    { $sort: { count: -1 } },
    {
      $project: {
        _id: 0,
        status: "$_id",
        count: 1,
      },
    },
  ]);

  return { rows };
};

/* =========================================================
   PAYROLL TREND
   ========================================================= */

export const getPayrollTrend = async ({
  fromDate,
  toDate,
}: AnalyticsFilters) => {
  const { fromMonth, toMonth } = getMonthRange(fromDate, toDate);

  const rows = await PayrollModel.aggregate([
    {
      $match: {
        payroll_month: { $gte: fromMonth, $lte: toMonth },
        status: { $in: ["Processed", "Paid"] },
      },
    },
    {
      $group: {
        _id: { $substrBytes: ["$payroll_month", 0, 7] },
        net_payroll: { $sum: "$net_salary" },
        gross_payroll: { $sum: "$gross_salary" },
        allowances: { $sum: "$allowances" },
        deductions: { $sum: "$deductions" },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0,
        month: "$_id",
        net_payroll: 1,
        gross_payroll: 1,
        allowances: 1,
        deductions: 1,
      },
    },
  ]);

  return { rows };
};

/* =========================================================
   ATTENDANCE SUMMARY
   ========================================================= */

export const getAttendanceSummary = async ({
  fromDate,
  toDate,
}: AnalyticsFilters) => {
  const agg = await AttendanceModel.aggregate([
    {
      $match: {
        attendance_date: { $gte: fromDate, $lte: toDate },
      },
    },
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
      },
    },
  ]);

  const row = agg[0]
    ? {
        present: agg[0].present,
        absent: agg[0].absent,
        leave: agg[0].leave,
        half_day: agg[0].half_day,
      }
    : {
        present: 0,
        absent: 0,
        leave: 0,
        half_day: 0,
      };

  return { rows: [row] };
};

/* =========================================================
   INVENTORY MOVEMENT SUMMARY
   ========================================================= */

export const getInventoryMovementSummary = async ({
  fromDate,
  toDate,
}: AnalyticsFilters) => {
  const agg = await InventoryMovementModel.aggregate([
    {
      $match: {
        movement_date: { $gte: fromDate, $lte: toDate },
      },
    },
    {
      $group: {
        _id: null,
        stock_in: {
          $sum: {
            $cond: [
              { $eq: ["$movement_type", "Stock In"] },
              "$quantity_change",
              0,
            ],
          },
        },
        stock_out: {
          $sum: {
            $cond: [
              { $eq: ["$movement_type", "Stock Out"] },
              { $abs: "$quantity_change" },
              0,
            ],
          },
        },
        total_movements: { $sum: 1 },
      },
    },
  ]);

  const row = agg[0]
    ? {
        stock_in: agg[0].stock_in,
        stock_out: agg[0].stock_out,
        total_movements: agg[0].total_movements,
      }
    : {
        stock_in: 0,
        stock_out: 0,
        total_movements: 0,
      };

  return { rows: [row] };
};
