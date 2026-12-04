import mongoose, { Model, Schema, SchemaOptions, Types } from "mongoose";

const baseSchemaOptions: SchemaOptions<any> = {
  timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
  versionKey: false,
  toJSON: {
    virtuals: true,
    transform: (_doc: unknown, ret: Record<string, unknown>) => {
      if (ret._id !== undefined) {
        ret.id = String(ret._id);
        delete ret._id;
      }
      return ret;
    },
  },
};

export const serializeDoc = <T extends Record<string, any>>(
  doc: T | null | undefined
): Record<string, any> | null => {
  if (!doc) {
    return null;
  }
  const plain = typeof doc.toJSON === "function" ? doc.toJSON() : { ...doc };
  if (plain._id !== undefined && plain.id === undefined) {
    plain.id = String(plain._id);
  }
  delete plain._id;
  delete plain.__v;
  return plain;
};

export const serializeId = (
  value: Types.ObjectId | string | null | undefined
): string | null => {
  if (value === null || value === undefined) {
    return null;
  }
  return String(value);
};

/* =========================================================
   COUNTER (Atomic Sequence Generator)
   ========================================================= */
const counterSchema = new Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { versionKey: false }
);
export const CounterModel =
  (mongoose.models.Counter as Model<any>) || mongoose.model<any>("Counter", counterSchema);

/* =========================================================
   ROLES
   ========================================================= */
const roleSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: null },
  },
  { versionKey: false, toJSON: baseSchemaOptions.toJSON }
);
export const RoleModel =
  (mongoose.models.Role as Model<any>) || mongoose.model<any>("Role", roleSchema);

/* =========================================================
   USERS
   ========================================================= */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password_hash: { type: String, required: true },
    role_id: { type: Schema.Types.ObjectId, ref: "Role", required: true },
    must_change_password: { type: Boolean, required: true, default: false },
  },
  baseSchemaOptions
);
export const UserModel =
  (mongoose.models.User as Model<any>) || mongoose.model<any>("User", userSchema);

/* =========================================================
   DEPARTMENTS
   ========================================================= */
const departmentSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    normalized_name: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: false },
    versionKey: false,
    toJSON: baseSchemaOptions.toJSON,
  }
);
export const DepartmentModel =
  (mongoose.models.Department as Model<any>) || mongoose.model<any>("Department", departmentSchema);

/* =========================================================
   EMPLOYEES
   ========================================================= */
const employeeSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", default: null },
    employee_code: { type: String, required: true, unique: true, trim: true },
    first_name: { type: String, required: true, trim: true },
    last_name: { type: String, default: "", trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: { type: String, default: "" },
    department: { type: String, required: true, trim: true },
    position: { type: String, required: true, trim: true },
    joining_date: { type: String, required: true },
    salary: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      required: true,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
  },
  baseSchemaOptions
);
employeeSchema.index(
  { user_id: 1 },
  { unique: true, partialFilterExpression: { user_id: { $type: "objectId" } } }
);
employeeSchema.index({ status: 1 });
export const EmployeeModel =
  (mongoose.models.Employee as Model<any>) || mongoose.model<any>("Employee", employeeSchema);

/* =========================================================
   ATTENDANCE RECORDS
   ========================================================= */
const attendanceSchema = new Schema(
  {
    employee_id: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    attendance_date: { type: String, required: true },
    check_in_at: { type: Date, default: null },
    check_out_at: { type: Date, default: null },
    status: {
      type: String,
      required: true,
      enum: ["Present", "Absent", "Leave", "Half Day"],
    },
    notes: { type: String, default: null },
  },
  baseSchemaOptions
);
attendanceSchema.index({ employee_id: 1, attendance_date: 1 }, { unique: true });
attendanceSchema.index({ attendance_date: -1 });
export const AttendanceModel =
  (mongoose.models.AttendanceRecord as Model<any>) || mongoose.model<any>("AttendanceRecord", attendanceSchema, "attendance_records");

/* =========================================================
   PAYROLL RECORDS
   ========================================================= */
const payrollSchema = new Schema(
  {
    employee_id: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    payroll_month: { type: String, required: true },
    base_salary: { type: Number, required: true, min: 0 },
    working_days: { type: Number, required: true, min: 0 },
    present_days: { type: Number, required: true, min: 0, default: 0 },
    absent_days: { type: Number, required: true, min: 0, default: 0 },
    leave_days: { type: Number, required: true, min: 0, default: 0 },
    half_days: { type: Number, required: true, min: 0, default: 0 },
    attendance_deduction: { type: Number, required: true, min: 0, default: 0 },
    allowances: { type: Number, required: true, min: 0, default: 0 },
    deductions: { type: Number, required: true, min: 0, default: 0 },
    gross_salary: { type: Number, required: true, min: 0 },
    net_salary: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      required: true,
      enum: ["Draft", "Processed", "Paid"],
      default: "Draft",
    },
    payment_date: { type: String, default: null },
    notes: { type: String, default: null },
  },
  baseSchemaOptions
);
payrollSchema.index({ employee_id: 1, payroll_month: 1 }, { unique: true });
payrollSchema.index({ payroll_month: -1 });
payrollSchema.index({ status: 1 });
export const PayrollModel =
  (mongoose.models.PayrollRecord as Model<any>) || mongoose.model<any>("PayrollRecord", payrollSchema, "payroll_records");

/* =========================================================
   CUSTOMERS
   ========================================================= */
const customerSchema = new Schema(
  {
    customer_code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, default: null },
    phone: { type: String, default: null },
    billing_address: { type: String, default: null },
    tax_number: { type: String, default: null },
    status: {
      type: String,
      required: true,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
  },
  baseSchemaOptions
);
customerSchema.index({ status: 1 });
export const CustomerModel =
  (mongoose.models.Customer as Model<any>) || mongoose.model<any>("Customer", customerSchema);

/* =========================================================
   PRODUCTS / SERVICES
   ========================================================= */
const productServiceSchema = new Schema(
  {
    item_code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    item_type: { type: String, required: true, enum: ["Product", "Service"] },
    unit: { type: String, required: true, default: "unit" },
    unit_price: { type: Number, required: true, default: 0, min: 0 },
    tax_rate: { type: Number, required: true, default: 0, min: 0, max: 100 },
    status: {
      type: String,
      required: true,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
  },
  baseSchemaOptions
);
productServiceSchema.index({ status: 1 });
productServiceSchema.index({ item_type: 1 });
export const ProductServiceModel =
  (mongoose.models.ProductService as Model<any>) || mongoose.model<any>("ProductService", productServiceSchema, "products_services");

/* =========================================================
   SUPPLIERS
   ========================================================= */
const supplierSchema = new Schema(
  {
    supplier_code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, default: null },
    phone: { type: String, default: null },
    address: { type: String, default: null },
    status: {
      type: String,
      required: true,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
  },
  baseSchemaOptions
);
export const SupplierModel =
  (mongoose.models.Supplier as Model<any>) || mongoose.model<any>("Supplier", supplierSchema);

/* =========================================================
   INVENTORY ITEMS
   ========================================================= */
const inventoryItemSchema = new Schema(
  {
    product_service_id: {
      type: Schema.Types.ObjectId,
      ref: "ProductService",
      required: true,
      unique: true,
    },
    current_stock: { type: Number, required: true, default: 0, min: 0 },
    reorder_level: { type: Number, required: true, default: 0, min: 0 },
  },
  baseSchemaOptions
);
export const InventoryItemModel =
  (mongoose.models.InventoryItem as Model<any>) || mongoose.model<any>("InventoryItem", inventoryItemSchema, "inventory_items");

/* =========================================================
   INVENTORY MOVEMENTS
   ========================================================= */
const inventoryMovementSchema = new Schema(
  {
    inventory_item_id: {
      type: Schema.Types.ObjectId,
      ref: "InventoryItem",
      required: true,
    },
    supplier_id: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      default: null,
    },
    movement_type: {
      type: String,
      required: true,
      enum: ["Stock In", "Stock Out", "Adjustment"],
    },
    quantity_change: { type: Number, required: true },
    previous_stock: { type: Number, required: true, min: 0 },
    new_stock: { type: Number, required: true, min: 0 },
    movement_date: { type: String, required: true },
    reference_number: { type: String, default: null },
    notes: { type: String, default: null },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: false },
    versionKey: false,
    toJSON: baseSchemaOptions.toJSON,
  }
);
inventoryMovementSchema.index({ inventory_item_id: 1 });
inventoryMovementSchema.index({ supplier_id: 1 });
inventoryMovementSchema.index({ movement_date: -1 });
export const InventoryMovementModel =
  (mongoose.models.InventoryMovement as Model<any>) || mongoose.model<any>(
    "InventoryMovement",
    inventoryMovementSchema,
    "inventory_movements"
  );

/* =========================================================
   INVOICES
   ========================================================= */
const invoiceSchema = new Schema(
  {
    invoice_number: { type: String, required: true, unique: true, trim: true },
    customer_id: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    invoice_date: { type: String, required: true },
    due_date: { type: String, default: null },
    status: {
      type: String,
      required: true,
      enum: [
        "Draft",
        "Sent",
        "Partially Paid",
        "Paid",
        "Overdue",
        "Cancelled",
      ],
      default: "Draft",
    },
    subtotal: { type: Number, required: true, default: 0, min: 0 },
    discount_amount: { type: Number, required: true, default: 0, min: 0 },
    tax_amount: { type: Number, required: true, default: 0, min: 0 },
    total_amount: { type: Number, required: true, default: 0, min: 0 },
    paid_amount: { type: Number, required: true, default: 0, min: 0 },
    outstanding_amount: { type: Number, required: true, default: 0, min: 0 },
    notes: { type: String, default: null },
  },
  baseSchemaOptions
);
invoiceSchema.index({ customer_id: 1 });
invoiceSchema.index({ status: 1 });
invoiceSchema.index({ invoice_date: 1 });
invoiceSchema.index({ due_date: 1 });
export const InvoiceModel =
  (mongoose.models.Invoice as Model<any>) || mongoose.model<any>("Invoice", invoiceSchema);

/* =========================================================
   INVOICE ITEMS
   ========================================================= */
const invoiceItemSchema = new Schema(
  {
    invoice_id: { type: Schema.Types.ObjectId, ref: "Invoice", required: true },
    product_service_id: {
      type: Schema.Types.ObjectId,
      ref: "ProductService",
      default: null,
    },
    item_name: { type: String, required: true },
    description: { type: String, default: null },
    quantity: { type: Number, required: true, min: 0.0001 },
    unit_price: { type: Number, required: true, min: 0 },
    discount_amount: { type: Number, required: true, default: 0, min: 0 },
    tax_rate: { type: Number, required: true, default: 0, min: 0, max: 100 },
    tax_amount: { type: Number, required: true, default: 0, min: 0 },
    line_total: { type: Number, required: true, default: 0, min: 0 },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: false },
    versionKey: false,
    toJSON: baseSchemaOptions.toJSON,
  }
);
invoiceItemSchema.index({ invoice_id: 1 });
invoiceItemSchema.index({ product_service_id: 1 });
export const InvoiceItemModel =
  (mongoose.models.InvoiceItem as Model<any>) || mongoose.model<any>("InvoiceItem", invoiceItemSchema, "invoice_items");

/* =========================================================
   PAYMENTS
   ========================================================= */
const paymentSchema = new Schema(
  {
    invoice_id: { type: Schema.Types.ObjectId, ref: "Invoice", required: true },
    payment_date: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    payment_method: {
      type: String,
      required: true,
      enum: ["Cash", "Bank Transfer", "UPI", "Card", "Cheque", "Other"],
    },
    reference_number: { type: String, default: null },
    notes: { type: String, default: null },
  },
  baseSchemaOptions
);
paymentSchema.index({ invoice_id: 1 });
paymentSchema.index({ payment_date: -1 });
export const PaymentModel =
  (mongoose.models.Payment as Model<any>) || mongoose.model<any>("Payment", paymentSchema);

/* =========================================================
   BOOTSTRAP HELPERS
   ========================================================= */
export const ensureDefaultRoles = async (): Promise<void> => {
  const defaultRoles = [
    { name: "Admin", description: "Full system administrator" },
    { name: "Manager", description: "Department manager" },
    { name: "Employee", description: "Standard employee" },
  ];

  await Promise.all(
    defaultRoles.map((role) =>
      RoleModel.updateOne(
        { name: role.name },
        { $setOnInsert: role },
        { upsert: true }
      )
    )
  );
};
