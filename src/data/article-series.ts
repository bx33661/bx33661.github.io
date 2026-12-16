import type { ArticleSeries } from "@/utils/article-discovery";

// Add a series here with existing, stable article slugs in explicit reading order.
// Hidden/unpublished entries are omitted by the discovery helper, not linked publicly.
export const articleSeries: readonly ArticleSeries[] = [
  {
    title: "AI Agent 安全与自动化审计",
    slugs: [
      "agent-teams",
      "oh-my-vul-1-0",
      "wechat-miniapp-security-audit",
      "threat-modeling-and-trust-boundaries",
      "cybergym-ai-security-agent-benchmark",
      "jev-gemini-decision-security",
    ],
  },
  {
    title: "春秋云境与内网渗透实战",
    slugs: ["brute4road", "tsclient"],
  },
  {
    title: "Web 与网络协议安全",
    slugs: ["bxhttpSplit", "websocket-handshake-message-replay"],
  },
  {
    title: "AI Agent Security & Automated Auditing",
    slugs: [
      "agent-teams-en",
      "oh-my-vul-1-0-en",
      "wechat-miniapp-security-audit-en",
      "threat-modeling-and-trust-boundaries-en",
      "cybergym-ai-security-agent-benchmark-en",
      "jev-gemini-decision-security-en",
    ],
  },
  {
    title: "Chunqiu Cloud & Internal Network Labs",
    slugs: ["brute4road-en", "tsclient-en"],
  },
  {
    title: "Web & Network Protocol Security",
    slugs: ["bxhttpsplit-en", "websocket-handshake-message-replay-en"],
  },
];
