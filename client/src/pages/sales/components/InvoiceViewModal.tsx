import { Download, Pencil, Trash2, X } from "lucide-react";
import { downloadInvoicePdf } from "../../../utils/invoicePdf";
import type {
  Invoice,
  InvoiceStatus,
} from "./InvoiceFormModal";
import type { Payment } from "./PaymentFormModal";

export interface InvoiceItem {
  id: number;
  invoice_id: number;
  product_service_id: number | null;
  item_name: string;
  description: string | null;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
  created_at: string;
}

interface InvoiceViewModalProps {
  open: boolean;
  invoice: Invoice | null;
  customerName?: string;
  customerCode?: string;
  customer?: {
    name: string;
    customer_code?: string;
    email?: string | null;
    phone?: string | null;
    billing_address?: string | null;
    tax_number?: string | null;
  };
  invoiceItems: InvoiceItem[];
  invoiceItemsLoading: boolean;
  invoiceItemError: string;
  invoicePayments: Payment[];
  invoicePaymentsLoading: boolean;
  invoicePaymentError: string;
  onAddItem: () => void;
  onEditItem: (item: InvoiceItem) => void;
  onDeleteItem: (item: InvoiceItem) => void;
  onAddPayment: () => void;
  onEditPayment: (payment: Payment) => void;
  onDeletePayment: (payment: Payment) => void;
  onClose: () => void;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);
};

const formatDate = (value: string | null) => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getStatusClass = (status: InvoiceStatus) => {
  switch (status) {
    case "Paid":
      return "bg-emerald-500/10 text-emerald-400";

    case "Partially Paid":
      return "bg-amber-500/10 text-amber-400";

    case "Overdue":
      return "bg-red-500/10 text-red-400";

    case "Cancelled":
      return "bg-slate-700/40 text-slate-400";

    case "Sent":
      return "bg-blue-500/10 text-blue-400";

    case "Draft":
    default:
      return "bg-slate-700/40 text-slate-300";
  }
};

const InfoItem = ({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) => (
  <div>
    <p className="text-xs uppercase tracking-wider text-slate-500">
      {label}
    </p>

    <div className="mt-2 text-sm font-medium text-slate-200">
      {value}
    </div>
  </div>
);

export default function InvoiceViewModal({
  open,
  invoice,
  customerName,
  customerCode,
  customer,
  invoiceItems,
  invoiceItemsLoading,
  invoiceItemError,
  invoicePayments,
  invoicePaymentsLoading,
  invoicePaymentError,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onAddPayment,
  onEditPayment,
  onDeletePayment,
  onClose,
}: InvoiceViewModalProps) {
  if (!open || !invoice) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-blue-400">
              Invoice
            </p>

            <h2 className="mt-1 text-xl font-semibold text-white">
              {invoice.invoice_number}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {customerName || "Customer not available"}
              {customerCode ? ` • ${customerCode}` : ""}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => downloadInvoicePdf({ invoice, customer: customer || (customerName ? { name: customerName, customer_code: customerCode } : undefined), items: invoiceItems, payments: invoicePayments })} className="inline-flex items-center gap-2 rounded-lg border border-amber-400/40 px-3 py-2 text-sm font-medium text-amber-300 transition hover:bg-amber-400/10">
              <Download size={16} /> Download PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-900 hover:text-white"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto">
          <div className="space-y-7 p-6">
            {/* Basic details */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <InfoItem
                label="Invoice Number"
                value={invoice.invoice_number}
              />

              <InfoItem
                label="Customer"
                value={
                  <div>
                    <div>{customerName || "—"}</div>

                    {customerCode && (
                      <div className="mt-1 text-xs font-normal text-slate-500">
                        {customerCode}
                      </div>
                    )}
                  </div>
                }
              />

              <InfoItem
                label="Invoice Date"
                value={formatDate(invoice.invoice_date)}
              />

              <InfoItem
                label="Due Date"
                value={formatDate(invoice.due_date)}
              />

              <InfoItem
                label="Status"
                value={
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${getStatusClass(
                      invoice.status
                    )}`}
                  >
                    <span className="mr-2 h-1.5 w-1.5 rounded-full bg-current" />
                    {invoice.status}
                  </span>
                }
              />
            </div>

            {/* Amount summary */}
            <div>
              <p className="mb-4 text-xs font-medium uppercase tracking-wider text-slate-500">
                Amount Summary
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <p className="text-xs text-slate-500">Subtotal</p>

                  <p className="mt-2 text-lg font-semibold text-white">
                    {formatCurrency(invoice.subtotal)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <p className="text-xs text-slate-500">Discount</p>

                  <p className="mt-2 text-lg font-semibold text-white">
                    {formatCurrency(invoice.discount_amount)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <p className="text-xs text-slate-500">Tax</p>

                  <p className="mt-2 text-lg font-semibold text-white">
                    {formatCurrency(invoice.tax_amount)}
                  </p>
                </div>

                <div className="rounded-xl border border-blue-900/40 bg-blue-950/20 p-4">
                  <p className="text-xs text-slate-500">Total</p>

                  <p className="mt-2 text-lg font-semibold text-white">
                    {formatCurrency(invoice.total_amount)}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-4">
                  <p className="text-xs text-slate-500">Paid</p>

                  <p className="mt-2 text-lg font-semibold text-white">
                    {formatCurrency(invoice.paid_amount)}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-900/40 bg-amber-950/20 p-4">
                  <p className="text-xs text-slate-500">Outstanding</p>

                  <p className="mt-2 text-lg font-semibold text-white">
                    {formatCurrency(invoice.outstanding_amount)}
                  </p>
                </div>
              </div>
            </div>

            {/* Invoice Items */}
            <div>
              <div className="mb-4 flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Invoice Items
                </p>

                <button
                  type="button"
                  onClick={onAddItem}
                  className="inline-flex items-center rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                >
                  Add Item
                </button>
              </div>

              {invoiceItemsLoading ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-500">
                  Loading invoice items...
                </div>
              ) : invoiceItemError ? (
                <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
                  {invoiceItemError}
                </div>
              ) : invoiceItems.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-500">
                  No invoice items found.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full min-w-900px">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-900">
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                          Item
                        </th>

                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                          Description
                        </th>

                        <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">
                          Qty
                        </th>

                        <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">
                          Unit Price
                        </th>

                        <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">
                          Discount
                        </th>

                        <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">
                          Tax
                        </th>

                        <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">
                          Line Total
                        </th>

                        <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {invoiceItems.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-slate-800/80 last:border-b-0"
                        >
                          <td className="px-4 py-3 text-sm font-medium text-slate-200">
                            {item.item_name}
                          </td>

                          <td className="px-4 py-3 text-sm text-slate-400">
                            {item.description || "—"}
                          </td>

                          <td className="px-4 py-3 text-right text-sm text-slate-400">
                            {item.quantity}
                          </td>

                          <td className="px-4 py-3 text-right text-sm text-slate-400">
                            {formatCurrency(item.unit_price)}
                          </td>

                          <td className="px-4 py-3 text-right text-sm text-slate-400">
                            {formatCurrency(item.discount_amount)}
                          </td>

                          <td className="px-4 py-3 text-right text-sm text-slate-400">
                            {formatCurrency(item.tax_amount)}
                          </td>

                          <td className="px-4 py-3 text-right text-sm font-medium text-slate-200">
                            {formatCurrency(item.line_total)}
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => onEditItem(item)}
                                title="Edit invoice item"
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-500/10 hover:text-blue-400"
                              >
                                <Pencil size={16} />
                              </button>

                              <button
                                type="button"
                                onClick={() => onDeleteItem(item)}
                                title="Delete invoice item"
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-red-500/10 hover:text-red-400"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Payments */}
            <div>
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Payments
                  </p>

                  {Number(invoice.outstanding_amount) <= 0 && (
                    <p className="mt-1 text-xs text-emerald-400">
                      This invoice is fully paid.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onAddPayment}
                  disabled={Number(invoice.outstanding_amount) <= 0}
                  className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Record Payment
                </button>
              </div>

              {invoicePaymentsLoading ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-500">
                  Loading payments...
                </div>
              ) : invoicePaymentError ? (
                <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
                  {invoicePaymentError}
                </div>
              ) : invoicePayments.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-500">
                  No payments have been recorded.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full min-w-[760px]">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-900">
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                          Date
                        </th>

                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                          Method
                        </th>

                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                          Reference
                        </th>

                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                          Notes
                        </th>

                        <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">
                          Amount
                        </th>

                        <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {invoicePayments.map((payment) => (
                        <tr
                          key={payment.id}
                          className="border-b border-slate-800/80 last:border-b-0"
                        >
                          <td className="px-4 py-3 text-sm text-slate-300">
                            {formatDate(payment.payment_date)}
                          </td>

                          <td className="px-4 py-3 text-sm text-slate-300">
                            {payment.payment_method}
                          </td>

                          <td className="px-4 py-3 text-sm text-slate-400">
                            {payment.reference_number || "—"}
                          </td>

                          <td className="max-w-48 truncate px-4 py-3 text-sm text-slate-400">
                            {payment.notes || "—"}
                          </td>

                          <td className="px-4 py-3 text-right text-sm font-medium text-emerald-400">
                            {formatCurrency(payment.amount)}
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => onEditPayment(payment)}
                                title="Edit payment"
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-500/10 hover:text-blue-400"
                              >
                                <Pencil size={16} />
                              </button>

                              <button
                                type="button"
                                onClick={() => onDeletePayment(payment)}
                                title="Delete payment"
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-red-500/10 hover:text-red-400"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Notes */}
            {invoice.notes && (
              <div>
                <p className="mb-3 text-xs font-medium uppercase tracking-wider text-slate-500">
                  Notes
                </p>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-sm leading-6 text-slate-300">
                  {invoice.notes}
                </div>
              </div>
            )}

            {/* Dates */}
            <div className="grid grid-cols-1 gap-6 border-t border-slate-800 pt-6 md:grid-cols-2">
              <InfoItem
                label="Created"
                value={formatDate(invoice.created_at)}
              />

              <InfoItem
                label="Last Updated"
                value={formatDate(invoice.updated_at)}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-800 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
