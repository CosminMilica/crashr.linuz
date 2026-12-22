---
title: "Fraud and insiders"
order: 6
level: opponents
summary: "Attacks on cards, banking and company payments, crime ecosystems in other sectors, insiders, firms that cheat, and whistleblowers."
topics: ["card fraud", "BEC", "insiders", "whistleblowing"]
takeaways:
  - "Man-in-the-browser malware hides fraud on screen, so confirm each payment on a separate device showing amount and payee."
  - "Business email compromise beats a procedure, not a cipher: verify new bank details through a channel the attacker lacks."
  - "Separation of duties, dual approval, audit trails and access reviews stop insiders and bribed clerks."
  - "Firms attack too (VW diesel tests, ink cartridge locks), so include competitors in the threat model."
  - "Give honest insiders a safe channel to the audit committee, because the whistleblower may be the one reporting the thief."
---

## Cards and online banking

Payment fraud is where cybercrime grew up, and its markets are where stolen card numbers were first traded.

| Attack | What it exploits | Defence |
|---|---|---|
| card forgery and card-not-present fraud | card numbers stolen in bulk from hacked retailers | chip cards, 3-D Secure checks online, fraud scoring |
| **pre-issue fraud** ("identity theft") | a bank opens an account or lends money to someone pretending to be you | better checks when opening accounts |
| **phishing** | fake bank sites that collect passwords (from about 2005) | two-factor authentication |
| **man-in-the-browser** malware (Zeus, Dridex) | a Trojan waits until you log in to your bank, then sends money to mule accounts and hides it on screen | confirm each payment on a separate device, showing the amount and payee |
| social engineering by phone | a caller "from your bank" talks you into giving them a code | codes that name the payment they approve; banks that never ask for them |

The book is sharp about the phrase "identity theft". If someone borrows money in your name, the bank has been defrauded, not you; calling it theft of *your* identity shifts the cost onto the victim. It also keeps much cybercrime out of the main US crime statistics.

The card system is stable: fraud doubled in the decade to 2019, but losses fell slightly as a share of what was spent. As with botnets, the cost of breaches (notifying customers, reissuing cards) is far larger than what the criminals actually gain.

### Since 2020

- **Strong customer authentication** under the EU's PSD2 rules now requires two factors for most online card payments in Europe.
- As payments got harder to hijack, criminals moved to tricking people into sending the money themselves: **authorised push payment** scams, such as fake investments, romance and "safe account" calls. Since October 2024, UK payment firms must refund most victims, up to £85,000.
- **Scam compounds** in Southeast Asia hold trafficked workers who are forced to run investment and romance scams at industrial scale.

## Business email compromise

**Business email compromise** (BEC) targets company payments: the crook takes over or fakes a supplier's mailbox and announces new bank details, or poses as the CEO and orders an urgent transfer.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 184" role="img" aria-label="Business email compromise: a hijacked mailbox sends new bank details to the finance team. If finance pays, the money goes to a mule account and is laundered. If finance calls the supplier on a known number, the fraud is stopped.">
    <defs><marker id="bec-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M177 42H244" marker-end="url(#bec-head)" />
    <path class="edge" d="M422 42H490" marker-end="url(#bec-head)" />
    <path class="edge" d="M547 64L400 128" marker-end="url(#bec-head)" />
    <path class="edge" d="M587 64L655 128" marker-end="url(#bec-head)" />
    <path class="edge" d="M250 152H173" marker-end="url(#bec-head)" />
    <text class="edge-label" x="211" y="34">sends</text>
    <text class="edge-label" x="456" y="34">asks</text>
    <text class="edge-label" x="448" y="92">pays</text>
    <text class="edge-label" x="664" y="92">checks</text>
    <text class="edge-label" x="211" y="144">launder</text>
    <g class="node node--call"><rect x="1" y="20" width="176" height="44" rx="8" /><text x="89" y="42">hijacked mailbox</text></g>
    <g class="node node--proc"><rect x="246" y="20" width="176" height="44" rx="8" /><text x="334" y="42">new bank details</text></g>
    <g class="node node--proc"><rect x="492" y="20" width="150" height="44" rx="8" /><text x="567" y="42">finance team</text></g>
    <g class="node node--call"><rect x="250" y="130" width="160" height="44" rx="8" /><text x="330" y="152">mule account</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="170" height="44" rx="8" /><text x="86" y="152">money gone</text></g>
    <g class="node node--ok"><rect x="570" y="130" width="189" height="44" rx="8" /><text x="664" y="152">call known number</text></g>
  </svg>
  <figcaption>One cheap procedure, calling back on a number you already had, defeats the whole attack</figcaption>
</figure>

Large firms usually have the controls to stop this already: dual approval, a hold on changed bank details, call-backs on known numbers. So the typical victim is a badly run large firm, or a mid-sized one with enough money to steal but not enough process.

Since 2020, voice and video **deepfakes** have made "the CEO says pay now" more convincing. In 2024 an employee of the engineering firm Arup in Hong Kong paid out about $25 million after a video call in which every other participant, including the CFO, was a deepfake. The defence is the same: verify through a channel the attacker does not control.

## Sector ecosystems

Many industries grow their own crime scene. In **travel fraud**, cheap air tickets are bought with stolen cards, obtained by hacking travel agents or airlines, booked by corrupt staff, or paid for with stolen air miles, then resold through spam and affiliate sites. Some passengers know the deal is dodgy and some are dupes, so arresting people at the gate does not solve it, and last-minute bookings beat the fraud alarms. Expect any sector with money and online sales to develop the same pattern.

## Insiders

Staff cheat the firm, partners cheat each other, firms cheat their shareholders. The oldest defence is **bookkeeping**: double-entry accounts let a business grow beyond a family that trusts each other. Today audit firms drive what accounting software must enforce:

| Control | Stops |
|---|---|
| separation of duties | one person creating a supplier and also paying it |
| dual approval above a limit | a single bribed or tricked clerk |
| reconciliation and audit trails | errors and theft hiding for months |
| least privilege and access reviews | staff keeping rights from old jobs (see [Identity &amp; access]({{ site.baseurl }}{% link _modules/07-09-identity-and-access.md %}) for how Linux models this) |

## When the firm is the attacker

Companies attack competitors and customers too:

- **Accessory control.** Printer makers use cryptography to lock out cheaper ink cartridges; the makers of refills hire cryptanalysts to break it. A US court (Lexmark v. SCC) ruled that cloning the printer's security chip was allowed. The same trick now appears in game consoles and even fridge water filters.
- **Cheating regulators.** Volkswagen's diesel cars detected emissions test conditions and ran clean only then. Executives were fired and charged, VW's costs passed €30 billion, and other carmakers paid large fines too.
- **Breaking a protection for profit.** Overlay SIM cards, sold to dodge roaming charges, sit on top of the real SIM as a man in the middle, and happen to make some bank fraud easy.

So when you model threats, include capable, motivated **competitors**, and the competitors of the suppliers you depend on.

## Whistleblowers

Agencies and secretive firms worry about "the insider threat". Turn it around: most whistleblowers are trying to report something real, such as a manager taking bribes or harassing staff. In 2018 a UK regulator fined Barclays' CEO for trying to unmask one.

| Common mistake | Better approach |
|---|---|
| treat leaks as a technical problem, and buy data loss prevention tools | give staff a channel that reaches the board's audit committee, not just HR |
| a reporting web page full of third-party trackers | a channel a careful, technically aware person would actually trust |
| assume anonymity will protect them | usually it is obvious who reported; what matters is whether they keep their job and career |

The book's examples: the leak of UK MPs' expense claims (2009) forced reform that should have happened anyway, and Snowden went to journalists partly because earlier NSA whistleblowers who used official channels were harassed. If one of your staff is stealing from you and another wants to tell you, make sure they can. In the EU, the Whistleblower Directive (2019) now requires most firms with 50 or more staff to run an internal reporting channel and protects those who use it.

> **Key idea:** most money crime against firms beats a procedure, not a cipher: check payments through a second channel, split duties, and keep audit trails. And make it safe for honest insiders to report the dishonest ones.
