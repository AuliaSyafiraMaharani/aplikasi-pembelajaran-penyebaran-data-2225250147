
const BASE_URL = (
  process.env.GEMINI_BASE_URL ||
  "https://generativelanguage.googleapis.com/v1beta/openai"
).replace(/\/$/, "");

const TIMEOUT_MS = 20000;

export class LLMError extends Error {
  constructor(status, publicMessage, detail, retryable = false) {
    super(publicMessage);
    this.status = status;
    this.detail = detail;
    this.retryable = retryable;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestOnce(apiKey, model, messages, options) {
  const body = {
    model,
    messages,
    temperature: options.temperature ?? 0.4,
    max_tokens: options.maxTokens ?? 1200
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    if (!res.ok) {
      const responseText = await res.text().catch(() => "");
      const detail = `Gemini HTTP ${res.status}: ${responseText.slice(0, 500)}`;

      if (res.status === 429 || res.status === 503) {
        throw new LLMError(
          res.status,
          "Gemini sedang sibuk atau kuota sedang penuh. Coba lagi nanti.",
          detail,
          true
        );
      }

      throw new LLMError(
        502,
        "Gemini tidak bisa dihubungi. Periksa konfigurasi API.",
        detail
      );
    }

    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content;

    if (typeof reply !== "string" || !reply.trim()) {
      throw new LLMError(
        502,
        "Balasan Gemini kosong. Coba lagi.",
        JSON.stringify(data).slice(0, 500)
      );
    }

    return reply.trim();

  } catch (err) {
    if (err instanceof LLMError) throw err;

    if (err.name === "AbortError") {
      throw new LLMError(
        504,
        "Gemini terlalu lama menjawab. Coba lagi.",
        "Request timeout",
        true
      );
    }

    throw new LLMError(
      502,
      "Gagal terhubung ke Gemini.",
      String(err)
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function callLLM(messages, options = {}) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new LLMError(
      500,
      "API Gemini belum dikonfigurasi.",
      "GEMINI_API_KEY belum diisi di server/.env"
    );
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  try {
    return await requestOnce(apiKey, model, messages, options);
  } catch (err) {
    throw err;
  }
}
