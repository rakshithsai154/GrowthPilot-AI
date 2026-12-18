import { AppError } from './response.js';

const HEADER_ALIASES = {
  saledate: 'saleDate',
  sale_date: 'saleDate',
  date: 'saleDate',
  productname: 'productName',
  product_name: 'productName',
  product: 'productName',
  category: 'category',
  channel: 'channel',
  quantity: 'quantity',
  qty: 'quantity',
  units: 'quantity',
  orderscount: 'ordersCount',
  orders_count: 'ordersCount',
  orders: 'ordersCount',
  unitprice: 'unitPrice',
  unit_price: 'unitPrice',
  price: 'unitPrice',
  revenue: 'revenue',
  totalamount: 'revenue',
  total_amount: 'revenue',
  total: 'revenue',
  notes: 'notes'
};

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  if (inQuotes) {
    throw new AppError(422, 'CSV_PARSE_ERROR', 'Unterminated quoted value in CSV payload', []);
  }

  fields.push(current.trim());
  return fields;
}

/**
 * Parses CSV sales text into structured sales record objects.
 * Supports both camelCase and snake_case headers.
 * @param {string} csvText
 */
export function parseSalesCsv(csvText) {
  if (!csvText || typeof csvText !== 'string') {
    throw new AppError(422, 'CSV_PARSE_ERROR', 'CSV payload must be a non-empty string', []);
  }

  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    throw new AppError(
      422,
      'CSV_PARSE_ERROR',
      'CSV must include a header row and at least one data row',
      []
    );
  }

  const rawHeaders = parseCsvLine(lines[0]);
  const mappedHeaders = rawHeaders.map((h) => {
    const key = h.toLowerCase().replace(/\s+/g, '');
    return HEADER_ALIASES[key] || h;
  });

  const requiredCols = ['saleDate', 'productName', 'quantity', 'unitPrice'];
  const missingCols = requiredCols.filter((col) => !mappedHeaders.includes(col));
  if (missingCols.length > 0) {
    throw new AppError(
      422,
      'CSV_PARSE_ERROR',
      `CSV header is missing required column(s): ${missingCols.join(', ')}`,
      missingCols.map((col) => ({ field: col, issue: 'Required CSV column missing' }))
    );
  }

  const records = [];
  for (let i = 1; i < lines.length; i += 1) {
    const values = parseCsvLine(lines[i]);
    if (values.length !== mappedHeaders.length) {
      throw new AppError(
        422,
        'CSV_PARSE_ERROR',
        `Row ${i + 1} has ${values.length} column(s), expected ${mappedHeaders.length}`,
        [{ field: `row[${i}]`, issue: 'Column count mismatch' }]
      );
    }

    const rowObj = {};
    mappedHeaders.forEach((header, idx) => {
      const val = values[idx];
      if (val !== '') {
        rowObj[header] = val;
      }
    });

    if (!rowObj.productName) {
      throw new AppError(
        422,
        'CSV_PARSE_ERROR',
        `Row ${i} is missing required column 'productName'`,
        [{ field: `records[${i - 1}].productName`, issue: 'Required field missing' }]
      );
    }

    if (!rowObj.saleDate) {
      throw new AppError(
        422,
        'CSV_PARSE_ERROR',
        `Row ${i} is missing required column 'saleDate'`,
        [{ field: `records[${i - 1}].saleDate`, issue: 'Required field missing' }]
      );
    }

    records.push({
      saleDate: rowObj.saleDate,
      productName: rowObj.productName,
      category: rowObj.category || null,
      channel: rowObj.channel || 'in_store',
      quantity: Number(rowObj.quantity),
      ordersCount: rowObj.ordersCount !== undefined ? Number(rowObj.ordersCount) : 1,
      unitPrice: Number(rowObj.unitPrice),
      revenue: rowObj.revenue !== undefined ? Number(rowObj.revenue) : undefined,
      notes: rowObj.notes || null
    });
  }

  return records;
}
