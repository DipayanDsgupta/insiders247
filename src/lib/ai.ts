import { prisma } from "@/lib/prisma";

export type AiProviderName =
  | "anthropic"
  | "gemini"
  | "groq"
  | "openrouter"
  | "builtin";

export interface AiConfigStatus {
  activeProvider: AiProviderName;
  activeModel: string;
  mode: "live-llm" | "builtin";
  source: "database" | "environment" | "none";
  preferredProvider: string;
  hasAnthropicKey: boolean;
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  hasOpenrouterKey: boolean;
}

interface ResolvedAiConfig {
  provider: AiProviderName;
  model: string;
  apiKey: string;
  source: "database" | "environment" | "none";
  preferredProvider: string;
  anthropicKey: string;
  geminiKey: string;
  groqKey: string;
  openrouterKey: string;
}

const DEFAULT_MODELS: Record<Exclude<AiProviderName, "builtin">, string> = {
  anthropic: "claude-3-5-haiku-latest",
  gemini: "gemini-3.8-flash",
  groq: "llama-3.3-70b-versatile",
  openrouter: "meta-llama/llama-3.3-70b-instruct:free",
};

async function resolveAiConfig(): Promise<ResolvedAiConfig> {
  let dbCfg: {
    aiProvider: string | null;
    anthropicApiKey: string | null;
    geminiApiKey: string | null;
    groqApiKey: string | null;
    openrouterApiKey: string | null;
  } | null = null;

  try {
    dbCfg = await prisma.syncConfig.findUnique({
      where: { id: "default" },
      select: {
        aiProvider: true,
        anthropicApiKey: true,
        geminiApiKey: true,
        groqApiKey: true,
        openrouterApiKey: true,
      },
    });
  } catch {
    dbCfg = null;
  }

  const anthropicKey =
    dbCfg?.anthropicApiKey?.trim() || process.env.ANTHROPIC_API_KEY?.trim() || "";
  const geminiKey =
    dbCfg?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || "";
  const groqKey =
    dbCfg?.groqApiKey?.trim() || process.env.GROQ_API_KEY?.trim() || "";
  const openrouterKey =
    dbCfg?.openrouterApiKey?.trim() ||
    process.env.OPENROUTER_API_KEY?.trim() ||
    "";

  const preferred = (dbCfg?.aiProvider || process.env.AI_PROVIDER || "")
    .trim()
    .toLowerCase();

  const hasDb = Boolean(
    dbCfg?.anthropicApiKey?.trim() ||
      dbCfg?.geminiApiKey?.trim() ||
      dbCfg?.groqApiKey?.trim() ||
      dbCfg?.openrouterApiKey?.trim()
  );
  const hasEnv = Boolean(
    process.env.ANTHROPIC_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.GROQ_API_KEY?.trim() ||
      process.env.OPENROUTER_API_KEY?.trim()
  );
  const source: "database" | "environment" | "none" = hasDb
    ? "database"
    : hasEnv
      ? "environment"
      : "none";

  const order: Exclude<AiProviderName, "builtin">[] = [
    "anthropic",
    "gemini",
    "groq",
    "openrouter",
  ];
  const keyMap: Record<Exclude<AiProviderName, "builtin">, string> = {
    anthropic: anthropicKey,
    gemini: geminiKey,
    groq: groqKey,
    openrouter: openrouterKey,
  };

  let provider: AiProviderName = "builtin";
  if (
    preferred &&
    preferred !== "builtin" &&
    (preferred === "anthropic" ||
      preferred === "gemini" ||
      preferred === "groq" ||
      preferred === "openrouter") &&
    keyMap[preferred]
  ) {
    provider = preferred;
  } else {
    for (const candidate of order) {
      if (keyMap[candidate]) {
        provider = candidate;
        break;
      }
    }
  }

  const model =
    provider === "builtin"
      ? "insiders-heuristic-v1"
      : provider === "anthropic"
        ? process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODELS.anthropic
        : provider === "gemini"
          ? process.env.GEMINI_MODEL?.trim() || DEFAULT_MODELS.gemini
          : provider === "groq"
            ? process.env.GROQ_MODEL?.trim() || DEFAULT_MODELS.groq
            : process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODELS.openrouter;

  return {
    provider,
    model,
    apiKey: provider === "builtin" ? "" : keyMap[provider],
    source,
    preferredProvider: preferred,
    anthropicKey,
    geminiKey,
    groqKey,
    openrouterKey,
  };
}

export async function getAiConfigStatus(): Promise<AiConfigStatus> {
  const cfg = await resolveAiConfig();
  return {
    activeProvider: cfg.provider,
    activeModel: cfg.model,
    mode: cfg.provider === "builtin" ? "builtin" : "live-llm",
    source: cfg.source,
    preferredProvider: cfg.preferredProvider,
    hasAnthropicKey: Boolean(cfg.anthropicKey),
    hasGeminiKey: Boolean(cfg.geminiKey),
    hasGroqKey: Boolean(cfg.groqKey),
    hasOpenrouterKey: Boolean(cfg.openrouterKey),
  };
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        // continue
      }
    }
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("Model response did not contain valid JSON.");
  }
}

let cachedDiscoveredGeminiModel: { model: string; expiresAt: number } | null = null;

async function discoverGeminiFlashModel(apiKey: string): Promise<string | null> {
  if (
    cachedDiscoveredGeminiModel &&
    cachedDiscoveredGeminiModel.expiresAt > Date.now()
  ) {
    return cachedDiscoveredGeminiModel.model;
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      models?: Array<{
        name?: string;
        supportedGenerationMethods?: string[];
      }>;
    };
    const candidates = (data.models ?? [])
      .filter((m) =>
        m.supportedGenerationMethods?.includes("generateContent")
      )
      .map((m) => (m.name ?? "").replace(/^models\//, ""))
      .filter((name) => name.startsWith("gemini-"));

    const preferredFlash = candidates
      .filter(
        (n) =>
          n.includes("flash") &&
          !n.includes("lite") &&
          !n.includes("tts") &&
          !n.includes("image")
      )
      .sort()
      .reverse()[0];
    const picked = preferredFlash || candidates[0] || null;
    if (picked) {
      cachedDiscoveredGeminiModel = {
        model: picked,
        expiresAt: Date.now() + 10 * 60 * 1000,
      };
    }
    return picked;
  } catch {
    return null;
  }
}

async function callGeminiModel(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number,
  includeThinkingLow = model.startsWith("gemini-3")
): Promise<{ ok: boolean; status: number; text: string; errText: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const generationConfig: Record<string, unknown> = {
    temperature: 0.3,
    maxOutputTokens: Math.max(maxTokens, 1024),
    responseMimeType: "application/json",
  };
  if (includeThinkingLow) {
    generationConfig.thinkingConfig = { thinkingLevel: "LOW" };
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig,
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (res.status === 400 && includeThinkingLow) {
      return callGeminiModel(
        apiKey,
        model,
        systemPrompt,
        userPrompt,
        maxTokens,
        false
      );
    }
    return { ok: false, status: res.status, text: "", errText };
  }
  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || "")
      .join("")
      .trim() || "";
  return { ok: true, status: res.status, text, errText: "" };
}

async function callProviderRaw(
  cfg: ResolvedAiConfig,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number
): Promise<string> {
  if (cfg.provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": cfg.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: cfg.model,
        max_tokens: maxTokens,
        temperature: 0.3,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
      signal: AbortSignal.timeout(18000),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Anthropic HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    return (
      data.content?.find((b) => b.type === "text")?.text?.trim() || ""
    );
  }

  if (cfg.provider === "gemini") {
    const attempt = await callGeminiModel(
      cfg.apiKey,
      cfg.model,
      systemPrompt,
      userPrompt,
      maxTokens
    );
    if (attempt.ok) return attempt.text;

    if (attempt.status === 404) {
      const fallbackModel = await discoverGeminiFlashModel(cfg.apiKey);
      if (fallbackModel && fallbackModel !== cfg.model) {
        const retry = await callGeminiModel(
          cfg.apiKey,
          fallbackModel,
          systemPrompt,
          userPrompt,
          maxTokens
        );
        if (retry.ok) {
          cfg.model = fallbackModel;
          return retry.text;
        }
        throw new Error(
          `Gemini HTTP ${retry.status}: ${retry.errText.slice(0, 180)}`
        );
      }
    }

    throw new Error(
      `Gemini HTTP ${attempt.status}: ${attempt.errText.slice(0, 180)}`
    );
  }

  // OpenAI-compatible (Groq or OpenRouter)
  const endpoint =
    cfg.provider === "groq"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : "https://openrouter.ai/api/v1/chat/completions";

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${cfg.apiKey}`,
  };
  if (cfg.provider === "openrouter") {
    headers["HTTP-Referer"] = "https://insiders247.com";
    headers["X-Title"] = "Insiders247";
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: cfg.model,
      temperature: 0.3,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(18000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`${cfg.provider} HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || "";
}

export async function runStructuredAi<T>(options: {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  fallback: () => T;
}): Promise<{
  data: T;
  provider: AiProviderName;
  model: string;
  usedLiveLlm: boolean;
  errorDetail?: string;
}> {
  const cfg = await resolveAiConfig();
  if (cfg.provider === "builtin" || !cfg.apiKey) {
    return {
      data: options.fallback(),
      provider: "builtin",
      model: cfg.model,
      usedLiveLlm: false,
    };
  }

  try {
    const raw = await callProviderRaw(
      cfg,
      options.systemPrompt,
      options.userPrompt,
      options.maxTokens ?? 900
    );
    const parsed = extractJsonObject(raw) as T;
    return {
      data: parsed,
      provider: cfg.provider,
      model: cfg.model,
      usedLiveLlm: true,
    };
  } catch (err) {
    return {
      data: options.fallback(),
      provider: "builtin",
      model: "insiders-heuristic-v1",
      usedLiveLlm: false,
      errorDetail: err instanceof Error ? err.message : "AI call failed",
    };
  }
}

export async function testAiConnection(): Promise<{
  ok: boolean;
  provider: AiProviderName;
  model: string;
  latencyMs: number;
  reply?: string;
  errorDetail?: string;
}> {
  const cfg = await resolveAiConfig();
  if (cfg.provider === "builtin" || !cfg.apiKey) {
    return {
      ok: false,
      provider: "builtin",
      model: cfg.model,
      latencyMs: 0,
      errorDetail:
        "No external AI API key is configured yet. Save a free Gemini or Groq key (or Anthropic Claude key) first.",
    };
  }

  const started = Date.now();
  try {
    const raw = await callProviderRaw(
      cfg,
      'Return valid JSON only: {"status":"ok","engine":"ready","message":"short greeting"}',
      "Confirm the AI engine is online for Insiders247.",
      120
    );
    const latencyMs = Date.now() - started;
    const parsed = extractJsonObject(raw) as { message?: string };
    return {
      ok: true,
      provider: cfg.provider,
      model: cfg.model,
      latencyMs,
      reply: parsed.message || raw.slice(0, 140),
    };
  } catch (err) {
    return {
      ok: false,
      provider: cfg.provider,
      model: cfg.model,
      latencyMs: Date.now() - started,
      errorDetail: err instanceof Error ? err.message : "AI test failed",
    };
  }
}
