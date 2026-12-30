import { PaymentChannelsService } from './payment-channels.service';
import { MoyasarService } from '../../wallet-funding/providers/moyasar.service';

const configFrom = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] ?? null }) as any;

describe('country payment channels (fail-closed)', () => {
  const service = (values: Record<string, string>) =>
    new PaymentChannelsService(null as any, null as any, configFrom(values));

  it('Egypt catalog is card/Fawry/wallet, Saudi is mada/Apple Pay/card', () => {
    expect(service({}).catalogFor('EG').map((c) => c.id)).toEqual(['card', 'fawry', 'wallet']);
    expect(service({}).catalogFor('SA').map((c) => c.id)).toEqual(['mada', 'applepay', 'card']);
    expect(service({}).catalogFor('XX').map((c) => c.id)).toEqual(['card']);
  });

  it('Fawry needs its own Paymob integration id; card falls back to base id', () => {
    const svc = service({ PAYMOB_INTEGRATION_ID: '111' });
    expect(svc.paymobIntegrationId('card')).toBe('111');
    expect(svc.paymobIntegrationId('fawry')).toBeNull();
    const full = service({
      PAYMOB_INTEGRATION_ID: '111',
      PAYMOB_INTEGRATION_ID_FAWRY: '222',
      PAYMOB_INTEGRATION_ID_WALLET: '333',
    });
    expect(full.paymobIntegrationId('fawry')).toBe('222');
    expect(full.paymobIntegrationId('wallet')).toBe('333');
  });

  it('Moyasar webhook secret verifies constant-time and fails closed', () => {
    const moyasar = new MoyasarService(
      configFrom({ MOYASAR_SECRET_KEY: 'sk_test', MOYASAR_WEBHOOK_SECRET: 'whsec-test' }),
    );
    expect(moyasar.configured()).toBe(true);
    expect(moyasar.verifyWebhookSecret('whsec-test')).toBe(true);
    expect(moyasar.verifyWebhookSecret('wrong-secret')).toBe(false);
    expect(moyasar.verifyWebhookSecret(undefined)).toBe(false);
    const unconfigured = new MoyasarService(configFrom({}));
    expect(unconfigured.configured()).toBe(false);
    expect(unconfigured.verifyWebhookSecret('whsec-test')).toBe(false);
  });
});
