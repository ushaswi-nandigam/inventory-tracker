import * as purchaseService from '../services/purchase.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertValid } from '../utils/validate.js';

export const list = asyncHandler(async (req, res) => {
  assertValid(req);
  const { items, pagination } = await purchaseService.listPurchases(req.query);
  res.json({ success: true, data: items, pagination });
});

export const getOne = asyncHandler(async (req, res) => {
  assertValid(req);
  const purchase = await purchaseService.getPurchaseById(req.params.id);
  res.json({ success: true, data: purchase });
});

export const create = asyncHandler(async (req, res) => {
  assertValid(req);
  const purchase = await purchaseService.createPurchase(req.body);
  res.status(201).json({ success: true, data: purchase });
});

export const update = asyncHandler(async (req, res) => {
  assertValid(req);
  const purchase = await purchaseService.updatePurchase(req.params.id, req.body);
  res.json({ success: true, data: purchase });
});

export const order = asyncHandler(async (req, res) => {
  assertValid(req);
  const purchase = await purchaseService.orderPurchase(req.params.id);
  res.json({ success: true, data: purchase, message: 'Purchase ordered' });
});

export const receive = asyncHandler(async (req, res) => {
  assertValid(req);
  const purchase = await purchaseService.receivePurchase(req.params.id);
  res.json({ success: true, data: purchase, message: 'Purchase received' });
});

export const cancel = asyncHandler(async (req, res) => {
  assertValid(req);
  const purchase = await purchaseService.cancelPurchase(req.params.id);
  res.json({ success: true, data: purchase, message: 'Purchase cancelled' });
});
