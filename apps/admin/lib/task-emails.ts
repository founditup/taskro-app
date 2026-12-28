import type { SupabaseClient } from '@supabase/supabase-js';

type EmailJob = {
  id: string;
  lease_token: string;
  recipient_email: string;
  template: 'customer_submitted' | 'customer_assigned' | 'hero_available' | 'admin_submitted';
  payload: { task_number: string; title: string };
};

const content = {
  customer_submitted: ['Your task has been received', 'Your task is awaiting admin approval.'],
  customer_assigned: ['A TaskHero has accepted your task', 'Open Get Help to view your assigned TaskHero and task details.'],
  hero_available: ['New approved work is available', 'Open TaskHero to review this task. Availability may change as other TaskHeroes accept work.'],
  admin_submitted: ['A new task needs approval', 'Open the admin task inbox to review the new submission.'],
} as const;

export function renderTaskEmail(job: EmailJob, from: string) {
  const [subject, message] = content[job.template];
  const url = job.template === 'admin_submitted'
    ? 'https://taskro-admin.vercel.app/'
    : job.template === 'hero_available'
      ? 'https://taskro-taskheroes.vercel.app/'
      : 'https://taskroapp-eta.vercel.app/get-help';
  return {
    from, to: [job.recipient_email], subject,
    text: `${subject}\n\n${job.payload.task_number} — ${job.payload.title}\n\n${message}\n\n${url}`,
  };
}

export async function deliverTaskEmails(
  db: SupabaseClient,
  config: { apiKey: string; from: string },
  send: typeof fetch = fetch,
) {
  const { data, error } = await db.rpc('claim_task_emails', { p_limit: 5 });
  if (error) throw new Error('Email queue claim failed');
  let accepted = 0;
  let failed = 0;
  for (const job of (data ?? []) as EmailJob[]) {
    let providerId: string | null = null;
    let failure: string | null = null;
    let permanent = false;
    try {
      const response = await send('https://api.resend.com/emails', {
        method: 'POST', signal: AbortSignal.timeout(7000),
        headers: {
          Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json',
          'Idempotency-Key': `taskro-task-email/${job.id}`,
        },
        body: JSON.stringify(renderTaskEmail(job, config.from)),
      });
      if (response.ok) {
        const result = await response.json();
        if (typeof result.id !== 'string' || !result.id) throw new Error('Missing provider ID');
        providerId = result.id;
      } else {
        // Keep provider response bodies and recipient data out of server logs.
        failure = `resend_http_${response.status}`;
        permanent = [400, 404, 422].includes(response.status);
      }
    } catch {
      failure = 'provider_network_or_response_error';
    }
    const result = await db.rpc('finish_task_email', {
      p_id: job.id, p_lease: job.lease_token, p_provider_id: providerId,
      p_error: failure, p_permanent: permanent,
    });
    if (result.error || !result.data) throw new Error('Email queue acknowledgement failed');
    if (providerId) accepted++; else failed++;
  }
  return { accepted, failed };
}
