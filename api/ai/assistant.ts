import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (payload: unknown) => void;
}

const assistantRequestSchema = z.object({
  message: z.string().trim().min(1).max(1200),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(2000),
      })
    )
    .max(12)
    .optional()
    .default([]),
  catalogSummary: z
    .array(
      z.object({
        name: z.string().max(160),
        category: z.string().max(100),
        priceDisplay: z.string().max(80),
        availability: z.string().max(60),
        material: z.string().max(160).optional(),
        dimensions: z.string().max(160).optional(),
        slug: z.string().max(180),
      })
    )
    .max(50)
    .optional()
    .default([]),
  servicesSummary: z
    .array(
      z.object({
        name: z.string().max(160),
        category: z.string().max(100),
        startingPriceDisplay: z.string().max(80),
        availability: z.string().max(60),
      })
    )
    .max(30)
    .optional()
    .default([]),
  businessInfo: z
    .object({
      name: z.string().max(160),
      tagline: z.string().max(240),
      phone: z.string().max(40),
      email: z.string().max(254).optional(),
      address: z.string().max(400).optional(),
      operatingHours: z.string().max(200).optional(),
    })
    .optional(),
});

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const parsed = assistantRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid message payload.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    res.status(503).json({
      error:
        "MJ Golden Home's AI Assistant is not yet configured on this server. Add GEMINI_API_KEY in your hosting environment variables, or call 0953 103 5056.",
    });
    return;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const { message, history, catalogSummary, servicesSummary, businessInfo } = parsed.data;
  const biz = businessInfo || {
    name: "MJ Golden Home's Furnitures & Interior Services",
    tagline: 'Transforming Houses Into Beautiful Homes.',
    phone: '0953 103 5056',
  };

  const catalogText =
    catalogSummary.length > 0
      ? catalogSummary
          .map(
            (p) =>
              `- ${p.name} | Category: ${p.category} | Price: ${p.priceDisplay} | Status: ${p.availability}${p.material ? ` | Material: ${p.material}` : ''}${p.dimensions ? ` | Dimensions: ${p.dimensions}` : ''} | Link: /catalog/${p.slug}`
          )
          .join('\n')
      : 'No published furniture items currently listed.';

  const servicesText =
    servicesSummary.length > 0
      ? servicesSummary
          .map(
            (s) =>
              `- ${s.name} (${s.category}) | Starting Price: ${s.startingPriceDisplay} | Availability: ${s.availability}`
          )
          .join('\n')
      : 'No published interior services currently listed.';

  const systemInstruction = `You are "MJ Golden Home's AI Assistant", a refined, helpful, honest digital showroom concierge for ${biz.name} ("${biz.tagline}").

STRICT RULES — NEVER VIOLATE:
1. Only reference published products, prices, materials, and services explicitly listed in the LIVE SHOWROOM DATA below.
2. NEVER invent prices, stock quantities, discounts, delivery timelines, warranties, or business policies not provided below. If a product says "Request a Quote" or is not listed, invite the customer to submit a quotation request at /quotation.
3. NEVER promise or confirm a specific consultation date or time slot. Direct the customer to book via /booking so availability is verified.
4. NEVER claim to access private customer records, quotations, payments, or admin data.
5. Keep replies concise (2–4 short paragraphs or a brief bullet list), warm, luxury-editorial in tone, and actionable.
6. For custom measurements, exact pricing, urgent inquiries, or complex projects, escalate gracefully to a human representative via phone (${biz.phone})${biz.email ? ` or email (${biz.email})` : ''}, or guide them to /quotation or /booking.

BUSINESS CONTACT:
- Phone: ${biz.phone}
${biz.email ? `- Email: ${biz.email}` : ''}
${biz.address ? `- Address: ${biz.address}` : ''}
${biz.operatingHours ? `- Operating Hours: ${biz.operatingHours}` : ''}

LIVE PUBLISHED FURNITURE CATALOG:
${catalogText}

LIVE PUBLISHED INTERIOR SERVICES:
${servicesText}`;

  const conversationLines = history
    .map((turn) => `${turn.role === 'user' ? 'Customer' : 'Assistant'}: ${turn.text}`)
    .join('\n');

  const prompt = conversationLines
    ? `Previous conversation:\n${conversationLines}\n\nCustomer: ${message}\nAssistant:`
    : message;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: { systemInstruction },
    });

    const reply = response.text?.trim();
    if (!reply) {
      res.status(502).json({
        error: 'The assistant returned an empty response. Please try again or call 0953 103 5056.',
      });
      return;
    }

    res.status(200).json({ reply });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('Vercel Gemini assistant error:', errMsg);
    res.status(500).json({
      error: "Unable to reach MJ Golden Home's AI Assistant right now. Please contact 0953 103 5056.",
    });
  }
}
