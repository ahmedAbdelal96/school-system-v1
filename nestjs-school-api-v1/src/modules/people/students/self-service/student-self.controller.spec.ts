import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { StudentSelfController } from './student-self.controller';

describe('StudentSelfController finance ownership', () => {
  it('keeps the canonical finance routes on the self-service controller', () => {
    const prototype = StudentSelfController.prototype;
    const routePaths = [
      'finance',
      'summary',
      'invoices',
      'invoiceDetails',
      'installments',
      'payments',
      'ledger',
      'createPaymentIntent',
      'getPaymentIntent',
      'confirmPaymentIntent',
    ].map((method) => ({
      method,
      path: Reflect.getMetadata(PATH_METADATA, prototype[method]),
      verb: Reflect.getMetadata(METHOD_METADATA, prototype[method]),
    }));

    expect(routePaths).toEqual([
      { method: 'finance', path: 'finance', verb: 0 },
      { method: 'summary', path: 'finance/summary', verb: 0 },
      { method: 'invoices', path: 'finance/invoices', verb: 0 },
      { method: 'invoiceDetails', path: 'finance/invoices/:invoiceId', verb: 0 },
      { method: 'installments', path: 'finance/installments', verb: 0 },
      { method: 'payments', path: 'finance/payments', verb: 0 },
      { method: 'ledger', path: 'finance/ledger', verb: 0 },
      { method: 'createPaymentIntent', path: 'finance/payment-intents', verb: 1 },
      { method: 'getPaymentIntent', path: 'finance/payment-intents/:id', verb: 0 },
      {
        method: 'confirmPaymentIntent',
        path: 'finance/payment-intents/:id/confirm',
        verb: 1,
      },
    ]);
  });
});
