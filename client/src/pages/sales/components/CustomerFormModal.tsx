import { useEffect, useState } from "react";
import { X } from "lucide-react";

export type CustomerStatus = "Active" | "Inactive";

export interface Customer {
  id: number;
  customer_code: string;
  name: string;
  email: string | null;
  phone: string | null;
  billing_address: string | null;
  tax_number: string | null;
  status: CustomerStatus;
  created_at: string;
  updated_at: string;
}

export interface CustomerFormData {
  customer_code: string;
  name: string;
  email: string;
  phone: string;
  billing_address: string;
  tax_number: string;
  status: CustomerStatus;
}

interface CustomerFormModalProps {
  open: boolean;
  customer?: Customer | null;
  submitting?: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (data: CustomerFormData) => void;
}

const emptyForm: CustomerFormData = {
  customer_code: "",
  name: "",
  email: "",
  phone: "",
  billing_address: "",
  tax_number: "",
  status: "Active",
};

export default function CustomerFormModal({
  open,
  customer = null,
  submitting = false,
  error = "",
  onClose,
  onSubmit,
}: CustomerFormModalProps) {
  const [form, setForm] = useState<CustomerFormData>(emptyForm);

  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }

    if (customer) {
      setForm({
        customer_code: customer.customer_code,
        name: customer.name,
        email: customer.email ?? "",
        phone: customer.phone ?? "",
        billing_address: customer.billing_address ?? "",
        tax_number: customer.tax_number ?? "",
        status: customer.status,
      });
    } else {
      setForm(emptyForm);
    }

    setValidationError("");
  }, [open, customer]);

  if (!open) {
    return null;
  }

  const updateField = <K extends keyof CustomerFormData>(
    field: K,
    value: CustomerFormData[K],
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setValidationError("");
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (customer && form.customer_code.trim() === "") {
      setValidationError("Customer code is required.");
      return;
    }

    if (form.name.trim() === "") {
      setValidationError("Customer name is required.");
      return;
    }

    if (
      form.email.trim() !== "" &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    ) {
      setValidationError("Please enter a valid email address.");
      return;
    }

    onSubmit({
      ...form,
      customer_code: form.customer_code.trim(),
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      billing_address: form.billing_address.trim(),
      tax_number: form.tax_number.trim(),
    });
  };

  const displayError = validationError || error;

  return (
    <div
      className="
        fixed inset-0 z-50
        flex items-center justify-center
        bg-black/70
        p-4
        backdrop-blur-sm
      "
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="
          w-full
          max-w-3xl
          max-h-[90vh]
          overflow-y-auto
          rounded-2xl
          border
          border-slate-800
          bg-slate-950
          shadow-2xl
        "
      >
        {/* Header */}
        <div
          className="
            flex items-center justify-between
            border-b border-slate-800
            px-7 py-5
          "
        >
          <div>
            <h2 className="text-xl font-semibold text-white">
              {customer ? "Edit Customer" : "Add Customer"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {customer
                ? "Update the customer details."
                : "Add a new customer to your customer list."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="
              rounded-xl
              p-2
              text-slate-500
              transition
              hover:bg-slate-800
              hover:text-white
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="space-y-6 p-7">
            {/* Error */}
            {displayError && (
              <div
                className="
                  rounded-xl
                  border border-red-500/20
                  bg-red-500/10
                  px-4 py-3
                  text-sm text-red-400
                "
              >
                {displayError}
              </div>
            )}

            {/* Row 1 */}
            <div className="grid gap-5 md:grid-cols-2">
              <FormField label="Customer Code">
                <input
                  value={form.customer_code}
                  readOnly
                  placeholder={
                    customer
                      ? "Customer code"
                      : "Generated automatically on save"
                  }
                  disabled={submitting}
                  className={`${inputClass} cursor-not-allowed opacity-80`}
                />
              </FormField>

              <FormField label="Name" required>
                <input
                  value={form.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  placeholder="Enter customer name"
                  className={inputClass}
                  disabled={submitting}
                  required
                />
              </FormField>
            </div>

            {/* Row 2 */}
            <div className="grid gap-5 md:grid-cols-2">
              <FormField label="Email">
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  placeholder="e.g. contact@example.com"
                  disabled={submitting}
                  className={inputClass}
                />
              </FormField>

              <FormField label="Phone">
                <input
                  value={form.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  disabled={submitting}
                  className={inputClass}
                />
              </FormField>
            </div>

            {/* Billing Address */}
            <FormField label="Billing Address">
              <textarea
                value={form.billing_address}
                onChange={(event) =>
                  updateField("billing_address", event.target.value)
                }
                placeholder="Optional billing address..."
                rows={3}
                disabled={submitting}
                className={`${inputClass} resize-none`}
              />
            </FormField>

            {/* Row 4 */}
            <div className="grid gap-5 md:grid-cols-2">
              <FormField label="Tax Number">
                <input
                  value={form.tax_number}
                  onChange={(event) =>
                    updateField("tax_number", event.target.value)
                  }
                  placeholder="e.g. GSTIN"
                  disabled={submitting}
                  className={inputClass}
                />
              </FormField>

              <FormField label="Status" required>
                <select
                  value={form.status}
                  onChange={(event) =>
                    updateField("status", event.target.value as CustomerStatus)
                  }
                  disabled={submitting}
                  className={inputClass}
                >
                  <option value="Active">Active</option>

                  <option value="Inactive">Inactive</option>
                </select>
              </FormField>
            </div>
          </div>

          {/* Footer */}
          <div
            className="
              flex justify-end gap-3
              border-t border-slate-800
              px-7 py-5
            "
          >
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="
                rounded-xl
                border border-slate-700
                px-5 py-2.5
                text-sm font-medium
                text-slate-300
                transition
                hover:bg-slate-800
                hover:text-white
                disabled:cursor-not-allowed
                disabled:opacity-50
              "
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="
                rounded-xl
                bg-blue-600
                px-5 py-2.5
                text-sm font-semibold
                text-white
                transition
                hover:bg-blue-700
                disabled:cursor-not-allowed
                disabled:opacity-50
              "
            >
              {submitting
                ? "Saving..."
                : customer
                  ? "Save Changes"
                  : "Create Customer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface FormFieldProps {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}

function FormField({ label, required = false, children }: FormFieldProps) {
  return (
    <div>
      <label
        className="
          mb-2
          block
          text-sm
          font-medium
          text-slate-300
        "
      >
        {label}

        {required && <span className="ml-1 text-red-400">*</span>}
      </label>

      {children}
    </div>
  );
}

const inputClass = `
  w-full
  rounded-xl
  border
  border-slate-800
  bg-slate-900
  px-4
  py-3
  text-sm
  text-white
  outline-none
  transition
  placeholder:text-slate-600
  focus:border-blue-500
  focus:ring-1
  focus:ring-blue-500
  disabled:cursor-not-allowed
  disabled:opacity-50
`;
