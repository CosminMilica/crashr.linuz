---
title: "Mental shortcuts"
order: 4
level: psychology
summary: "Prospect theory, present bias, defaults and risk misperception, and what they mean for security design."
topics: ["prospect theory", "present bias", "defaults", "risk perception"]
takeaways:
  - "People feel a loss more than an equal gain, so lures say your account is frozen, not you could win."
  - "Availability and dread skew risk: vivid news makes terrorism seem bigger than disease or road accidents."
  - "Present bias makes updates wait: costs hit now, benefits later; fix it with automatic updates."
  - "Most people keep the defaults, so ship secure ones and make the secure choice the one that needs no action."
  - "Emotion and overload beat reason: scams lead with fear or desire, and cluttered sites make people easier to phish."
---

## Bounded rationality

Classical economics assumes people pick whatever maximises their expected gain, however hard that is to work out. Herbert Simon pointed out that real people have limited time and brainpower, so they use **heuristics** (rules of thumb) that are fast but **biased** in predictable ways. Kahneman and Tversky mapped many of these biases; the field is called **behavioural economics** or decision science. Predictable means exploitable, by marketers and by attackers.

## Prospect theory: losses hurt more

Kahneman and Tversky's **prospect theory** says people feel a loss more strongly than an equal gain. Losing $100 you have hurts more than winning $100 pleases.

<figure class="flow" style="--w: 560px">
  <svg viewBox="0 0 560 300" role="img" aria-label="A value curve. To the right of the origin, gains rise slowly and flatten. To the left, losses fall steeply, so losing 100 dollars feels much worse than winning 100 dollars feels good.">
    <path class="edge" style="stroke-width: 1" d="M20 150H540M280 10V290" />
    <path class="edge" style="stroke-width: 3" d="M280 150C330 100 420 76 520 64" />
    <path class="edge" style="stroke-width: 3" d="M280 150C250 215 170 262 40 280" />
    <text class="edge-label" x="510" y="172">gains</text>
    <text class="edge-label" x="55" y="140">losses</text>
    <text class="edge-label" x="320" y="22">feeling</text>
    <text class="edge-label" x="420" y="56">win $100: a bit happier</text>
    <text class="edge-label" x="130" y="200">lose $100: much worse</text>
  </svg>
  <figcaption>The loss side of the curve is steeper than the gain side</figcaption>
</figure>

So framing an action as *avoiding a loss* makes people take it. That is why so many phishing emails say "your account has been frozen, click here to unlock it".

## Heuristics and risk misperception

| Heuristic or bias | What it is | How it is exploited or misleads |
|---|---|---|
| **Anchoring** | judge from a first number, then adjust too little | a high "original price" makes the scam price look fair |
| **Availability** | judge likelihood by how easily examples come to mind | vivid news makes terrorism seem a bigger risk than disease or road accidents |
| **Seeing is believing** | we doubt what we hear more than what we see | fake screenshots, fake video |
| **Dread of rare disasters** | rare but terrible events get too much weight | security budgets follow headlines, not data |
| **Self-made conclusions** | we trust what we worked out ourselves | a scam that lets the victim "discover" the deal |
| **Control** | we fear less what we control (driving vs flying) | privacy settings that give a feeling of control |
| **Uncertainty** | an unknown risk scares more than a known larger one | fear-driven policy |
| **Satisficing** | take the first "good enough" option | users accept the first prompt that lets them continue |

Psychologist Daniel Gilbert explains why we fear terrorists more than climate change: we evolved to fear hostile intent, it offends our morals, it is sudden, and we notice fast changes more than slow ones.

## Present bias: why patches wait

**Present bias** means the costs we pay now weigh more than benefits that arrive later. A security update costs time and a restart today; its benefit is an attack that might not happen. **Hyperbolic discounting** models this: people discount the future so steeply that "later" almost always wins.

- For years, unpatched software was a major source of compromise.
- Letting people snooze an update with reminders cut ignored prompts from about 90% to about 34% in one study.
- The better fix is to make updates painless enough to be automatic. Browsers, phones and cloud services do this, and automatic updates are now the default on most systems (see [Staying safe]({{ site.baseurl }}{% link _modules/10-07-staying-safe.md %})).

Present bias also helps explain the **privacy paradox**: people say they value privacy, then trade personal data for a small reward now.

## Defaults and nudges

Most people keep whatever the system ships with. In *Nudge* (2008), Thaler and Sunstein showed that the **choice architecture** (which choices you face, in what order, and what happens if you do nothing) steers behaviour without forbidding anything:

| Default | Effect |
|---|---|
| staff enrolled in a pension plan unless they opt out | most stay in |
| organs available for transplant unless the person objected | far more donors than with opt-in |
| sign the "this is true" declaration at the start of a tax form | less cheating than signing at the end |

Defaults cut both ways. A platform can set sharing wide open by default and reset the settings whenever users learn to tighten them. Fine-grained privacy controls add a **control paradox**: the feeling of control makes people share more.

| For defenders | Example |
|---|---|
| ship secure defaults | no default passwords (UK law has banned universal default passwords on consumer connected devices since April 2024) |
| make the secure choice the one that needs no action | automatic updates, MFA on by default |
| don't count on users changing settings | most never will |

> **Note:** "secure by default" has become policy since the book. Regulators and agencies such as CISA now push vendors to ship products secure out of the box instead of leaving hardening to the customer.

## Emotion beats reason

| Effect | What happens | Security lesson |
|---|---|---|
| **Default to intentionality** | when we don't understand a mechanism, we explain events by someone's intent (the **fundamental attribution error**) | teaching customers to parse URLs fails once they are confused; safe defaults work better |
| **Affect heuristic** | emotions are single-threaded and bad at probability; make emotion salient and people stop calculating | scams lead with fear, desire or outrage; malware spreads through porn and poorly kept church websites alike |
| **Cognitive overload** | a tired rational mind hands over to emotion; self-control also tires | a busy, cluttered website makes customers easier to phish |
| **Cognitive dissonance** | admitting you were fooled hurts, so people keep going down a wrong path | victims keep paying; learn to "feel the hustle" and stop when pressure builds |
| **Risk thermostat** | people keep perceived risk constant: seat belts made drivers faster, and pedestrians paid | test security measures in realistic settings, not only in the lab |

> **Key idea:** people weigh losses over gains, the present over the future, and emotion over numbers, and they keep defaults. Attackers frame lures as losses and pressure; defenders should set safe defaults and make the secure option automatic.
