# 🎲 Spin the Spice

A weekend challenge generator. Don't know what to do this weekend? Spin the wheel, get a fresh step-by-step challenge, actually do it. Never repeats.

## What it does

- **Spin the wheel** → lands on a category (Create / Move / Learn / Connect / Rest / Wildcard)
- **Get a spice card** → a fresh challenge with title, description, constraint chips, and a step-by-step checklist
- **Tick off steps as you do them** → progress bar fills up
- **Mark complete** → rate it 1–5 stars, add a one-line reflection
- **History grows** → your past weekends, with the notes you wrote

## Features

- 🎲 6 categories, 77 curated challenges, 5–8 steps each
- ♾️ Never repeats — weighted random that avoids your last 30 completions and balances across categories
- 🎯 Smart filters — time, budget, crew size, location
- 🎁 Auto-twists — 25% of spins add a fun constraint overlay (e.g. "do it phone-free")
- 🔥 Streak counter — rewards weekend-after-weekend consistency
- 🌙 Dark mode
- 💾 All state in localStorage — no backend, no signup
- 📱 Mobile-first
- ♿ Accessible — keyboard nav, reduced-motion support, aria labels

## Run it

It's a static site. Two ways:

```bash
# Option 1: open the file directly
open index.html   # macOS
xdg-open index.html  # Linux

# Option 2: serve it (recommended)
python3 -m http.server 8000
# then visit http://localhost:8000
```

## File layout

```
weekend-spice/
├── index.html              # entry point
├── README.md
├── css/
│   ├── base.css            # variables, reset, typography, layout
│   ├── components.css      # wheel, spice card, checklist, buttons, modal
│   └── animations.css      # keyframes, confetti, toast
└── js/
    ├── challenges-1.js     # CREATE + MOVE pool (30 challenges)
    ├── challenges-2.js     # LEARN + CONNECT pool (27 challenges)
    ├── challenges-3.js     # REST + WILDCARD pool (25 challenges)
    ├── challenges.js       # aggregator → window.CHALLENGES
    ├── storage.js          # localStorage wrapper
    ├── generator.js        # never-repeat + filter + twist logic
    ├── ui.js               # DOM + animation helpers
    └── app.js              # wiring + event handlers
```

All files stay under 500 lines (intentional — easier to grok, easier to edit).

## Add a challenge

Open any `js/challenges-N.js` and append an array:

```js
['your-id', 'Your challenge title',
  'create',     // category: create | move | learn | connect | rest | wildcard
  '✨',         // emoji
  'short',      // duration: short (<1h) | half | full
  'free',       // budget: free | low | med | high
  'solo',       // social: solo | duo | group | any
  'anywhere',   // location: home | outdoor | anywhere
  'One-line description that makes the challenge feel inviting.',
  ['Step one', 'Step two', 'Step three'],  // 5–8 steps
  ['optional twist 1', 'optional twist 2'] // 0–3 twists
]
```

## Reset state

In the browser console:

```js
__spice.reset()    // clear localStorage and reload
__spice.export()   // see your state as JSON
```

## Ideas for v2

- Share-as-link: serialize the current challenge into the URL
- Photo proof: upload a small thumbnail to attach to completed challenges
- Push notification on Saturday morning: "Your weekend is waiting"
- Procedural challenge generation once the pool is exhausted
- Export history as a yearly "weekend journal"
