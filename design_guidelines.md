{
  "brand": {
    "name": "Digital Employee Workspace",
    "design_personality": [
      "premium SaaS (Linear/Notion bar)",
      "warm-human colleague presence (avatar + status)",
      "high information density without feeling cramped",
      "quiet confidence: neutral surfaces + one crisp accent",
      "tooling transparency: streaming, citations, docs, tasks feel first-class"
    ],
    "north_star": "A calm, trustworthy workspace where an AI colleague feels present and productive—never toy-like."
  },

  "layout_system": {
    "primary_layout": {
      "desktop": {
        "pattern": "3-column",
        "columns": {
          "left_sidebar": "threads/projects + employee mini-profile",
          "center": "chat stream + composer + doc upload",
          "right_panel": "tabs: Tasks / Memory / Documents"
        },
        "grid": "CSS grid: grid-cols-[280px_minmax(0,1fr)_360px] xl:grid-cols-[300px_minmax(0,1fr)_400px]",
        "max_content_width": "Chat message content max-w-[72ch] (keep readability); allow artifacts/cards to go wider when needed.",
        "borders": "Use hairline borders (border-border) to separate columns; avoid heavy shadows."
      },
      "tablet": {
        "pattern": "2-column",
        "behavior": "Right panel collapses into a Sheet/Drawer (shadcn Sheet) triggered by a top-right button. Sidebar remains resizable/collapsible.",
        "grid": "grid-cols-[260px_minmax(0,1fr)]"
      },
      "mobile": {
        "pattern": "stacked",
        "behavior": "Default to chat. Sidebar and right panel become Sheets. Provide a bottom bar with: Threads, Tasks, Memory, Docs.",
        "safe_areas": "Use pb-[env(safe-area-inset-bottom)] for composer container."
      }
    },

    "spacing": {
      "rule": "Use 2–3x more spacing than feels comfortable; rely on whitespace instead of shadows.",
      "tokens_px": {
        "space-1": 4,
        "space-2": 8,
        "space-3": 12,
        "space-4": 16,
        "space-5": 20,
        "space-6": 24,
        "space-8": 32,
        "space-10": 40
      },
      "chat_vertical_rhythm": "Message groups: gap-4; within a message: gap-2; code blocks: mt-3 mb-3."
    },

    "resizable_panels": {
      "component": "/app/frontend/src/components/ui/resizable.jsx",
      "usage": "Make left sidebar resizable on desktop; keep min 240px max 360px. Right panel fixed width but collapsible.",
      "testids": {
        "sidebar-resize-handle": "sidebar-resize-handle"
      }
    }
  },

  "typography": {
    "font_pairing": {
      "display": {
        "family": "Space Grotesk",
        "fallback": "ui-sans-serif, system-ui",
        "usage": "H1/H2, section titles, onboarding hero"
      },
      "body": {
        "family": "Inter",
        "fallback": "ui-sans-serif, system-ui",
        "usage": "UI labels, chat, tables"
      },
      "mono": {
        "family": "Source Code Pro",
        "fallback": "ui-monospace, SFMono-Regular",
        "usage": "code blocks, citations ids"
      }
    },
    "implementation": {
      "google_fonts": [
        "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&family=Source+Code+Pro:wght@400;500;600&display=swap"
      ],
      "tailwind_notes": "Set in index.css: body { font-family: var(--font-body); } and headings use font-display utility."
    },
    "scale": {
      "h1": "text-4xl sm:text-5xl lg:text-6xl font-display font-semibold tracking-tight",
      "h2": "text-base md:text-lg text-muted-foreground",
      "h3": "text-lg font-display font-semibold",
      "body": "text-sm md:text-base",
      "small": "text-xs text-muted-foreground",
      "chat_message": "text-sm leading-6",
      "sidebar_item": "text-sm font-medium"
    }
  },

  "color_system": {
    "direction": "Warm-neutral canvas + deep forest ink + ocean-teal utility + chartreuse micro-accent. No purple. Gradients only as subtle section background overlays (<20% viewport).",

    "palette_hex": {
      "canvas": "#F6F5F1",
      "paper": "#FCFCFC",
      "ink": "#0E1B16",
      "ink_soft": "#1F2E28",
      "border": "#E6E2D9",
      "muted": "#F0EEE8",
      "muted_2": "#E9E6DE",

      "primary_forest": "#043F2E",
      "primary_forest_hover": "#0B5A42",

      "accent_chartreuse": "#C8F169",
      "accent_chartreuse_hover": "#B7EA4E",

      "teal": "#1FA6A0",
      "teal_hover": "#178B86",

      "warning": "#B45309",
      "danger": "#B42318",
      "success": "#1F7A4D",

      "focus_ring": "#1FA6A0"
    },

    "shadcn_hsl_tokens": {
      "note": "Update /app/frontend/src/index.css :root and .dark with these HSL values (convert from hex as needed). Keep semantic names; do not rely on defaults.",
      "light": {
        "--background": "40 20% 96%",
        "--foreground": "160 25% 8%",
        "--card": "0 0% 99%",
        "--card-foreground": "160 25% 8%",
        "--popover": "0 0% 99%",
        "--popover-foreground": "160 25% 8%",
        "--primary": "160 88% 13%",
        "--primary-foreground": "40 20% 96%",
        "--secondary": "40 18% 93%",
        "--secondary-foreground": "160 25% 12%",
        "--muted": "40 18% 93%",
        "--muted-foreground": "160 10% 38%",
        "--accent": "74 84% 68%",
        "--accent-foreground": "160 25% 10%",
        "--destructive": "0 72% 45%",
        "--destructive-foreground": "0 0% 98%",
        "--border": "40 14% 88%",
        "--input": "40 14% 88%",
        "--ring": "178 68% 38%",
        "--radius": "0.75rem"
      },
      "dark": {
        "--background": "160 18% 7%",
        "--foreground": "40 20% 96%",
        "--card": "160 18% 9%",
        "--card-foreground": "40 20% 96%",
        "--popover": "160 18% 9%",
        "--popover-foreground": "40 20% 96%",
        "--primary": "74 84% 68%",
        "--primary-foreground": "160 18% 10%",
        "--secondary": "160 14% 14%",
        "--secondary-foreground": "40 20% 96%",
        "--muted": "160 14% 14%",
        "--muted-foreground": "40 10% 70%",
        "--accent": "178 68% 38%",
        "--accent-foreground": "160 18% 10%",
        "--destructive": "0 62% 38%",
        "--destructive-foreground": "0 0% 98%",
        "--border": "160 12% 18%",
        "--input": "160 12% 18%",
        "--ring": "178 68% 38%"
      }
    },

    "gradients_and_texture": {
      "allowed_usage": "Only for hero/onboarding header background or subtle column header strip. Must be <20% viewport.",
      "safe_gradients": [
        "radial-gradient(1200px circle at 20% 10%, rgba(31,166,160,0.14), transparent 55%)",
        "radial-gradient(900px circle at 80% 0%, rgba(200,241,105,0.18), transparent 50%)"
      ],
      "noise_overlay": {
        "css": "background-image: url('https://images.unsplash.com/photo-1604147706283-d7119b5b822c?auto=compress&cs=tinysrgb&w=1200'); background-size: cover; mix-blend-mode: multiply; opacity: 0.06;",
        "note": "Use as a pseudo-element overlay on the app shell only (not inside cards)."
      }
    }
  },

  "components": {
    "shadcn_primary_components": {
      "button": "/app/frontend/src/components/ui/button.jsx",
      "input": "/app/frontend/src/components/ui/input.jsx",
      "textarea": "/app/frontend/src/components/ui/textarea.jsx",
      "avatar": "/app/frontend/src/components/ui/avatar.jsx",
      "badge": "/app/frontend/src/components/ui/badge.jsx",
      "card": "/app/frontend/src/components/ui/card.jsx",
      "tabs": "/app/frontend/src/components/ui/tabs.jsx",
      "scroll_area": "/app/frontend/src/components/ui/scroll-area.jsx",
      "separator": "/app/frontend/src/components/ui/separator.jsx",
      "sheet": "/app/frontend/src/components/ui/sheet.jsx",
      "dialog": "/app/frontend/src/components/ui/dialog.jsx",
      "dropdown_menu": "/app/frontend/src/components/ui/dropdown-menu.jsx",
      "tooltip": "/app/frontend/src/components/ui/tooltip.jsx",
      "skeleton": "/app/frontend/src/components/ui/skeleton.jsx",
      "sonner_toast": "/app/frontend/src/components/ui/sonner.jsx",
      "resizable": "/app/frontend/src/components/ui/resizable.jsx",
      "calendar": "/app/frontend/src/components/ui/calendar.jsx",
      "command": "/app/frontend/src/components/ui/command.jsx"
    },

    "app_shell": {
      "top_bar": {
        "style": "Sticky, 56px height, subtle border-b, background: bg-background/80 backdrop-blur supports.",
        "elements": [
          "Workspace name + breadcrumb",
          "Employee presence pill (Online/Thinking/Busy)",
          "Right-panel toggle button (tablet/mobile)",
          "Theme toggle (optional)"
        ],
        "testids": {
          "presence-pill": "presence-pill",
          "right-panel-toggle": "right-panel-toggle"
        }
      },
      "sidebar": {
        "style": "Muted surface (bg-muted/40) with inner padding p-3; section headers uppercase tracking-wide text-xs.",
        "thread_item": {
          "default": "rounded-lg px-3 py-2 hover:bg-muted focus-visible:ring-2 ring-ring",
          "active": "bg-card border border-border",
          "meta": "Show unread dot + last activity time"
        },
        "testids": {
          "new-thread-button": "new-thread-button",
          "thread-list": "thread-list",
          "thread-list-item": "thread-list-item"
        }
      }
    },

    "onboarding_hire": {
      "layout": "Split-screen on desktop: left = brand + benefits + subtle gradient/noise; right = persona form card. On mobile: stacked.",
      "form": {
        "fields": [
          "Employee name",
          "Role/title",
          "Tone/personality (Select)",
          "Expertise tags (multi-select via Command)",
          "Avatar picker (upload + presets)",
          "Memory seed (Textarea)"
        ],
        "components": [
          "Card",
          "Input",
          "Select",
          "Textarea",
          "Command",
          "Dialog (avatar picker)",
          "Badge (selected expertise)"
        ],
        "primary_cta": "Hire employee",
        "microcopy": "Explain privacy + memory scope in small muted text"
      },
      "testids": {
        "hire-form": "hire-form",
        "hire-form-submit-button": "hire-form-submit-button",
        "employee-name-input": "employee-name-input",
        "employee-role-input": "employee-role-input",
        "employee-tone-select": "employee-tone-select",
        "employee-expertise-command": "employee-expertise-command",
        "employee-avatar-picker": "employee-avatar-picker"
      }
    },

    "chat": {
      "message_list": {
        "container": "Use ScrollArea; keep padding px-4 md:px-6 py-6; background stays canvas.",
        "grouping": "Group consecutive messages by author; show avatar only on first in group; show timestamp on hover.",
        "max_width": "prose max-w-[72ch] for markdown text; allow tables/code to overflow with horizontal scroll."
      },
      "bubbles": {
        "user": {
          "surface": "bg-card border border-border",
          "shape": "rounded-2xl rounded-tr-md",
          "text": "text-foreground",
          "meta": "Right aligned; keep comfortable padding px-4 py-3"
        },
        "assistant": {
          "surface": "bg-muted/60 border border-border",
          "shape": "rounded-2xl rounded-tl-md",
          "accent": "Left border accent: border-l-2 border-l-[color:var(--teal)] (use teal token)"
        },
        "system": {
          "surface": "bg-transparent",
          "text": "text-muted-foreground text-xs",
          "usage": "tool calls, status updates"
        }
      },
      "streaming_state": {
        "typing_indicator": {
          "style": "3 dots with staggered opacity + translateY; placed inline at end of assistant message.",
          "css": "@keyframes dotPulse {0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-2px)}}",
          "tailwind": "inline-flex items-center gap-1 ml-2",
          "dot": "h-1.5 w-1.5 rounded-full bg-foreground/40"
        },
        "caret": "Optional blinking caret block after last token: w-[6px] h-[16px] bg-foreground/40 animate-pulse",
        "controls": {
          "stop_button": "Always visible during streaming; ghost button with icon; placed in composer right side.",
          "autoscroll": "Auto-scroll to bottom unless user scrolls up; show 'Jump to latest' pill when paused."
        },
        "testids": {
          "chat-message-list": "chat-message-list",
          "chat-composer": "chat-composer",
          "chat-send-button": "chat-send-button",
          "chat-stop-button": "chat-stop-button",
          "jump-to-latest": "jump-to-latest",
          "typing-indicator": "typing-indicator"
        }
      },
      "composer": {
        "layout": "Sticky bottom composer with subtle top border; textarea autosize (min 44px max 160px).",
        "attachments": "Doc upload button + list of attached docs chips.",
        "states": "Disabled while streaming unless Stop is available; show token counter optional.",
        "testids": {
          "doc-upload-button": "doc-upload-button",
          "composer-textarea": "composer-textarea"
        }
      },
      "markdown": {
        "rules": [
          "Use readable prose styles; avoid giant headings inside chat",
          "Code blocks: bg-background border border-border rounded-lg p-3 font-mono text-xs overflow-x-auto",
          "Links: underline decoration-teal/40 hover:decoration-teal"
        ]
      },
      "citations": {
        "pattern": "Collapsible citations area under assistant message (Accordion). Each citation is a compact row with favicon placeholder + title + domain.",
        "testids": {
          "citations-accordion": "citations-accordion",
          "citation-item": "citation-item"
        }
      }
    },

    "right_panel": {
      "tabs": {
        "labels": ["Tasks", "Memory", "Documents"],
        "style": "TabsList sticky top inside panel; bg-background/80 backdrop-blur; border-b.",
        "testids": {
          "right-panel-tabs": "right-panel-tabs",
          "right-panel-tab-tasks": "right-panel-tab-tasks",
          "right-panel-tab-memory": "right-panel-tab-memory",
          "right-panel-tab-documents": "right-panel-tab-documents"
        }
      },
      "tasks_board": {
        "layout": "3 columns (todo/in-progress/done) using CSS grid; on mobile becomes horizontal scroll with snap.",
        "card": {
          "style": "bg-card border border-border rounded-xl p-3 hover:border-foreground/20",
          "meta": "Show due date badge + assignee avatar",
          "drag_drop": "Optional later; for now use dropdown status change with micro-animation"
        },
        "status_badges": {
          "todo": "bg-muted text-foreground",
          "in_progress": "bg-[color:rgba(31,166,160,0.14)] text-[color:#178B86]",
          "done": "bg-[color:rgba(31,122,77,0.14)] text-[color:#1F7A4D]"
        },
        "micro_interactions": {
          "move": "When status changes: animate card with translateY(2px)->0 and fade-in (Framer Motion recommended).",
          "empty_column": "Show dashed border placeholder with CTA 'Add task'"
        },
        "testids": {
          "task-board": "task-board",
          "task-card": "task-card",
          "task-create-button": "task-create-button",
          "task-status-select": "task-status-select"
        }
      },
      "memory_panel": {
        "pattern": "Editable notes list with sections (About user, Business, Preferences). Each item has inline edit (Textarea) + save.",
        "style": "Use Card sections; keep dense but breathable.",
        "testids": {
          "memory-panel": "memory-panel",
          "memory-item": "memory-item",
          "memory-item-edit-button": "memory-item-edit-button",
          "memory-item-save-button": "memory-item-save-button"
        }
      },
      "documents_panel": {
        "pattern": "List of uploaded docs scoped to thread; each row shows type badge (PDF/DOCX/TXT), name, size, remove.",
        "components": ["Table", "Badge", "DropdownMenu"],
        "testids": {
          "documents-panel": "documents-panel",
          "document-row": "document-row",
          "document-remove-button": "document-remove-button"
        }
      }
    },

    "employee_profile_settings": {
      "layout": "Centered settings page with left nav (optional) and main form; keep max-w-3xl.",
      "components": ["Card", "Tabs", "Input", "Textarea", "Select", "Avatar"],
      "testids": {
        "employee-settings": "employee-settings",
        "employee-settings-save-button": "employee-settings-save-button"
      }
    },

    "empty_loading_error_states": {
      "empty": {
        "style": "Illustration-lite: use avatar + short headline + 1 CTA. Avoid big cartoons.",
        "examples": [
          "No thread selected → 'Pick a project to start' + New thread button",
          "No documents → 'Upload a doc to ground answers' + Upload button"
        ]
      },
      "loading": {
        "skeleton": "Use shadcn Skeleton for message rows and task cards; shimmer should be subtle (opacity 0.35).",
        "testids": {
          "loading-skeleton": "loading-skeleton"
        }
      },
      "error": {
        "pattern": "Inline Alert with retry button; keep copy actionable.",
        "components": ["Alert", "Button"],
        "testids": {
          "error-alert": "error-alert",
          "retry-button": "retry-button"
        }
      }
    }
  },

  "buttons_inputs": {
    "button_style": {
      "tone": "Luxury / Elegant (slim, tall, rounded 10–12px)",
      "tokens": {
        "--btn-radius": "12px",
        "--btn-height": "44px",
        "--btn-shadow": "0 1px 0 rgba(14,27,22,0.06)",
        "--btn-press": "scale(0.98)"
      },
      "variants": {
        "primary": "bg-primary text-primary-foreground hover:bg-[color:#0B5A42]",
        "secondary": "bg-card border border-border hover:bg-muted",
        "ghost": "hover:bg-muted/70",
        "danger": "bg-[color:#B42318] text-white hover:bg-[color:#8F1D14]"
      },
      "focus": "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    },
    "inputs": {
      "style": "Inputs should feel like paper: bg-card, border-border, rounded-lg, placeholder muted.",
      "focus": "ring-ring (teal) + subtle bg shift",
      "testids": {
        "generic-input": "generic-input",
        "generic-textarea": "generic-textarea"
      }
    }
  },

  "motion_microinteractions": {
    "principles": [
      "Motion communicates state: streaming, saving, moved task, uploaded doc",
      "Prefer opacity/translate/scale; keep durations short",
      "Respect prefers-reduced-motion"
    ],
    "durations": {
      "fast": "120ms",
      "base": "180ms",
      "slow": "260ms"
    },
    "easings": {
      "standard": "cubic-bezier(0.2, 0.8, 0.2, 1)",
      "emphasized": "cubic-bezier(0.2, 1, 0.2, 1)"
    },
    "recommended_library": {
      "name": "framer-motion",
      "install": "npm i framer-motion",
      "usage": "Animate message entrance, task card moves, panel transitions. Keep it subtle."
    },
    "do_not": [
      "Do not use transition: all",
      "Do not animate layout constantly; only on user-triggered changes"
    ]
  },

  "accessibility": {
    "contrast": "Meet WCAG AA. Ink on canvas is high contrast; ensure muted text still readable.",
    "focus": "Always visible focus ring (teal).",
    "keyboard": "Sidebar navigation, message actions, tabs, dialogs must be keyboard accessible (shadcn defaults help).",
    "aria": "Add aria-labels for icon-only buttons (send, stop, upload).",
    "reduced_motion": "Disable typing dot bounce and heavy transitions when prefers-reduced-motion is set."
  },

  "image_urls": {
    "employee_avatar_presets": [
      {
        "category": "avatar",
        "description": "Preset avatar option 1 (neutral headshot).",
        "url": "https://images.pexels.com/photos/20249686/pexels-photo-20249686.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
      },
      {
        "category": "avatar",
        "description": "Preset avatar option 2 (studio portrait).",
        "url": "https://images.pexels.com/photos/30198184/pexels-photo-30198184.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
      }
    ],
    "background_texture": [
      {
        "category": "texture",
        "description": "Subtle paper/plaster texture for app shell overlay (very low opacity).",
        "url": "https://images.unsplash.com/photo-1604147706283-d7119b5b822c?auto=compress&cs=tinysrgb&w=1200"
      },
      {
        "category": "texture",
        "description": "Neutral paper texture alternative for onboarding split background.",
        "url": "https://images.pexels.com/photos/7599590/pexels-photo-7599590.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
      }
    ]
  },

  "libraries": {
    "icons": {
      "preferred": "lucide-react (already typical with shadcn)",
      "note": "Do not use emoji icons."
    },
    "markdown": {
      "recommend": "react-markdown + remark-gfm",
      "note": "Render citations and code blocks with custom components."
    },
    "drag_drop_optional": {
      "recommend": "@dnd-kit/core",
      "note": "Only if implementing true kanban drag/drop; otherwise status select is fine."
    }
  },

  "instructions_to_main_agent": [
    "Remove CRA demo styles in App.css; do not center the app container.",
    "Update index.css design tokens (HSL vars) to match this palette; keep both light and dark themes.",
    "Implement the 3-column layout with Resizable for sidebar and Tabs for right panel.",
    "Chat must support streaming: show typing indicator immediately, keep Stop button active, and implement auto-scroll pause with 'Jump to latest'.",
    "All interactive + key informational elements must include data-testid attributes (kebab-case).",
    "Use shadcn components from /src/components/ui only for dropdowns, dialogs, tabs, calendar, etc.",
    "Keep gradients minimal and only as subtle background overlays (<20% viewport)."
  ],

  "General UI UX Design Guidelines": "- You must **not** apply universal transition. Eg: `transition: all`. This results in breaking transforms. Always add transitions for specific interactive elements like button, input excluding transforms\n    - You must **not** center align the app container, ie do not add `.App { text-align: center; }` in the css file. This disrupts the human natural reading flow of text\n   - NEVER: use AI assistant Emoji characters like`🤖🧠💭💡🔮🎯📚🎭🎬🎪🎉🎊🎁🎀🎂🍰🎈🎨🎰💰💵💳🏦💎🪙💸🤑📊📈📉💹🔢🏆🥇 etc for icons. Always use **FontAwesome cdn** or **lucid-react** library already installed in the package.json\n\n **GRADIENT RESTRICTION RULE**\nNEVER use dark/saturated gradient combos (e.g., purple/pink) on any UI element.  Prohibited gradients: blue-500 to purple 600, purple 500 to pink-500, green-500 to blue-500, red to pink etc\nNEVER use dark gradients for logo, testimonial, footer etc\nNEVER let gradients cover more than 20% of the viewport.\nNEVER apply gradients to text-heavy content or reading areas.\nNEVER use gradients on small UI elements (<100px width).\nNEVER stack multiple gradient layers in the same viewport.\n\n**ENFORCEMENT RULE:**\n    • Id gradient area exceeds 20% of viewport OR affects readability, **THEN** use solid colors\n\n**How and where to use:**\n   • Section backgrounds (not content backgrounds)\n   • Hero section header content. Eg: dark to light to dark color\n   • Decorative overlays and accent elements only\n   • Hero section with 2-3 mild color\n   • Gradients creation can be done for any angle say horizontal, vertical or diagonal\n\n- For AI chat, voice application, **do not use purple color. Use color like light green, ocean blue, peach orange etc**\n\n</Font Guidelines>\n\n- Every interaction needs micro-animations - hover states, transitions, parallax effects, and entrance animations. Static = dead. \n   \n- Use 2-3x more spacing than feels comfortable. Cramped designs look cheap.\n\n- Subtle grain textures, noise overlays, custom cursors, selection states, and loading animations: separates good from extraordinary.\n   \n- Before generating UI, infer the visual style from the problem statement (palette, contrast, mood, motion) and immediately instantiate it by setting global design tokens (primary, secondary/accent, background, foreground, ring, state colors), rather than relying on any library defaults. Don't make the background dark as a default step, always understand problem first and define colors accordingly\n    Eg: - if it implies playful/energetic, choose a colorful scheme\n           - if it implies monochrome/minimal, choose a black–white/neutral scheme\n\n**Component Reuse:**\n\t- Prioritize using pre-existing components from src/components/ui when applicable\n\t- Create new components that match the style and conventions of existing components when needed\n\t- Examine existing components to understand the project's component patterns before creating new ones\n\n**IMPORTANT**: Do not use HTML based component like dropdown, calendar, toast etc. You **MUST** always use `/app/frontend/src/components/ui/ ` only as a primary components as these are modern and stylish component\n\n**Best Practices:**\n\t- Use Shadcn/UI as the primary component library for consistency and accessibility\n\t- Import path: ./components/[component-name]\n\n**Export Conventions:**\n\t- Components MUST use named exports (export const ComponentName = ...)\n\t- Pages MUST use default exports (export default function PageName() {...})\n\n**Toasts:**\n  - Use `sonner` for toasts\"\n  - Sonner component are located in `/app/src/components/ui/sonner.tsx`\n\nUse 2–4 color gradients, subtle textures/noise overlays, or CSS-based noise to avoid flat visuals."
}
