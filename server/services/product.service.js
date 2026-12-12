import mongoose from 'mongoose';

import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';

/** Fields a client may set. currentStock is absent on purpose — see below. */
const WRITABLE_FIELDS = [
  'name',
  'sku',
  'category',
  'description',
  'unit',
  'purchasePrice',
  'sellingPrice',
  'reorderLevel',
  'expiryDate',
  'isActive',
];

/**
 * Keeps currentStock out of any client-supplied payload. Stock moves only
 * through stock.service.js; if it were writable here, the quantity and the
 * audit trail could disagree and nothing would record why.
 */
function pickWritable(body) {
  const payload = {};
  for (const field of WRITABLE_FIELDS) {
    if (body[field] !== undefined) payload[field] = body[field];
  }
  return payload;
}

export function parseListOptions(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit, sort: query.sort ?? '-createdAt' };
}

export async function listProducts(query = {}) {
  const { page, limit, skip, sort } = parseListOptions(query);

  const filter = {};
  if (query.category) filter.category = query.category;
  if (query.isActive !== undefined) filter.isActive = query.isActive !== 'false';

  if (query.search) {
    // Regex rather than $text so partial SKU fragments match ("WID" finds
    // "WIDGET-001"); $text only matches whole terms.
    const escaped = String(query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(escaped, 'i');
    filter.$or = [{ name: pattern }, { sku: pattern }];
  }

  const [items, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  };
}

export async function getProductById(id) {
  const product = await Product.findById(id);
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

export async function createProduct(body) {
  return Product.create(pickWritable(body));
}

export async function updateProduct(id, body) {
  const product = await Product.findByIdAndUpdate(id, pickWritable(body), {
    new: true,
    runValidators: true,
  });
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

/**
 * Counts the transactions referencing a product.
 *
 * Purchase and Sale arrive in later phases, so they are looked up on the
 * mongoose registry rather than imported: a model that is not registered yet
 * contributes zero, and this check starts enforcing on its own the moment
 * those models exist. No edit to this file is needed then.
 */
async function countReferences(id) {
  const count = async (modelName) => {
    const Model = mongoose.models[modelName];
    return Model ? Model.countDocuments({ 'items.product': id }) : 0;
  };

  const [purchases, sales] = await Promise.all([count('Purchase'), count('Sale')]);
  return { purchases, sales, total: purchases + sales };
}

/**
 * "Delete safely" has to mean this once an audit trail exists: a product named
 * on a purchase or sale is not removed, because doing so would leave history
 * pointing at nothing. Such products are deactivated instead, which hides them
 * from the catalogue while keeping every past transaction readable.
 */
export async function deleteProduct(id) {
  const product = await getProductById(id);
  const refs = await countReferences(id);

  if (refs.total > 0) {
    throw ApiError.conflict(
      `Cannot delete ${product.sku}: it appears on ${refs.purchases} purchase(s) and ` +
        `${refs.sales} sale(s). Deactivate it instead to keep the transaction history intact.`,
      [{ purchases: refs.purchases, sales: refs.sales }],
    );
  }

  await Product.deleteOne({ _id: id });
  return { deleted: true, id };
}

export async function deactivateProduct(id) {
  const product = await Product.findByIdAndUpdate(id, { isActive: false }, { new: true });
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

/**
 * Products at or below their reorder level. `$expr` compares two fields of the
 * same document, which a plain filter cannot do.
 */
export async function listLowStockProducts() {
  return Product.find({
    isActive: true,
    $expr: { $lte: ['$currentStock', '$reorderLevel'] },
  }).sort({ currentStock: 1 });
}

export async function listCategories() {
  return Product.distinct('category');
}
