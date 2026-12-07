import { createClient } from 'npm:@supabase/supabase-js@2'

type InvoiceReminder = {
  invoice_id: string
  company_name: string
  payment_reference: string
  amount: number | string
  due_date: string
  service_details: string
  service_location: string
}

const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character]!)

const money = (value: number | string) => new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
}).format(Number(value) || 0)

const dateText = (value: string) => new Date(`${value}T12:00:00-05:00`).toLocaleDateString('es-CO', {
  timeZone: 'America/Bogota',
  day: '2-digit',
  month: 'long',
  year: 'numeric',
})

Deno.serve(async request => {
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 })

  const cronSecret = Deno.env.get('REMINDER_CRON_SECRET')
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS')
  let serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (secretKeys) {
    try {
      serviceRoleKey = JSON.parse(secretKeys).default ?? serviceRoleKey
    } catch {
      return Response.json({ error: 'Supabase secret key configuration is invalid' }, { status: 500 })
    }
  }
  const resendApiKey = Deno.env.get('RESEND_API_KEY')
  const fromEmail = Deno.env.get('REMINDER_FROM_EMAIL')
  const toEmail = Deno.env.get('REMINDER_TO_EMAIL')
  if (!supabaseUrl || !serviceRoleKey || !resendApiKey || !fromEmail || !toEmail) {
    return Response.json({ error: 'Email reminder secrets are not fully configured' }, { status: 500 })
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: invoices, error: claimError } = await supabase.rpc('claim_invoice_reminders')
  if (claimError) return Response.json({ error: 'Could not claim reminder emails' }, { status: 500 })

  let sent = 0
  let failed = 0
  const results = await Promise.all((invoices as InvoiceReminder[] ?? []).map(async invoice => {
    const subject = `Factura pendiente próxima a vencer: ${invoice.company_name}`
    const safeCompany = escapeHtml(invoice.company_name)
    const safeReference = escapeHtml(invoice.payment_reference)
    const safeDetails = escapeHtml(invoice.service_details)
    const safeLocation = escapeHtml(invoice.service_location)
    const dueDate = dateText(invoice.due_date)
    const amount = money(invoice.amount)
    const html = `<div style="font-family:Arial,sans-serif;color:#17364f;max-width:620px;margin:auto"><h2>Factura próxima a vencer</h2><p>Te compartimos los datos de una factura pendiente cuya fecha de corte se aproxima:</p><table style="border-collapse:collapse;width:100%"><tr><td style="padding:8px;border-bottom:1px solid #e5edf4"><b>Empresa</b></td><td style="padding:8px;border-bottom:1px solid #e5edf4">${safeCompany}</td></tr><tr><td style="padding:8px;border-bottom:1px solid #e5edf4"><b>Servicio</b></td><td style="padding:8px;border-bottom:1px solid #e5edf4">${safeDetails}</td></tr><tr><td style="padding:8px;border-bottom:1px solid #e5edf4"><b>Ubicación</b></td><td style="padding:8px;border-bottom:1px solid #e5edf4">${safeLocation}</td></tr><tr><td style="padding:8px;border-bottom:1px solid #e5edf4"><b>Referencia</b></td><td style="padding:8px;border-bottom:1px solid #e5edf4">${safeReference}</td></tr><tr><td style="padding:8px;border-bottom:1px solid #e5edf4"><b>Valor</b></td><td style="padding:8px;border-bottom:1px solid #e5edf4">${escapeHtml(amount)}</td></tr><tr><td style="padding:8px"><b>Fecha de corte</b></td><td style="padding:8px">${escapeHtml(dueDate)}</td></tr></table><p style="color:#748597;font-size:12px;margin-top:24px">Aviso automático del control de facturas.</p></div>`
    const text = [
      'Factura pendiente próxima a vencer',
      `Empresa: ${invoice.company_name}`,
      `Servicio: ${invoice.service_details}`,
      `Ubicación: ${invoice.service_location}`,
      `Referencia: ${invoice.payment_reference}`,
      `Valor: ${amount}`,
      `Fecha de corte: ${dueDate}`,
    ].join('\n')

    let sentOk = false
    let failureReason = 'Email provider returned an error'
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `invoice-reminder/${invoice.invoice_id}/${invoice.due_date}`,
        },
        body: JSON.stringify({ from: fromEmail, to: [toEmail], subject, html, text }),
      })
      sentOk = response.ok
      if (!response.ok) failureReason = `Resend returned HTTP ${response.status}`
    } catch (error) {
      failureReason = error instanceof Error ? error.message : 'Email request failed'
    }

    const { error: finishError } = await supabase.rpc('finish_invoice_reminder', {
      p_invoice_id: invoice.invoice_id,
      p_due_date: invoice.due_date,
      p_sent: sentOk,
      p_error: sentOk ? null : failureReason,
    })
    if (finishError) return { invoice_id: invoice.invoice_id, status: 'log_error' }
    if (sentOk) sent += 1
    else failed += 1
    return { invoice_id: invoice.invoice_id, status: sentOk ? 'sent' : 'failed' }
  }))

  return Response.json({ ok: failed === 0, processed: results.length, sent, failed, results })
})
