import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Phone, Send, X } from 'lucide-react';
import { useShowroom } from '../../context/ShowroomContext';
import { formatCurrency } from '../../utils/format';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export function AiAssistantWidget() {
  const { products, services, settings } = useShowroom();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      text: `Welcome to ${settings.businessName}. Ask me about our published furniture catalog, interior design services, quotation process, or how to book a consultation.`,
    },
  ]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;

    const nextHistory = [...messages, { role: 'user' as const, text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    setTimeout(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, 30);

    try {
      const catalogSummary = products.slice(0, 40).map((p) => ({
        name: p.name,
        category: p.categoryName,
        priceDisplay: p.hidePrice
          ? 'Request a Quote'
          : formatCurrency(p.discountedPrice ?? p.price, settings.currency),
        availability: p.availabilityStatus,
        material: p.material || undefined,
        dimensions: p.dimensions || undefined,
        slug: p.slug,
      }));

      const servicesSummary = services.slice(0, 25).map((s) => ({
        name: s.name,
        category: s.category,
        startingPriceDisplay: s.startingPrice
          ? `Starting at ${formatCurrency(s.startingPrice, settings.currency)}`
          : 'Custom Quotation',
        availability: s.availabilityStatus,
      }));

      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-8),
          catalogSummary,
          servicesSummary,
          businessInfo: {
            name: settings.businessName,
            tagline: settings.tagline,
            phone: settings.phone,
            email: settings.email || undefined,
            address: settings.address || undefined,
            operatingHours: settings.operatingHours || undefined,
          },
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text:
              data.error ||
              `Our AI assistant is temporarily unavailable. Please reach our showroom team directly at ${settings.phone} or submit a quotation request.`,
          },
        ]);
      } else {
        setMessages((prev) => [...prev, { role: 'assistant', text: data.reply! }]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `We could not connect to the assistant right now. You can call us directly at ${settings.phone} or submit a quotation online.`,
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      }, 50);
    }
  };

  return (
    <div className="fixed bottom-5 left-5 z-40 no-print">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2.5 px-4 py-3 bg-[#111111] text-white border border-[#D4AF37]/50 shadow-lg hover:bg-[#252525] transition-colors text-xs font-medium tracking-wide"
          aria-label="Open MJ Golden Home AI Assistant"
        >
          <MessageSquare className="w-4 h-4 text-[#D4AF37]" />
          <span className="whitespace-nowrap">Showroom Assistant</span>
        </button>
      ) : (
        <div
          className="w-[340px] sm:w-[390px] max-w-[calc(100vw-2.5rem)] bg-white border border-[#111111]/15 shadow-2xl flex flex-col overflow-hidden"
          role="dialog"
          aria-label="MJ Golden Home's AI Assistant"
        >
          <div className="bg-[#111111] text-white px-4 py-3.5 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-sm text-[#E6C875] font-medium">
                MJ Golden Home&apos;s AI Assistant
              </h3>
              <p className="text-[11px] text-white/65">Catalog &amp; interior guidance</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 text-white/70 hover:text-white"
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={scrollRef} className="h-80 overflow-y-auto p-4 space-y-3 bg-[#F8F6F0]/60 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#111111] text-white'
                      : 'bg-white border border-[#111111]/10 text-[#252525]'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs text-[#252525]/60 italic">Checking published showroom catalog...</div>
            )}
          </div>

          {/* Quick prompts & human escalation */}
          <div className="px-3 py-2 border-t border-[#111111]/10 bg-white flex flex-wrap items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => void sendMessage('What living room furniture is available?')}
              className="text-[#252525] underline decoration-[#D4AF37] hover:text-[#111111]"
            >
              Living room items
            </button>
            <span className="text-[#111111]/25">·</span>
            <Link to="/quotation" onClick={() => setOpen(false)} className="text-[#111111] font-medium hover:text-[#B08D26]">
              Request Quote
            </Link>
            <span className="text-[#111111]/25">·</span>
            <Link to="/booking" onClick={() => setOpen(false)} className="text-[#111111] font-medium hover:text-[#B08D26]">
              Book Consult
            </Link>
            <span className="text-[#111111]/25">·</span>
            <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1 text-[#B08D26] font-medium">
              <Phone className="w-3 h-3" /> {settings.phone}
            </a>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center border-t border-[#111111]/10 bg-white"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about furniture, services, or quotes..."
              maxLength={400}
              className="flex-1 px-3.5 py-3 text-xs text-[#111111] placeholder:text-[#252525]/45 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-4 py-3 bg-[#111111] text-white hover:bg-[#252525] disabled:opacity-40 transition-colors"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
