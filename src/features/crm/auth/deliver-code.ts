import { generateSmsOtpCode, getCrmOtpTargetPhone, isCrmSmsConfigured, sendSmsMessage } from '@/lib/sms';
import { sendEmail } from '@/lib/email-service';

async function sendCrmOtpEmail(email: string, code: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      sendEmail({ to: email, subject: 'Code de vérification CRM Nowis', html:
        `<p>Votre code de vérification CRM est <strong>${code}</strong>.</p><p>Il expire dans 10 minutes. Ne le partagez avec personne.</p>` }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('CRM_OTP_DELIVERY_TIMEOUT')), 15_000); }),
    ]);
    if (!result.success) throw new Error('CRM_OTP_DELIVERY_FAILED');
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function deliverCrmCode(email: string) {
  const otpCode = generateSmsOtpCode();
  const otpChannel = isCrmSmsConfigured() ? 'sms' : 'email';
  if (otpChannel === 'sms') {
    await sendSmsMessage(getCrmOtpTargetPhone(), `Code de vérification CRM: ${otpCode}. Ce code expire dans 10 minutes.`);
  } else {
    await sendCrmOtpEmail(email, otpCode);
  }
  return { otpCode, otpChannel } as const;
}
