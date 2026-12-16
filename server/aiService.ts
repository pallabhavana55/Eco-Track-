import { GoogleGenAI } from '@google/genai';

export interface UserActivitySummaryInput {
  userName: string;
  country: string;
  dailyBudget: number;
  weeklyBudget: number;
  monthlyBudget: number;
  todayTotal: number;
  weeklyTotal: number;
  monthlyTotal: number;
  byCategory: {
    transportation: number;
    food: number;
    energy: number;
  };
  topActivities: Array<{
    category: string;
    label: string;
    emissions: number;
    quantity: number;
    unit: string;
  }>;
  currentStreak: number;
}

export interface GeneratedRecommendation {
  title: string;
  recommendationText: string;
  category: 'transportation' | 'food' | 'energy' | 'general';
  impactEstimate: string;
}

export interface AIRecommendationResponse {
  recommendations: GeneratedRecommendation[];
  provider: 'groq' | 'gemini' | 'rule_engine';
}

function buildPrompt(summary: UserActivitySummaryInput): string {
  const highestCategory = Object.entries(summary.byCategory).sort((a, b) => b[1] - a[1])[0]?.[0] || 'general';
  return `You are an expert personal sustainability advisor for EcoTrack.
Analyze ONLY the verified user activity summary below.

RULES:
1. Never invent activity records, trips, meals, or energy readings not present below.
2. Explicitly treat emissions as approximate estimates (kg CO2e), never exact measurements.
3. Give exactly 4 practical, realistic, empathetic recommendations tailored to the user's highest-impact habits.
4. Respond ONLY as a JSON object with key "recommendations" containing an array of 4 objects, each with:
   - "title": short crisp headline (max 7 words)
   - "recommendationText": 2 practical sentences referencing their actual numbers or habits
   - "category": one of "transportation", "food", "energy", "general"
   - "impactEstimate": realistic estimated savings string (e.g. "~1.4 kg CO2e saved per day")

USER SUMMARY:
- Name: ${summary.userName}
- Country: ${summary.country}
- Today's Estimated Footprint: ${summary.todayTotal.toFixed(2)} kg CO2e (Daily Budget: ${summary.dailyBudget.toFixed(2)} kg)
- Last 7 Days Estimated Footprint: ${summary.weeklyTotal.toFixed(2)} kg CO2e (Weekly Budget: ${summary.weeklyBudget.toFixed(2)} kg)
- Last 30 Days Estimated Footprint: ${summary.monthlyTotal.toFixed(2)} kg CO2e (Monthly Budget: ${summary.monthlyBudget.toFixed(2)} kg)
- 30-Day Category Totals: Transportation=${summary.byCategory.transportation.toFixed(2)} kg, Food=${summary.byCategory.food.toFixed(2)} kg, Energy=${summary.byCategory.energy.toFixed(2)} kg
- Highest Emission Category: ${highestCategory}
- Current Tracking Streak: ${summary.currentStreak} days
- Recent Top Logged Items: ${
    summary.topActivities.length > 0
      ? summary.topActivities
          .map((a) => `${a.label} (${a.quantity} ${a.unit}, ~${a.emissions.toFixed(2)} kg CO2e)`)
          .join('; ')
      : 'No activities logged yet.'
  }`;
}

function sanitizeRecommendations(raw: unknown): GeneratedRecommendation[] | null {
  if (!raw || typeof raw !== 'object') return null;
  const list = Array.isArray((raw as { recommendations?: unknown }).recommendations)
    ? (raw as { recommendations: unknown[] }).recommendations
    : Array.isArray(raw)
      ? raw
      : null;
  if (!list || list.length === 0) return null;

  const validCats = new Set(['transportation', 'food', 'energy', 'general']);
  const cleaned: GeneratedRecommendation[] = [];

  for (const item of list.slice(0, 4)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const title = typeof rec.title === 'string' ? rec.title.trim().slice(0, 120) : '';
    const recommendationText =
      typeof rec.recommendationText === 'string' ? rec.recommendationText.trim().slice(0, 600) : '';
    const category =
      typeof rec.category === 'string' && validCats.has(rec.category)
        ? (rec.category as GeneratedRecommendation['category'])
        : 'general';
    const impactEstimate =
      typeof rec.impactEstimate === 'string'
        ? rec.impactEstimate.trim().slice(0, 100)
        : 'Estimated reduction varies';

    if (title && recommendationText) {
      cleaned.push({ title, recommendationText, category, impactEstimate });
    }
  }

  return cleaned.length > 0 ? cleaned : null;
}

async function tryGroqRecommendations(
  summary: UserActivitySummaryInput
): Promise<GeneratedRecommendation[] | null> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) return null;

  const model = process.env.GROQ_MODEL?.trim() || 'llama-3.3-70b-versatile';
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are a grounded sustainability coach. Always output valid JSON matching the requested schema without fabricating data.',
          },
          { role: 'user', content: buildPrompt(summary) },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) return null;
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content);
    return sanitizeRecommendations(parsed);
  } catch {
    return null;
  }
}

async function tryGeminiRecommendations(
  summary: UserActivitySummaryInput
): Promise<GeneratedRecommendation[] | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey || geminiKey === 'MY_GEMINI_API_KEY') return null;

  try {
    const ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: { timeout: 8000, headers: { 'User-Agent': 'aistudio-build' } },
    });

    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 8500)
    );

    const interactionPromise = ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: buildPrompt(summary),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  recommendationText: { type: 'string' },
                  category: { type: 'string' },
                  impactEstimate: { type: 'string' },
                },
                required: ['title', 'recommendationText', 'category', 'impactEstimate'],
              },
            },
          },
          required: ['recommendations'],
        },
      },
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]);
    if (!interaction) return null;

    const text = interaction.output_text?.trim();
    if (!text) return null;
    const parsed = JSON.parse(text);
    return sanitizeRecommendations(parsed);
  } catch {
    return null;
  }
}

function buildRuleBasedRecommendations(summary: UserActivitySummaryInput): GeneratedRecommendation[] {
  const { byCategory, dailyBudget, todayTotal, weeklyTotal, weeklyBudget, topActivities } = summary;
  const recs: GeneratedRecommendation[] = [];

  const entries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const [highestCat, highestVal] = entries[0] || ['general', 0];

  if (highestVal === 0 && topActivities.length === 0) {
    return [
      {
        title: 'Log your first daily commute',
        recommendationText:
          'You have not logged any activities yet. Recording your commute, meals, and household electricity gives EcoTrack real data to estimate your baseline footprint.',
        category: 'transportation',
        impactEstimate: 'Establishes baseline tracking',
      },
      {
        title: 'Set a realistic daily carbon budget',
        recommendationText: `Your current daily target is ${dailyBudget.toFixed(1)} kg CO₂e. Logging three consecutive days will help calibrate whether this budget fits your routine.`,
        category: 'general',
        impactEstimate: 'Supports daily habit streaks',
      },
      {
        title: 'Check your regional grid intensity',
        recommendationText: `EcoTrack applies ${summary.country}'s approximate electricity emission factor automatically when you log kWh usage.`,
        category: 'energy',
        impactEstimate: 'Improves energy accuracy',
      },
      {
        title: 'Explore plant-forward meal swaps',
        recommendationText:
          'Swapping even two high-footprint meals per week for vegetarian or vegan options can substantially lower approximate weekly food emissions.',
        category: 'food',
        impactEstimate: '~2–5 kg CO₂e saved weekly',
      },
    ];
  }

  if (highestCat === 'transportation') {
    recs.push({
      title: 'Shift short solo drives to transit or cycling',
      recommendationText: `Transportation is currently your largest category (~${byCategory.transportation.toFixed(1)} kg CO₂e over 30 days). Replacing even 2 short car trips a week with bus, metro, or cycling lowers estimated emissions meaningfully.`,
      category: 'transportation',
      impactEstimate: '~1.5–3.2 kg CO₂e saved per week',
    });
  } else if (highestCat === 'food') {
    recs.push({
      title: 'Balance high-impact meat portions with plant meals',
      recommendationText: `Food is your highest tracked category (~${byCategory.food.toFixed(1)} kg CO₂e over 30 days). Substituting beef or dairy-heavy meals with legumes, poultry, or plant-based dishes yields immediate approximate savings.`,
      category: 'food',
      impactEstimate: '~3.0–5.9 kg CO₂e per swapped meal',
    });
  } else if (highestCat === 'energy') {
    recs.push({
      title: 'Trim peak household electricity draw',
      recommendationText: `Household energy leads your 30-day footprint (~${byCategory.energy.toFixed(1)} kg CO₂e). Shifting high-load appliances, optimizing thermostat setpoints, and unplugging standby loads reduces daily kWh demand.`,
      category: 'energy',
      impactEstimate: '~10–18% energy footprint reduction',
    });
  }

  if (todayTotal > dailyBudget) {
    recs.push({
      title: 'Bring today back within your daily budget',
      recommendationText: `Today's estimated emissions (${todayTotal.toFixed(2)} kg CO₂e) exceed your ${dailyBudget.toFixed(1)} kg budget. Choosing a zero-emission walk and a plant-based dinner can keep your weekly total (${weeklyTotal.toFixed(1)} / ${weeklyBudget.toFixed(1)} kg) on track.`,
      category: 'general',
      impactEstimate: '~2.0–4.5 kg CO₂e offset opportunity',
    });
  } else {
    recs.push({
      title: 'Protect your daily carbon budget margin',
      recommendationText: `You are currently within today's ${dailyBudget.toFixed(1)} kg CO₂e budget (${todayTotal.toFixed(2)} kg logged). Maintaining this pace keeps your 7-day footprint comfortably below ${weeklyBudget.toFixed(1)} kg.`,
      category: 'general',
      impactEstimate: 'Keeps weekly budget utilization < 90%',
    });
  }

  recs.push({
    title: 'Combine errands into multi-stop trips',
    recommendationText:
      'Cold engine starts use more fuel per kilometer. Grouping local errands into one round-trip or using public transit reduces both trip count and approximate transport emissions.',
    category: 'transportation',
    impactEstimate: '~0.8–1.8 kg CO₂e per combined trip',
  });

  recs.push({
    title: 'Track renewable or low-carbon energy offsets',
    recommendationText:
      'If your utility offers green power plans or rooftop solar, log renewable kWh separately in the Energy Tracker so EcoTrack reflects the lower lifecycle grid factor.',
    category: 'energy',
    impactEstimate: '~0.35+ kg CO₂e saved per kWh shifted',
  });

  return recs.slice(0, 4);
}

export async function generateSustainabilityRecommendations(
  summary: UserActivitySummaryInput
): Promise<AIRecommendationResponse> {
  const groqRecs = await tryGroqRecommendations(summary);
  if (groqRecs) {
    return { recommendations: groqRecs, provider: 'groq' };
  }

  const geminiRecs = await tryGeminiRecommendations(summary);
  if (geminiRecs) {
    return { recommendations: geminiRecs, provider: 'gemini' };
  }

  return {
    recommendations: buildRuleBasedRecommendations(summary),
    provider: 'rule_engine',
  };
}
