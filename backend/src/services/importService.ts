import fs from 'fs';
import path from 'path';
import XLSX from 'xlsx';
import { Types } from 'mongoose';
import { ImportJob } from '../models/ImportJob';
import { Order } from '../models/Order';
import { Customer } from '../models/Customer';
import { Product } from '../models/Product';
import { Expense } from '../models/Expense';
import { MarketingCampaign } from '../models/MarketingCampaign';
import { AppError } from '../utils/errors';

function parseFile(filePath: string, ext: string): Record<string, unknown>[] {
  if (ext === '.csv' || ext === '.xlsx' || ext === '.xls') {
    const workbook = XLSX.readFile(filePath);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json(sheet, { defval: '' }) as Record<string, unknown>[];
  }
  throw new AppError('Unsupported file type. Upload CSV or Excel.', 400);
}

function normalizeKey(key: string): string {
  return key.toLowerCase().trim().replace(/[\s_-]+/g, '');
}

type ImportDataType = 'orders' | 'customers' | 'products' | 'expenses' | 'marketing' | 'generic';

function detectDataType(columns: string[]): ImportDataType {
  const cols = columns.map(normalizeKey);
  if (cols.some((c) => c.includes('order')) || cols.includes('ordernumber')) return 'orders';
  if (cols.some((c) => c.includes('customer')) || (cols.includes('email') && cols.includes('segment')))
    return 'customers';
  if (cols.includes('sku') || cols.includes('stock')) return 'products';
  if (cols.includes('spend') || cols.includes('impressions') || cols.includes('campaign'))
    return 'marketing';
  if (cols.includes('expense') || cols.includes('vendor') || cols.includes('amount'))
    return 'expenses';
  return 'generic';
}

function getField(row: Record<string, unknown>, ...aliases: string[]): unknown {
  const map = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    map.set(normalizeKey(k), v);
  }
  for (const alias of aliases) {
    if (map.has(normalizeKey(alias))) return map.get(normalizeKey(alias));
  }
  return undefined;
}

function toNumber(val: unknown, fallback = 0): number {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(String(val).replace(/[$,]/g, ''));
  return Number.isFinite(n) ? n : fallback;
}

function toDate(val: unknown): Date {
  if (!val) return new Date();
  if (typeof val === 'number') {
    // Excel serial date
    const d = XLSX.SSF.parse_date_code(val);
    if (d) return new Date(d.y, d.m - 1, d.d);
  }
  const parsed = new Date(String(val));
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export async function processImport(
  userId: string,
  file: Express.Multer.File,
  dataTypeHint?: string
) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!['.csv', '.xlsx', '.xls'].includes(ext)) {
    throw new AppError('Only CSV and Excel files are supported', 400);
  }

  const rows = parseFile(file.path, ext);
  if (!rows.length) {
    fs.unlinkSync(file.path);
    throw new AppError('File is empty or could not be parsed', 400);
  }

  const columns = Object.keys(rows[0]);
  const dataType = (dataTypeHint as ImportDataType) || detectDataType(columns);

  const job = await ImportJob.create({
    userId,
    fileName: file.originalname,
    fileType: ext === '.csv' ? 'csv' : 'xlsx',
    dataType,
    status: 'processing',
    totalRows: rows.length,
    columns,
    preview: rows.slice(0, 10),
    importErrors: [],
  });

  const importErrors: Array<{ row: number; field?: string; message: string }> = [];
  let success = 0;

  try {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2; // header + 1-indexed

      try {
        await importRow(userId, dataType, row, rowNum);
        success++;
      } catch (err) {
        importErrors.push({
          row: rowNum,
          message: err instanceof Error ? err.message : 'Invalid row',
        });
      }
    }

    job.successRows = success;
    job.errorRows = importErrors.length;
    job.importErrors = importErrors.slice(0, 100);
    job.status =
      importErrors.length === 0 ? 'completed' : success > 0 ? 'partial' : 'failed';
    await job.save();
  } catch (err) {
    job.status = 'failed';
    job.importErrors = [
      { row: 0, message: err instanceof Error ? err.message : 'Import failed' },
    ];
    await job.save();
  } finally {
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
  }

  return job;
}

async function importRow(
  userId: string,
  dataType: string,
  row: Record<string, unknown>,
  rowNum: number
): Promise<void> {
  const uid = new Types.ObjectId(userId);

  switch (dataType) {
    case 'customers': {
      const email = String(getField(row, 'email', 'customer_email') || '');
      const name = String(getField(row, 'name', 'customer_name', 'customer') || '');
      if (!email || !name) throw new Error('Missing name or email');
      await Customer.findOneAndUpdate(
        { userId: uid, email },
        {
          userId: uid,
          name,
          email,
          phone: String(getField(row, 'phone') || ''),
          company: String(getField(row, 'company') || ''),
          segment: String(getField(row, 'segment') || 'smb'),
          status: String(getField(row, 'status') || 'active'),
          country: String(getField(row, 'country') || 'United States'),
          city: String(getField(row, 'city') || ''),
          lifetimeValue: toNumber(getField(row, 'lifetimeValue', 'ltv')),
          acquiredAt: toDate(getField(row, 'acquiredAt', 'date', 'created')),
        },
        { upsert: true, new: true }
      );
      break;
    }
    case 'products': {
      const sku = String(getField(row, 'sku', 'product_sku') || '');
      const name = String(getField(row, 'name', 'product', 'product_name') || '');
      if (!sku || !name) throw new Error('Missing sku or name');
      await Product.findOneAndUpdate(
        { userId: uid, sku },
        {
          userId: uid,
          name,
          sku,
          category: String(getField(row, 'category') || 'General'),
          price: toNumber(getField(row, 'price')),
          cost: toNumber(getField(row, 'cost')),
          stock: toNumber(getField(row, 'stock', 'inventory')),
          status: String(getField(row, 'status') || 'active'),
          unitsSold: toNumber(getField(row, 'unitsSold', 'units')),
          revenue: toNumber(getField(row, 'revenue')),
        },
        { upsert: true, new: true }
      );
      break;
    }
    case 'orders': {
      const orderNumber = String(
        getField(row, 'orderNumber', 'order_id', 'order', 'id') || `IMP-${rowNum}`
      );
      const total = toNumber(getField(row, 'total', 'amount', 'revenue'));
      if (!total) throw new Error('Missing or invalid total');
      const customerName = String(
        getField(row, 'customerName', 'customer', 'customer_name') || 'Unknown'
      );
      let customer = await Customer.findOne({ userId: uid, name: customerName });
      if (!customer) {
        customer = await Customer.create({
          userId: uid,
          name: customerName,
          email: `${customerName.toLowerCase().replace(/\s+/g, '.')}@imported.local`,
          segment: 'smb',
          status: 'active',
          country: 'United States',
        });
      }
      const cost = toNumber(getField(row, 'cost', 'cogs'), total * 0.55);
      await Order.findOneAndUpdate(
        { userId: uid, orderNumber },
        {
          userId: uid,
          orderNumber,
          customerId: customer._id,
          customerName,
          items: [
            {
              productName: String(getField(row, 'product', 'productName') || 'Item'),
              quantity: toNumber(getField(row, 'quantity', 'qty'), 1),
              unitPrice: total,
              cost,
            },
          ],
          subtotal: total,
          tax: toNumber(getField(row, 'tax')),
          shipping: toNumber(getField(row, 'shipping')),
          discount: toNumber(getField(row, 'discount')),
          total,
          profit: total - cost,
          status: String(getField(row, 'status') || 'delivered'),
          paymentMethod: String(getField(row, 'paymentMethod', 'payment') || 'card'),
          channel: String(getField(row, 'channel') || 'web'),
          orderDate: toDate(getField(row, 'orderDate', 'date')),
        },
        { upsert: true, new: true }
      );
      break;
    }
    case 'expenses': {
      const amount = toNumber(getField(row, 'amount', 'expense', 'cost'));
      const category = String(getField(row, 'category') || 'General');
      const description = String(
        getField(row, 'description', 'desc', 'name') || category
      );
      if (!amount) throw new Error('Missing amount');
      await Expense.create({
        userId: uid,
        category,
        description,
        amount,
        date: toDate(getField(row, 'date')),
        vendor: String(getField(row, 'vendor') || ''),
      });
      break;
    }
    case 'marketing': {
      const name = String(getField(row, 'name', 'campaign') || `Campaign ${rowNum}`);
      const spend = toNumber(getField(row, 'spend', 'cost', 'budget'));
      await MarketingCampaign.create({
        userId: uid,
        name,
        channel: String(getField(row, 'channel') || 'google'),
        spend,
        impressions: toNumber(getField(row, 'impressions')),
        clicks: toNumber(getField(row, 'clicks')),
        conversions: toNumber(getField(row, 'conversions')),
        revenue: toNumber(getField(row, 'revenue')),
        startDate: toDate(getField(row, 'startDate', 'start', 'date')),
        endDate: toDate(getField(row, 'endDate', 'end')),
        status: String(getField(row, 'status') || 'completed'),
      });
      break;
    }
    default: {
      // Store as generic order-like if has amount
      const total = toNumber(getField(row, 'total', 'amount', 'revenue', 'value'));
      if (!total) throw new Error('Could not map row — missing recognizable fields');
      throw new Error('Generic rows require a data type selection');
    }
  }
}

export async function getImportHistory(userId: string, page = 1, limit = 20) {
  const skip = (page - 1) * limit;
  const [jobs, total] = await Promise.all([
    ImportJob.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ImportJob.countDocuments({ userId }),
  ]);
  return {
    jobs,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getImportJob(userId: string, id: string) {
  const job = await ImportJob.findOne({ _id: id, userId });
  if (!job) throw new AppError('Import job not found', 404);
  return job;
}
