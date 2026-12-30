import { MessageStatus } from '../message-sender.types';
import { EmailProvider } from './email.provider';
import { SmsProvider } from './sms.provider';
import { WhatsAppProvider } from './whatsapp.provider';

const config = (values: Record<string, any>) =>
  ({ get: (key: string, fallback?: any) => values[key] ?? fallback }) as any;

const fetchMock = jest.fn();
const jsonResponse = (status: number, body: any, headers: Record<string, string> = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: new Headers(headers),
  text: async () => (body === null ? '' : JSON.stringify(body)),
});

describe('external messaging providers (fail-closed, real HTTP shapes)', () => {
  const originalFetch = global.fetch;
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = fetchMock as any;
  });
  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('disabled or mock providers never claim success and never call HTTP', async () => {
    const email = new EmailProvider(config({ EMAIL_ENABLED: 'false', EMAIL_PROVIDER: 'mock' }));
    const sms = new SmsProvider(config({ SMS_ENABLED: 'true', SMS_PROVIDER: 'mock' }));
    const whatsapp = new WhatsAppProvider(config({}));
    await expect(
      email.send({ recipient: 'a@example.com', subject: 's', message: 'm' }),
    ).resolves.toMatchObject({ status: MessageStatus.NOT_CONFIGURED });
    await expect(sms.send({ recipient: '+201000000000', message: 'm' })).resolves.toMatchObject({
      status: MessageStatus.NOT_CONFIGURED,
    });
    await expect(
      whatsapp.send({ recipient: '+201000000000', message: 'm' }),
    ).resolves.toMatchObject({ status: MessageStatus.NOT_CONFIGURED });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('enabled but missing credentials is NOT_CONFIGURED, not failed/sent', async () => {
    const sms = new SmsProvider(config({ SMS_ENABLED: 'true', SMS_PROVIDER: 'twilio' }));
    const result = await sms.send({ recipient: '+201000000000', message: 'm' });
    expect(result.status).toBe(MessageStatus.NOT_CONFIGURED);
    expect(result.error).toContain('TWILIO_ACCOUNT_SID');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('SendGrid sends the documented payload and returns the provider id', async () => {
    fetchMock.mockResolvedValue(jsonResponse(202, null, { 'x-message-id': 'sg-1' }));
    const email = new EmailProvider(
      config({
        EMAIL_ENABLED: 'true',
        EMAIL_PROVIDER: 'sendgrid',
        SENDGRID_API_KEY: 'test-key',
        EMAIL_FROM_ADDRESS: 'school@example.com',
      }),
    );
    const result = await email.send({ recipient: 'p@example.com', subject: 'غياب', message: 'نص' });
    expect(result).toMatchObject({ status: MessageStatus.SUCCESS, messageId: 'sg-1' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.sendgrid.com/v3/mail/send');
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(JSON.parse(init.body).personalizations[0].to[0].email).toBe('p@example.com');
  });

  it('Twilio SMS posts form data and surfaces HTTP errors as FAILED', async () => {
    fetchMock.mockResolvedValue(jsonResponse(400, { message: 'Invalid To' }));
    const sms = new SmsProvider(
      config({
        SMS_ENABLED: 'true',
        SMS_PROVIDER: 'twilio',
        TWILIO_ACCOUNT_SID: 'AC-test',
        TWILIO_AUTH_TOKEN: 'secret',
        TWILIO_FROM_NUMBER: '+10000000000',
      }),
    );
    const result = await sms.send({ recipient: '+201000000000', message: 'تنبيه' });
    expect(result.status).toBe(MessageStatus.FAILED);
    expect(result.error).toContain('400');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('/Accounts/AC-test/Messages.json');
    expect(new URLSearchParams(init.body).get('To')).toBe('+201000000000');
  });

  it('Meta WhatsApp sends an approved-template payload', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { messages: [{ id: 'wamid.1' }] }));
    const whatsapp = new WhatsAppProvider(
      config({
        WHATSAPP_ENABLED: 'true',
        WHATSAPP_PROVIDER: 'meta',
        META_WHATSAPP_TOKEN: 'token',
        META_WHATSAPP_PHONE_ID: '12345',
      }),
    );
    const result = await whatsapp.send({
      recipient: '+201000000000',
      message: 'fallback',
      templateName: 'absence_alert',
      templateParams: ['أحمد'],
    });
    expect(result).toMatchObject({ status: MessageStatus.SUCCESS, messageId: 'wamid.1' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('graph.facebook.com');
    const body = JSON.parse(init.body);
    expect(body.to).toBe('201000000000');
    expect(body.template.name).toBe('absence_alert');
    expect(body.template.components[0].parameters[0].text).toBe('أحمد');
  });

  it('generic SMS gateway requires https', async () => {
    const sms = new SmsProvider(
      config({
        SMS_ENABLED: 'true',
        SMS_PROVIDER: 'http',
        SMS_HTTP_URL: 'http://insecure.example/send',
        SMS_HTTP_TOKEN: 't',
        SMS_FROM: 'School',
      }),
    );
    await expect(sms.send({ recipient: '+2010', message: 'm' })).resolves.toMatchObject({
      status: MessageStatus.NOT_CONFIGURED,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
