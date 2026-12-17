import type { IdParam } from '../validators/common.validator';
import type {
  InvoiceInput,
  InvoiceListQuery,
  InvoiceStatusBody,
} from '../validators/invoice.validator';
import { getAuthUser } from '../lib/auth';
import { sendCreated, sendOk } from '../utils/ApiResponse';
import type { Request, Response } from 'express';
import * as invoiceService from '../services/invoice.service';

// Inputs arrive already validated + typed by the `validate` middleware (see routes).
// Prices in `req.body.items` are already integer paise.

export async function list(
  req: Request<object, unknown, unknown, InvoiceListQuery>,
  res: Response,
) {
  const { items, meta } = await invoiceService.listInvoices(getAuthUser(req).id, req.query);
  sendOk(res, items, meta);
}

export async function getById(req: Request<IdParam>, res: Response) {
  sendOk(res, await invoiceService.getInvoice(getAuthUser(req).id, req.params.id));
}

/** 201 with the invoice, plus `notificationQueued` (false when Redis was unavailable). */
export async function create(req: Request<object, unknown, InvoiceInput>, res: Response) {
  const { invoice, notificationQueued } = await invoiceService.createInvoice(
    getAuthUser(req).id,
    req.body,
  );
  sendCreated(res, { ...invoice.toJSON(), notificationQueued });
}

export async function update(req: Request<IdParam, unknown, InvoiceInput>, res: Response) {
  sendOk(res, await invoiceService.updateInvoice(getAuthUser(req).id, req.params.id, req.body));
}

export async function markPaid(req: Request<IdParam>, res: Response) {
  sendOk(res, await invoiceService.markInvoicePaid(getAuthUser(req).id, req.params.id));
}

export async function setStatus(req: Request<IdParam, unknown, InvoiceStatusBody>, res: Response) {
  sendOk(
    res,
    await invoiceService.setInvoiceStatus(getAuthUser(req).id, req.params.id, req.body.status),
  );
}

export async function remove(req: Request<IdParam>, res: Response) {
  await invoiceService.deleteInvoice(getAuthUser(req).id, req.params.id);
  sendOk(res, { deleted: true, id: req.params.id });
}
