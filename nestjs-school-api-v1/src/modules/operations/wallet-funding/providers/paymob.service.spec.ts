import { PaymobService } from './paymob.service';

describe('Paymob intention request', () => {
  it('uses the documented authorization, order reference, amount and hosted checkout', async () => {
    const values: Record<string, string> = {
      PAYMOB_SECRET_KEY: 'test-secret', PAYMOB_PUBLIC_KEY: 'test-public',
      PAYMOB_INTEGRATION_ID: '123', PAYMOB_BASE_URL: 'https://paymob.example',
    };
    const service = new PaymobService({ get: (key: string) => values[key] } as any);
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true, json: async () => ({ intention_order_id: 987, client_secret: 'client-secret' }),
    } as Response);
    try {
      const result = await service.createCheckoutIntent({
        schoolId: 'school', parentUserId: 'parent', studentId: 'student', intentId: 'intent',
        amount: 5, currency: 'EGP', billing: { fullName: 'Parent User', email: 'parent@example.invalid', phone: '+201000000000' },
      });
      const [url, request] = fetchMock.mock.calls[0];
      expect(url).toBe('https://paymob.example/v1/intention/');
      expect(request?.headers).toMatchObject({ Authorization: 'Token test-secret' });
      expect(JSON.parse(String(request?.body))).toMatchObject({ amount: 500, currency: 'EGP', payment_methods: [123], special_reference: 'intent' });
      expect(result.providerOrderId).toBe('987');
      expect(result.checkoutUrl).toBe('https://paymob.example/unifiedcheckout/?publicKey=test-public&clientSecret=client-secret');
      expect(JSON.stringify(result.rawRequest)).not.toContain('test-secret');
    } finally {
      fetchMock.mockRestore();
    }
  });
});
