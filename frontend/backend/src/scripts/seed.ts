import mongoose from 'mongoose';
import { config } from '../config';
import { User } from '../models/User';
import { Customer } from '../models/Customer';
import { Product } from '../models/Product';
import { Order } from '../models/Order';
import { Expense } from '../models/Expense';
import { MarketingCampaign } from '../models/MarketingCampaign';
import { ActivityLog } from '../models/ActivityLog';

const FIRST_NAMES = [
  'James', 'Sarah', 'Michael', 'Emily', 'David', 'Jessica', 'Robert', 'Amanda',
  'Daniel', 'Lauren', 'Chris', 'Olivia', 'Andrew', 'Sophia', 'Matthew', 'Isabella',
  'Ryan', 'Mia', 'Kevin', 'Charlotte', 'Brian', 'Amelia', 'Jason', 'Harper',
];
const LAST_NAMES = [
  'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez',
  'Martinez', 'Hernandez', 'Lopez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore',
];
const COMPANIES = [
  'Northwind Labs', 'Apex Digital', 'Brightleaf Co', 'Summit Analytics', 'Cascade Retail',
  'Horizon Media', 'Pinnacle Soft', 'Blue Harbor Inc', 'Vertex Systems', 'Lumen Foods',
  'Oak & Steel', 'Nova Commerce', 'Silverline Group', 'Atlas Freight', 'Pulse Health',
];
const CITIES = [
  'New York', 'San Francisco', 'Austin', 'Chicago', 'Seattle', 'Boston', 'Denver',
  'Los Angeles', 'Miami', 'Atlanta', 'Portland', 'Dallas',
];
const COUNTRIES = ['United States', 'Canada', 'United Kingdom', 'Germany', 'Australia'];

const PRODUCT_DEFS = [
  { name: 'Insight Pro Annual', sku: 'SUB-PRO-ANN', category: 'Subscriptions', price: 1188, cost: 120 },
  { name: 'Insight Starter Monthly', sku: 'SUB-ST-MON', category: 'Subscriptions', price: 49, cost: 8 },
  { name: 'Insight Enterprise', sku: 'SUB-ENT-ANN', category: 'Subscriptions', price: 9999, cost: 800 },
  { name: 'Data Connector Pack', sku: 'ADD-CONN', category: 'Add-ons', price: 299, cost: 40 },
  { name: 'AI Credits 10K', sku: 'ADD-AI-10K', category: 'Add-ons', price: 199, cost: 60 },
  { name: 'AI Credits 50K', sku: 'ADD-AI-50K', category: 'Add-ons', price: 799, cost: 220 },
  { name: 'White-glove Onboarding', sku: 'SVC-ONB', category: 'Services', price: 2500, cost: 900 },
  { name: 'Custom Dashboard Build', sku: 'SVC-DASH', category: 'Services', price: 4500, cost: 1600 },
  { name: 'Quarterly Strategy Review', sku: 'SVC-QSR', category: 'Services', price: 1800, cost: 700 },
  { name: 'API Access Tier', sku: 'ADD-API', category: 'Add-ons', price: 149, cost: 25 },
  { name: 'Team Seats (5-pack)', sku: 'ADD-SEAT5', category: 'Add-ons', price: 225, cost: 30 },
  { name: 'Priority Support', sku: 'SVC-SUP', category: 'Services', price: 599, cost: 180 },
];

function rand<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(randInt(8, 20), randInt(0, 59), 0, 0);
  return d;
}

async function seed() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(config.mongoUri);
  console.log('Clearing existing data...');

  await Promise.all([
    User.deleteMany({}),
    Customer.deleteMany({}),
    Product.deleteMany({}),
    Order.deleteMany({}),
    Expense.deleteMany({}),
    MarketingCampaign.deleteMany({}),
    ActivityLog.deleteMany({}),
  ]);

  console.log('Creating users...');
  const admin = await User.create({
    name: 'Alex Morgan',
    email: 'admin@insightflow.app',
    password: 'Admin123!',
    role: 'admin',
  });
  const manager = await User.create({
    name: 'Jordan Lee',
    email: 'manager@insightflow.app',
    password: 'Manager123!',
    role: 'manager',
  });
  const analyst = await User.create({
    name: 'Sam Rivera',
    email: 'analyst@insightflow.app',
    password: 'Analyst123!',
    role: 'analyst',
  });

  const ownerId = admin._id;

  console.log('Creating products...');
  const products = await Product.insertMany(
    PRODUCT_DEFS.map((p) => ({
      ...p,
      userId: ownerId,
      stock: randInt(15, 200),
      status: 'active' as const,
      unitsSold: 0,
      revenue: 0,
    }))
  );

  console.log('Creating customers...');
  const customers = [];
  for (let i = 0; i < 80; i++) {
    const name = `${rand(FIRST_NAMES)} ${rand(LAST_NAMES)}`;
    const email = `${name.toLowerCase().replace(/\s+/g, '.')}@${rand(['gmail.com', 'company.com', 'business.io', 'corp.co'])}`;
    customers.push({
      userId: ownerId,
      name,
      email,
      phone: `+1${randInt(200, 999)}${randInt(1000000, 9999999)}`,
      company: Math.random() > 0.3 ? rand(COMPANIES) : undefined,
      segment: rand(['enterprise', 'smb', 'startup', 'individual'] as const),
      status: Math.random() > 0.12 ? ('active' as const) : rand(['churned', 'prospect'] as const),
      lifetimeValue: 0,
      totalOrders: 0,
      acquiredAt: daysAgo(randInt(10, 400)),
      country: rand(COUNTRIES),
      city: rand(CITIES),
    });
  }
  const customerDocs = await Customer.insertMany(customers);

  console.log('Creating orders...');
  const orders = [];
  let orderSeq = 1000;

  for (let day = 180; day >= 0; day--) {
    // Seasonal variation: higher mid-week, dip on some days
    const base = day < 30 ? randInt(4, 9) : day < 90 ? randInt(3, 7) : randInt(2, 6);
    const count = Math.max(1, base + (day % 7 === 0 ? -1 : 0) + (day === 45 ? -2 : 0));

    for (let o = 0; o < count; o++) {
      const customer = rand(customerDocs);
      const itemCount = randInt(1, 3);
      const items = [];
      let subtotal = 0;
      let costTotal = 0;

      for (let i = 0; i < itemCount; i++) {
        const product = rand(products);
        const qty = randInt(1, product.category === 'Subscriptions' ? 1 : 3);
        items.push({
          productId: product._id,
          productName: product.name,
          quantity: qty,
          unitPrice: product.price,
          cost: product.cost,
        });
        subtotal += product.price * qty;
        costTotal += product.cost * qty;
        product.unitsSold += qty;
        product.revenue += product.price * qty;
      }

      const tax = Math.round(subtotal * 0.08 * 100) / 100;
      const shipping = subtotal > 500 ? 0 : 12.99;
      const discount = Math.random() > 0.75 ? Math.round(subtotal * 0.1 * 100) / 100 : 0;
      const total = Math.round((subtotal + tax + shipping - discount) * 100) / 100;
      const profit = Math.round((subtotal - costTotal - discount) * 100) / 100;

      orderSeq++;
      orders.push({
        userId: ownerId,
        orderNumber: `IF-${orderSeq}`,
        customerId: customer._id,
        customerName: customer.name,
        items,
        subtotal,
        tax,
        shipping,
        discount,
        total,
        profit,
        status: rand([
          'delivered',
          'delivered',
          'delivered',
          'shipped',
          'processing',
          'cancelled',
        ] as const),
        paymentMethod: rand(['card', 'card', 'paypal', 'bank'] as const),
        channel: rand(['web', 'web', 'mobile', 'marketplace', 'retail'] as const),
        orderDate: daysAgo(day),
      });

      if (orders[orders.length - 1].status !== 'cancelled') {
        customer.lifetimeValue += total;
        customer.totalOrders += 1;
        customer.lastOrderAt = daysAgo(day);
      }
    }
  }

  await Order.insertMany(orders);
  await Promise.all(products.map((p) => p.save()));
  await Promise.all(customerDocs.map((c) => c.save()));

  console.log('Creating expenses...');
  const expenseCategories = [
    'Payroll',
    'Cloud Infrastructure',
    'Office & Facilities',
    'Software Licenses',
    'Legal & Compliance',
    'Travel',
    'Customer Support Tools',
  ];
  const expenses = [];
  for (let m = 0; m < 6; m++) {
    for (const cat of expenseCategories) {
      expenses.push({
        userId: ownerId,
        category: cat,
        description: `${cat} — monthly`,
        amount: randInt(
          cat === 'Payroll' ? 28000 : 800,
          cat === 'Payroll' ? 42000 : 6500
        ),
        date: daysAgo(m * 30 + randInt(1, 20)),
        vendor: rand(['AWS', 'Google Workspace', 'Rippling', 'Notion', 'Stripe', 'WeWork']),
      });
    }
  }
  await Expense.insertMany(expenses);

  console.log('Creating marketing campaigns...');
  const campaigns = [
    {
      name: 'Q1 Brand Awareness',
      channel: 'meta' as const,
      spend: 12400,
      impressions: 890000,
      clicks: 21400,
      conversions: 312,
      revenue: 48200,
    },
    {
      name: 'Search — High Intent',
      channel: 'google' as const,
      spend: 18600,
      impressions: 420000,
      clicks: 18600,
      conversions: 540,
      revenue: 96800,
    },
    {
      name: 'Lifecycle Nurture',
      channel: 'email' as const,
      spend: 2100,
      impressions: 156000,
      clicks: 12400,
      conversions: 280,
      revenue: 41200,
    },
    {
      name: 'LinkedIn ABM',
      channel: 'linkedin' as const,
      spend: 9800,
      impressions: 98000,
      clicks: 3200,
      conversions: 86,
      revenue: 72000,
    },
    {
      name: 'Partner Affiliate Push',
      channel: 'affiliate' as const,
      spend: 4500,
      impressions: 210000,
      clicks: 8900,
      conversions: 198,
      revenue: 35600,
    },
    {
      name: 'Product Launch Teaser',
      channel: 'tiktok' as const,
      spend: 6200,
      impressions: 1200000,
      clicks: 48000,
      conversions: 156,
      revenue: 18900,
    },
    {
      name: 'Retargeting — Cart',
      channel: 'meta' as const,
      spend: 5400,
      impressions: 310000,
      clicks: 11200,
      conversions: 268,
      revenue: 39800,
    },
    {
      name: 'Competitor Conquest',
      channel: 'google' as const,
      spend: 7200,
      impressions: 180000,
      clicks: 7400,
      conversions: 142,
      revenue: 28500,
    },
  ];

  await MarketingCampaign.insertMany(
    campaigns.map((c, i) => ({
      ...c,
      userId: ownerId,
      startDate: daysAgo(150 - i * 15),
      endDate: daysAgo(120 - i * 15),
      status: i < 2 ? ('active' as const) : ('completed' as const),
    }))
  );

  await ActivityLog.insertMany([
    {
      userId: admin._id,
      action: 'seed',
      resource: 'system',
      details: 'Demo data seeded',
    },
    {
      userId: admin._id,
      action: 'login',
      resource: 'auth',
      details: 'Initial admin login',
    },
    {
      userId: manager._id,
      action: 'login',
      resource: 'auth',
    },
  ]);

  // Also attach a lighter dataset copy for manager so their dashboard works
  // (shared company data under admin — managers/analysts typically see org data;
  // for demo simplicity each user queries their own userId, so copy key data)
  for (const user of [manager, analyst]) {
    const uid = user._id;
    const prodCopies = await Product.insertMany(
      PRODUCT_DEFS.map((p, idx) => ({
        ...p,
        userId: uid,
        stock: products[idx].stock,
        unitsSold: Math.round(products[idx].unitsSold * 0.9),
        revenue: Math.round(products[idx].revenue * 0.9),
        status: 'active' as const,
      }))
    );

    const custCopies = await Customer.insertMany(
      customerDocs.slice(0, 60).map((c) => ({
        userId: uid,
        name: c.name,
        email: c.email.replace('@', `+${user.role}@`),
        phone: c.phone,
        company: c.company,
        segment: c.segment,
        status: c.status,
        lifetimeValue: Math.round(c.lifetimeValue * 0.9),
        totalOrders: c.totalOrders,
        acquiredAt: c.acquiredAt,
        lastOrderAt: c.lastOrderAt,
        country: c.country,
        city: c.city,
      }))
    );

    const userOrders = orders.slice(0, Math.floor(orders.length * 0.85)).map((o, i) => ({
      ...o,
      userId: uid,
      orderNumber: `IF-${user.role.slice(0, 3).toUpperCase()}-${1000 + i}`,
      customerId: custCopies[i % custCopies.length]._id,
      customerName: custCopies[i % custCopies.length].name,
      items: o.items.map((item, ii) => ({
        ...item,
        productId: prodCopies[ii % prodCopies.length]._id,
      })),
    }));
    await Order.insertMany(userOrders);

    await Expense.insertMany(
      expenses.slice(0, 30).map((e) => ({ ...e, userId: uid }))
    );
    await MarketingCampaign.insertMany(
      campaigns.map((c, i) => ({
        ...c,
        userId: uid,
        startDate: daysAgo(150 - i * 15),
        endDate: daysAgo(120 - i * 15),
        status: i < 2 ? ('active' as const) : ('completed' as const),
      }))
    );
  }

  console.log('\n✅ Seed complete!\n');
  console.log('Demo accounts:');
  console.log('  Admin:   admin@insightflow.app / Admin123!');
  console.log('  Manager: manager@insightflow.app / Manager123!');
  console.log('  Analyst: analyst@insightflow.app / Analyst123!');
  console.log(`\nOrders created: ${orders.length}`);
  console.log(`Customers: ${customerDocs.length}`);
  console.log(`Products: ${products.length}`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
