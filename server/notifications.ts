/**
 * Transactional email notification helper for OHIS Cyber Space.
 * Activates automatically whenever RESEND_API_KEY is configured in Settings > Secrets.
 * Gracefully no-ops without blocking orders or payments when unconfigured.
 */

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isEmailConfigured(): boolean {
  const key = process.env.RESEND_API_KEY?.trim();
  return Boolean(key && key.length > 10 && !key.includes('YOUR_'));
}

export function getOwnerNotificationEmails(): string[] {
  const raw = process.env.OWNER_EMAILS?.trim();
  const defaults = ['ohisemmy14@gmail.com', 'ohisexceptionals@gmail.com'];
  const configured = raw
    ? raw
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes('@'))
    : ['mularn622@gmail.com'];
  return Array.from(new Set([...defaults, ...configured]));
}

interface EmailDispatchInput {
  to: string | string[];
  subject: string;
  heading: string;
  intro: string;
  details?: { label: string; value: string }[];
  actionNote?: string;
}

export async function sendTransactionalEmail(input: EmailDispatchInput): Promise<{ sent: boolean; skipped?: boolean }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || apiKey.length <= 10) {
    return { sent: false, skipped: true };
  }

  const from =
    process.env.EMAIL_FROM?.trim() || 'OHIS Cyber Space <onboarding@resend.dev>';
  const recipients = (Array.isArray(input.to) ? input.to : [input.to])
    .map((e) => e.trim())
    .filter((e) => e.includes('@'));

  if (recipients.length === 0) {
    return { sent: false, skipped: true };
  }

  const rowsHtml = (input.details ?? [])
    .map(
      (row) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e2eef7;color:#475569;font-size:13px;font-weight:600;white-space:nowrap;">${escapeHtml(row.label)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e2eef7;color:#0b192c;font-size:13px;">${escapeHtml(row.value)}</td>
      </tr>`
    )
    .join('');

  const html = `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background:#f0f9ff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0b192c;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #d5e6f4;border-radius:12px;overflow:hidden;">
      <div style="background:#0b192c;padding:20px 24px;">
        <div style="font-size:18px;font-weight:700;color:#ffffff;letter-spacing:-0.01em;">OHIS Cyber Space</div>
        <div style="font-size:12px;color:#38bdf8;margin-top:2px;">Your Online Cyber Café — Study. Work. Achieve.</div>
      </div>
      <div style="padding:24px;">
        <h1 style="margin:0 0 10px;font-size:20px;line-height:1.3;color:#0b192c;">${escapeHtml(input.heading)}</h1>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(input.intro)}</p>
        ${
          rowsHtml
            ? `<table style="width:100%;border-collapse:collapse;margin-bottom:18px;background:#f8fcff;border:1px solid #e2eef7;border-radius:8px;">${rowsHtml}</table>`
            : ''
        }
        ${
          input.actionNote
            ? `<p style="margin:0 0 16px;padding:12px 14px;background:#f0f9ff;border-left:3px solid #00668a;font-size:13px;line-height:1.5;color:#0b192c;">${escapeHtml(input.actionNote)}</p>`
            : ''
        }
        <p style="margin:20px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
          Need direct help? Reply in your OHIS Cyber Space portal or reach support at
          <strong>0911 338 0413</strong> / <strong>0903 979 9238</strong> · ohisexceptionals@gmail.com.
        </p>
      </div>
    </div>
  </body>
</html>`;

  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject: input.subject,
        html,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      console.warn('[Email Notification Warning]', res.status, errBody.slice(0, 200));
      return { sent: false };
    }
    return { sent: true };
  } catch (err) {
    console.warn('[Email Notification Error]', err instanceof Error ? err.message : 'network error');
    return { sent: false };
  }
}
