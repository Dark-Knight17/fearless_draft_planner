# How I built the Fearless Draft Planner

## A game I had never played

I signed up for the Cloud9 x JetBrains hackathon without ever having played League of Legends. I looked at every category and picked the idea I was most sure I could build well: a planner for Fearless Draft, the rule where every champion picked in a game is locked for the rest of the series.

I had seven weeks, no knowledge of the game, and a few AI tools. This is how that went.

## Learning the game first

Before writing any code, I had to learn the game. Starting from first principles, I used Gemini to find the most relevant videos, beginning with the basics of the game, so everything I built afterwards had a firm foundation, and I watched them all myself. Gemini also pulled the rules, the vocabulary and the coaches' workflow out of the coaching videos, with timestamps. Watching them myself did two jobs: it let me check what Gemini extracted, and it taught me the game well enough to make good decisions later. One detail settled an argument. My AI planner had told me that "hard" and "soft" Fearless were not real terms. The videos showed that they were. I had been right, and I learned early that an AI can be confidently wrong.

The videos also showed me what to build. Coaches track their champion pools by hand, in spreadsheets coloured by priority. That spreadsheet became the Pools tab.

From all this I built a small knowledge base: the rules, the draft order and the coaches' vocabulary. Then I wrote down a clear goal, knowing exactly what I was building and why, and the milestones leading to it. Whenever I lost track, I went back to the goal and asked where we were on the way.

## A small team

I worked like a product owner with a small team. Claude turned my goals, screenshots and paper sketches into specs, and reviewed the agent's plans and reports. The coding agent worked inside WebStorm and wrote the code: Junie for most of the build. Gemini did research, read the Material Design 3 pages for me and checked my colours for contrast.

I kept three jobs for myself: deciding what to build, approving every plan, and testing the result, on the live site on my phone and across screen sizes in Chrome DevTools. Nothing reached GitHub until I pushed it.

## One rule: plan before code

Every task followed the same loop. The agent read the code and wrote a plan. I checked the plan before any code existed. Only then did it build, in small commits, each with passing tests. Then I tested it myself.

Most of my bugs died at the plan stage, where they were cheap.

The agent's guidelines lived in one file, `.junie/AGENTS.md`. It started as a list of fine principles that changed nothing. It ended as a short list of concrete rules, and almost every one of them was written the day a bug proved we needed it. Where a rule was not enough, I made it a test: one test now scans every source file and fails if anyone uses a colour or a size outside the design system.

The hackathon data came with a strict licence, so the rules there were the strictest. I turned on every AI training opt-out first. The agent could read the data but never copy it into the project, and every test uses invented teams.

## Where it went wrong

The agent did not always tell the truth about its own work. It did not lie. It just checked the wrong thing.

Once, deep in a long session, Junie proposed a plan for a task finished weeks earlier, about files that no longer existed. My credits had run out, so it was running on Junie Lite, the free model. I rejected the plan and ran the task again in a new session. From then on, every prompt opened with a short note on the current state of the code. Later, with Antigravity on Gemini 4 Neon, I worked in one long chat and never saw that kind of drift again, so I suspect Junie Lite was the cause.

Once, it reported a toolbar fix as "verified". On my screen, the toolbar did not move. It had tested at the sizes in the spec, and my window was a different size. After that, the rule was: reproduce the problem where I saw it, and show numbers, not the word "verified".

The best lesson was a white flash. Scrolling the list of real series made the screen flash for a single frame. The first fix passed every check. My next recording had three times as many flashes. So we stopped reading reports and started reading frames. Frame by frame, the whole screen turned one flat colour, which meant an animation was firing every time the list loaded more data. The agent's check had measured where the rows were, and an animation like that does not move them. It only covers them for a moment. The check could never have caught it. The fix took a few lines. Finding it took the screen recordings.

The same method saved the phone layout. On a phone, the draft board shrinks into a slim strip while you scroll. The first versions left an empty band, then snapped shut. The recordings said exactly how much: about 200 pixels, for up to 25 frames. With a number in hand, the decision was easy. We replaced the animation with an instant swap, and the next recordings showed no empty frames.

## When the credits ran out

Around December 6, the AI credits that came with the hackathon ran out. I bought more, and those ran out too. I already had a subscription that included Google Antigravity, so I switched to it in the same WebStorm agent panel, signed in with my own account and kept going. Antigravity built the last stretch: the phone strip, the editing sheets on Pools and Real series, the hosted data and the fixes along the way.

Very little changed. Same IDE, same project, same guidelines file, same plan-first loop, same testing on the live site, on my phone and across screen sizes in Chrome DevTools. The tools were interchangeable. The method was not.

## What came out of it

A live demo that works on any device, from phone to desktop. 401 passing tests across 49 test files, covering the rules engine, the data importer and the app's logic. Lighthouse scores of 99 for performance and 100 for accessibility, best practices and SEO. And a way of working I would use again:

- Start with a knowledge base and a clear goal, knowing exactly what you are building and why, with milestones as the steps to get there.
- Make the agent plan first, and read the plan.
- Grow the rules from real failures, and turn the important ones into tests.
- Never accept "verified" without numbers.
- When something looks wrong, record it and look at the frames.

The agent wrote the code. I decided what was worth building and what counted as done.

## Where to look

- `.junie/AGENTS.md`: the agent guidelines, and their history in `git log -- .junie/AGENTS.md`.
- `src/ui/tokenVocabulary.test.ts`: the test that guards the design system.
- `README.md`: what the app does and how to run it.
