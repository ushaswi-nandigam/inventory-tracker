import * as saleService from '../services/sale.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertValid } from '../utils/validate.js';

export const list = asyncHandler(async (req, res) => {
  assertValid(req);
  const { items, pagination } = await saleService.listSales(req.query);
  res.json({ success: true, data: items, pagination });
});

export const getOne = asyncHandler(async (req, res) => {
  assertValid(req);
  const sale = await saleService.getSaleById(req.params.id);
  res.json({ success: true, data: sale });
});

export const create = asyncHandler(async (req, res) => {
  assertValid(req);
  const sale = await saleService.createSale(req.body);
  res.status(201).json({ success: true, data: sale });
});

export const update = asyncHandler(async (req, res) => {
  assertValid(req);
  const sale = await saleService.updateSale(req.params.id, req.body);
  res.json({ success: true, data: sale });
});

export const confirm = asyncHandler(async (req, res) => {
  assertValid(req);
  const sale = await saleService.confirmSale(req.params.id);
  res.json({ success: true, data: sale, message: 'Sale confirmed' });
});

export const cancel = asyncHandler(async (req, res) => {
  assertValid(req);
  const sale = await saleService.cancelSale(req.params.id);
  res.json({ success: true, data: sale, message: 'Sale cancelled' });
});
