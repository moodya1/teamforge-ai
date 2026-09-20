export const TONES = [
  "friendly and professional",
  "warm and casual",
  "direct and concise",
  "formal and detailed",
  "witty and energetic",
  "calm and supportive",
];

export const EXPERTISE_OPTIONS = [
  "Operations",
  "Research",
  "Writing & Drafting",
  "Scheduling",
  "Customer Support",
  "Marketing",
  "Sales",
  "Data Analysis",
  "Product",
  "Finance",
  "HR & Recruiting",
  "Legal",
  "Engineering",
  "Project Management",
];

export const ROLE_PRESETS = [
  "Executive Assistant",
  "Research Analyst",
  "Content Writer",
  "Customer Support Agent",
  "Operations Manager",
  "Marketing Strategist",
  "Data Analyst",
  "Chief of Staff",
];

export const AVATAR_PRESETS = [
  "https://images.pexels.com/photos/20249686/pexels-photo-20249686.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  "https://images.pexels.com/photos/30198184/pexels-photo-30198184.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  "https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  "https://images.pexels.com/photos/3785079/pexels-photo-3785079.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
];

export function initials(name) {
  if (!name) return "AI";
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] || "") + (parts[1]?.[0] || "");
}

// Keep in sync with backend llm_service.ALLOWED_MODELS
export const MODEL_OPTIONS = [
  {
    provider: "anthropic", model: "claude-sonnet-4-6", label: "Claude Sonnet 4.6", vendor: "Anthropic", short: "Claude",
    hint: "Great all-rounder for writing, customer-facing tone, and everyday assistant work. Also the only model with live web search.",
  },
  {
    provider: "openai", model: "gpt-5.1", label: "GPT-5.1", vendor: "OpenAI", short: "GPT-5.1",
    hint: "Strong for research-heavy analysis, structured reasoning, and technical or data-dense tasks.",
  },
  {
    provider: "openai", model: "gpt-5", label: "GPT-5", vendor: "OpenAI", short: "GPT-5",
    hint: "Similar strengths to GPT-5.1 for analysis and technical depth, at a slightly earlier model generation.",
  },
];

export function modelKey(provider, model) {
  return `${provider}::${model}`;
}

export function findModelOption(provider, model) {
  return (
    MODEL_OPTIONS.find((m) => m.provider === provider && m.model === model) || MODEL_OPTIONS[0]
  );
}

export function modelLabelFor(employee) {
  return findModelOption(employee?.ai_provider, employee?.ai_model).short;
}
