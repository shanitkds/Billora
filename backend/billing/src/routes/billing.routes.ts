import { Router } from 'express';
import * as customerController from '../controllers/customer.controller';
import * as dashboardController from '../controllers/dashboard.controller';
import * as invoiceController from '../controllers/invoice.controller';
import * as notificationController from '../controllers/notification.controller';
import { authenticate } from '../middlewares/authenticate';
import { csrf } from '../middlewares/csrf';
import { writeLimiter } from '../middlewares/rateLimit';
import { validate } from '../middlewares/validate';
import { idParamSchema } from '../validators/common.validator';
import { customerListQuerySchema, customerSchema } from '../validators/customer.validator';
import {
  invoiceListQuerySchema,
  invoiceSchema,
  invoiceStatusBodySchema,
} from '../validators/invoice.validator';

/** Mounted by the gateway at /api/billing */
const router = Router();

// Every billing route: valid JWT required, and writes need the CSRF token.
router.use(authenticate, csrf);

/* ───────── Dashboard ───────── */
router.get('/dashboard', dashboardController.get);

/* ───────── Customers ───────── */
router.get('/customers', validate(customerListQuerySchema, 'query'), customerController.list);
router.post('/customers', writeLimiter, validate(customerSchema), customerController.create);
router.get('/customers/:id', validate(idParamSchema, 'params'), customerController.getById);
router.get('/customers/:id/summary', validate(idParamSchema, 'params'), customerController.summary);
router.put('/customers/:id',writeLimiter,validate(idParamSchema, 'params'),validate(customerSchema),customerController.update,);
// Cascades: the customer's invoices (and their notifications) are deleted too.
router.delete('/customers/:id',writeLimiter,validate(idParamSchema, 'params'),customerController.remove,);

/* ───────── Invoices ───────── */
router.get('/invoices', validate(invoiceListQuerySchema, 'query'), invoiceController.list);
router.post('/invoices', writeLimiter, validate(invoiceSchema), invoiceController.create);
router.get('/invoices/:id', validate(idParamSchema, 'params'), invoiceController.getById);
router.put('/invoices/:id',writeLimiter,validate(idParamSchema, 'params'),validate(invoiceSchema), invoiceController.update,);
router.patch('/invoices/:id/pay',writeLimiter,validate(idParamSchema, 'params'),invoiceController.markPaid,);
router.patch('/invoices/:id/status',writeLimiter,validate(idParamSchema, 'params'),validate(invoiceStatusBodySchema),invoiceController.setStatus,);
router.delete('/invoices/:id',writeLimiter,validate(idParamSchema, 'params'),invoiceController.remove,);

/* ───────── Notifications ───────── */
router.get('/notifications', notificationController.list);
router.patch('/notifications/read-all', writeLimiter, notificationController.markAllRead);

export default router;
