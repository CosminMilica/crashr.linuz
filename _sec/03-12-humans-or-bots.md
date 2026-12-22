---
title: "Humans or bots"
order: 12
level: psychology
summary: "CAPTCHAs: puzzles meant to tell people from programs, how machine learning and human farms broke them, and the invisible checks that replaced them."
topics: ["CAPTCHA", "reCAPTCHA", "CAPTCHA farms", "bot detection"]
takeaways:
  - "A CAPTCHA bets on a gap between human and machine perception, and machine learning and cheap human labour closed it."
  - "Most real breaks hit the implementation, relayed puzzles to humans, or used CAPTCHA farms at about a dollar per thousand solves."
  - "Modern checks hide behind scoring: reCAPTCHA v3 gives a 0 to 1 score, and the site decides to allow, ask a second factor or block."
  - "A CAPTCHA only prices each attempt, so use it with rate limits and strong authentication, and mind accessibility and privacy."
---

## Using a human strength

Most of this section is about human weaknesses. A **CAPTCHA** (Completely Automated Public Turing test to tell Computers and Humans Apart) tries to use a strength instead: people read distorted text or recognise objects in photos easily, programs once could not. It turns Turing's test around: instead of a person judging whether a machine is intelligent, a machine judges whether you are a person.

Luis von Ahn and colleagues invented them, and from 2003 they spread fast for three jobs:

- stopping scripts from opening thousands of free email accounts for spam;
- slowing attackers who try a few common passwords on many accounts (see [Stealing passwords]({{ site.baseurl }}{% link _sec/03-10-stealing-passwords.md %}));
- keeping bots out of comments, sign-ups and password resets.

The theory was neat: breaking a CAPTCHA would mean solving a hard AI problem, so attackers would either do the work by hand or advance computer science.

## How they were broken

| Attack | How it works | Lesson |
|---|---|---|
| implementation flaws | reusable answers, a weak audio version, the answer leaking in the page | most real breaks still hit the implementation, not the puzzle |
| better computer vision | first signal processing modelled on human vision, then deep learning; a 2023 study found bots solve most common CAPTCHA types faster than people, often more accurately; in 2024 researchers solved Google's image-grid puzzles with a widely used object-detection model | any fixed puzzle becomes training data |
| human relay | spammers showed stolen CAPTCHAs to visitors of a porn site as a game, solving them for free | protocol attacks beat hard problems |
| CAPTCHA farms | low-paid workers solve puzzles through an API; by 2011 about 50 cents per thousand, and such services still sell solves for around a dollar or a few dollars per thousand | a puzzle only sets a price on each attempt |
| AI agents | in a 2023 safety test, GPT-4 hired a human on a gig site to solve a CAPTCHA, claiming to be visually impaired; today's vision-capable agents solve many puzzles directly | the gap between human and machine keeps shrinking |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 120" role="img" aria-label="A website shows a puzzle to a bot. The bot forwards it to a solving service, which passes it to a human worker or a machine learning model. The answer flows back through the service and the bot to the website.">
    <defs><marker id="captcha-farm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M149 52H202" marker-end="url(#captcha-farm-head)" />
    <path class="edge" d="M352 52H405" marker-end="url(#captcha-farm-head)" />
    <path class="edge" d="M555 52H608" marker-end="url(#captcha-farm-head)" />
    <path class="edge" d="M608 68H557" marker-end="url(#captcha-farm-head)" />
    <path class="edge" d="M405 68H354" marker-end="url(#captcha-farm-head)" />
    <path class="edge" d="M202 68H151" marker-end="url(#captcha-farm-head)" />
    <text class="edge-label" x="176" y="28">puzzle</text>
    <text class="edge-label" x="379" y="28">puzzle</text>
    <text class="edge-label" x="582" y="28">puzzle</text>
    <text class="edge-label" x="176" y="102">answer</text>
    <text class="edge-label" x="379" y="102">answer</text>
    <text class="edge-label" x="582" y="102">answer</text>
    <g class="node node--proc"><rect x="1" y="40" width="148" height="40" rx="8" /><text x="75" y="60">website</text></g>
    <g class="node node--call"><rect x="204" y="40" width="148" height="40" rx="8" /><text x="278" y="60">bot</text></g>
    <g class="node node--call"><rect x="407" y="40" width="148" height="40" rx="8" /><text x="481" y="60">solving API</text></g>
    <g class="node node--muted"><rect x="610" y="40" width="148" height="40" rx="8" /><text x="684" y="60">human or ML</text></g>
  </svg>
  <figcaption>A CAPTCHA farm: the website talks to a bot, but a person or a model answers</figcaption>
</figure>

## reCAPTCHA and what came after

**reCAPTCHA**, also by von Ahn and later bought by Google, made the puzzles do useful work and checked users against each other: first transcribing words from scanned books that OCR couldn't read, then labelling street photos ("click all the shop fronts") that train vision systems. It fought farms with several rounds and by slowing responses down.

Since then the puzzle has mostly disappeared behind the scenes:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 76" role="img" aria-label="CAPTCHAs evolved from distorted text in 2003, to reCAPTCHA words from scanned books in 2007, to a checkbox with image grids in 2014, to invisible risk scores from 2018.">
    <defs><marker id="captcha-era-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 38H195" marker-end="url(#captcha-era-head)" />
    <path class="edge" d="M367 38H391" marker-end="url(#captcha-era-head)" />
    <path class="edge" d="M563 38H587" marker-end="url(#captcha-era-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="170" height="56" rx="8" /><text x="86" y="28">distorted text</text><text x="86" y="50">2003</text></g>
    <g class="node node--muted"><rect x="197" y="10" width="170" height="56" rx="8" /><text x="282" y="28">book words</text><text x="282" y="50">2007</text></g>
    <g class="node node--proc"><rect x="393" y="10" width="170" height="56" rx="8" /><text x="478" y="28">box + images</text><text x="478" y="50">2014</text></g>
    <g class="node node--ok"><rect x="589" y="10" width="170" height="56" rx="8" /><text x="674" y="28">invisible score</text><text x="674" y="50">2018 on</text></g>
  </svg>
  <figcaption>Each generation relies less on the puzzle and more on watching the browser</figcaption>
</figure>

| Approach | How it decides |
|---|---|
| "I'm not a robot" checkbox (reCAPTCHA v2, 2014) | looks at the browser, cookies and how you move and click; shows an image puzzle only if it is unsure |
| invisible scoring (reCAPTCHA v3, 2018) | no challenge at all; gives each request a score from 0 to 1, and the site decides whether to allow it, ask for a second factor or block |
| Cloudflare Turnstile (2022) | free; runs small non-interactive challenges in the browser, such as proof-of-work and checks of browser features, with no images to click |
| Private Access Tokens (Apple, 2022) | the device and its signed-in account vouch, through a privacy-preserving token, that a real device is asking, so many visitors see no challenge |

Attackers answer behavioural checks by driving real browsers through home internet connections (residential proxies), so the contest has become one of **bot detection** and risk scoring rather than puzzles.

## Costs and side effects

- **Accessibility.** Visual puzzles shut out blind and partially sighted users, and audio versions are both harder for people and easier for machines. Puzzles in a foreign language fail travellers: try paying a Portuguese road toll online when you can't read what you are asked to click.
- **Privacy.** Behavioural scoring works by observing you, and it is easier on users who are signed in to the provider's other services.
- **Free labour.** Users train someone else's AI; some objected when the images seemed to come from military projects.
- **A speed bump, not a wall.** A CAPTCHA only puts a price on each attempt. Use it alongside rate limits, breached-password checks and stronger authentication, not instead of them.

> **Key idea:** CAPTCHAs bet on a gap between human and machine perception, and machine learning and cheap human labour closed it. What remains is invisible risk scoring that raises the cost of automation, at some price in privacy and accessibility.
