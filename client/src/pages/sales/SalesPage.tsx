import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileText,
  Package,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import DashboardLayout from "../../components/layout/DashboardLayout";
import API_BASE_URL from "../../config/api";

import ProductServiceFormModal, {
  type ProductService,
  type ProductServiceFormData,
} from "./components/ProductServiceFormModal";

import ProductServiceViewModal from "./components/ProductServiceViewModal";

import DeleteProductServiceModal from "./components/DeleteProductServiceModal";

import CustomerFormModal, {
  type Customer,
  type CustomerFormData,
} from "./components/CustomerFormModal";

import CustomerViewModal from "./components/CustomerViewModal";

import DeleteCustomerModal from "./components/DeleteCustomerModal";

import InvoiceFormModal, {
  type Invoice,
  type InvoiceStatus,
} from "./components/InvoiceFormModal";

import InvoiceViewModal from "./components/InvoiceViewModal";

import DeleteInvoiceModal from "./components/DeleteInvoiceModal";

import InvoiceItemFormModal from "./components/InvoiceItemFormModal";

import PaymentFormModal, {
  type Payment,
  type PaymentFormData,
} from "./components/PaymentFormModal";

import DeletePaymentModal from "./components/DeletePaymentModal";

type SalesSection =
  | "Customers"
  | "Products"
  | "Invoices";

type ProductTab =
  | "Product"
  | "Service";

const ITEMS_PER_PAGE = 10;

const getAuthHeaders = () => {
  const token = localStorage.getItem("token");

  return {
    Authorization: `Bearer ${token}`,
  };
};

const getNextInvoiceNumber = (invoices: Invoice[]) => {
  const maximum = invoices.reduce((current, invoice) => {
    const match = /^INV-(\d+)$/.exec(invoice.invoice_number);
    return match ? Math.max(current, Number(match[1])) : current;
  }, 0);

  return `INV-${String(maximum + 1).padStart(3, "0")}`;
};

export default function SalesPage() {
  /* =========================================================
     MAIN SECTION
     ========================================================= */

  const [activeSection, setActiveSection] =
    useState<SalesSection>("Customers");

  /* =========================================================
     PRODUCTS / SERVICES STATE
     ========================================================= */

  const [items, setItems] = useState<
    ProductService[]
  >([]);

  const [activeProductTab, setActiveProductTab] =
    useState<ProductTab>("Product");

  const [productSearch, setProductSearch] =
    useState("");

  const [productPage, setProductPage] =
    useState(1);

  const [productLoading, setProductLoading] =
    useState(true);

  const [productError, setProductError] =
    useState("");

  const [productFormOpen, setProductFormOpen] =
    useState(false);

  const [editingItem, setEditingItem] =
    useState<ProductService | null>(null);

  const [productFormSubmitting, setProductFormSubmitting] =
    useState(false);

  const [productFormError, setProductFormError] =
    useState("");

  const [viewItem, setViewItem] =
    useState<ProductService | null>(null);

  const [deleteItem, setDeleteItem] =
    useState<ProductService | null>(null);

  const [deleteSubmitting, setDeleteSubmitting] =
    useState(false);

  const [deleteError, setDeleteError] =
    useState("");


  /* =========================================================
     CUSTOMERS STATE
     ========================================================= */

  const [customers, setCustomers] =
    useState<Customer[]>([]);

  const [customerSearch, setCustomerSearch] =
    useState("");

  const [customerPage, setCustomerPage] =
    useState(1);

  const [customerLoading, setCustomerLoading] =
    useState(false);

  const [customerError, setCustomerError] =
    useState("");

  const [customerFormOpen, setCustomerFormOpen] =
    useState(false);

  const [editingCustomer, setEditingCustomer] =
    useState<Customer | null>(null);

  const [customerFormSubmitting, setCustomerFormSubmitting] =
    useState(false);

  const [customerFormError, setCustomerFormError] =
    useState("");

  const [viewCustomer, setViewCustomer] =
    useState<Customer | null>(null);

  const [deleteCustomer, setDeleteCustomer] =
    useState<Customer | null>(null);

  const [customerDeleteSubmitting, setCustomerDeleteSubmitting] =
    useState(false);

  const [customerDeleteError, setCustomerDeleteError] =
    useState("");

  /* =========================================================
     INVOICES STATE
     ========================================================= */

  const [invoices, setInvoices] =
    useState<Invoice[]>([]);

  const [invoiceSearch, setInvoiceSearch] =
    useState("");

  const [invoicePage, setInvoicePage] =
    useState(1);

  const [invoiceLoading, setInvoiceLoading] =
    useState(false);

  const [invoiceError, setInvoiceError] =
    useState("");

  const [invoiceFormOpen, setInvoiceFormOpen] =
    useState(false);

  const [editingInvoice, setEditingInvoice] =
    useState<Invoice | null>(null);

  const [invoiceFormSubmitting, setInvoiceFormSubmitting] =
    useState(false);

  const [invoiceFormError, setInvoiceFormError] =
    useState("");

  const [viewInvoice, setViewInvoice] =
    useState<Invoice | null>(null);

  const [deleteInvoice, setDeleteInvoice] =
    useState<Invoice | null>(null);

  const [invoiceDeleteSubmitting, setInvoiceDeleteSubmitting] =
    useState(false);

  const [invoiceDeleteError, setInvoiceDeleteError] =
    useState("");


    // =========================================================
    // INVOICE ITEMS
    // =========================================================

    interface SalesInvoiceItem {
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

    const [invoiceItems, setInvoiceItems] = useState<
      SalesInvoiceItem[]>([]);

    const [invoiceItemsLoading, setInvoiceItemsLoading] =
      useState(false);

    const [invoiceItemError, setInvoiceItemError] =
      useState("");

    const [selectedInvoiceItem, setSelectedInvoiceItem] =
      useState<SalesInvoiceItem | null>(null);

    const [invoiceItemFormOpen, setInvoiceItemFormOpen] =
      useState(false);

    const [invoiceItemSubmitting, setInvoiceItemSubmitting] =
      useState(false);

    /* =========================================================
       PAYMENTS
       ========================================================= */

    const [invoicePayments, setInvoicePayments] = useState<
      Payment[]
    >([]);

    const [invoicePaymentsLoading, setInvoicePaymentsLoading] =
      useState(false);

    const [invoicePaymentError, setInvoicePaymentError] =
      useState("");

    const [selectedPayment, setSelectedPayment] = useState<
      Payment | null
    >(null);

    const [paymentFormOpen, setPaymentFormOpen] = useState(false);

    const [paymentFormSubmitting, setPaymentFormSubmitting] =
      useState(false);

    const [paymentFormError, setPaymentFormError] = useState("");

    const [deletePayment, setDeletePayment] = useState<
      Payment | null
    >(null);

    const [paymentDeleteSubmitting, setPaymentDeleteSubmitting] =
      useState(false);

    const [paymentDeleteError, setPaymentDeleteError] = useState("");

  /* =========================================================
     FETCH PRODUCTS / SERVICES
     ========================================================= */

  const fetchItems = async () => {
    try {
      setProductLoading(true);
      setProductError("");

      const response = await fetch(
        `${API_BASE_URL}/products-services`,
        {
          headers: getAuthHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Failed to fetch products/services."
        );
      }

      setItems(data.products_services || []);
    } catch (error) {
      console.error(
        "Fetch products/services error:",
        error
      );

      setProductError(
        error instanceof Error
          ? error.message
          : "Failed to fetch products/services."
      );
    } finally {
      setProductLoading(false);
    }
  };

  /* =========================================================
     FETCH CUSTOMERS
     ========================================================= */

  const fetchCustomers = async () => {
    try {
      setCustomerLoading(true);
      setCustomerError("");

      const response = await fetch(
        `${API_BASE_URL}/customers`,
        {
          headers: getAuthHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Failed to fetch customers."
        );
      }

      setCustomers(data.customers || []);
    } catch (error) {
      console.error(
        "Fetch customers error:",
        error
      );

      setCustomerError(
        error instanceof Error
          ? error.message
          : "Failed to fetch customers."
      );
    } finally {
      setCustomerLoading(false);
    }
  };

  /* =========================================================
     FETCH INVOICES
     ========================================================= */

  const fetchInvoices = async () => {
    try {
      setInvoiceLoading(true);
      setInvoiceError("");

      const response = await fetch(
        `${API_BASE_URL}/invoices`,
        {
          headers: getAuthHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Failed to fetch invoices."
        );
      }

      setInvoices(data.invoices || []);
    } catch (error) {
      console.error(
        "Fetch invoices error:",
        error
      );

      setInvoiceError(
        error instanceof Error
          ? error.message
          : "Failed to fetch invoices."
      );
    } finally {
      setInvoiceLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
    fetchCustomers();
    fetchInvoices();
  }, []);


  /* =========================================================
   LOAD INVOICE ITEMS
   ========================================================= */

const fetchInvoiceItems = async (invoiceId: number) => {
  try {
    setInvoiceItemsLoading(true);
    setInvoiceItemError("");

    const response = await fetch(
      `${API_BASE_URL}/invoice-items/invoice/${invoiceId}`,
      {
        headers: getAuthHeaders(),
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || "Failed to fetch invoice items."
      );
    }

    setInvoiceItems(
      Array.isArray(data.invoice_items)
        ? data.invoice_items
        : []
    );
  } catch (error) {
    console.error(
      "Fetch invoice items error:",
      error
    );

    setInvoiceItemError(
      error instanceof Error
        ? error.message
        : "Failed to fetch invoice items."
    );
  } finally {
    setInvoiceItemsLoading(false);
  }
};

const fetchInvoicePayments = async (invoiceId: number) => {
  try {
    setInvoicePaymentsLoading(true);
    setInvoicePaymentError("");

    const response = await fetch(
      `${API_BASE_URL}/payments/invoice/${invoiceId}`,
      {
        headers: getAuthHeaders(),
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || "Failed to fetch invoice payments."
      );
    }

    setInvoicePayments(
      Array.isArray(data.payments) ? data.payments : []
    );
  } catch (error) {
    console.error("Fetch invoice payments error:", error);

    setInvoicePaymentError(
      error instanceof Error
        ? error.message
        : "Failed to fetch invoice payments."
    );
  } finally {
    setInvoicePaymentsLoading(false);
  }
};


const refreshInvoice = async (invoiceId: number) => {
  try {
    const response = await fetch(
      `${API_BASE_URL}/invoices/${invoiceId}`,
      {
        headers: getAuthHeaders(),
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || "Failed to refresh invoice."
      );
    }

    const updatedInvoice = data.invoice as Invoice;

    setViewInvoice(updatedInvoice);

    setInvoices((current) =>
      current.map((invoice) =>
        invoice.id === updatedInvoice.id
          ? updatedInvoice
          : invoice
      )
    );
  } catch (error) {
    console.error(
      "Refresh invoice error:",
      error
    );

    throw error;
  }
};

  /* =========================================================
     PRODUCT COUNTS
     ========================================================= */

  const productCount = useMemo(
    () =>
      items.filter(
        (item) =>
          item.item_type === "Product"
      ).length,
    [items]
  );

  const serviceCount = useMemo(
    () =>
      items.filter(
        (item) =>
          item.item_type === "Service"
      ).length,
    [items]
  );

  /* =========================================================
     PRODUCT FILTERING
     ========================================================= */

  const filteredItems = useMemo(() => {
    const normalizedSearch =
      productSearch.trim().toLowerCase();

    return items
      .filter(
        (item) =>
          item.item_type ===
          activeProductTab
      )
      .filter((item) => {
        if (!normalizedSearch) {
          return true;
        }

        return (
          item.item_code
            .toLowerCase()
            .includes(normalizedSearch) ||
          item.name
            .toLowerCase()
            .includes(normalizedSearch)
        );
      });
  }, [
    items,
    activeProductTab,
    productSearch,
  ]);

  /* =========================================================
     CUSTOMER FILTERING
     ========================================================= */

  const filteredCustomers = useMemo(() => {
    const normalizedSearch =
      customerSearch.trim().toLowerCase();

    if (!normalizedSearch) {
      return customers;
    }

    return customers.filter(
      (customer) =>
        customer.customer_code
          .toLowerCase()
          .includes(normalizedSearch) ||
        customer.name
          .toLowerCase()
          .includes(normalizedSearch)
    );
  }, [customers, customerSearch]);

  /* =========================================================
     PRODUCT PAGINATION
     ========================================================= */

  const productTotalPages = Math.max(
    1,
    Math.ceil(
      filteredItems.length /
        ITEMS_PER_PAGE
    )
  );

  const paginatedItems = useMemo(() => {
    const start =
      (productPage - 1) *
      ITEMS_PER_PAGE;

    return filteredItems.slice(
      start,
      start + ITEMS_PER_PAGE
    );
  }, [filteredItems, productPage]);

  useEffect(() => {
    setProductPage(1);
  }, [
    activeProductTab,
    productSearch,
  ]);

  useEffect(() => {
    if (
      productPage >
      productTotalPages
    ) {
      setProductPage(productTotalPages);
    }
  }, [
    productPage,
    productTotalPages,
  ]);

  const productStartItem =
    filteredItems.length === 0
      ? 0
      : (productPage - 1) *
          ITEMS_PER_PAGE +
        1;

  const productEndItem = Math.min(
    productPage * ITEMS_PER_PAGE,
    filteredItems.length
  );

  /* =========================================================
     CUSTOMER PAGINATION
     ========================================================= */

  const customerTotalPages = Math.max(
    1,
    Math.ceil(
      filteredCustomers.length /
        ITEMS_PER_PAGE
    )
  );

  const paginatedCustomers =
    useMemo(() => {
      const start =
        (customerPage - 1) *
        ITEMS_PER_PAGE;

      return filteredCustomers.slice(
        start,
        start + ITEMS_PER_PAGE
      );
    }, [
      filteredCustomers,
      customerPage,
    ]);

  useEffect(() => {
    setCustomerPage(1);
  }, [customerSearch]);

  useEffect(() => {
    if (
      customerPage >
      customerTotalPages
    ) {
      setCustomerPage(customerTotalPages);
    }
  }, [
    customerPage,
    customerTotalPages,
  ]);

  const customerStartItem =
    filteredCustomers.length === 0
      ? 0
      : (customerPage - 1) *
          ITEMS_PER_PAGE +
        1;

  const customerEndItem = Math.min(
    customerPage * ITEMS_PER_PAGE,
    filteredCustomers.length
  );

  /* =========================================================
     INVOICE FILTERING
     ========================================================= */

  const filteredInvoices = useMemo(() => {
    const normalizedSearch =
      invoiceSearch.trim().toLowerCase();

    if (!normalizedSearch) {
      return invoices;
    }

    return invoices.filter((invoice) => {
      const customer = customers.find(
        (item) => item.id === invoice.customer_id
      );

      const customerName =
        customer?.name.toLowerCase() || "";

      const customerCode =
        customer?.customer_code.toLowerCase() || "";

      return (
        invoice.invoice_number
          .toLowerCase()
          .includes(normalizedSearch) ||
        customerName.includes(normalizedSearch) ||
        customerCode.includes(normalizedSearch) ||
        invoice.status
          .toLowerCase()
          .includes(normalizedSearch)
      );
    });
  }, [
    invoices,
    customers,
    invoiceSearch,
  ]);

  /* =========================================================
     INVOICE PAGINATION
     ========================================================= */

  const invoiceTotalPages = Math.max(
    1,
    Math.ceil(
      filteredInvoices.length / ITEMS_PER_PAGE
    )
  );

  const paginatedInvoices = useMemo(() => {
    const start =
      (invoicePage - 1) * ITEMS_PER_PAGE;

    return filteredInvoices.slice(
      start,
      start + ITEMS_PER_PAGE
    );
  }, [filteredInvoices, invoicePage]);

  useEffect(() => {
    setInvoicePage(1);
  }, [invoiceSearch]);

  useEffect(() => {
    if (invoicePage > invoiceTotalPages) {
      setInvoicePage(invoiceTotalPages);
    }
  }, [invoicePage, invoiceTotalPages]);

  const invoiceStartItem =
    filteredInvoices.length === 0
      ? 0
      : (invoicePage - 1) * ITEMS_PER_PAGE + 1;

  const invoiceEndItem = Math.min(
    invoicePage * ITEMS_PER_PAGE,
    filteredInvoices.length
  );

  /* =========================================================
     CUSTOMER CREATE
     ========================================================= */

  const openCreateCustomerModal = () => {
    setEditingCustomer(null);
    setCustomerFormError("");
    setCustomerFormOpen(true);
  };

  /* =========================================================
     CUSTOMER EDIT
     ========================================================= */

  const openEditCustomerModal = (
    customer: Customer
  ) => {
    setEditingCustomer(customer);
    setCustomerFormError("");
    setCustomerFormOpen(true);
  };

  /* =========================================================
     CUSTOMER FORM CLOSE
     ========================================================= */

  const closeCustomerFormModal = () => {
    if (customerFormSubmitting) {
      return;
    }

    setCustomerFormOpen(false);
    setEditingCustomer(null);
    setCustomerFormError("");
  };

  /* =========================================================
     CUSTOMER CREATE / UPDATE
     ========================================================= */

  const handleCustomerFormSubmit =
    async (
      formData: CustomerFormData
    ) => {
      try {
        setCustomerFormSubmitting(true);
        setCustomerFormError("");

        const payload = {
          customer_code:
            formData.customer_code,
          name: formData.name,
          email:
            formData.email || null,
          phone:
            formData.phone || null,
          billing_address:
            formData.billing_address ||
            null,
          tax_number:
            formData.tax_number || null,
          status: formData.status,
        };

        const isEditing =
          Boolean(editingCustomer);

        const url = isEditing
          ? `${API_BASE_URL}/customers/${editingCustomer?.id}`
          : `${API_BASE_URL}/customers`;

        const response = await fetch(
          url,
          {
            method: isEditing
              ? "PUT"
              : "POST",
            headers: {
              "Content-Type":
                "application/json",
              ...getAuthHeaders(),
            },
            body: JSON.stringify(
              payload
            ),
          }
        );

        const data =
          await response.json();

        if (!response.ok || !data.success) {
          if (
            response.status === 409
          ) {
            throw new Error(
              "Customer code already exists."
            );
          }

          throw new Error(
            data.message ||
              "Failed to save customer."
          );
        }

        const savedCustomer =
          data.customer as Customer;

        if (isEditing) {
          setCustomers(
            (current) =>
              current.map(
                (customer) =>
                  customer.id ===
                  savedCustomer.id
                    ? savedCustomer
                    : customer
              )
          );
        } else {
          setCustomers(
            (current) => [
              savedCustomer,
              ...current,
            ]
          );
        }

        setCustomerFormOpen(false);
        setEditingCustomer(null);
        setCustomerFormError("");
        setCustomerPage(1);
      } catch (error) {
        console.error(
          "Save customer error:",
          error
        );

        setCustomerFormError(
          error instanceof Error
            ? error.message
            : "Failed to save customer."
        );
      } finally {
        setCustomerFormSubmitting(false);
      }
    };

  /* =========================================================
     CUSTOMER DELETE OPEN
     ========================================================= */

  const openDeleteCustomerModal = (
    customer: Customer
  ) => {
    setDeleteCustomer(customer);
    setCustomerDeleteError("");
  };

  /* =========================================================
     CUSTOMER DELETE CLOSE
     ========================================================= */

  const closeDeleteCustomerModal = () => {
    if (customerDeleteSubmitting) {
      return;
    }

    setDeleteCustomer(null);
    setCustomerDeleteError("");
  };

  /* =========================================================
     CUSTOMER DELETE
     ========================================================= */

  const handleCustomerDelete =
    async () => {
      if (!deleteCustomer) {
        return;
      }

      try {
        setCustomerDeleteSubmitting(
          true
        );
        setCustomerDeleteError("");

        const response = await fetch(
          `${API_BASE_URL}/customers/${deleteCustomer.id}`,
          {
            method: "DELETE",
            headers: getAuthHeaders(),
          }
        );

        const data =
          await response.json();

        if (!response.ok || !data.success) {
          if (
            response.status === 409
          ) {
            throw new Error(
              "Customer cannot be deleted because invoices are associated with this customer."
            );
          }

          throw new Error(
            data.message ||
              "Failed to delete customer."
          );
        }

        setCustomers(
          (current) =>
            current.filter(
              (customer) =>
                customer.id !==
                deleteCustomer.id
            )
        );

        setDeleteCustomer(null);
        setCustomerDeleteError("");
      } catch (error) {
        console.error(
          "Delete customer error:",
          error
        );

        setCustomerDeleteError(
          error instanceof Error
            ? error.message
            : "Failed to delete customer."
        );
      } finally {
        setCustomerDeleteSubmitting(
          false
        );
      }
    };

  /* =========================================================
     PRODUCT CREATE
     ========================================================= */

  const openCreateModal = () => {
    setEditingItem(null);
    setProductFormError("");
    setProductFormOpen(true);
  };

  /* =========================================================
     PRODUCT EDIT
     ========================================================= */

  const openEditModal = (
    item: ProductService
  ) => {
    setEditingItem(item);
    setProductFormError("");
    setProductFormOpen(true);
  };

  /* =========================================================
     PRODUCT FORM CLOSE
     ========================================================= */

  const closeFormModal = () => {
    if (productFormSubmitting) {
      return;
    }

    setProductFormOpen(false);
    setEditingItem(null);
    setProductFormError("");
  };

  /* =========================================================
     PRODUCT CREATE / UPDATE
     ========================================================= */

  const handleFormSubmit = async (
    formData: ProductServiceFormData
  ) => {
    try {
      setProductFormSubmitting(true);
      setProductFormError("");

      const payload = {
        item_code: formData.item_code,
        name: formData.name,
        description:
          formData.description || null,
        item_type: formData.item_type,
        unit: formData.unit,
        unit_price: Number(
          formData.unit_price
        ),
        tax_rate: Number(
          formData.tax_rate
        ),
        status: formData.status,
      };

      const isEditing =
        Boolean(editingItem);

      const url = isEditing
        ? `${API_BASE_URL}/products-services/${editingItem?.id}`
        : `${API_BASE_URL}/products-services`;

      const response = await fetch(
        url,
        {
          method: isEditing
            ? "PUT"
            : "POST",
          headers: {
            "Content-Type":
              "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify(payload),
        }
      );

      const data =
        await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Failed to save product/service."
        );
      }

      const savedItem =
        data.product_service as ProductService;

      if (isEditing) {
        setItems(
          (current) =>
            current.map((item) =>
              item.id ===
              savedItem.id
                ? savedItem
                : item
            )
        );
      } else {
        setItems(
          (current) => [
            savedItem,
            ...current,
          ]
        );
      }

      setProductFormOpen(false);
      setEditingItem(null);
      setProductFormError("");
      setProductPage(1);
    } catch (error) {
      console.error(
        "Save product/service error:",
        error
      );

      setProductFormError(
        error instanceof Error
          ? error.message
          : "Failed to save product/service."
      );
    } finally {
      setProductFormSubmitting(
        false
      );
    }
  };

  /* =========================================================
     PRODUCT DELETE OPEN
     ========================================================= */

  const openDeleteModal = (
    item: ProductService
  ) => {
    setDeleteItem(item);
    setDeleteError("");
  };

  /* =========================================================
     PRODUCT DELETE CLOSE
     ========================================================= */

  const closeDeleteModal = () => {
    if (deleteSubmitting) {
      return;
    }

    setDeleteItem(null);
    setDeleteError("");
  };

  /* =========================================================
     PRODUCT DELETE
     ========================================================= */

  const handleDelete = async () => {
    if (!deleteItem) {
      return;
    }

    try {
      setDeleteSubmitting(true);
      setDeleteError("");

      const response = await fetch(
        `${API_BASE_URL}/products-services/${deleteItem.id}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );

      const data =
        await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Failed to delete product/service."
        );
      }

      setItems(
        (current) =>
          current.filter(
            (item) =>
              item.id !==
              deleteItem.id
          )
      );

      setDeleteItem(null);
      setDeleteError("");
    } catch (error) {
      console.error(
        "Delete product/service error:",
        error
      );

      setDeleteError(
        error instanceof Error
          ? error.message
          : "Failed to delete product/service."
      );
    } finally {
      setDeleteSubmitting(false);
    }
  };

  /* =========================================================
     RETRY
     ========================================================= */

  const handleProductRetry = () => {
    fetchItems();
  };

  const handleCustomerRetry = () => {
    fetchCustomers();
  };

  /* =========================================================
     INVOICE CREATE
     ========================================================= */

  const openCreateInvoiceModal = () => {
    setEditingInvoice(null);
    setInvoiceFormError("");
    setInvoiceFormOpen(true);
  };

  /* =========================================================
     INVOICE EDIT
     ========================================================= */

  const openEditInvoiceModal = (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setInvoiceFormError("");
    setInvoiceFormOpen(true);
  };


  // =========================================================
  // INVOICE VIEW
  // =========================================================

  const openViewInvoiceModal = async (invoice: Invoice) => {
    setViewInvoice(invoice);
    await Promise.all([
      fetchInvoiceItems(invoice.id),
      fetchInvoicePayments(invoice.id),
    ]);
  };

  /* =========================================================
     INVOICE FORM CLOSE
     ========================================================= */

  const closeInvoiceFormModal = () => {
    if (invoiceFormSubmitting) {
      return;
    }

    setInvoiceFormOpen(false);
    setEditingInvoice(null);
    setInvoiceFormError("");
  };

  /* =========================================================
     INVOICE CREATE / UPDATE
     ========================================================= */

  const handleInvoiceFormSubmit = async (
    formData: {
      invoice_number: string;
      customer_id: number;
      invoice_date: string;
      due_date: string | null;
      status: InvoiceStatus;
      subtotal: number;
      discount_amount: number;
      tax_amount: number;
      total_amount: number;
      paid_amount: number;
      outstanding_amount: number;
      notes: string | null;
    }
  ) => {
    try {
      setInvoiceFormSubmitting(true);
      setInvoiceFormError("");

      const isEditing = Boolean(editingInvoice);

      const url = isEditing
        ? `${API_BASE_URL}/invoices/${editingInvoice?.id}`
        : `${API_BASE_URL}/invoices`;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        if (response.status === 409) {
          throw new Error(
            "Invoice number already exists."
          );
        }

        throw new Error(
          data.message ||
            "Failed to save invoice."
        );
      }

      const savedInvoice = data.invoice as Invoice;

      if (isEditing) {
        setInvoices((current) =>
          current.map((invoice) =>
            invoice.id === savedInvoice.id
              ? savedInvoice
              : invoice
          )
        );
      } else {
        setInvoices((current) => [
          savedInvoice,
          ...current,
        ]);
      }

      setInvoiceFormOpen(false);
      setEditingInvoice(null);
      setInvoiceFormError("");
      setInvoicePage(1);
    } catch (error) {
      console.error(
        "Save invoice error:",
        error
      );

      setInvoiceFormError(
        error instanceof Error
          ? error.message
          : "Failed to save invoice."
      );
    } finally {
      setInvoiceFormSubmitting(false);
    }
  };


  /* =========================================================
     INVOICE DELETE OPEN
     ========================================================= */

  const openDeleteInvoiceModal = (invoice: Invoice) => {
    setDeleteInvoice(invoice);
    setInvoiceDeleteError("");
  };

  /* =========================================================
     INVOICE DELETE CLOSE
     ========================================================= */

  const closeDeleteInvoiceModal = () => {
    if (invoiceDeleteSubmitting) {
      return;
    }

    setDeleteInvoice(null);
    setInvoiceDeleteError("");
  };

  /* =========================================================
     INVOICE DELETE
     ========================================================= */

  const handleInvoiceDelete = async () => {
    if (!deleteInvoice) {
      return;
    }

    try {
      setInvoiceDeleteSubmitting(true);
      setInvoiceDeleteError("");

      const response = await fetch(
        `${API_BASE_URL}/invoices/${deleteInvoice.id}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Failed to delete invoice."
        );
      }

      setInvoices((current) =>
        current.filter(
          (invoice) =>
            invoice.id !== deleteInvoice.id
        )
      );

      setDeleteInvoice(null);
      setInvoiceDeleteError("");
    } catch (error) {
      console.error(
        "Delete invoice error:",
        error
      );

      setInvoiceDeleteError(
        error instanceof Error
          ? error.message
          : "Failed to delete invoice."
      );
    } finally {
      setInvoiceDeleteSubmitting(false);
    }
  };


  /* =========================================================
   INVOICE ITEM MODAL OPEN
   ========================================================= */

    const openCreateInvoiceItemModal = () => {
      if (!viewInvoice) {
        return;
      }

      setSelectedInvoiceItem(null);
      setInvoiceItemError("");    
      setInvoiceItemFormOpen(true);
    };

/* =========================================================
   INVOICE ITEM MODAL CLOSE
   ========================================================= */

    const closeInvoiceItemForm = () => {
      if (invoiceItemSubmitting) {
        return;
      }

      setInvoiceItemFormOpen(false);
      setSelectedInvoiceItem(null);
      setInvoiceItemError("");
    };


    /* =========================================================
   CREATE INVOICE ITEM
   ========================================================= */

const handleCreateInvoiceItem = async (data: {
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
}) => {
  setInvoiceItemSubmitting(true);
  setInvoiceItemError("");

  try {
    const response = await fetch(
      `${API_BASE_URL}/invoice-items`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(data),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          "Failed to create invoice item."
      );
    }

    setInvoiceItemFormOpen(false);
    setSelectedInvoiceItem(null);

    if (viewInvoice) {
      await fetchInvoiceItems(viewInvoice.id);
      await refreshInvoice(viewInvoice.id);
    }

    setInvoiceItemError("");
  } catch (error) {
    console.error(
      "Create invoice item error:",
      error
    );

    setInvoiceItemError(
      error instanceof Error
        ? error.message
        : "Failed to create invoice item."
    );
  } finally {
    setInvoiceItemSubmitting(false);
  }
};

const openEditInvoiceItemModal = (item: SalesInvoiceItem) => {
  setSelectedInvoiceItem(item);
  setInvoiceItemError("");
  setInvoiceItemFormOpen(true);
};


const handleDeleteInvoiceItem = async (
  item: SalesInvoiceItem
) => {
  const confirmed = window.confirm(
    `Are you sure you want to delete "${item.item_name}" from this invoice?`
  );

  if (!confirmed) {
    return;
  }

  setInvoiceItemSubmitting(true);
  setInvoiceItemError("");

  try {
    const response = await fetch(
      `${API_BASE_URL}/invoice-items/${item.id}`,
      {
        method: "DELETE",
        headers: getAuthHeaders(),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          "Failed to delete invoice item."
      );
    }

    if (viewInvoice) {
      await fetchInvoiceItems(viewInvoice.id);
      await refreshInvoice(viewInvoice.id);
    }

    setInvoiceItemError("");
  } catch (error) {
    console.error(
      "Delete invoice item error:",
      error
    );

    setInvoiceItemError(
      error instanceof Error
        ? error.message
        : "Failed to delete invoice item."
    );
  } finally {
    setInvoiceItemSubmitting(false);
  }
};



const handleUpdateInvoiceItem = async (data: {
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
}) => {
  if (!selectedInvoiceItem) {
    return;
  }

  setInvoiceItemSubmitting(true);
  setInvoiceItemError("");

  try {
    const response = await fetch(
      `${API_BASE_URL}/invoice-items/${selectedInvoiceItem.id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(data),
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          "Failed to update invoice item."
      );
    }

    setInvoiceItemFormOpen(false);
    setSelectedInvoiceItem(null);

    if (viewInvoice) {
      await fetchInvoiceItems(viewInvoice.id);
      await refreshInvoice(viewInvoice.id);
    }

    setInvoiceItemError("");
  } catch (error) {
    console.error(
      "Update invoice item error:",
      error
    );

    setInvoiceItemError(
      error instanceof Error
        ? error.message
        : "Failed to update invoice item."
    );
  } finally {
    setInvoiceItemSubmitting(false);
  }
};



  /* =========================================================
     PAYMENT MODAL OPEN / CLOSE
     ========================================================= */

  const openCreatePaymentModal = () => {
    if (!viewInvoice) {
      return;
    }

    setSelectedPayment(null);
    setPaymentFormError("");
    setPaymentFormOpen(true);
  };

  const openEditPaymentModal = (payment: Payment) => {
    setSelectedPayment(payment);
    setPaymentFormError("");
    setPaymentFormOpen(true);
  };

  const closePaymentFormModal = () => {
    if (paymentFormSubmitting) {
      return;
    }

    setPaymentFormOpen(false);
    setSelectedPayment(null);
    setPaymentFormError("");
  };

  /* =========================================================
     PAYMENT CREATE / UPDATE
     ========================================================= */

  const handlePaymentFormSubmit = async (
    formData: PaymentFormData
  ) => {
    if (!viewInvoice) {
      return;
    }

    try {
      setPaymentFormSubmitting(true);
      setPaymentFormError("");

      const isEditing = Boolean(selectedPayment);
      const url = isEditing
        ? `${API_BASE_URL}/payments/${selectedPayment?.id}`
        : `${API_BASE_URL}/payments`;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to save payment."
        );
      }

      setPaymentFormOpen(false);
      setSelectedPayment(null);

      await Promise.all([
        fetchInvoicePayments(viewInvoice.id),
        refreshInvoice(viewInvoice.id),
      ]);

      setPaymentFormError("");
    } catch (error) {
      console.error("Save payment error:", error);

      setPaymentFormError(
        error instanceof Error
          ? error.message
          : "Failed to save payment."
      );
    } finally {
      setPaymentFormSubmitting(false);
    }
  };

  /* =========================================================
     PAYMENT DELETE
     ========================================================= */

  const closeDeletePaymentModal = () => {
    if (paymentDeleteSubmitting) {
      return;
    }

    setDeletePayment(null);
    setPaymentDeleteError("");
  };

  const handlePaymentDelete = async () => {
    if (!deletePayment || !viewInvoice) {
      return;
    }

    try {
      setPaymentDeleteSubmitting(true);
      setPaymentDeleteError("");

      const response = await fetch(
        `${API_BASE_URL}/payments/${deletePayment.id}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to delete payment."
        );
      }

      setDeletePayment(null);

      await Promise.all([
        fetchInvoicePayments(viewInvoice.id),
        refreshInvoice(viewInvoice.id),
      ]);

      setPaymentDeleteError("");
    } catch (error) {
      console.error("Delete payment error:", error);

      setPaymentDeleteError(
        error instanceof Error
          ? error.message
          : "Failed to delete payment."
      );
    } finally {
      setPaymentDeleteSubmitting(false);
    }
  };

  /* =========================================================
     INVOICE RETRY
     ========================================================= */

  const handleInvoiceRetry = () => {
    fetchInvoices();
  };

  /* =========================================================
     PAGE
     ========================================================= */

  const isCustomers =
    activeSection === "Customers";

  const isProducts =
    activeSection === "Products";

  const isInvoices =
    activeSection === "Invoices";

  return (
    <DashboardLayout>
      {/* Header */}
      <div
        className="
          mb-6
          flex flex-col gap-4
          sm:flex-row
          sm:items-center
          sm:justify-between
        "
      >
        <div>
          <h1 className="text-3xl font-bold">
            Sales & Billing
          </h1>

          <p className="mt-2 text-slate-400">
            Manage customers, products and
            services used in your invoices.
          </p>
        </div>

        <button
          type="button"
          onClick={
            isCustomers
              ? openCreateCustomerModal
              : isProducts
                ? openCreateModal
                : openCreateInvoiceModal
          }
          className="
            inline-flex
            items-center
            justify-center
            gap-2
            rounded-xl
            bg-blue-600
            px-5
            py-3
            text-sm
            font-semibold
            text-white
            transition
            hover:bg-blue-700
          "
        >
          <Plus size={18} />

          {isCustomers
            ? "Add Customer"
            : isProducts
              ? "Add Item"
              : "Add Invoice"}
        </button>
      </div>

      {/* Main Card */}
      <div
        className="
          overflow-hidden
          rounded-2xl
          border
          border-slate-800
          bg-slate-950
        "
      >
        {/* Main Sections */}
        <div
          className="
            border-b border-slate-800
            p-5
          "
        >
          <div
            className="
              inline-flex
              rounded-xl
              bg-slate-900
              p-1
            "
          >
            <button
              type="button"
              onClick={() =>
                setActiveSection(
                  "Customers"
                )
              }
              className={`
                rounded-lg
                px-5
                py-2.5
                text-sm
                font-medium
                transition
                ${
                  isCustomers
                    ? "bg-blue-600 text-white shadow"
                    : "text-slate-400 hover:text-white"
                }
              `}
            >
              Customers ({customers.length})
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveSection(
                  "Products"
                )
              }
              className={`
                rounded-lg
                px-5
                py-2.5
                text-sm
                font-medium
                transition
                ${
                  isProducts
                    ? "bg-blue-600 text-white shadow"
                    : "text-slate-400 hover:text-white"
                }
              `}
            >
              Products & Services (
              {items.length})
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveSection(
                  "Invoices"
                )
              }
              className={`
                rounded-lg
                px-5
                py-2.5
                text-sm
                font-medium
                transition
                ${
                  isInvoices
                    ? "bg-blue-600 text-white shadow"
                    : "text-slate-400 hover:text-white"
                }
              `}
            >
              Invoices ({invoices.length})
            </button>
          </div>
        </div>

        {isCustomers ? (
          <CustomersSection
            customers={paginatedCustomers}
            totalCustomers={
              filteredCustomers.length
            }
            customerSearch={customerSearch}
            setCustomerSearch={
              setCustomerSearch
            }
            loading={customerLoading}
            error={customerError}
            onRetry={handleCustomerRetry}
            onView={setViewCustomer}
            onEdit={
              openEditCustomerModal
            }
            onDelete={
              openDeleteCustomerModal
            }
            currentPage={customerPage}
            totalPages={
              customerTotalPages
            }
            setCurrentPage={
              setCustomerPage
            }
            startItem={
              customerStartItem
            }
            endItem={customerEndItem}
          />
        ) : isProducts ? (
          <ProductsServicesSection
            items={paginatedItems}
            filteredItemsCount={
              filteredItems.length
            }
            activeTab={
              activeProductTab
            }
            setActiveTab={
              setActiveProductTab
            }
            search={productSearch}
            setSearch={setProductSearch}
            productCount={productCount}
            serviceCount={serviceCount}
            loading={productLoading}
            error={productError}
            onRetry={handleProductRetry}
            onView={setViewItem}
            onEdit={openEditModal}
            onDelete={openDeleteModal}
            currentPage={productPage}
            totalPages={
              productTotalPages
            }
            setCurrentPage={
              setProductPage
            }
            startItem={
              productStartItem
            }
            endItem={productEndItem}
          />
        ) : (
          <InvoicesSection
            invoices={paginatedInvoices}
            totalInvoices={
              filteredInvoices.length
            }
            invoiceSearch={invoiceSearch}
            setInvoiceSearch={
              setInvoiceSearch
            }
            customers={customers}
            loading={invoiceLoading}
            error={invoiceError}
            onRetry={handleInvoiceRetry}
            onView={openViewInvoiceModal}
            onEdit={openEditInvoiceModal}
            onDelete={openDeleteInvoiceModal}
            currentPage={invoicePage}
            totalPages={invoiceTotalPages}
            setCurrentPage={setInvoicePage}
            startItem={invoiceStartItem}
            endItem={invoiceEndItem}
          />
        )}
      </div>

      {/* =====================================================
          CUSTOMER MODALS
          ===================================================== */}

      <CustomerFormModal
        open={customerFormOpen}
        customer={editingCustomer}
        submitting={
          customerFormSubmitting
        }
        error={customerFormError}
        onClose={
          closeCustomerFormModal
        }
        onSubmit={
          handleCustomerFormSubmit
        }
      />

      <CustomerViewModal
        open={Boolean(viewCustomer)}
        customer={viewCustomer}
        onClose={() =>
          setViewCustomer(null)
        }
      />

      <DeleteCustomerModal
        open={Boolean(deleteCustomer)}
        customer={deleteCustomer}
        deleting={
          customerDeleteSubmitting
        }
        error={customerDeleteError}
        onClose={
          closeDeleteCustomerModal
        }
        onConfirm={
          handleCustomerDelete
        }
      />

      {/* =====================================================
          PRODUCT / SERVICE MODALS
          ===================================================== */}

      <ProductServiceFormModal
        open={productFormOpen}
        item={editingItem}
        submitting={
          productFormSubmitting
        }
        error={productFormError}
        onClose={closeFormModal}
        onSubmit={handleFormSubmit}
      />

      <ProductServiceViewModal
        open={Boolean(viewItem)}
        item={viewItem}
        onClose={() =>
          setViewItem(null)
        }
      />

      <DeleteProductServiceModal
        open={Boolean(deleteItem)}
        item={deleteItem}
        deleting={deleteSubmitting}
        error={deleteError}
        onClose={closeDeleteModal}
        onConfirm={handleDelete}
      />

      {/* =====================================================
          INVOICE MODALS
          ===================================================== */}

      <InvoiceFormModal
        open={invoiceFormOpen}
        invoice={editingInvoice}
        nextInvoiceNumber={getNextInvoiceNumber(invoices)}
        customers={customers.map((customer) => ({
          id: customer.id,
          customer_code: customer.customer_code,
          name: customer.name,
          status: customer.status,
          email: customer.email,
          phone: customer.phone,
          billing_address: customer.billing_address,
          tax_number: customer.tax_number,
        }))}
        submitting={invoiceFormSubmitting}
        error={invoiceFormError}
        onClose={closeInvoiceFormModal}
        onSubmit={handleInvoiceFormSubmit}
      />

      <InvoiceViewModal
        open={viewInvoice !== null}
        invoice={viewInvoice}
        onAddItem={openCreateInvoiceItemModal}
        onEditItem={openEditInvoiceItemModal}
        onDeleteItem={handleDeleteInvoiceItem}
        customerName={customers.find(
          (customer) => customer.id === viewInvoice?.customer_id
        )?.name}
        customerCode={customers.find(
          (customer) => customer.id === viewInvoice?.customer_id
        )?.customer_code}
        customer={customers.find(
          (customer) => customer.id === viewInvoice?.customer_id
        )}
        invoiceItems={invoiceItems}
        invoiceItemsLoading={invoiceItemsLoading}
        invoiceItemError={invoiceItemError}
        invoicePayments={invoicePayments}
        invoicePaymentsLoading={invoicePaymentsLoading}
        invoicePaymentError={invoicePaymentError}
        onAddPayment={openCreatePaymentModal}
        onEditPayment={openEditPaymentModal}
        onDeletePayment={setDeletePayment}
        onClose={() => {
        setViewInvoice(null);
        setInvoiceItems([]);
        setInvoiceItemError("");
        setInvoicePayments([]);
        setInvoicePaymentError("");
      }}
      />

      <DeleteInvoiceModal
        open={Boolean(deleteInvoice)}
        invoice={deleteInvoice}
        deleting={invoiceDeleteSubmitting}
        error={invoiceDeleteError}
        onClose={closeDeleteInvoiceModal}
        onConfirm={handleInvoiceDelete}
      />


      <InvoiceItemFormModal
        open={invoiceItemFormOpen}
        invoiceId={viewInvoice?.id ?? 0}
        invoiceItem={selectedInvoiceItem}
        productsServices={items}
        submitting={invoiceItemSubmitting}
        error={invoiceItemError}
        onClose={closeInvoiceItemForm}
        onSubmit={
        selectedInvoiceItem
        ? handleUpdateInvoiceItem
        : handleCreateInvoiceItem
        }
      />

      <PaymentFormModal
        open={paymentFormOpen}
        invoice={viewInvoice}
        payment={selectedPayment}
        submitting={paymentFormSubmitting}
        error={paymentFormError}
        onClose={closePaymentFormModal}
        onSubmit={handlePaymentFormSubmit}
      />

      <DeletePaymentModal
        open={Boolean(deletePayment)}
        payment={deletePayment}
        deleting={paymentDeleteSubmitting}
        error={paymentDeleteError}
        onClose={closeDeletePaymentModal}
        onConfirm={handlePaymentDelete}
      />
    </DashboardLayout>
  );
}

/* =========================================================
   INVOICES SECTION
   ========================================================= */

interface InvoicesSectionProps {
  invoices: Invoice[];
  totalInvoices: number;
  invoiceSearch: string;
  setInvoiceSearch: (value: string) => void;
  customers: Customer[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onView: (invoice: Invoice) => void;
  onEdit: (invoice: Invoice) => void;
  onDelete: (invoice: Invoice) => void;
  currentPage: number;
  totalPages: number;
  setCurrentPage: (
    page: number | ((page: number) => number)
  ) => void;
  startItem: number;
  endItem: number;
}

function InvoicesSection({
  invoices,
  totalInvoices,
  invoiceSearch,
  setInvoiceSearch,
  customers,
  loading,
  error,
  onRetry,
  onView,
  onEdit,
  onDelete,
  currentPage,
  totalPages,
  setCurrentPage,
  startItem,
  endItem,
}: InvoicesSectionProps) {
  return (
    <>
      {/* Search */}
      <div className="border-b border-slate-800 p-5">
        <div className="flex justify-end">
          <div className="relative w-full lg:max-w-sm">
            <Search
              size={18}
              className="
                pointer-events-none
                absolute
                left-3
                top-1/2
                -translate-y-1/2
                text-slate-500
              "
            />

            <input
              value={invoiceSearch}
              onChange={(event) =>
                setInvoiceSearch(event.target.value)
              }
              placeholder="Search by invoice, customer or status..."
              className="
                w-full
                rounded-xl
                border
                border-slate-800
                bg-slate-900
                py-2.5
                pl-10
                pr-4
                text-sm
                text-white
                outline-none
                transition
                placeholder:text-slate-600
                focus:border-blue-500
                focus:ring-1
                focus:ring-blue-500
              "
            />
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-5">
          <div
            className="
              flex
              flex-col
              gap-3
              rounded-xl
              border
              border-red-500/20
              bg-red-500/10
              p-4
              sm:flex-row
              sm:items-center
              sm:justify-between
            "
          >
            <p className="text-sm text-red-400">
              {error}
            </p>

            <button
              type="button"
              onClick={onRetry}
              className="
                rounded-lg
                border
                border-red-500/30
                px-4
                py-2
                text-sm
                font-medium
                text-red-400
                transition
                hover:bg-red-500/10
              "
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-1100px">
          <thead>
            <tr className="border-b border-slate-800">
              <th className={thClass}>Invoice</th>
              <th className={thClass}>Customer</th>
              <th className={thClass}>Invoice Date</th>
              <th className={thClass}>Due Date</th>
              <th className={`${thClass} text-right`}>Total</th>
              <th className={`${thClass} text-right`}>Paid</th>
              <th className={`${thClass} text-right`}>Outstanding</th>
              <th className={thClass}>Status</th>
              <th className={`${thClass} text-right`}>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <InvoiceLoadingRows />
            ) : invoices.length === 0 ? (
              <InvoiceEmptyState search={invoiceSearch} />
            ) : (
              invoices.map((invoice) => {
                const customer = customers.find(
                  (item) => item.id === invoice.customer_id
                );

                return (
                  <InvoiceRow
                    key={invoice.id}
                    invoice={invoice}
                    customerName={customer?.name}
                    customerCode={customer?.customer_code}
                    onView={() => onView(invoice)}
                    onEdit={() => onEdit(invoice)}
                    onDelete={() => onDelete(invoice)}
                  />
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && totalInvoices > 0 && (
        <PaginationFooter
          startItem={startItem}
          endItem={endItem}
          totalItems={totalInvoices}
          currentPage={currentPage}
          totalPages={totalPages}
          setCurrentPage={setCurrentPage}
          label="invoices"
        />
      )}
    </>
  );
}

/* =========================================================
   INVOICE ROW
   ========================================================= */

interface InvoiceRowProps {
  invoice: Invoice;
  customerName?: string;
  customerCode?: string;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function InvoiceRow({
  invoice,
  customerName,
  customerCode,
  onView,
  onEdit,
  onDelete,
}: InvoiceRowProps) {
  return (
    <tr
      className="
        border-b
        border-slate-800/80
        transition
        hover:bg-slate-900/70
      "
    >
      <td className={tdClass}>
        <span className="font-medium text-slate-200">
          {invoice.invoice_number}
        </span>
      </td>

      <td className={tdClass}>
        <div>
          <p className="font-medium text-slate-200">
            {customerName || "Unknown customer"}
          </p>
          {customerCode && (
            <p className="mt-1 text-xs text-slate-600">
              {customerCode}
            </p>
          )}
        </div>
      </td>

      <td className={tdClass}>
        <span className="text-slate-400">
          {formatInvoiceDate(invoice.invoice_date)}
        </span>
      </td>

      <td className={tdClass}>
        <span className="text-slate-400">
          {formatInvoiceDate(invoice.due_date)}
        </span>
      </td>

      <td className={`${tdClass} text-right`}>
        <span className="font-medium text-slate-200">
          {formatCurrency(invoice.total_amount)}
        </span>
      </td>

      <td className={`${tdClass} text-right`}>
        <span className="text-slate-400">
          {formatCurrency(invoice.paid_amount)}
        </span>
      </td>

      <td className={`${tdClass} text-right`}>
        <span className="font-medium text-slate-200">
          {formatCurrency(invoice.outstanding_amount)}
        </span>
      </td>

      <td className={tdClass}>
        <InvoiceStatusBadge status={invoice.status} />
      </td>

      <td className={`${tdClass} text-right`}>
        <div className="flex justify-end gap-1">
          <IconButton label="View invoice" onClick={onView}>
            <Eye size={17} />
          </IconButton>

          <IconButton label="Edit invoice" onClick={onEdit}>
            <Edit3 size={17} />
          </IconButton>

          <IconButton label="Delete invoice" onClick={onDelete} danger>
            <Trash2 size={17} />
          </IconButton>
        </div>
      </td>
    </tr>
  );
}

/* =========================================================
   INVOICE STATUS
   ========================================================= */

function InvoiceStatusBadge({
  status,
}: {
  status: InvoiceStatus;
}) {
  const className =
    status === "Paid"
      ? "bg-emerald-500/10 text-emerald-400"
      : status === "Partially Paid"
        ? "bg-amber-500/10 text-amber-400"
        : status === "Overdue"
          ? "bg-red-500/10 text-red-400"
          : status === "Cancelled"
            ? "bg-slate-800 text-slate-500"
            : status === "Sent"
              ? "bg-blue-500/10 text-blue-400"
              : "bg-slate-800 text-slate-400";

  return (
    <span
      className={`
        inline-flex
        items-center
        rounded-full
        px-2.5
        py-1
        text-xs
        font-medium
        ${className}
      `}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

/* =========================================================
   INVOICE LOADING
   ========================================================= */

function InvoiceLoadingRows() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, index) => (
        <tr
          key={index}
          className="border-b border-slate-800/80"
        >
          {Array.from({ length: 9 }).map((_, cellIndex) => (
            <td key={cellIndex} className="px-5 py-4">
              <div className="h-4 animate-pulse rounded bg-slate-800" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/* =========================================================
   INVOICE EMPTY
   ========================================================= */

function InvoiceEmptyState({
  search,
}: {
  search: string;
}) {
  return (
    <tr>
      <td colSpan={9} className="px-5 py-16">
        <div className="flex flex-col items-center">
          <div
            className="
              flex
              h-14
              w-14
              items-center
              justify-center
              rounded-2xl
              bg-slate-900
              text-slate-600
            "
          >
            {search ? <Search size={24} /> : <FileText size={24} />}
          </div>

          <h3 className="mt-4 font-medium text-slate-300">
            {search ? "No matching invoices found" : "No invoices found"}
          </h3>

          <p className="mt-1 text-sm text-slate-600">
            {search
              ? "Try a different invoice number, customer or status."
              : "Create your first invoice to get started."}
          </p>
        </div>
      </td>
    </tr>
  );
}

/* =========================================================
   INVOICE DATE
   ========================================================= */

function formatInvoiceDate(value: string | null) {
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
}

/* =========================================================
   CUSTOMERS SECTION
   ========================================================= */

interface CustomersSectionProps {
  customers: Customer[];
  totalCustomers: number;
  customerSearch: string;
  setCustomerSearch: (
    value: string
  ) => void;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onView: (
    customer: Customer
  ) => void;
  onEdit: (
    customer: Customer
  ) => void;
  onDelete: (
    customer: Customer
  ) => void;
  currentPage: number;
  totalPages: number;
  setCurrentPage: (
    page:
      | number
      | ((
          page: number
        ) => number)
  ) => void;
  startItem: number;
  endItem: number;
}

function CustomersSection({
  customers,
  totalCustomers,
  customerSearch,
  setCustomerSearch,
  loading,
  error,
  onRetry,
  onView,
  onEdit,
  onDelete,
  currentPage,
  totalPages,
  setCurrentPage,
  startItem,
  endItem,
}: CustomersSectionProps) {
  return (
    <>
      {/* Search */}
      <div className="border-b border-slate-800 p-5">
        <div className="flex justify-end">
          <div className="relative w-full lg:max-w-sm">
            <Search
              size={18}
              className="
                pointer-events-none
                absolute
                left-3
                top-1/2
                -translate-y-1/2
                text-slate-500
              "
            />

            <input
              value={customerSearch}
              onChange={(event) =>
                setCustomerSearch(
                  event.target.value
                )
              }
              placeholder="Search by code or name..."
              className="
                w-full
                rounded-xl
                border
                border-slate-800
                bg-slate-900
                py-2.5
                pl-10
                pr-4
                text-sm
                text-white
                outline-none
                transition
                placeholder:text-slate-600
                focus:border-blue-500
                focus:ring-1
                focus:ring-blue-500
              "
            />
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-5">
          <div
            className="
              flex
              flex-col
              gap-3
              rounded-xl
              border
              border-red-500/20
              bg-red-500/10
              p-4
              sm:flex-row
              sm:items-center
              sm:justify-between
            "
          >
            <p className="text-sm text-red-400">
              {error}
            </p>

            <button
              type="button"
              onClick={onRetry}
              className="
                rounded-lg
                border
                border-red-500/30
                px-4
                py-2
                text-sm
                font-medium
                text-red-400
                transition
                hover:bg-red-500/10
              "
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-212.5">
          <thead>
            <tr className="border-b border-slate-800">
              <th className={thClass}>
                Code
              </th>

              <th className={thClass}>
                Name
              </th>

              <th className={thClass}>
                Email
              </th>

              <th className={thClass}>
                Phone
              </th>

              <th className={thClass}>
                Status
              </th>

              <th
                className={`${thClass} text-right`}
              >
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <CustomerLoadingRows />
            ) : customers.length === 0 ? (
              <CustomerEmptyState
                search={customerSearch}
              />
            ) : (
              customers.map(
                (customer) => (
                  <CustomerRow
                    key={customer.id}
                    customer={customer}
                    onView={() =>
                      onView(customer)
                    }
                    onEdit={() =>
                      onEdit(customer)
                    }
                    onDelete={() =>
                      onDelete(customer)
                    }
                  />
                )
              )
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      {!loading &&
        totalCustomers > 0 && (
          <PaginationFooter
            startItem={startItem}
            endItem={endItem}
            totalItems={totalCustomers}
            currentPage={currentPage}
            totalPages={totalPages}
            setCurrentPage={
              setCurrentPage
            }
            label="customers"
          />
        )}
    </>
  );
}

/* =========================================================
   PRODUCTS / SERVICES SECTION
   ========================================================= */

interface ProductsServicesSectionProps {
  items: ProductService[];
  filteredItemsCount: number;
  activeTab: ProductTab;
  setActiveTab: (
    tab: ProductTab
  ) => void;
  search: string;
  setSearch: (
    value: string
  ) => void;
  productCount: number;
  serviceCount: number;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onView: (
    item: ProductService
  ) => void;
  onEdit: (
    item: ProductService
  ) => void;
  onDelete: (
    item: ProductService
  ) => void;
  currentPage: number;
  totalPages: number;
  setCurrentPage: (
    page:
      | number
      | ((
          page: number
        ) => number)
  ) => void;
  startItem: number;
  endItem: number;
}

function ProductsServicesSection({
  items,
  filteredItemsCount,
  activeTab,
  setActiveTab,
  search,
  setSearch,
  productCount,
  serviceCount,
  loading,
  error,
  onRetry,
  onView,
  onEdit,
  onDelete,
  currentPage,
  totalPages,
  setCurrentPage,
  startItem,
  endItem,
}: ProductsServicesSectionProps) {
  return (
    <>
      {/* Tabs + Search */}
      <div
        className="
          border-b border-slate-800
          p-5
        "
      >
        <div
          className="
            flex
            flex-col
            gap-4
            lg:flex-row
            lg:items-center
            lg:justify-between
          "
        >
          <div
            className="
              inline-flex
              w-fit
              rounded-xl
              bg-slate-900
              p-1
            "
          >
            <button
              type="button"
              onClick={() =>
                setActiveTab(
                  "Product"
                )
              }
              className={`
                rounded-lg
                px-4
                py-2.5
                text-sm
                font-medium
                transition
                ${
                  activeTab === "Product"
                    ? "bg-blue-600 text-white shadow"
                    : "text-slate-400 hover:text-white"
                }
              `}
            >
              Products ({productCount})
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveTab(
                  "Service"
                )
              }
              className={`
                rounded-lg
                px-4
                py-2.5
                text-sm
                font-medium
                transition
                ${
                  activeTab === "Service"
                    ? "bg-blue-600 text-white shadow"
                    : "text-slate-400 hover:text-white"
                }
              `}
            >
              Services ({serviceCount})
            </button>
          </div>

          <div className="relative w-full lg:max-w-sm">
            <Search
              size={18}
              className="
                pointer-events-none
                absolute
                left-3
                top-1/2
                -translate-y-1/2
                text-slate-500
              "
            />

            <input
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
              placeholder="Search by code or name..."
              className="
                w-full
                rounded-xl
                border
                border-slate-800
                bg-slate-900
                py-2.5
                pl-10
                pr-4
                text-sm
                text-white
                outline-none
                transition
                placeholder:text-slate-600
                focus:border-blue-500
                focus:ring-1
                focus:ring-blue-500
              "
            />
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-5">
          <div
            className="
              flex
              flex-col
              gap-3
              rounded-xl
              border
              border-red-500/20
              bg-red-500/10
              p-4
              sm:flex-row
              sm:items-center
              sm:justify-between
            "
          >
            <p className="text-sm text-red-400">
              {error}
            </p>

            <button
              type="button"
              onClick={onRetry}
              className="
                rounded-lg
                border
                border-red-500/30
                px-4
                py-2
                text-sm
                font-medium
                text-red-400
                transition
                hover:bg-red-500/10
              "
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-212.5">
          <thead>
            <tr className="border-b border-slate-800">
              <th className={thClass}>
                Code
              </th>

              <th className={thClass}>
                Name
              </th>

              <th className={thClass}>
                Unit
              </th>

              <th
                className={`${thClass} text-right`}
              >
                Price
              </th>

              <th
                className={`${thClass} text-right`}
              >
                Tax
              </th>

              <th className={thClass}>
                Status
              </th>

              <th
                className={`${thClass} text-right`}
              >
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <LoadingRows />
            ) : items.length === 0 ? (
              <EmptyState
                search={search}
                activeTab={activeTab}
              />
            ) : (
              items.map((item) => (
                <ProductServiceRow
                  key={item.id}
                  item={item}
                  onView={() =>
                    onView(item)
                  }
                  onEdit={() =>
                    onEdit(item)
                  }
                  onDelete={() =>
                    onDelete(item)
                  }
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      {!loading &&
        filteredItemsCount > 0 && (
          <PaginationFooter
            startItem={startItem}
            endItem={endItem}
            totalItems={
              filteredItemsCount
            }
            currentPage={currentPage}
            totalPages={totalPages}
            setCurrentPage={
              setCurrentPage
            }
            label="items"
          />
        )}
    </>
  );
}

/* =========================================================
   CUSTOMER ROW
   ========================================================= */

interface CustomerRowProps {
  customer: Customer;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function CustomerRow({
  customer,
  onView,
  onEdit,
  onDelete,
}: CustomerRowProps) {
  return (
    <tr
      className="
        border-b
        border-slate-800/80
        transition
        hover:bg-slate-900/70
      "
    >
      <td className={tdClass}>
        <span className="font-medium text-slate-200">
          {customer.customer_code}
        </span>
      </td>

      <td className={tdClass}>
        <span className="font-medium text-slate-200">
          {customer.name}
        </span>
      </td>

      <td className={tdClass}>
        <span className="text-slate-400">
          {customer.email || "—"}
        </span>
      </td>

      <td className={tdClass}>
        <span className="text-slate-400">
          {customer.phone || "—"}
        </span>
      </td>

      <td className={tdClass}>
        <CustomerStatusBadge
          status={customer.status}
        />
      </td>

      <td
        className={`${tdClass} text-right`}
      >
        <div className="flex justify-end gap-1">
          <IconButton
            label="View customer"
            onClick={onView}
          >
            <Eye size={17} />
          </IconButton>

          <IconButton
            label="Edit customer"
            onClick={onEdit}
          >
            <Edit3 size={17} />
          </IconButton>

          <IconButton
            label="Delete customer"
            onClick={onDelete}
            danger
          >
            <Trash2 size={17} />
          </IconButton>
        </div>
      </td>
    </tr>
  );
}

/* =========================================================
   CUSTOMER STATUS
   ========================================================= */

function CustomerStatusBadge({
  status,
}: {
  status: Customer["status"];
}) {
  const active =
    status === "Active";

  return (
    <span
      className={`
        inline-flex
        items-center
        rounded-full
        px-2.5
        py-1
        text-xs
        font-medium
        ${
          active
            ? "bg-emerald-500/10 text-emerald-400"
            : "bg-slate-800 text-slate-500"
        }
      `}
    >
      <span
        className={`
          mr-1.5
          h-1.5
          w-1.5
          rounded-full
          ${
            active
              ? "bg-emerald-400"
              : "bg-slate-500"
          }
        `}
      />

      {status}
    </span>
  );
}

/* =========================================================
   PRODUCT / SERVICE ROW
   ========================================================= */

interface ProductServiceRowProps {
  item: ProductService;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function ProductServiceRow({
  item,
  onView,
  onEdit,
  onDelete,
}: ProductServiceRowProps) {
  return (
    <tr
      className="
        border-b
        border-slate-800/80
        transition
        hover:bg-slate-900/70
      "
    >
      <td className={tdClass}>
        <span className="font-medium text-slate-200">
          {item.item_code}
        </span>
      </td>

      <td className={tdClass}>
        <div className="max-w-xs">
          <p className="truncate font-medium text-slate-200">
            {item.name}
          </p>

          {item.description && (
            <p className="mt-1 truncate text-xs text-slate-600">
              {item.description}
            </p>
          )}
        </div>
      </td>

      <td className={tdClass}>
        <span className="text-slate-400">
          {item.unit}
        </span>
      </td>

      <td
        className={`${tdClass} text-right`}
      >
        <span className="font-medium text-slate-200">
          {formatCurrency(
            item.unit_price
          )}
        </span>
      </td>

      <td
        className={`${tdClass} text-right`}
      >
        <span className="text-slate-400">
          {item.tax_rate}%
        </span>
      </td>

      <td className={tdClass}>
        <StatusBadge
          status={item.status}
        />
      </td>

      <td
        className={`${tdClass} text-right`}
      >
        <div className="flex justify-end gap-1">
          <IconButton
            label="View item"
            onClick={onView}
          >
            <Eye size={17} />
          </IconButton>

          <IconButton
            label="Edit item"
            onClick={onEdit}
          >
            <Edit3 size={17} />
          </IconButton>

          <IconButton
            label="Delete item"
            onClick={onDelete}
            danger
          >
            <Trash2 size={17} />
          </IconButton>
        </div>
      </td>
    </tr>
  );
}

/* =========================================================
   PRODUCT STATUS
   ========================================================= */

function StatusBadge({
  status,
}: {
  status: ProductService["status"];
}) {
  const active =
    status === "Active";

  return (
    <span
      className={`
        inline-flex
        items-center
        rounded-full
        px-2.5
        py-1
        text-xs
        font-medium
        ${
          active
            ? "bg-emerald-500/10 text-emerald-400"
            : "bg-slate-800 text-slate-500"
        }
      `}
    >
      <span
        className={`
          mr-1.5
          h-1.5
          w-1.5
          rounded-full
          ${
            active
              ? "bg-emerald-400"
              : "bg-slate-500"
          }
        `}
      />

      {status}
    </span>
  );
}

/* =========================================================
   ICON BUTTON
   ========================================================= */

interface IconButtonProps {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}

function IconButton({
  label,
  onClick,
  danger = false,
  children,
}: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`
        flex
        h-9
        w-9
        items-center
        justify-center
        rounded-lg
        transition
        ${
          danger
            ? "text-slate-500 hover:bg-red-500/10 hover:text-red-400"
            : "text-slate-500 hover:bg-slate-800 hover:text-white"
        }
      `}
    >
      {children}
    </button>
  );
}

/* =========================================================
   CUSTOMER LOADING
   ========================================================= */

function CustomerLoadingRows() {
  return (
    <>
      {Array.from({ length: 6 }).map(
        (_, index) => (
          <tr
            key={index}
            className="border-b border-slate-800/80"
          >
            {Array.from({
              length: 6,
            }).map(
              (_, cellIndex) => (
                <td
                  key={cellIndex}
                  className="px-5 py-4"
                >
                  <div
                    className="
                      h-4
                      animate-pulse
                      rounded
                      bg-slate-800
                    "
                  />
                </td>
              )
            )}
          </tr>
        )
      )}
    </>
  );
}

/* =========================================================
   CUSTOMER EMPTY
   ========================================================= */

function CustomerEmptyState({
  search,
}: {
  search: string;
}) {
  return (
    <tr>
      <td
        colSpan={6}
        className="px-5 py-16"
      >
        <div className="flex flex-col items-center">
          <div
            className="
              flex
              h-14
              w-14
              items-center
              justify-center
              rounded-2xl
              bg-slate-900
              text-slate-600
            "
          >
            {search ? (
              <Search size={24} />
            ) : (
              <Users size={24} />
            )}
          </div>

          <h3 className="mt-4 font-medium text-slate-300">
            {search
              ? "No matching customers found"
              : "No customers found"}
          </h3>

          <p className="mt-1 text-sm text-slate-600">
            {search
              ? "Try a different code or name."
              : "Create your first customer to get started."}
          </p>
        </div>
      </td>
    </tr>
  );
}

/* =========================================================
   PRODUCT LOADING
   ========================================================= */

function LoadingRows() {
  return (
    <>
      {Array.from({ length: 6 }).map(
        (_, index) => (
          <tr
            key={index}
            className="border-b border-slate-800/80"
          >
            {Array.from({
              length: 7,
            }).map(
              (_, cellIndex) => (
                <td
                  key={cellIndex}
                  className="px-5 py-4"
                >
                  <div
                    className="
                      h-4
                      animate-pulse
                      rounded
                      bg-slate-800
                    "
                  />
                </td>
              )
            )}
          </tr>
        )
      )}
    </>
  );
}

/* =========================================================
   PRODUCT EMPTY
   ========================================================= */

function EmptyState({
  search,
  activeTab,
}: {
  search: string;
  activeTab: ProductTab;
}) {
  return (
    <tr>
      <td
        colSpan={7}
        className="px-5 py-16"
      >
        <div className="flex flex-col items-center">
          <div
            className="
              flex
              h-14
              w-14
              items-center
              justify-center
              rounded-2xl
              bg-slate-900
              text-slate-600
            "
          >
            {search ? (
              <Search size={24} />
            ) : (
              <Package size={24} />
            )}
          </div>

          <h3 className="mt-4 font-medium text-slate-300">
            {search
              ? "No matching items found"
              : `No ${activeTab.toLowerCase()}s found`}
          </h3>

          <p className="mt-1 text-sm text-slate-600">
            {search
              ? "Try a different code or name."
              : `Create your first ${activeTab.toLowerCase()} to get started.`}
          </p>
        </div>
      </td>
    </tr>
  );
}

/* =========================================================
   PAGINATION FOOTER
   ========================================================= */

interface PaginationFooterProps {
  startItem: number;
  endItem: number;
  totalItems: number;
  currentPage: number;
  totalPages: number;
  setCurrentPage: (
    page:
      | number
      | ((
          page: number
        ) => number)
  ) => void;
  label: string;
}

function PaginationFooter({
  startItem,
  endItem,
  totalItems,
  currentPage,
  totalPages,
  setCurrentPage,
  label,
}: PaginationFooterProps) {
  return (
    <div
      className="
        flex
        flex-col
        gap-4
        border-t
        border-slate-800
        px-5
        py-4
        sm:flex-row
        sm:items-center
        sm:justify-between
      "
    >
      <p className="text-sm text-slate-500">
        Showing{" "}
        <span className="text-slate-300">
          {startItem}
        </span>
        –
        <span className="text-slate-300">
          {endItem}
        </span>{" "}
        of{" "}
        <span className="text-slate-300">
          {totalItems}
        </span>{" "}
        {label}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() =>
            setCurrentPage(
              (page) =>
                Math.max(
                  1,
                  page - 1
                )
            )
          }
          disabled={currentPage === 1}
          className="
            flex
            h-9
            w-9
            items-center
            justify-center
            rounded-lg
            border
            border-slate-800
            text-slate-400
            transition
            hover:bg-slate-800
            hover:text-white
            disabled:cursor-not-allowed
            disabled:opacity-40
          "
          aria-label="Previous page"
        >
          <ChevronLeft size={17} />
        </button>

        {getPageNumbers(
          currentPage,
          totalPages
        ).map((page, index) =>
          page === "..." ? (
            <span
              key={`ellipsis-${index}`}
              className="
                px-1
                text-sm
                text-slate-600
              "
            >
              ...
            </span>
          ) : (
            <button
              key={page}
              type="button"
              onClick={() =>
                setCurrentPage(page)
              }
              className={`
                h-9
                min-w-9
                rounded-lg
                px-2
                text-sm
                font-medium
                transition
                ${
                  currentPage === page
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }
              `}
            >
              {page}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() =>
            setCurrentPage(
              (page) =>
                Math.min(
                  totalPages,
                  page + 1
                )
            )
          }
          disabled={
            currentPage === totalPages
          }
          className="
            flex
            h-9
            w-9
            items-center
            justify-center
            rounded-lg
            border
            border-slate-800
            text-slate-400
            transition
            hover:bg-slate-800
            hover:text-white
            disabled:cursor-not-allowed
            disabled:opacity-40
          "
          aria-label="Next page"
        >
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

/* =========================================================
   PAGINATION NUMBERS
   ========================================================= */

function getPageNumbers(
  currentPage: number,
  totalPages: number
): Array<number | "..."> {
  if (totalPages <= 7) {
    return Array.from(
      { length: totalPages },
      (_, index) => index + 1
    );
  }

  if (currentPage <= 4) {
    return [
      1,
      2,
      3,
      4,
      5,
      "...",
      totalPages,
    ];
  }

  if (
    currentPage >=
    totalPages - 3
  ) {
    return [
      1,
      "...",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }

  return [
    1,
    "...",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "...",
    totalPages,
  ];
}

/* =========================================================
   HELPERS
   ========================================================= */

function formatCurrency(
  value: number
) {
  return new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }
  ).format(Number(value));
}

const thClass = `
  px-5
  py-4
  text-left
  text-xs
  font-medium
  uppercase
  tracking-wider
  text-slate-500
`;

const tdClass = `
  px-5
  py-4
  text-sm
`;
