import * as customerService from '../services/customer.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertValid } from '../utils/validate.js';

export const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await customerService.listCustomers(req.query);
  res.json({ success: true, data: items, pagination });
});

export const getOne = asyncHandler(async (req, res) => {
  assertValid(req);
  const customer = await customerService.getCustomerById(req.params.id);
  res.json({ success: true, data: customer });
});

export const create = asyncHandler(async (req, res) => {
  assertValid(req);
  const customer = await customerService.createCustomer(req.body);
  res.status(201).json({ success: true, data: customer });
});

export const update = asyncHandler(async (req, res) => {
  assertValid(req);
  const customer = await customerService.updateCustomer(req.params.id, req.body);
  res.json({ success: true, data: customer });
});

export const remove = asyncHandler(async (req, res) => {
  assertValid(req);
  const result = await customerService.deleteCustomer(req.params.id);
  res.json({ success: true, data: result, message: 'Customer deleted' });
});

export const deactivate = asyncHandler(async (req, res) => {
  assertValid(req);
  const customer = await customerService.deactivateCustomer(req.params.id);
  res.json({ success: true, data: customer, message: 'Customer deactivated' });
});

export const sales = asyncHandler(async (req, res) => {
  assertValid(req);
  const { items, pagination } = await customerService.listCustomerSales(
    req.params.id,
    req.query,
  );
  res.json({ success: true, data: items, pagination });
});

export const summary = asyncHandler(async (req, res) => {
  assertValid(req);
  const data = await customerService.getCustomerSummary(req.params.id);
  res.json({ success: true, data });
});
