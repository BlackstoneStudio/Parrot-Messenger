import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { Parrot } from '../../../src';
import SES from '../../../src/transports/aws/ses';

describe('AWS SES Transport', () => {
  const settings = {
    auth: {
      accessKeyId: 'test-key',
      secretAccessKey: 'test-secret',
      region: 'us-east-1',
    },
    defaults: {
      from: 'noreply@example.com',
    },
  };
  const message = {
    to: 'recipient@example.com',
    subject: 'Test Email',
    html: '<p>Test content</p>',
  };

  // Keep Nodemailer real so a mismatched transport configuration fails this test.
  let send: jest.SpyInstance;

  beforeEach(() => {
    send = jest.spyOn(SESv2Client.prototype, 'send');
    send.mockResolvedValue({ MessageId: 'test-id' });
  });

  afterEach(() => {
    send.mockRestore();
  });

  it('sends a MIME message through SESv2 using the public Parrot API', async () => {
    const parrot = new Parrot({ transports: [{ name: 'ses', settings }] });

    await parrot.send(message, { name: 'ses', class: 'email' });

    expect(send).toHaveBeenCalledTimes(1);
    const [[command]] = send.mock.calls;
    expect(command).toBeInstanceOf(SendEmailCommand);
    expect(command.input).toMatchObject({
      FromEmailAddress: settings.defaults.from,
      Destination: { ToAddresses: [message.to] },
    });
    const mime = Buffer.from(command.input.Content.Raw.Data).toString('utf8');
    expect(mime).toContain('Subject: Test Email');
    expect(mime).toContain('<p>Test content</p>');
    const [client] = send.mock.contexts;
    await expect(client.config.region()).resolves.toBe(settings.auth.region);
    await expect(client.config.credentials()).resolves.toMatchObject({
      accessKeyId: settings.auth.accessKeyId,
      secretAccessKey: settings.auth.secretAccessKey,
    });
  });

  it('wraps SES send failures', async () => {
    send.mockRejectedValueOnce(new Error('SES send failed'));
    await expect(new SES(settings).send(message)).rejects.toThrow('SES error: SES send failed');
  });

  it('wraps AWS errors without a message', async () => {
    send.mockRejectedValueOnce({ code: 'UnknownError' });
    await expect(new SES(settings).send(message)).rejects.toThrow('SES error: Unknown AWS error');
  });
});
