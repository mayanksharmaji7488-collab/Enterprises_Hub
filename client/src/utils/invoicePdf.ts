export interface InvoicePdfCustomer {
  name: string;
  customer_code?: string;
  email?: string | null;
  phone?: string | null;
  billing_address?: string | null;
  tax_number?: string | null;
}

export interface InvoicePdfItem {
  item_name: string;
  description?: string | null;
  quantity: number;
  unit_price: number;
  discount_amount?: number;
  tax_amount?: number;
  line_total: number;
}

export interface InvoicePdfData {
  invoice_number: string;
  invoice_date: string;
  due_date?: string | null;
  status: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  notes?: string | null;
}

export interface InvoicePdfPayment {
  payment_date: string;
  payment_method: string;
  reference_number?: string | null;
  notes?: string | null;
  amount: number;
}

const PAGE_WIDTH = 595;
const MAX_PAGE_HEIGHT = 842;
const MIN_PAGE_HEIGHT = 560;
const LEFT = 36;
const RIGHT = 559;
const TABLE_WIDTH = RIGHT - LEFT;

const escapePdf = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

const toPdfText = (value: string) =>
  escapePdf(
    value
      .normalize("NFKD")
      .replace(/[^\x20-\x7E]/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );

const currency = (value: number) =>
  `INR ${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const date = (value: string | null | undefined) => {
  if (!value) return "-";

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const wrapText = (value: string, maxCharacters: number) => {
  const words = value
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  const lines: string[] = [];
  let current = "";

  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;

    if (candidate.length > maxCharacters && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  });

  if (current) lines.push(current);

  return lines.length ? lines : [""];
};

const truncateText = (value: string | null | undefined, maxCharacters: number) => {
  const normalized = (value || "-").replace(/\s+/g, " ").trim() || "-";

  return normalized.length > maxCharacters
    ? `${normalized.slice(0, Math.max(1, maxCharacters - 3))}...`
    : normalized;
};

const buildPdf = (content: string, pageHeight: number) => {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${pageHeight}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];

  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xref = pdf.length;

  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;

  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
};

export const downloadInvoicePdf = ({
  invoice,
  customer,
  items = [],
  payments = [],
}: {
  invoice: InvoicePdfData;
  customer?: InvoicePdfCustomer;
  items?: InvoicePdfItem[];
  payments?: InvoicePdfPayment[];
}) => {
  const itemRows = items.length ? items : [null];
  // The latest payment records are most useful on a compact, single-page
  // invoice. Their amounts are always reconciled against the summary below.
  const paymentRows = [...payments]
    .sort(
      (first, second) =>
        new Date(second.payment_date).getTime() -
        new Date(first.payment_date).getTime(),
    )
    .slice(0, 5);
  const hasPaymentTable = paymentRows.length > 0;

  const noteLines = invoice.notes
    ? wrapText(invoice.notes, 105)
    : [];

  // Layout dimensions
  const tableTop = 225;
  const itemHeaderHeight = 25;
  const paymentHeaderHeight = 22;
  const paymentRowHeight = 19;
  const summaryHeaderHeight = 24;
  const summaryRowHeight = 23;

  const summaryRows = [
    ["Subtotal", currency(invoice.subtotal)],
    ["Discount", currency(invoice.discount_amount)],
    ["Tax / GST", currency(invoice.tax_amount)],
    ["GRAND TOTAL", currency(invoice.total_amount)],
    ["Amount paid", currency(invoice.paid_amount)],
    ["Outstanding", currency(invoice.outstanding_amount)],
  ];

  const notesBlockHeight = noteLines.length
    ? 13 + noteLines.length * 11
    : 0;

  const summaryGapBase = 18;
  const paymentGapBase = 16;
  const notesGapBase = 14;
  const footerGapBase = 16;
  const footerHeight = 29;
  const bottomPaddingBase = 26;

  const fixedHeight =
    tableTop +
    itemHeaderHeight +
    (hasPaymentTable
      ? paymentGapBase +
        paymentHeaderHeight +
        paymentRows.length * paymentRowHeight
      : 0) +
    summaryGapBase +
    summaryHeaderHeight +
    summaryRows.length * summaryRowHeight +
    notesGapBase +
    notesBlockHeight +
    footerGapBase +
    footerHeight +
    bottomPaddingBase;

  const availableItemHeight = Math.max(
    7,
    MAX_PAGE_HEIGHT - fixedHeight,
  );

  const itemRowHeight = Math.min(
    26,
    Math.max(7, availableItemHeight / itemRows.length),
  );

  const naturalHeight =
    fixedHeight + itemRows.length * itemRowHeight;

  const pageHeight = Math.min(
    MAX_PAGE_HEIGHT,
    Math.max(MIN_PAGE_HEIGHT, Math.ceil(naturalHeight)),
  );

  const distributedSpace = Math.max(
    0,
    pageHeight - naturalHeight,
  );

  const summaryGap =
    summaryGapBase + distributedSpace * 0.2;

  const paymentGap =
    paymentGapBase + distributedSpace * 0.08;

  const notesGap =
    notesGapBase + distributedSpace * 0.15;

  const footerGap =
    footerGapBase + distributedSpace * 0.1;

  const commands: string[] = [];

  // Rectangle drawing
  const rect = (
    x: number,
    top: number,
    width: number,
    height: number,
    fill?: string,
    stroke?: string,
  ) => {
    const y = pageHeight - top - height;

    if (fill) {
      commands.push(
        `${fill} rg ${x} ${y} ${width} ${height} re f`,
      );
    }

    if (stroke) {
      commands.push(
        `${stroke} RG 0.55 w ${x} ${y} ${width} ${height} re S`,
      );
    }
  };

  // Line drawing
  const line = (
    x1: number,
    top1: number,
    x2: number,
    top2: number,
    color = "0.79 0.83 0.88",
    width = 0.55,
  ) => {
    commands.push(
      `${color} RG ${width} w ${x1} ${pageHeight - top1} m ${x2} ${pageHeight - top2} l S`,
    );
  };

  // Text drawing
  const text = (
    x: number,
    top: number,
    value: string,
    size = 9,
    bold = false,
    color = "0.15 0.19 0.25",
  ) => {
    commands.push(
      `${color} rg BT /${bold ? "F2" : "F1"} ${size} Tf ${x} ${pageHeight - top} Td (${toPdfText(value)}) Tj ET`,
    );
  };

  const approximateTextWidth = (
    value: string,
    size: number,
    bold = false,
  ) =>
    value.length * size * (bold ? 0.56 : 0.52);

  // Right-aligned text
  const rightText = (
    right: number,
    top: number,
    value: string,
    size = 8,
    bold = false,
    color = "0.15 0.19 0.25",
    maxWidth = TABLE_WIDTH - 12,
  ) => {
    let fittedSize = size;

    const width = approximateTextWidth(
      value,
      fittedSize,
      bold,
    );

    if (width > maxWidth) {
      fittedSize = Math.max(
        5.2,
        (maxWidth / width) * size,
      );
    }

    const fittedWidth = approximateTextWidth(
      value,
      fittedSize,
      bold,
    );

    text(
      right - fittedWidth,
      top,
      value,
      fittedSize,
      bold,
      color,
    );
  };

  // Center-aligned text
  const centerText = (
    center: number,
    top: number,
    value: string,
    size = 8,
    bold = false,
    color = "0.15 0.19 0.25",
  ) => {
    const width = approximateTextWidth(
      value,
      size,
      bold,
    );

    text(
      center - width / 2,
      top,
      value,
      size,
      bold,
      color,
    );
  };

  // =====================================================
  // HEADER
  // =====================================================

  rect(
    0,
    0,
    PAGE_WIDTH,
    pageHeight,
    "1 1 1",
  );

  commands.push(
    `0.05 0.24 0.48 rg 0 ${pageHeight} m ${PAGE_WIDTH} ${pageHeight} l ${PAGE_WIDTH} ${pageHeight - 76} ${PAGE_WIDTH - 100} ${pageHeight - 101} ${PAGE_WIDTH - 220} ${pageHeight - 88} c 220 ${pageHeight - 72} 100 ${pageHeight - 86} 0 ${pageHeight - 103} c h f`,
  );

  rect(
    LEFT,
    108,
    TABLE_WIDTH,
    2,
    "0.88 0.68 0.25",
  );

  text(
    LEFT,
    35,
    "EnterpriseHub",
    13,
    true,
    "0.94 0.78 0.43",
  );

  text(
    LEFT,
    50,
    "Business Management",
    7.5,
    false,
    "0.85 0.89 0.95",
  );

  text(
    LEFT,
    79,
    "INVOICE",
    22,
    true,
    "1 1 1",
  );

  rightText(
    RIGHT,
    45,
    "INVOICE NO.",
    7,
    true,
    "0.91 0.94 0.98",
    180,
  );

  rightText(
    RIGHT - 28,
    67,
    invoice.invoice_number || "Draft invoice",
    11,
    true,
    "1 1 1",
    180,
  );

  // =====================================================
  // CUSTOMER DETAILS
  // =====================================================

  text(
    LEFT,
    139,
    "BILL TO",
    8,
    true,
    "0.08 0.30 0.55",
  );

  text(
    LEFT,
    155,
    customer?.name || "Customer not selected",
    11,
    true,
  );

  const contact = [
    customer?.customer_code,
    customer?.email,
    customer?.phone,
  ]
    .filter(Boolean)
    .join("  |  ");

  if (contact) {
    text(
      LEFT,
      169,
      contact,
      7.5,
      false,
      "0.38 0.43 0.50",
    );
  }

  if (customer?.billing_address) {
    text(
      LEFT,
      182,
      wrapText(customer.billing_address, 70)[0],
      7.5,
      false,
      "0.38 0.43 0.50",
    );
  }

  if (customer?.tax_number) {
    text(
      LEFT,
      195,
      `Tax no: ${customer.tax_number}`,
      7.5,
      false,
      "0.38 0.43 0.50",
    );
  }

  text(
    365,
    139,
    `Invoice date: ${date(invoice.invoice_date)}`,
    8.5,
    false,
    "0.25 0.30 0.37",
  );

  text(
    365,
    155,
    `Due date: ${date(invoice.due_date)}`,
    8.5,
    false,
    "0.25 0.30 0.37",
  );

  text(
    365,
    171,
    `Status: ${invoice.status || "-"}`,
    8.5,
    true,
    "0.25 0.30 0.37",
  );

  // =====================================================
  // PRODUCT / SERVICE TABLE
  // =====================================================

  const columns = [
    36,
    246,
    292,
    382,
    469,
    559,
  ];

  rect(
    LEFT,
    tableTop,
    TABLE_WIDTH,
    itemHeaderHeight,
    "0.08 0.30 0.55",
  );

  text(
    45,
    tableTop + 16,
    "Description",
    8,
    true,
    "1 1 1",
  );

  centerText(
    (columns[1] + columns[2]) / 2,
    tableTop + 16,
    "Qty",
    8,
    true,
    "1 1 1",
  );

  rightText(
    columns[3] - 7,
    tableTop + 16,
    "Unit price",
    7.5,
    true,
    "1 1 1",
    82,
  );

  rightText(
    columns[4] - 7,
    tableTop + 16,
    "Tax",
    7.5,
    true,
    "1 1 1",
    80,
  );

  rightText(
    columns[5] - 7,
    tableTop + 16,
    "Total",
    7.5,
    true,
    "1 1 1",
    82,
  );

  const itemFontSize = Math.max(
    5.3,
    Math.min(7.7, itemRowHeight * 0.34),
  );

  itemRows.forEach((item, index) => {
    const rowTop =
      tableTop +
      itemHeaderHeight +
      index * itemRowHeight;

    const rowFill =
      index % 2 === 0
        ? "0.98 0.985 0.99"
        : "1 1 1";

    rect(
      LEFT,
      rowTop,
      TABLE_WIDTH,
      itemRowHeight,
      rowFill,
      "0.79 0.83 0.88",
    );

    if (!item) {
      text(
        45,
        rowTop + itemRowHeight / 2 + 2.5,
        "No item lines have been added to this invoice.",
        7.5,
        false,
        "0.43 0.48 0.55",
      );

      return;
    }

    const description = [
      item.item_name,
      item.description,
    ]
      .filter(Boolean)
      .join(" - ")
      .replace(/\s+/g, " ");

    const maxDescriptionCharacters = Math.max(
      18,
      Math.floor(
        (columns[1] - 55) /
          (itemFontSize * 0.52),
      ),
    );

    const fittedDescription =
      description.length > maxDescriptionCharacters
        ? `${description.slice(
            0,
            maxDescriptionCharacters - 3,
          )}...`
        : description || "Item";

    const baseline =
      rowTop +
      itemRowHeight / 2 +
      itemFontSize * 0.34;

    text(
      45,
      baseline,
      fittedDescription,
      itemFontSize,
      false,
      "0.16 0.20 0.26",
    );

    centerText(
      (columns[1] + columns[2]) / 2,
      baseline,
      Number(item.quantity || 0).toLocaleString(
        "en-IN",
        { maximumFractionDigits: 2 },
      ),
      itemFontSize,
    );

    rightText(
      columns[3] - 7,
      baseline,
      currency(item.unit_price),
      itemFontSize,
      false,
      "0.16 0.20 0.26",
      82,
    );

    rightText(
      columns[4] - 7,
      baseline,
      currency(item.tax_amount || 0),
      itemFontSize,
      false,
      "0.16 0.20 0.26",
      80,
    );

    rightText(
      columns[5] - 7,
      baseline,
      currency(item.line_total),
      itemFontSize,
      true,
      "0.16 0.20 0.26",
      82,
    );
  });

  const itemTableBottom =
    tableTop +
    itemHeaderHeight +
    itemRows.length * itemRowHeight;

  columns.slice(1, -1).forEach((x) => {
    line(
      x,
      tableTop,
      x,
      itemTableBottom,
      "0.79 0.83 0.88",
      0.5,
    );
  });

  // =====================================================
  // PAYMENT HISTORY TABLE
  // =====================================================

  let summaryAnchorTop = itemTableBottom;

  if (hasPaymentTable) {
    const paymentTop = itemTableBottom + paymentGap;
    const paymentColumns = [36, 122, 218, 330, 450, 559];
    const paymentFontSize = Math.max(
      6.2,
      Math.min(7.4, paymentRowHeight * 0.4),
    );

    rect(
      LEFT,
      paymentTop,
      TABLE_WIDTH,
      paymentHeaderHeight,
      "0.08 0.30 0.55",
    );

    text(LEFT, paymentTop - 5, "PAYMENTS", 7.8, true, "0.08 0.30 0.55");
    text(45, paymentTop + 14, "Date", 7.8, true, "1 1 1");
    centerText((paymentColumns[1] + paymentColumns[2]) / 2, paymentTop + 14, "Method", 7.2, true, "1 1 1");
    centerText((paymentColumns[2] + paymentColumns[3]) / 2, paymentTop + 14, "Reference", 7.2, true, "1 1 1");
    centerText((paymentColumns[3] + paymentColumns[4]) / 2, paymentTop + 14, "Notes", 7.2, true, "1 1 1");
    rightText(paymentColumns[5] - 7, paymentTop + 14, "Amount", 7.2, true, "1 1 1", 96);

    paymentRows.forEach((payment, index) => {
      const rowTop = paymentTop + paymentHeaderHeight + index * paymentRowHeight;
      const rowFill = index % 2 === 0 ? "0.98 0.985 0.99" : "1 1 1";
      const baseline = rowTop + paymentRowHeight / 2 + paymentFontSize * 0.34;

      rect(LEFT, rowTop, TABLE_WIDTH, paymentRowHeight, rowFill, "0.79 0.83 0.88");
      text(45, baseline, date(payment.payment_date), paymentFontSize, false, "0.16 0.20 0.26");
      centerText((paymentColumns[1] + paymentColumns[2]) / 2, baseline, truncateText(payment.payment_method, 16), paymentFontSize);
      centerText((paymentColumns[2] + paymentColumns[3]) / 2, baseline, truncateText(payment.reference_number, 16), paymentFontSize);
      centerText((paymentColumns[3] + paymentColumns[4]) / 2, baseline, truncateText(payment.notes, 20), paymentFontSize);
      rightText(paymentColumns[5] - 7, baseline, currency(payment.amount), paymentFontSize, true, "0.08 0.47 0.34", 96);
    });

    const paymentTableBottom = paymentTop + paymentHeaderHeight + paymentRows.length * paymentRowHeight;
    paymentColumns.slice(1, -1).forEach((x) => {
      line(x, paymentTop, x, paymentTableBottom, "0.79 0.83 0.88", 0.5);
    });

    summaryAnchorTop = paymentTableBottom;
  }

  // =====================================================
  // FULL-WIDTH AMOUNT SUMMARY TABLE
  // =====================================================

  const summaryTop = summaryAnchorTop + summaryGap;
  const summarySplit = 390;

  // Same width as product/service table.
  rect(
    LEFT,
    summaryTop,
    TABLE_WIDTH,
    summaryHeaderHeight,
    "0.08 0.30 0.55",
  );

  text(
    45,
    summaryTop + 15,
    "AMOUNT SUMMARY",
    7.8,
    true,
    "1 1 1",
  );

  rightText(
    RIGHT - 9,
    summaryTop + 15,
    "VALUE",
    7.8,
    true,
    "1 1 1",
    145,
  );

  summaryRows.forEach(([label, value], index) => {
    const rowTop =
      summaryTop +
      summaryHeaderHeight +
      index * summaryRowHeight;

    const isGrandTotal = index === 3;

    const fill = isGrandTotal
      ? "0.93 0.78 0.36"
      : index % 2 === 0
        ? "0.97 0.98 0.99"
        : "1 1 1";

    const textColor = isGrandTotal
      ? "0.08 0.15 0.23"
      : "0.18 0.22 0.28";

    rect(
      LEFT,
      rowTop,
      TABLE_WIDTH,
      summaryRowHeight,
      fill,
      "0.79 0.83 0.88",
    );

    // Vertical column divider.
    line(
      summarySplit,
      rowTop,
      summarySplit,
      rowTop + summaryRowHeight,
      "0.79 0.83 0.88",
      0.5,
    );

    const baseline = rowTop + 14;

    text(
      45,
      baseline,
      label,
      8,
      isGrandTotal,
      textColor,
    );

    rightText(
      RIGHT - 9,
      baseline,
      value,
      8,
      true,
      textColor,
      RIGHT - summarySplit - 18,
    );
  });

  // =====================================================
  // NOTES
  // =====================================================

  const summaryBottom =
    summaryTop +
    summaryHeaderHeight +
    summaryRows.length * summaryRowHeight;

  let nextTop = summaryBottom + notesGap;

  if (noteLines.length) {
    text(
      LEFT,
      nextTop + 8,
      "NOTES",
      7.8,
      true,
      "0.08 0.30 0.55",
    );

    noteLines.forEach((noteLine, index) => {
      text(
        LEFT,
        nextTop + 21 + index * 11,
        noteLine,
        7.5,
        false,
        "0.38 0.43 0.50",
      );
    });

    nextTop += notesBlockHeight;
  }

  // =====================================================
  // FOOTER
  // =====================================================

  const footerTop = nextTop + footerGap;

  text(
    LEFT,
    footerTop + 9,
    "Thank you for your business.",
    9,
    true,
    "0.08 0.30 0.55",
  );

  text(
    LEFT,
    footerTop + 22,
    "This invoice was generated from EnterpriseHub using the latest available invoice details.",
    6.8,
    false,
    "0.47 0.52 0.59",
  );

  // =====================================================
  // GENERATE AND DOWNLOAD PDF
  // =====================================================

  const blob = buildPdf(
    commands.join("\n"),
    pageHeight,
  );

  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");

  anchor.href = url;

  anchor.download = `Invoice_${(
    invoice.invoice_number || "Draft"
  ).replace(/[^a-z0-9_-]/gi, "_")}.pdf`;

  document.body.appendChild(anchor);

  anchor.click();

  anchor.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
};
