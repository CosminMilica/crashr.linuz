---
title: "Fear & terrorism"
order: 5
level: surveillance
summary: "What the book says about political violence: it follows money more than grievance, fear distorts risk, institutions and media profit from overreaction, and calm, evidence-led policy works better than security theatre."
topics: ["terrorism", "security theatre", "affect heuristic", "public choice"]
takeaways:
  - "Cutting a rebellion's money predicts its end better than grievance does, and many recruits join for belonging."
  - "Fear beats arithmetic: after 9/11 many chose to drive, and extra road deaths followed."
  - "Officials, politicians, media and vendors each gain from overreaction, so nobody has to be wicked to get bad policy."
  - "Security theatre costs more than the harm it prevents; ask what else the same budget could buy."
  - "Pandemics got far less spending than terrorism, partly because anti-terror measures were visible."
---

Talk of terrorism drove much of the surveillance policy in the last two decades, so a security engineer needs to understand it. This module follows the book's policy argument. It contains no operational detail about attacks, and it presents contested political questions as the book's view, not as settled fact.

## What feeds political violence

Political violence is old, and so is terror used to cow a population. The book draws three points from the history, and says plainly that they are partly good news.

| Point | The book's evidence | What follows |
|---|---|---|
| **The trend fell** | many 1960s and 70s insurgencies were Cold War proxy conflicts, with sponsors in Moscow or in Western capitals; when the Cold War ended, both the cause and the cash dried up | a lot of "terrorism" was geopolitics with a budget |
| **Money explains more than grievance** | a World Bank study of civil wars (Collier and Hoeffler, 1960 to 1999) found that whether a rebellion could be *sustained* predicted it better than inequality, lack of rights or ethnic division | cutting finance is a proven lever: the IRA had Libyan and Soviet-bloc support, the Tamil rebellion had diaspora money |
| **Joining is social** | researchers find that many recruits seek belonging and identity, and join small groups of the disaffected (see [Censorship & filters]({{ site.baseurl }}{% link _sec/26-06-censorship.md %})) | groups become institutions that outlive their cause |

> **Note:** the book's trend is about the long run since the Cold War. Since 2020 the worst-hit region has been the Sahel in Africa, far from the places that set Western policy. Counts also depend on who is labelled "terrorist": the book cites a study of 136 US attacks between 2005 and 2016 where attackers described as Muslim got over three times the news coverage of others and were far more often called terrorists.

## Fear beats arithmetic

The book leans on the **affect heuristic** from [Mental shortcuts]({{ site.baseurl }}{% link _sec/03-04-mental-shortcuts.md %}): when emotion is strong, people ignore probability.

- After 9/11 many Americans chose to drive rather than fly. The book cites estimates of about 1,000 extra road deaths in the following three months and about 500 a year afterwards.
- In an experiment, judges reminded of their own death set far higher bail for the same defendant (about $455 against $50). The book reads this as "mortality salience": reminders of death make people defend their group and worldview. Later replications of this literature have been mixed, so treat the size of the effect with care; the direction fits what governments saw after 9/11.
- The same research suggests why **cyber-terrorism** has not happened: a blackout is a nuisance, not an image of a hurt child. Coverage tracks fatalities (about 46% more for each extra death, in one study), so attackers who want attention need bodies.
- Leaders can steer the reaction. The book's advice is to keep reminding people what they are defending, as Churchill and Roosevelt did, and to refuse the attacker publicity: New Zealand's prime minister declined to name the Christchurch attacker in 2019.

## Institutions that gain from overreaction

**Public choice** economics, the book's tool here, analyses the *individuals* inside a state: officials want a bigger empire, politicians want re-election, editors want sales, vendors want contracts. Nobody has to be wicked for the sum to be a bad policy.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 190" role="img" aria-label="The overreaction loop. An attack leads to fear and heavy coverage, which creates political pressure to act, which produces visible but often ineffective measures, which take budget away from less visible risks. An alternative path from the attack is a calm response of police work, cutting finance and public information.">
    <defs><marker id="fear-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 26H223" marker-end="url(#fear-head)" />
    <path class="edge" d="M415 26H498" marker-end="url(#fear-head)" />
    <path class="edge" d="M560 48V108" marker-end="url(#fear-head)" />
    <path class="edge" d="M498 132H417" marker-end="url(#fear-head)" />
    <path class="edge" d="M76 48V108" stroke-dasharray="6 5" marker-end="url(#fear-head)" />
    <text class="edge-label" x="182" y="16">reported</text>
    <text class="edge-label" x="457" y="16">votes</text>
    <text class="edge-label" x="640" y="84">visible fix</text>
    <text class="edge-label" x="457" y="122">budget</text>
    <text class="edge-label" x="100" y="84">or</text>
    <g class="node node--call"><rect x="1" y="4" width="140" height="44" rx="8" /><text x="71" y="26">attack</text></g>
    <g class="node node--call"><rect x="225" y="4" width="190" height="44" rx="8" /><text x="320" y="26">fear + coverage</text></g>
    <g class="node node--call"><rect x="500" y="4" width="190" height="44" rx="8" /><text x="595" y="26">pressure to act</text></g>
    <g class="node node--muted"><rect x="500" y="110" width="190" height="44" rx="8" /><text x="595" y="132">visible measures</text></g>
    <g class="node node--muted"><rect x="215" y="110" width="200" height="44" rx="8" /><text x="315" y="132">less for real risks</text></g>
    <g class="node node--ok"><rect x="1" y="110" width="150" height="44" rx="8" /><text x="76" y="132">calm response</text></g>
  </svg>
  <figcaption>Every actor in the loop is rewarded for acting loudly; a calm response has to be chosen against those incentives</figcaption>
</figure>

Two examples from the book:

- **The UK identity card.** After 9/11 the security service got extra money, but a hundred million pounds was no feast for the security-industrial complex. Old pet projects were dusted off, and the national ID card, estimated at £20 billion in its first form, won the "beauty contest". (The scheme was later scrapped, in 2010.)
- **Iraq.** Insiders described the 2003 invasion as partly driven by services and contractors who had not benefited from the quick success in Afghanistan. This is the book's reading of the incentives, and it is contested.

The media and, since the 2010s, **recommender algorithms** amplify the loop: fear and outrage keep people on a platform. Link this to [Mental shortcuts]({{ site.baseurl }}{% link _sec/03-04-mental-shortcuts.md %}) and to the influence operations in [Votes & doctrine]({{ site.baseurl }}{% link _sec/23-08-votes-and-doctrine.md %}).

## Security theatre or security?

**Security theatre** means measures that make people feel safer without making them safer (the phrase is Bruce Schneier's). The book's tests are simple: does it cost more than the harm it prevents, and what would the same money have bought elsewhere?

| Measure | The book's view | Why |
|---|---|---|
| **Cutting finance** | works | rebellions need money to last |
| **Treating attackers as criminals** (investigate, prosecute, do not glorify) | works | Britain under Thatcher, Germany against the Baader-Meinhof group; leaders who did this were re-elected |
| **Targeted police work** | works | Germany's constitutional court struck down a 2001 dragnet file on over 30,000 men from Muslim-majority countries because it was precautionary, not tied to a concrete threat |
| **A national ID card** | theatre | huge cost, no clear link to the threat |
| **Extreme airport screening** | mostly waste | the book calls the most extreme measures a waste of money |
| **Fear-based campaigns** ("war on terror") | harmful | gives attackers the credibility they want |
| **Public health and resilience** | under-funded | see below |

> **Note:** "works" here means the book's argument, and each row has critics. The strongest general point holds either way: ask what a measure costs, and what else that budget could do.

## The democratic response

The book's case is that publics and leaders **learn**. After the London bombings of July 2005 (52 killed, about 700 injured) the first public reaction was resigned, not hysterical, compared with the world's reaction to 9/11. John Mueller's history of US presidents shows a pattern: those who made terrorism a campaign prop gained at first and lost later, while those who treated it as a limited problem recovered. The book's summary: mature voters prefer politicians who stand up to terrorists to those who use them as props.

Its sharpest comparison is the **pandemic**. A pandemic had long been at the top of Britain's risk register, while far less was spent on it than on terrorism, partly because the measures against terrorism were visible. The book contrasts a nuclear device in a city (about 50,000 to 100,000 deaths, if it ever happened) with the 1918 to 1919 flu (about 50 to 100 million). It argues that the rhetoric of terror pulled spending away from public health, and that governments which remembered SARS in 2003 (China, Singapore, Taiwan, South Korea) were better prepared for COVID-19.

> **Key idea:** terrorism succeeds on fear, and fear is amplified by media, politicians and vendors who each gain from overreacting. The book's defence is to cut the money, treat attackers as criminals, stay calm, and judge every measure by what it costs and what else the budget could buy.
