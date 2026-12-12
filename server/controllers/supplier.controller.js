import * as supplierService from '../services/supplier.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertValid } from '../utils/validate.js';

export const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await supplierService.listSuppliers(req.query);
  res.json({ success: true, data: items, pagination });
});

export const getOne = asyncHandler(async (req, res) => {
  assertValid(req);
  const supplier = await supplierService.getSupplierById(req.params.id);
  res.json({ success: true, data: supplier });
});

export const create = asyncHandler(async (req, res) => {
  assertValid(req);
  const supplier = await supplierService.createSupplier(req.body);
  res.status(201).json({ success: true, data: supplier });
});

export const update = asyncHandler(async (req, res) => {
  assertValid(req);
  const supplier = await supplierService.updateSupplier(req.params.id, req.body);
  res.json({ success: true, data: supplier });
});

export const remove = asyncHandler(async (req, res) => {
  assertValid(req);
  const result = await supplierService.deleteSupplier(req.params.id);
  res.json({ success: true, data: result, message: 'Supplier deleted' });
});

export const deactivate = asyncHandler(async (req, res) => {
  assertValid(req);
  const supplier = await supplierService.deactivateSupplier(req.params.id);
  res.json({ success: true, data: supplier, message: 'Supplier deactivated' });
});

export const purchases = asyncHandler(async (req, res) => {
  assertValid(req);
  const { items, pagination } = await supplierService.listSupplierPurchases(
    req.params.id,
    req.query,
  );
  res.json({ success: true, data: items, pagination });
});

export const products = asyncHandler(async (req, res) => {
  assertValid(req);
  const data = await supplierService.listSupplierProducts(req.params.id);
  res.json({ success: true, data, count: data.length });
});
