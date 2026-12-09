import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { Transporter, createTransport } from 'nodemailer';
import { AWSSESConfig, Envelope } from '../../types';
import { BaseAWSTransport } from './base';

class SES extends BaseAWSTransport<Transporter> {
  transport: Transporter;

  constructor(private settings: AWSSESConfig) {
    super(settings);

    const sesClient = new SESv2Client({
      region: this.region,
      credentials: this.credentials,
    });

    this.transport = createTransport({
      SES: { sesClient, SendEmailCommand },
    });
  }

  async send(envelope: Envelope) {
    const request = {
      ...this.settings.defaults,
      ...envelope,
    };

    try {
      await this.transport.sendMail(request);
    } catch (error) {
      BaseAWSTransport.wrapError(error, 'SES');
    }
  }
}

export default SES;
