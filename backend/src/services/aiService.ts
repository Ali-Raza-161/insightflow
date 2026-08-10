import { config } from '../config';
import { AIInsight } from '../models/AIInsight';
import { ChatSession } from '../models/ChatSession';
import { buildBusinessContext } from './analyticsService';
import { AppError } from '../utils/errors';

interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

async function callLLM(messages: LLMMessage[]): Promise<string> {
  if (!config.llm.apiKey) {
    return generateFallbackResponse(messages);
  }

  const response = await fetch(`${config.llm.apiBase}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.llm.apiKey}`,
    },
    body: JSON.stringify({
      model: config.llm.model,
      messages,
      temperature: 0.4,
      max_tokens: 2000,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error('LLM API error:', errText);
    return generateFallbackResponse(messages);
  }

  const data = (await response.json()) as {
    choices: Array<{ message: { content: string } }>;
  };

  return data.choices[0]?.message?.content || 'Unable to generate a response.';
}

function generateFallbackResponse(messages: LLMMessage[]): string {
  const userMsg = messages.filter((m) => m.role === 'user').pop()?.content || '';
  const contextMsg = messages.find((m) => m.role === 'system')?.content || '';

  let context: Record<string, unknown> = {};
  try {
    const match = contextMsg.match(/\{[\s\S]*\}/);
    if (match) context = JSON.parse(match[0]);
  } catch {
    /* ignore */
  }

  const kpis = (context.kpis || {}) as Record<
    string,
    { value?: number; change?: number }
  >;
  const best = (context.bestProducts || []) as Array<{
    name: string;
    revenue: number;
    units: number;
  }>;
  const worst = (context.worstProducts || []) as Array<{
    name: string;
    revenue: number;
  }>;
  const pnl = (context.profitLoss || {}) as Record<string, number>;
  const marketing = (context.marketing || {}) as Record<string, number>;

  const q = userMsg.toLowerCase();

  if (q.includes('insight') || q.includes('generate') || q.includes('analyze')) {
    return JSON.stringify([
      {
        type: 'summary',
        title: 'Business Performance Overview',
        severity: 'info',
        content: `Your business generated $${(kpis.revenue?.value || 0).toLocaleString()} in revenue over the selected period (${(kpis.revenue?.change || 0) >= 0 ? '+' : ''}${kpis.revenue?.change || 0}% vs prior period). You fulfilled ${kpis.orders?.value || 0} orders with a conversion rate of ${kpis.conversionRate?.value || 0}%. Net profit stands at $${(pnl.netProfit || 0).toLocaleString()} after operating expenses.`,
      },
      {
        type: 'revenue',
        title: 'Revenue Trajectory',
        severity: (kpis.revenue?.change || 0) >= 0 ? 'positive' : 'warning',
        content:
          (kpis.revenue?.change || 0) >= 0
            ? `Revenue is trending upward at ${kpis.revenue?.change}% period-over-period. Maintain momentum by doubling down on top-performing channels and products while monitoring discount leakage.`
            : `Revenue declined ${Math.abs(kpis.revenue?.change || 0)}% versus the prior period. Investigate seasonality, product mix shifts, and campaign pause effects. Review cancelled/refunded orders and pricing pressure from competitors.`,
      },
      {
        type: 'products',
        title: 'Product Performance Highlights',
        severity: 'positive',
        content: best.length
          ? `Top performers: ${best
              .slice(0, 3)
              .map((p) => `${p.name} ($${p.revenue.toLocaleString()}, ${p.units} units)`)
              .join('; ')}. ${
              worst.length
                ? `Underperformers needing attention: ${worst
                    .slice(0, 2)
                    .map((p) => p.name)
                    .join(', ')}.`
                : ''
            }`
          : 'Insufficient product data to rank performers.',
      },
      {
        type: 'customers',
        title: 'Customer Base Insights',
        severity: 'info',
        content: `Active customer base shows ${kpis.customers?.change || 0}% change in new acquisitions. Focus retention on high-LTV segments and re-engage churned accounts with targeted offers.`,
      },
      {
        type: 'anomaly',
        title: 'Anomaly Watch',
        severity: 'warning',
        content:
          (kpis.conversionRate?.change || 0) < -5
            ? `Conversion rate dropped ${Math.abs(kpis.conversionRate?.change || 0)}% — check checkout friction, site latency, and campaign quality scores.`
            : `No critical conversion anomalies detected. Keep monitoring daily order volume for sudden spikes or drops beyond ±20% of the rolling average.`,
      },
      {
        type: 'recommendation',
        title: 'Strategic Recommendations',
        severity: 'positive',
        content: `1) Allocate more budget to channels with ROI above ${marketing.roi || 0}% average. 2) Bundle top products with underperformers to lift basket size. 3) Reduce operating expenses in categories exceeding 15% of revenue. 4) Launch a win-back campaign for churned SMB accounts.`,
      },
    ]);
  }

  if (q.includes('best') && (q.includes('product') || q.includes('sell'))) {
    return best.length
      ? `Your best-selling products are:\n\n${best
          .map(
            (p, i) =>
              `${i + 1}. **${p.name}** — $${p.revenue.toLocaleString()} revenue, ${p.units} units sold`
          )
          .join('\n')}\n\nI'd recommend prioritizing inventory and marketing spend on these SKUs, and considering upsell bundles around them.`
      : 'I need more product sales data to identify top performers. Try importing your order and product files first.';
  }

  if (q.includes('revenue') && (q.includes('decrease') || q.includes('drop') || q.includes('why'))) {
    return `Revenue ${
      (kpis.revenue?.change || 0) < 0
        ? `decreased by ${Math.abs(kpis.revenue?.change || 0)}%`
        : `is currently ${kpis.revenue?.change || 0}% vs the prior period`
    }. Common drivers based on your data:\n\n1. **Product mix** — underperformers like ${
      worst[0]?.name || 'certain SKUs'
    } may be dragging average order value.\n2. **Marketing efficiency** — current ROI is ${
      marketing.roi || 0
    }%; review underperforming campaigns.\n3. **Margins** — net margin is ${
      pnl.netMargin || 0
    }%; rising expenses can mask top-line strength.\n4. **Seasonality / channel shifts** — compare web vs marketplace contribution.\n\nI recommend drilling into Sales Analytics by channel and week to pinpoint the inflection point.`;
  }

  if (q.includes('month') && q.includes('best')) {
    return `Based on your recent monthly revenue series, the strongest months typically align with peak product sell-through and higher campaign ROI. Open Revenue Analytics for the full monthly chart — focus on months where both revenue and profit rose together, not just top-line spikes driven by discounts.`;
  }

  if (q.includes('focus') || q.includes('should i')) {
    return `Prioritize these areas:\n\n1. **Top products** — ${
      best
        .slice(0, 2)
        .map((p) => p.name)
        .join(' and ') || 'your highest-revenue SKUs'
    }\n2. **High-ROI channels** — reallocate spend toward channels above your ${
      marketing.roi || 0
    }% average ROI\n3. **Customer retention** — protect LTV in enterprise/SMB segments\n4. **Cost control** — target opex categories that compress your ${
      pnl.netMargin || 0
    }% net margin\n\nWould you like a deeper dive into any of these?`;
  }

  return `Here's what I can see from your business data:\n\n- **Revenue:** $${(kpis.revenue?.value || 0).toLocaleString()} (${(kpis.revenue?.change || 0) >= 0 ? '+' : ''}${kpis.revenue?.change || 0}%)\n- **Orders:** ${kpis.orders?.value || 0}\n- **Conversion:** ${kpis.conversionRate?.value || 0}%\n- **Net profit:** $${(pnl.netProfit || 0).toLocaleString()}\n- **Marketing ROI:** ${marketing.roi || 0}%\n\nAsk me about best products, revenue trends, customer segments, or recommendations — I'll ground answers in your uploaded data.\n\n${
    !config.llm.apiKey
      ? '_Note: Running in demo AI mode. Add `LLM_API_KEY` to the backend `.env` for full LLM-powered answers._'
      : ''
  }`;
}

export async function generateInsights(userId: string) {
  const context = await buildBusinessContext(userId);

  const raw = await callLLM([
    {
      role: 'system',
      content: `You are a senior business intelligence analyst for InsightFlow. Analyze the JSON business context and return a JSON array of 6 insight objects. Each object must have: type (summary|revenue|sales|products|customers|anomaly|recommendation), title (string), severity (info|warning|critical|positive), content (2-4 sentence analysis). Be specific with numbers from the data. Return ONLY valid JSON array, no markdown.`,
    },
    {
      role: 'user',
      content: `Generate business insights from this data:\n${context}`,
    },
  ]);

  let insights: Array<{
    type: string;
    title: string;
    severity: string;
    content: string;
  }> = [];

  try {
    const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    insights = JSON.parse(cleaned);
  } catch {
    insights = [
      {
        type: 'summary',
        title: 'Business Summary',
        severity: 'info',
        content: raw.slice(0, 800),
      },
    ];
  }

  await AIInsight.deleteMany({ userId });

  const docs = await AIInsight.insertMany(
    insights.map((i) => ({
      userId,
      type: i.type,
      title: i.title,
      content: i.content,
      severity: i.severity || 'info',
      periodStart: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      periodEnd: new Date(),
    }))
  );

  return docs;
}

export async function chatWithData(
  userId: string,
  message: string,
  sessionId?: string
) {
  const context = await buildBusinessContext(userId);

  let session = sessionId
    ? await ChatSession.findOne({ _id: sessionId, userId })
    : null;

  if (!session) {
    session = await ChatSession.create({
      userId,
      title: message.slice(0, 60),
      messages: [],
    });
  }

  session.messages.push({ role: 'user', content: message, createdAt: new Date() });

  const history: LLMMessage[] = session.messages.slice(-10).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const reply = await callLLM([
    {
      role: 'system',
      content: `You are InsightFlow AI, a precise business analytics assistant. Answer using ONLY the provided business context. Be concise, use markdown formatting, cite specific numbers. If data is insufficient, say so. Business context:\n${context}`,
    },
    ...history,
  ]);

  session.messages.push({ role: 'assistant', content: reply, createdAt: new Date() });
  if (session.messages.length === 2) {
    session.title = message.slice(0, 60);
  }
  await session.save();

  return { sessionId: session._id, reply, session };
}

export async function getInsights(userId: string) {
  return AIInsight.find({ userId }).sort({ createdAt: -1 });
}

export async function getChatSessions(userId: string) {
  return ChatSession.find({ userId })
    .sort({ updatedAt: -1 })
    .select('title createdAt updatedAt messages')
    .limit(20);
}

export async function getChatSession(userId: string, sessionId: string) {
  const session = await ChatSession.findOne({ _id: sessionId, userId });
  if (!session) throw new AppError('Chat session not found', 404);
  return session;
}
