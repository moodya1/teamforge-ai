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
