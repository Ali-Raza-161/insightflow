import { Types } from 'mongoose';
import { Order } from '../models/Order';
import { Customer } from '../models/Customer';
import { Product } from '../models/Product';
import { Expense } from '../models/Expense';
import { MarketingCampaign } from '../models/MarketingCampaign';

export interface DateRange {
  start: Date;
  end: Date;
}

export function parseDateRange(
  startDate?: string,
  endDate?: string
): { current: DateRange; previous: DateRange } {
  const end = endDate ? new Date(endDate) : new Date();
  end.setHours(23, 59, 59, 999);

  const start = startDate
    ? new Date(startDate)
    : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
  start.setHours(0, 0, 0, 0);

  const duration = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - duration);

  return {
    current: { start, end },
    previous: { start: prevStart, end: prevEnd },
  };
}

function pctChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export async function getDashboardMetrics(userId: string, startDate?: string, endDate?: string) {
  const uid = new Types.ObjectId(userId);
  const { current, previous } = parseDateRange(startDate, endDate);

  const orderMatch = (range: DateRange) => ({
    userId: uid,
    orderDate: { $gte: range.start, $lte: range.end },
    status: { $nin: ['cancelled', 'refunded'] },
  });

  const [currOrders, prevOrders, currCustomers, prevCustomers, expenses, products] =
    await Promise.all([
      Order.find(orderMatch(current)),
      Order.find(orderMatch(previous)),
      Customer.countDocuments({
        userId: uid,
        acquiredAt: { $gte: current.start, $lte: current.end },
      }),
      Customer.countDocuments({
        userId: uid,
        acquiredAt: { $gte: previous.start, $lte: previous.end },
      }),
      Expense.aggregate([
        {
          $match: {
            userId: uid,
            date: { $gte: current.start, $lte: current.end },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Product.find({ userId: uid }).sort({ revenue: -1 }).limit(5),
    ]);

  const revenue = currOrders.reduce((s, o) => s + o.total, 0);
  const prevRevenue = prevOrders.reduce((s, o) => s + o.total, 0);
  const profit = currOrders.reduce((s, o) => s + o.profit, 0);
  const prevProfit = prevOrders.reduce((s, o) => s + o.profit, 0);
  const totalOrders = currOrders.length;
  const prevTotalOrders = prevOrders.length;
  const expenseTotal = expenses[0]?.total || 0;
  const totalCustomers = await Customer.countDocuments({ userId: uid, status: 'active' });
  const visitors = Math.round(totalOrders * 12.5); // estimated funnel
  const conversionRate = visitors > 0 ? Math.round((totalOrders / visitors) * 1000) / 10 : 0;
  const prevVisitors = Math.round(prevTotalOrders * 12.5);
  const prevConversion =
    prevVisitors > 0 ? Math.round((prevTotalOrders / prevVisitors) * 1000) / 10 : 0;

  // Revenue by day
  const revenueByDay = await Order.aggregate([
    { $match: orderMatch(current) },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$orderDate' } },
        revenue: { $sum: '$total' },
        orders: { $sum: 1 },
        profit: { $sum: '$profit' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Customer growth by month
  const customerGrowth = await Customer.aggregate([
    {
      $match: {
        userId: uid,
        acquiredAt: { $gte: new Date(current.end.getTime() - 180 * 24 * 60 * 60 * 1000) },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$acquiredAt' } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const recentTransactions = await Order.find({ userId: uid })
    .sort({ orderDate: -1 })
    .limit(8)
    .select('orderNumber customerName total status orderDate channel paymentMethod');

  return {
    kpis: {
      revenue: { value: revenue, change: pctChange(revenue, prevRevenue), previous: prevRevenue },
      orders: {
        value: totalOrders,
        change: pctChange(totalOrders, prevTotalOrders),
        previous: prevTotalOrders,
      },
      customers: {
        value: totalCustomers,
        change: pctChange(currCustomers, prevCustomers),
        previous: prevCustomers,
        new: currCustomers,
      },
      conversionRate: {
        value: conversionRate,
        change: pctChange(conversionRate, prevConversion),
        previous: prevConversion,
      },
      profit: {
        value: profit - expenseTotal,
        change: pctChange(profit - expenseTotal, prevProfit),
        previous: prevProfit,
        gross: profit,
        expenses: expenseTotal,
      },
    },
    revenueByDay: revenueByDay.map((d) => ({
      date: d._id,
      revenue: d.revenue,
      orders: d.orders,
      profit: d.profit,
    })),
    customerGrowth: customerGrowth.map((d) => ({ month: d._id, customers: d.count })),
    topProducts: products.map((p) => ({
      id: p._id,
      name: p.name,
      category: p.category,
      revenue: p.revenue,
      unitsSold: p.unitsSold,
      stock: p.stock,
    })),
    recentTransactions,
    period: { start: current.start, end: current.end },
    comparisonPeriod: { start: previous.start, end: previous.end },
  };
}

export async function getSalesAnalytics(userId: string, startDate?: string, endDate?: string) {
  const uid = new Types.ObjectId(userId);
  const { current } = parseDateRange(startDate, endDate);
  const match = {
    userId: uid,
    orderDate: { $gte: current.start, $lte: current.end },
    status: { $nin: ['cancelled', 'refunded'] },
  };

  const [byChannel, byStatus, byPayment, daily, summary] = await Promise.all([
    Order.aggregate([
      { $match: match },
      { $group: { _id: '$channel', revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
    ]),
    Order.aggregate([
      {
        $match: {
          userId: uid,
          orderDate: { $gte: current.start, $lte: current.end },
        },
      },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Order.aggregate([
      { $match: match },
      { $group: { _id: '$paymentMethod', revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
    ]),
    Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$orderDate' } },
          revenue: { $sum: '$total' },
          orders: { $sum: 1 },
          avgOrder: { $avg: '$total' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$total' },
          orders: { $sum: 1 },
          avgOrder: { $avg: '$total' },
          profit: { $sum: '$profit' },
        },
      },
    ]),
  ]);

  return {
    summary: summary[0] || { revenue: 0, orders: 0, avgOrder: 0, profit: 0 },
    byChannel: byChannel.map((d) => ({ channel: d._id, revenue: d.revenue, orders: d.orders })),
    byStatus: byStatus.map((d) => ({ status: d._id, count: d.count })),
    byPayment: byPayment.map((d) => ({
      method: d._id,
      revenue: d.revenue,
      orders: d.orders,
    })),
    daily: daily.map((d) => ({
      date: d._id,
      revenue: d.revenue,
      orders: d.orders,
      avgOrder: Math.round(d.avgOrder * 100) / 100,
    })),
    period: current,
  };
}

export async function getRevenueAnalytics(userId: string, startDate?: string, endDate?: string) {
  const uid = new Types.ObjectId(userId);
  const { current, previous } = parseDateRange(startDate, endDate);

  const monthly = await Order.aggregate([
    {
      $match: {
        userId: uid,
        orderDate: { $gte: new Date(current.end.getTime() - 365 * 24 * 60 * 60 * 1000) },
        status: { $nin: ['cancelled', 'refunded'] },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$orderDate' } },
        revenue: { $sum: '$total' },
        profit: { $sum: '$profit' },
        orders: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const [curr, prev] = await Promise.all([
    Order.aggregate([
      {
        $match: {
          userId: uid,
          orderDate: { $gte: current.start, $lte: current.end },
          status: { $nin: ['cancelled', 'refunded'] },
        },
      },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$total' },
          profit: { $sum: '$profit' },
          tax: { $sum: '$tax' },
          discount: { $sum: '$discount' },
        },
      },
    ]),
    Order.aggregate([
      {
        $match: {
          userId: uid,
          orderDate: { $gte: previous.start, $lte: previous.end },
          status: { $nin: ['cancelled', 'refunded'] },
        },
      },
      { $group: { _id: null, revenue: { $sum: '$total' }, profit: { $sum: '$profit' } } },
    ]),
  ]);

  return {
    current: curr[0] || { revenue: 0, profit: 0, tax: 0, discount: 0 },
    previous: prev[0] || { revenue: 0, profit: 0 },
    monthly: monthly.map((m) => ({
      month: m._id,
      revenue: m.revenue,
      profit: m.profit,
      orders: m.orders,
    })),
    period: current,
  };
}

export async function getCustomerAnalytics(userId: string, startDate?: string, endDate?: string) {
  const uid = new Types.ObjectId(userId);
  const { current } = parseDateRange(startDate, endDate);

  const [bySegment, byStatus, byCountry, topCustomers, growth, totals] = await Promise.all([
    Customer.aggregate([
      { $match: { userId: uid } },
      {
        $group: {
          _id: '$segment',
          count: { $sum: 1 },
          ltv: { $sum: '$lifetimeValue' },
        },
      },
    ]),
    Customer.aggregate([
      { $match: { userId: uid } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Customer.aggregate([
      { $match: { userId: uid } },
      {
        $group: {
          _id: '$country',
          count: { $sum: 1 },
          ltv: { $sum: '$lifetimeValue' },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    Customer.find({ userId: uid }).sort({ lifetimeValue: -1 }).limit(10),
    Customer.aggregate([
      {
        $match: {
          userId: uid,
          acquiredAt: { $gte: new Date(current.end.getTime() - 180 * 24 * 60 * 60 * 1000) },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$acquiredAt' } },
          newCustomers: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Customer.aggregate([
      { $match: { userId: uid } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
          avgLtv: { $avg: '$lifetimeValue' },
          totalLtv: { $sum: '$lifetimeValue' },
        },
      },
    ]),
  ]);

  return {
    summary: totals[0] || { total: 0, active: 0, avgLtv: 0, totalLtv: 0 },
    bySegment: bySegment.map((d) => ({ segment: d._id, count: d.count, ltv: d.ltv })),
    byStatus: byStatus.map((d) => ({ status: d._id, count: d.count })),
    byCountry: byCountry.map((d) => ({ country: d._id, count: d.count, ltv: d.ltv })),
    topCustomers,
    growth: growth.map((d) => ({ month: d._id, newCustomers: d.newCustomers })),
    period: current,
  };
}

export async function getProductAnalytics(userId: string) {
  const uid = new Types.ObjectId(userId);

  const [products, byCategory, lowStock] = await Promise.all([
    Product.find({ userId: uid }).sort({ revenue: -1 }),
    Product.aggregate([
      { $match: { userId: uid } },
      {
        $group: {
          _id: '$category',
          revenue: { $sum: '$revenue' },
          unitsSold: { $sum: '$unitsSold' },
          products: { $sum: 1 },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
    Product.find({ userId: uid, stock: { $lt: 20 }, status: 'active' }).sort({ stock: 1 }).limit(10),
  ]);

  const totalRevenue = products.reduce((s, p) => s + p.revenue, 0);
  const totalUnits = products.reduce((s, p) => s + p.unitsSold, 0);

  return {
    summary: {
      totalProducts: products.length,
      totalRevenue,
      totalUnits,
      avgPrice:
        products.length > 0
          ? Math.round((products.reduce((s, p) => s + p.price, 0) / products.length) * 100) / 100
          : 0,
    },
    products: products.slice(0, 50),
    byCategory: byCategory.map((d) => ({
      category: d._id,
      revenue: d.revenue,
      unitsSold: d.unitsSold,
      products: d.products,
    })),
    lowStock,
    best: products.slice(0, 5),
    worst: [...products].sort((a, b) => a.revenue - b.revenue).slice(0, 5),
  };
}

export async function getProfitLoss(userId: string, startDate?: string, endDate?: string) {
  const uid = new Types.ObjectId(userId);
  const { current } = parseDateRange(startDate, endDate);

  const [orders, expenses, expensesByCategory, monthly] = await Promise.all([
    Order.aggregate([
      {
        $match: {
          userId: uid,
          orderDate: { $gte: current.start, $lte: current.end },
          status: { $nin: ['cancelled', 'refunded'] },
        },
      },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$total' },
          cogs: { $sum: { $subtract: ['$total', '$profit'] } },
          profit: { $sum: '$profit' },
        },
      },
    ]),
    Expense.aggregate([
      {
        $match: {
          userId: uid,
          date: { $gte: current.start, $lte: current.end },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      {
        $match: {
          userId: uid,
          date: { $gte: current.start, $lte: current.end },
        },
      },
      { $group: { _id: '$category', amount: { $sum: '$amount' } } },
      { $sort: { amount: -1 } },
    ]),
    Order.aggregate([
      {
        $match: {
          userId: uid,
          orderDate: { $gte: new Date(current.end.getTime() - 180 * 24 * 60 * 60 * 1000) },
          status: { $nin: ['cancelled', 'refunded'] },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$orderDate' } },
          revenue: { $sum: '$total' },
          profit: { $sum: '$profit' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const revenue = orders[0]?.revenue || 0;
  const cogs = orders[0]?.cogs || 0;
  const grossProfit = orders[0]?.profit || 0;
  const opex = expenses[0]?.total || 0;
  const netProfit = grossProfit - opex;

  return {
    summary: {
      revenue,
      cogs,
      grossProfit,
      operatingExpenses: opex,
      netProfit,
      grossMargin: revenue > 0 ? Math.round((grossProfit / revenue) * 1000) / 10 : 0,
      netMargin: revenue > 0 ? Math.round((netProfit / revenue) * 1000) / 10 : 0,
    },
    expensesByCategory: expensesByCategory.map((d) => ({
      category: d._id,
      amount: d.amount,
    })),
    monthly: monthly.map((m) => ({ month: m._id, revenue: m.revenue, profit: m.profit })),
    period: current,
  };
}

export async function getMarketingAnalytics(userId: string) {
  const uid = new Types.ObjectId(userId);
  const campaigns = await MarketingCampaign.find({ userId: uid }).sort({ startDate: -1 });

  const byChannel = await MarketingCampaign.aggregate([
    { $match: { userId: uid } },
    {
      $group: {
        _id: '$channel',
        spend: { $sum: '$spend' },
        revenue: { $sum: '$revenue' },
        clicks: { $sum: '$clicks' },
        conversions: { $sum: '$conversions' },
        impressions: { $sum: '$impressions' },
      },
    },
  ]);

  const totalSpend = campaigns.reduce((s, c) => s + c.spend, 0);
  const totalRevenue = campaigns.reduce((s, c) => s + c.revenue, 0);
  const totalConversions = campaigns.reduce((s, c) => s + c.conversions, 0);
  const totalClicks = campaigns.reduce((s, c) => s + c.clicks, 0);

  return {
    summary: {
      spend: totalSpend,
      revenue: totalRevenue,
      roi: totalSpend > 0 ? Math.round(((totalRevenue - totalSpend) / totalSpend) * 1000) / 10 : 0,
      conversions: totalConversions,
      ctr:
        campaigns.reduce((s, c) => s + c.impressions, 0) > 0
          ? Math.round(
              (totalClicks / campaigns.reduce((s, c) => s + c.impressions, 0)) * 10000
            ) / 100
          : 0,
      cpa: totalConversions > 0 ? Math.round((totalSpend / totalConversions) * 100) / 100 : 0,
    },
    byChannel: byChannel.map((d) => ({
      channel: d._id,
      spend: d.spend,
      revenue: d.revenue,
      clicks: d.clicks,
      conversions: d.conversions,
      impressions: d.impressions,
      roi: d.spend > 0 ? Math.round(((d.revenue - d.spend) / d.spend) * 1000) / 10 : 0,
    })),
    campaigns,
  };
}

export async function buildBusinessContext(userId: string): Promise<string> {
  const [dashboard, products, customers, pnl, marketing] = await Promise.all([
    getDashboardMetrics(userId),
    getProductAnalytics(userId),
    getCustomerAnalytics(userId),
    getProfitLoss(userId),
    getMarketingAnalytics(userId),
  ]);

  return JSON.stringify(
    {
      kpis: dashboard.kpis,
      topProducts: dashboard.topProducts,
      recentRevenueTrend: dashboard.revenueByDay.slice(-14),
      productSummary: products.summary,
      bestProducts: products.best.map((p) => ({
        name: p.name,
        revenue: p.revenue,
        units: p.unitsSold,
      })),
      worstProducts: products.worst.map((p) => ({
        name: p.name,
        revenue: p.revenue,
        units: p.unitsSold,
      })),
      customerSummary: customers.summary,
      customersBySegment: customers.bySegment,
      profitLoss: pnl.summary,
      marketing: marketing.summary,
      marketingByChannel: marketing.byChannel,
    },
    null,
    2
  );
}
