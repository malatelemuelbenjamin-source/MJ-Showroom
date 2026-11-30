import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Simple sliding-window rate limiter per IP for public AI endpoint
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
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

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    const aiConfigured = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' &&
        process.env.GEMINI_API_KEY.trim().length >= 10
    );
    res.json({ status: 'ok', aiConfigured });
  });

  // SEO robots.txt
  app.get('/robots.txt', (req, res) => {
    const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /account',
        `Sitemap: ${origin.replace(/\/$/, '')}/sitemap.xml`,
      ].join('\n')
    );
  });

  // SEO sitemap.xml
  app.get('/sitemap.xml', (req, res) => {
    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const routes = ['/', '/catalog', '/services', '/portfolio', '/about', '/contact', '/quotation', '/booking'];
    const urls = routes
      .map(
        (route) =>
          `  <url>\n    <loc>${origin}${route}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>${route === '/' ? '1.0' : '0.8'}</priority>\n  </url>`
      )
      .join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Secure server-side MJ Golden Home's AI Assistant endpoint
  app.post('/api/ai/assistant', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before sending another message.',
      });
      return;
    }

    const parsed = assistantRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid message payload.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'MJ Golden Home\'s AI Assistant is currently unavailable. Please contact our team directly at 0953 103 5056 or submit a quotation request online.',
      });
      return;
    }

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
        config: {
          systemInstruction,
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({
          error: 'The assistant returned an empty response. Please try again or call 0953 103 5056.',
        });
        return;
      }

      res.json({ reply });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error('Gemini assistant error:', errMsg);
      if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
        res.status(503).json({
          error:
            'The AI assistant service key is not configured properly. You can still browse the showroom, request quotations, or call 0953 103 5056.',
        });
        return;
      }
      if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
        res.status(429).json({
          error: 'The AI assistant is temporarily busy due to quota limits. Please try again shortly or contact 0953 103 5056.',
        });
        return;
      }
      res.status(500).json({
        error: 'Unable to reach MJ Golden Home\'s AI Assistant right now. Please contact 0953 103 5056 for immediate help.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MJ Golden Home's Digital Showroom server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
