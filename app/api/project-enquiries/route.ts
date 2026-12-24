import { NextRequest, NextResponse } from 'next/server';
import { enquirySchema } from '@/lib/validation';
import { adminSupabase } from '@/lib/supabase';
import { rateLimit } from '@/lib/rate-limit';
import { notifyBusiness } from '@/lib/email';

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0] ||
      'unknown';

    const rl = await rateLimit(`enquiry:${ip}`, 4, 60_000);

    if (!rl.ok) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      );
    }

    const form = await req.formData().catch(() => null);

    let data: any;
    let attachment: File | null = null;

    if (form) {
      data = Object.fromEntries(form.entries());
      attachment = (form.get('attachment') as File) || null;
    } else {
      data = await req.json();
    }

    if (data.website) {
      return NextResponse.json({ ok: true });
    }

    const parsed = enquirySchema.safeParse(data);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || 'Invalid form.',
        },
        { status: 400 }
      );
    }

    const db = adminSupabase();
    let attachment_path: string | null = null;

    if (attachment && attachment.size) {
      if (attachment.size > 4 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'Attachment must be 4 MB or smaller.' },
          { status: 400 }
        );
      }

      const allowed = [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/webp',
      ];

      if (!allowed.includes(attachment.type)) {
        return NextResponse.json(
          { error: 'Attachment type is not supported.' },
          { status: 400 }
        );
      }

      const ext =
        attachment.name.split('.').pop()?.toLowerCase() || 'bin';

      const path = `${crypto.randomUUID()}.${ext}`;

      const buf = Buffer.from(await attachment.arrayBuffer());

      const up = await db.storage
        .from('project-attachments')
        .upload(path, buf, {
          contentType: attachment.type,
          upsert: false,
        });

      if (up.error) throw up.error;

      attachment_path = path;
    }

    // Remove the spam-protection field before saving.
    const { website, ...enquiryData } = parsed.data;
    void website;

    const { error } = await db
      .from('project_enquiries')
      .insert({ ...enquiryData, attachment_path });

    if (error) throw error;

    const esc = (v: string) =>
      v.replace(
        /[&<>"']/g,
        (c) =>
          ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
          }[c]!)
      );

    const s = Object.fromEntries(
      Object.entries(parsed.data).map(([k, v]) => [
        k,
        esc(String(v ?? '')),
      ])
    );

    await notifyBusiness(
      `New project enquiry: ${s.project_name}`,
      `<p><strong>${s.name}</strong> submitted a project request for <strong>${s.project_name}</strong>.</p>
       <p>Type: ${s.type}<br/>
       Timeline: ${s.timeline}<br/>
       Email: ${s.email}<br/>
       WhatsApp: ${s.whatsapp}</p>`
    );

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);

    return NextResponse.json(
      {
        error: 'We could not submit the project request right now.',
      },
      { status: 500 }
    );
  }
}