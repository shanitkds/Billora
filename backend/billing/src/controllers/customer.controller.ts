import type { IdParam } from '../validators/common.validator';
import type { CustomerInput, CustomerListQuery } from '../validators/customer.validator';
import { getAuthUser } from '../lib/auth';
import { sendCreated, sendOk } from '../utils/ApiResponse';
import type { Request, Response } from 'express';
import * as customerService from '../services/customer.service';

// Inputs arrive already validated + typed by the `validate` middleware (see routes).

export async function list(req: Request<object, unknown, unknown, CustomerListQuery>, res: Response) {
  const { items, meta } = await customerService.listCustomers(getAuthUser(req).id, req.query);
  sendOk(res, items, meta);
}

export async function getById(req: Request<IdParam>, res: Response) {
  sendOk(res, await customerService.getCustomerWithInvoices(getAuthUser(req).id, req.params.id));
}

export async function summary(req: Request<IdParam>, res: Response) {
  sendOk(res, await customerService.getCustomerSummary(getAuthUser(req).id, req.params.id));
}

export async function create(req: Request<object, unknown, CustomerInput>, res: Response) {
  sendCreated(res, await customerService.createCustomer(getAuthUser(req).id, req.body));
}

export async function update(req: Request<IdParam, unknown, CustomerInput>, res: Response) {
  sendOk(res, await customerService.updateCustomer(getAuthUser(req).id, req.params.id, req.body));
}

/** Also deletes every invoice of the customer; the response says how many. */
export async function remove(req: Request<IdParam>, res: Response) {
  const { invoicesDeleted } = await customerService.deleteCustomer(getAuthUser(req).id, req.params.id);
  sendOk(res, { deleted: true, id: req.params.id, invoicesDeleted });
}
