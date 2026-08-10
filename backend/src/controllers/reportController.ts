import { Response } from 'express';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { AuthRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import * as analytics from '../services/analyticsService';
import { Order } from '../models/Order';
import { Types } from 'mongoose';

export const exportCsv = asyncHandler(async (req: AuthRequest, res: Response) => {
  const type = (req.query.type as string) || 'orders';
  const userId = req.user!._id.toString();
  const { current } = analytics.parseDateRange(
    req.query.startDate as string,
    req.query.endDate as string
  );

  let csv = '';
  let filename = 'export.csv';

  if (type === 'orders') {
    const orders = await Order.find({
      userId: new Types.ObjectId(userId),
      orderDate: { $gte: current.start, $lte: current.end },
    }).sort({ orderDate: -1 });

    csv =
      'Order Number,Customer,Total,Profit,Status,Channel,Payment,Date\n' +
      orders
        .map(
          (o) =>
            `"${o.orderNumber}","${o.customerName}",${o.total},${o.profit},${o.status},${o.channel},${o.paymentMethod},${o.orderDate.toISOString().slice(0, 10)}`
        )
        .join('\n');
    filename = 'orders-export.csv';
  } else if (type === 'dashboard') {
    const dash = await analytics.getDashboardMetrics(userId);
    csv =
      'Metric,Value,Change %\n' +
      `Revenue,${dash.kpis.revenue.value},${dash.kpis.revenue.change}\n` +
      `Orders,${dash.kpis.orders.value},${dash.kpis.orders.change}\n` +
      `Customers,${dash.kpis.customers.value},${dash.kpis.customers.change}\n` +
      `Conversion Rate,${dash.kpis.conversionRate.value},${dash.kpis.conversionRate.change}\n` +
      `Profit,${dash.kpis.profit.value},${dash.kpis.profit.change}\n`;
    filename = 'dashboard-kpis.csv';
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

export const exportExcel = asyncHandler(async (req: AuthRequest, res: Response) => {
  const userId = req.user!._id.toString();
  const type = (req.query.type as string) || 'orders';
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'InsightFlow';

  if (type === 'full' || type === 'orders') {
    const sheet = workbook.addWorksheet('Orders');
    sheet.columns = [
      { header: 'Order Number', key: 'orderNumber', width: 16 },
      { header: 'Customer', key: 'customerName', width: 24 },
      { header: 'Total', key: 'total', width: 12 },
      { header: 'Profit', key: 'profit', width: 12 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Channel', key: 'channel', width: 12 },
      { header: 'Date', key: 'orderDate', width: 14 },
    ];
    const orders = await Order.find({ userId: new Types.ObjectId(userId) })
      .sort({ orderDate: -1 })
      .limit(5000);
    orders.forEach((o) =>
      sheet.addRow({
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        total: o.total,
        profit: o.profit,
        status: o.status,
        channel: o.channel,
        orderDate: o.orderDate.toISOString().slice(0, 10),
      })
    );
  }

  if (type === 'full') {
    const dash = await analytics.getDashboardMetrics(userId);
    const kpiSheet = workbook.addWorksheet('KPIs');
    kpiSheet.columns = [
      { header: 'Metric', key: 'metric', width: 20 },
      { header: 'Value', key: 'value', width: 16 },
      { header: 'Change %', key: 'change', width: 12 },
    ];
    kpiSheet.addRows([
      { metric: 'Revenue', value: dash.kpis.revenue.value, change: dash.kpis.revenue.change },
      { metric: 'Orders', value: dash.kpis.orders.value, change: dash.kpis.orders.change },
      {
        metric: 'Customers',
        value: dash.kpis.customers.value,
        change: dash.kpis.customers.change,
      },
      {
        metric: 'Conversion',
        value: dash.kpis.conversionRate.value,
        change: dash.kpis.conversionRate.change,
      },
      { metric: 'Profit', value: dash.kpis.profit.value, change: dash.kpis.profit.change },
    ]);

    const prodSheet = workbook.addWorksheet('Top Products');
    prodSheet.columns = [
      { header: 'Product', key: 'name', width: 28 },
      { header: 'Category', key: 'category', width: 16 },
      { header: 'Revenue', key: 'revenue', width: 12 },
      { header: 'Units', key: 'unitsSold', width: 10 },
    ];
    dash.topProducts.forEach((p) => prodSheet.addRow(p));
  }

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="insightflow-report.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
});

export const exportPdf = asyncHandler(async (req: AuthRequest, res: Response) => {
  const userId = req.user!._id.toString();
  const [dash, pnl, products] = await Promise.all([
    analytics.getDashboardMetrics(userId),
    analytics.getProfitLoss(userId),
    analytics.getProductAnalytics(userId),
  ]);

  const doc = new PDFDocument({ margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="insightflow-report.pdf"');
  doc.pipe(res);

  doc.fontSize(22).fillColor('#0f172a').text('InsightFlow Business Report', { align: 'left' });
  doc.moveDown(0.3);
  doc
    .fontSize(10)
    .fillColor('#64748b')
    .text(`Generated ${new Date().toLocaleString()} · Confidential`);
  doc.moveDown(1.5);

  doc.fontSize(14).fillColor('#0f172a').text('Key Performance Indicators');
  doc.moveDown(0.5);
  doc.fontSize(11).fillColor('#334155');
  const kpis = [
    `Revenue: $${dash.kpis.revenue.value.toLocaleString()} (${dash.kpis.revenue.change}%)`,
    `Orders: ${dash.kpis.orders.value} (${dash.kpis.orders.change}%)`,
    `Customers: ${dash.kpis.customers.value} (${dash.kpis.customers.change}%)`,
    `Conversion Rate: ${dash.kpis.conversionRate.value}%`,
    `Net Profit: $${dash.kpis.profit.value.toLocaleString()}`,
  ];
  kpis.forEach((line) => doc.text(line));

  doc.moveDown(1);
  doc.fontSize(14).fillColor('#0f172a').text('Profit & Loss Summary');
  doc.moveDown(0.5);
  doc.fontSize(11).fillColor('#334155');
  doc.text(`Gross Profit: $${pnl.summary.grossProfit.toLocaleString()}`);
  doc.text(`Operating Expenses: $${pnl.summary.operatingExpenses.toLocaleString()}`);
  doc.text(`Net Profit: $${pnl.summary.netProfit.toLocaleString()}`);
  doc.text(`Gross Margin: ${pnl.summary.grossMargin}% · Net Margin: ${pnl.summary.netMargin}%`);

  doc.moveDown(1);
  doc.fontSize(14).fillColor('#0f172a').text('Top Products');
  doc.moveDown(0.5);
  doc.fontSize(11).fillColor('#334155');
  products.best.slice(0, 5).forEach((p, i) => {
    doc.text(
      `${i + 1}. ${p.name} — $${p.revenue.toLocaleString()} (${p.unitsSold} units)`
    );
  });

  doc.moveDown(2);
  doc.fontSize(9).fillColor('#94a3b8').text('© InsightFlow Analytics — All rights reserved');
  doc.end();
});

export const listReportTypes = asyncHandler(async (_req: AuthRequest, res: Response) => {
  sendSuccess(res, [
    {
      id: 'dashboard',
      name: 'Dashboard KPI Report',
      formats: ['csv', 'excel', 'pdf'],
      description: 'High-level KPIs with period comparison',
    },
    {
      id: 'orders',
      name: 'Orders Export',
      formats: ['csv', 'excel'],
      description: 'Detailed order line export for the selected period',
    },
    {
      id: 'full',
      name: 'Full Business Report',
      formats: ['excel', 'pdf'],
      description: 'KPIs, orders, and top products in one package',
    },
  ]);
});
