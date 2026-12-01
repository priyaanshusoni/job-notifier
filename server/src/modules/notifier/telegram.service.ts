import https from "https";
import axios from "axios";
import { CONFIG_PROVIDER } from "../../config";
import { ApiError } from "../../lib/errors";
import { logger } from "../../lib/logger";

const ipv4Agent = new https.Agent({ family: 4, keepAlive: true });
const RETRYABLE_NET_CODES = new Set(["ETIMEDOUT", "ECONNRESET", "EAI_AGAIN", "ECONNABORTED"]);

interface TelegramConfig {
  botToken: string;
  chatId: string;
}

export interface AlertJob {
  title: string;
  company: string;
  location: string;
  salary: string | null;
  source: string;
  score: number;
  reason: string;
  applyLink: string;
}

const TELEGRAM_MESSAGE_LIMIT = 4096;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function send(config: TelegramConfig, html: string) {
  const url = `${CONFIG_PROVIDER.TELEGRAM_API_BASE}/bot${config.botToken}/sendMessage`;
  const payload = {
    chat_id: config.chatId,
    text: html.slice(0, TELEGRAM_MESSAGE_LIMIT),
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };

  let lastError: any;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await axios.post(url, payload, {
        timeout: 20_000,
        httpsAgent: ipv4Agent,
      });
      return;
    } catch (error: any) {
      lastError = error;
      const code = error?.code ?? error?.cause?.code;
      const retryable = !error?.response && (RETRYABLE_NET_CODES.has(code) || /ETIMEDOUT/i.test(error?.message ?? ""));
      if (retryable && attempt < 2) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        continue;
      }
      break;
    }
  }

  logger.error(
    {
      error: lastError?.response?.data ?? lastError?.message,
      code: lastError?.code,
    },
    "Telegram send failed",
  );
  throw ApiError.upstream(
    "Telegram message could not be delivered",
    "TELEGRAM_ERROR",
  );
}

function formatJob(job: AlertJob): string {
  return `💼 <b>${escapeHtml(job.title)}</b>
🏢 ${escapeHtml(job.company)} · 📍 ${escapeHtml(job.location)}
💰 ${escapeHtml(job.salary ?? "Not specified")} · 📌 ${escapeHtml(job.source)}
⭐ Score: ${job.score}/100
💡 ${escapeHtml(job.reason)}
🔗 <a href="${escapeHtml(job.applyLink)}">Apply Now</a>`;
}

export async function sendJobAlert(job: AlertJob, config: TelegramConfig) {
  await send(config, `🚀 <b>New Job Match!</b>\n\n${formatJob(job)}`);
}

/** One combined message per run; splits automatically at Telegram's limit. */
export async function sendJobDigest(jobs: AlertJob[], config: TelegramConfig) {
  if (jobs.length === 0) return;

  const header = `🚀 <b>${jobs.length} new job match${jobs.length > 1 ? "es" : ""} for you</b>\n`;
  let current = header;
  const messages: string[] = [];

  for (const job of jobs) {
    const block = `\n${formatJob(job)}\n`;
    if (current.length + block.length > TELEGRAM_MESSAGE_LIMIT) {
      messages.push(current);
      current = block;
    } else {
      current += block;
    }
  }
  messages.push(current);

  for (const message of messages) {
    await send(config, message);
  }
}

export async function sendTestMessage(config: TelegramConfig) {
  await send(
    config,
    "✅ <b>Job Notifier connected!</b>\nYou will receive your job matches in this chat.",
  );
}
