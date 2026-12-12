import { ApiError } from '../utils/ApiError.js';
import { buildSearchFilter, paginationMeta, parseListOptions } from '../utils/pagination.js';

/**
 * Builds the list/get/create/update/delete half of a service.
 *
 * Suppliers and customers are the same shape of record with different fields,
 * so writing both by hand would be the same eighty lines twice — and the two
 * copies would drift the first time one of them gained a filter. Modules with
 * real rules of their own (products, purchases, sales) do not use this; they
 * are written out, because the rules are the point.
 *
 * @param {object}   config
 * @param {object}   config.Model           mongoose model
 * @param {string}   config.label           singular noun for error messages
 * @param {string[]} config.writableFields  fields a client may set
 * @param {string[]} config.searchFields    fields ?search= looks in
 */
export function createCrudService({ Model, label, writableFields, searchFields = [] }) {
  const pick = (body) => {
    const payload = {};
    for (const field of writableFields) {
      if (body[field] !== undefined) payload[field] = body[field];
    }
    return payload;
  };

  async function list(query = {}) {
    const { page, limit, skip, sort } = parseListOptions(query);

    const filter = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive !== 'false';

    const search = buildSearchFilter(query.search, searchFields);
    if (search) Object.assign(filter, search);

    const [items, total] = await Promise.all([
      Model.find(filter).sort(sort).skip(skip).limit(limit),
      Model.countDocuments(filter),
    ]);

    return { items, pagination: paginationMeta({ page, limit, total }) };
  }

  async function getById(id) {
    const doc = await Model.findById(id);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return doc;
  }

  async function create(body) {
    return Model.create(pick(body));
  }

  async function update(id, body) {
    const doc = await Model.findByIdAndUpdate(id, pick(body), {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return doc;
  }

  async function remove(id) {
    const doc = await Model.findByIdAndDelete(id);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return { deleted: true, id };
  }

  async function deactivate(id) {
    const doc = await Model.findByIdAndUpdate(
      id,
      { isActive: false },
      { returnDocument: 'after' },
    );
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return doc;
  }

  return { list, getById, create, update, remove, deactivate, pick };
}

export default createCrudService;
