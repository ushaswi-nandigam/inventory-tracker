/**
 * Demo data seed: suppliers, customers, products, purchases and sales, run
 * through the real services so stock movements and alerts come out the same
 * way they would from normal use. Clears its own collections first, so it can
 * be re-run safely against the configured MONGODB_URI.
 */
import { connectDB, disconnectDB } from '../config/db.js';

import { Customer } from '../models/Customer.js';
import { Notification } from '../models/Notification.js';
import { Product } from '../models/Product.js';
import { Purchase } from '../models/Purchase.js';
import { Sale } from '../models/Sale.js';
import { StockMovement } from '../models/StockMovement.js';
import { Supplier } from '../models/Supplier.js';

import { createCustomer } from '../services/customer.service.js';
import { createProduct } from '../services/product.service.js';
import { createPurchase, orderPurchase, receivePurchase } from '../services/purchase.service.js';
import { createSale, confirmSale, cancelSale } from '../services/sale.service.js';
import { createSupplier } from '../services/supplier.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days) => new Date(Date.now() + days * DAY_MS);

async function clearCollections() {
  await Promise.all([
    Product.deleteMany({}),
    Supplier.deleteMany({}),
    Customer.deleteMany({}),
    Purchase.deleteMany({}),
    Sale.deleteMany({}),
    StockMovement.deleteMany({}),
    Notification.deleteMany({}),
  ]);
  console.log('Cleared existing demo collections.');
}

async function seedSuppliers() {
  const suppliers = await Promise.all(
    [
      {
        name: 'Nimbus Distribution Co.',
        code: 'SUP-NIM',
        contactName: 'Priya Shah',
        email: 'orders@nimbusdist.com',
        phone: '+1-555-0101',
        address: '48 Harbor Road, Portside, CA',
      },
      {
        name: 'GreenLeaf Beverages Ltd.',
        code: 'SUP-GRN',
        contactName: 'Tom Okafor',
        email: 'sales@greenleafbev.com',
        phone: '+1-555-0142',
        address: '12 Orchard Lane, Millbrook, OR',
      },
      {
        name: 'Harborview Grocery Wholesale',
        code: 'SUP-HRB',
        contactName: 'Mei Lin',
        email: 'wholesale@harborviewgrocery.com',
        phone: '+1-555-0178',
        address: '900 Dockside Ave, Harborview, WA',
      },
      {
        name: 'Metro Office Supplies',
        code: 'SUP-MET',
        contactName: 'Daniel Reyes',
        email: 'accounts@metroofficesupplies.com',
        phone: '+1-555-0193',
        address: '220 Commerce St, Metro City, TX',
      },
      {
        name: 'CleanPro Chemicals',
        code: 'SUP-CLN',
        contactName: 'Sarah Lindqvist',
        email: 'orders@cleanprochem.com',
        phone: '+1-555-0127',
        address: '77 Industrial Pkwy, Fairfield, NJ',
      },
    ].map(createSupplier),
  );
  console.log(`Created ${suppliers.length} suppliers.`);
  return Object.fromEntries(suppliers.map((s) => [s.code, s]));
}

async function seedCustomers() {
  const customers = await Promise.all(
    [
      {
        name: 'Sunrise Retail Mart',
        code: 'CUS-SUN',
        contactName: 'Angela Brooks',
        email: 'purchasing@sunriseretail.com',
        phone: '+1-555-0211',
        address: '5 Market Square, Sunrise, FL',
        taxId: 'TX-884213',
      },
      {
        name: 'Blue Ridge Cafe',
        code: 'CUS-BLU',
        contactName: 'Marcus Webb',
        email: 'marcus@blueridgecafe.com',
        phone: '+1-555-0256',
        address: '14 Ridge Rd, Ashton, NC',
        taxId: 'TX-551902',
      },
      {
        name: 'TechHub Electronics Store',
        code: 'CUS-TEC',
        contactName: 'Jenny Park',
        email: 'orders@techhubstore.com',
        phone: '+1-555-0289',
        address: '301 Innovation Dr, Sterling, VA',
        taxId: 'TX-773310',
      },
      {
        name: 'Golden Grocers',
        code: 'CUS-GOL',
        contactName: 'Oscar Mendoza',
        email: 'buying@goldengrocers.com',
        phone: '+1-555-0244',
        address: '88 Pine St, Golden Valley, CO',
        taxId: 'TX-665140',
      },
      {
        name: 'Office Central Supplies',
        code: 'CUS-OFC',
        contactName: 'Linda Osei',
        email: 'procurement@officecentral.com',
        phone: '+1-555-0167',
        address: '19 Centre Blvd, Riverton, IL',
        taxId: 'TX-229981',
      },
    ].map(createCustomer),
  );
  console.log(`Created ${customers.length} customers.`);
  return Object.fromEntries(customers.map((c) => [c.code, c]));
}

async function seedProducts() {
  const defs = [
    // Electronics
    { name: 'Wireless Mouse', sku: 'WM-100', category: 'Electronics', unit: 'pcs', purchasePrice: 8.5, sellingPrice: 15.99, reorderLevel: 10 },
    { name: 'USB-C Cable 1m', sku: 'UC-200', category: 'Electronics', unit: 'pcs', purchasePrice: 2.0, sellingPrice: 6.99, reorderLevel: 20 },
    { name: 'Bluetooth Speaker', sku: 'BS-300', category: 'Electronics', unit: 'pcs', purchasePrice: 18, sellingPrice: 34.99, reorderLevel: 8 },
    { name: 'HDMI Cable 2m', sku: 'HD-400', category: 'Electronics', unit: 'pcs', purchasePrice: 3.5, sellingPrice: 9.99, reorderLevel: 15 },
    { name: 'Mechanical Keyboard', sku: 'MK-500', category: 'Electronics', unit: 'pcs', purchasePrice: 25, sellingPrice: 49.99, reorderLevel: 6 },
    // Beverages
    { name: 'Mineral Water 1L (case of 12)', sku: 'WB-010', category: 'Beverages', unit: 'case', purchasePrice: 4.0, sellingPrice: 7.99, reorderLevel: 30 },
    { name: 'Orange Juice 1L', sku: 'OJ-020', category: 'Beverages', unit: 'bottle', purchasePrice: 1.8, sellingPrice: 3.49, reorderLevel: 25, expiryDate: daysFromNow(15) },
    { name: 'Cola 330ml (pack of 24)', sku: 'CL-030', category: 'Beverages', unit: 'pack', purchasePrice: 8, sellingPrice: 14.99, reorderLevel: 20 },
    // Snacks & Grocery
    { name: 'Potato Chips 150g', sku: 'PC-040', category: 'Snacks & Grocery', unit: 'pcs', purchasePrice: 0.9, sellingPrice: 1.99, reorderLevel: 40, expiryDate: daysFromNow(20) },
    { name: 'Chocolate Bar 50g', sku: 'CB-050', category: 'Snacks & Grocery', unit: 'pcs', purchasePrice: 0.5, sellingPrice: 1.29, reorderLevel: 50 },
    { name: 'Instant Noodles Pack', sku: 'IN-060', category: 'Snacks & Grocery', unit: 'pcs', purchasePrice: 0.4, sellingPrice: 0.99, reorderLevel: 60 },
    // Office Supplies
    { name: 'A4 Paper Ream (500 sheets)', sku: 'AP-070', category: 'Office Supplies', unit: 'ream', purchasePrice: 3.2, sellingPrice: 5.99, reorderLevel: 15 },
    { name: 'Ballpoint Pen (box of 50)', sku: 'BP-080', category: 'Office Supplies', unit: 'box', purchasePrice: 4.5, sellingPrice: 8.99, reorderLevel: 10 },
    { name: 'Stapler Heavy Duty', sku: 'ST-090', category: 'Office Supplies', unit: 'pcs', purchasePrice: 3.0, sellingPrice: 6.49, reorderLevel: 8 },
    // Cleaning Supplies
    { name: 'All-Purpose Cleaner 1L', sku: 'AC-100', category: 'Cleaning Supplies', unit: 'bottle', purchasePrice: 2.2, sellingPrice: 4.49, reorderLevel: 12 },
    { name: 'Disinfectant Wipes (80ct)', sku: 'DW-110', category: 'Cleaning Supplies', unit: 'pack', purchasePrice: 3.8, sellingPrice: 6.99, reorderLevel: 10 },
  ];

  const products = await Promise.all(defs.map(createProduct));
  console.log(`Created ${products.length} products.`);
  return Object.fromEntries(products.map((p) => [p.sku, p]));
}

/** Creates, orders and (unless receive is false) receives a purchase. */
async function placePurchase(supplierId, items, { receive = true, backdateDays = null } = {}) {
  const purchase = await createPurchase({ supplier: supplierId, items });
  const ordered = await orderPurchase(purchase.id);

  if (backdateDays) {
    await Purchase.collection.updateOne(
      { _id: ordered._id },
      { $set: { createdAt: new Date(Date.now() - backdateDays * DAY_MS) } },
    );
  }

  if (!receive) return ordered;
  return receivePurchase(ordered.id);
}

async function seedPurchases(suppliers, products) {
  const item = (sku, quantity) => ({
    product: products[sku].id,
    quantity,
    unitPrice: products[sku].purchasePrice,
  });

  await placePurchase(suppliers['SUP-NIM'].id, [
    item('WM-100', 50),
    item('UC-200', 100),
    item('BS-300', 30),
    item('HD-400', 60),
    item('MK-500', 20),
  ]);

  await placePurchase(suppliers['SUP-GRN'].id, [
    item('WB-010', 200),
    item('OJ-020', 80),
    item('CL-030', 100),
  ]);

  await placePurchase(suppliers['SUP-HRB'].id, [
    item('PC-040', 300),
    item('CB-050', 400),
    item('IN-060', 500),
  ]);

  await placePurchase(suppliers['SUP-MET'].id, [item('AP-070', 100), item('BP-080', 60)]);

  await placePurchase(suppliers['SUP-CLN'].id, [item('AC-100', 80)]);

  // Received, but only 6 units against a reorder level of 10 - low stock.
  await placePurchase(suppliers['SUP-CLN'].id, [item('DW-110', 6)]);

  // Ordered 9 days ago, never received - overdue purchase alert.
  await placePurchase(suppliers['SUP-MET'].id, [item('BP-080', 50)], {
    receive: false,
    backdateDays: 9,
  });

  // Left as a draft - demonstrates an unordered purchase in the list.
  await createPurchase({
    supplier: suppliers['SUP-NIM'].id,
    items: [item('MK-500', 15)],
    notes: 'Next restock for the keyboard once current stock runs low.',
  });

  // Stapler Heavy Duty is intentionally never purchased - out of stock alert.

  console.log('Seeded purchases (received, overdue and draft).');
}

async function seedSales(customers, products) {
  const item = (sku, quantity) => ({
    product: products[sku].id,
    quantity,
    unitPrice: products[sku].sellingPrice,
  });

  const confirmedSale = async (customerId, items, notes) => {
    const sale = await createSale({ customer: customerId, items, notes });
    return confirmSale(sale.id);
  };

  await confirmedSale(customers['CUS-SUN'].id, [
    item('PC-040', 50),
    item('CB-050', 80),
    item('IN-060', 60),
    item('WB-010', 40),
  ]);

  await confirmedSale(customers['CUS-BLU'].id, [
    item('OJ-020', 30),
    item('CL-030', 20),
    item('WB-010', 50),
  ]);

  await confirmedSale(customers['CUS-TEC'].id, [
    item('WM-100', 15),
    item('UC-200', 30),
    item('BS-300', 10),
    item('HD-400', 20),
  ]);

  await confirmedSale(customers['CUS-GOL'].id, [item('CB-050', 100), item('IN-060', 150)]);

  await confirmedSale(customers['CUS-OFC'].id, [item('AP-070', 40), item('BP-080', 25)]);

  // Confirmed, then cancelled - demonstrates the compensating restock movement.
  const keyboardSale = await createSale({
    customer: customers['CUS-TEC'].id,
    items: [item('MK-500', 8)],
  });
  const confirmedKeyboardSale = await confirmSale(keyboardSale.id);
  await cancelSale(confirmedKeyboardSale.id);

  // Left as a draft - demonstrates a pending, unconfirmed sale.
  await createSale({
    customer: customers['CUS-OFC'].id,
    items: [item('BP-080', 10)],
    notes: 'Awaiting purchase order approval.',
  });

  console.log('Seeded sales (confirmed, cancelled and draft).');
}

async function main() {
  await connectDB();
  try {
    await clearCollections();
    const suppliers = await seedSuppliers();
    const customers = await seedCustomers();
    const products = await seedProducts();
    await seedPurchases(suppliers, products);
    await seedSales(customers, products);
    console.log('Demo data seed complete.');
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exitCode = 1;
});
