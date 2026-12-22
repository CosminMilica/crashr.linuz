---
title: "Phantom withdrawals"
order: 6
level: banking
summary: "How ATM systems really failed: processing errors, stolen mail, crooked staff, skimmers, jackpotting, and banks that blamed their customers."
topics: ["skimming", "jackpotting", "phantom withdrawals", "liability"]
takeaways:
  - "Most phantom withdrawals came from processing errors, mail theft and insiders, not from broken crypto."
  - "Many attacks were simple tricks: shoulder surfing, Lebanese loops, test codes in manuals, skimmers and jackpotting."
  - "Fail closed: if the back end cannot check a PIN or balance, a fail-open system lets any PIN or overdraft through."
  - "Worry about your own engineers, and ask which attacks can be industrialised, as skimmers were."
  - "Put liability on the party that can fix the system, and keep evidence that survives a hostile expert."
---

## Waves of card fraud

Card systems have huge volumes, thousands of operators and plenty of capable crooks. Fraud came in waves: a hole is found, exploited, eventually fixed. Over time card fraud has grown in money terms but shrunk as a share of transactions; the system slowly gets better as it grows.

The first wave, in the early 1990s, hit badly run magnetic-stripe systems. In the UK, Andrew Stone found by chance that he could write his wife's account number onto his own card and withdraw from her account with **his** PIN, and then from any account at that bank: the bank wrote the encrypted PIN to the stripe without tying it to the account number. Later he simply read PINs over people's shoulders in the queue and picked up their discarded slips, which then showed the full account number. He trained accomplices and wrote a how-to guide in prison.

## Where "phantoms" came from

Customers who complained of withdrawals they never made were told they must be lying. When the cases were examined, most had three causes:

| Cause | Example |
|---|---|
| **processing errors** | with about four transactions per person per month (240 million a month in the UK), an error rate of 1 in 100,000 still means thousands of disputes. One large bank's ATMs resent a withdrawal if the network dropped before confirmation, and when its server crashed it forgot open transactions, so customers were debited twice. Other customers were debited for strangers' withdrawals, or never debited at all |
| **theft from the mail** | about 30% of UK card losses in the 1990s; another surge came with the switch to chip cards (2003 to 2005). The fix: you must activate a new card by phone or online before it works |
| **dishonest or careless staff** | ATM engineers wiretapping machines; an insider working out PINs for stolen cards at £50 each; call centres tricked into sending new cards to a crook's address. Insider fraud was commonest where the law made customers pay, because staff knew complaints wouldn't be investigated |

## Blunders and attacks

| Attack | What it exploited | Defence |
|---|---|---|
| **shoulder surfing + slip** | PINs seen in the queue (later by cameras with motion sensors) and full account numbers on receipts | print only the last four digits; a **card verification value** (CVV) on the stripe that is never printed, and actually checked |
| **test dispense code** | a 14-digit maintenance sequence that paid out ten notes, printed in one bank's branch manual | remove test functions from production; such incidents still appeared as late as 2007 |
| **denomination reset** | store ATMs that could be told they held $1 bills while dispensing $20s, using a default password from the online manual | change default passwords (the store owners were never told, and paid) |
| **PIN reissue at the counter** | a teller printed a new PIN for a "forgetful" stranger holding a card and a chequebook | identity checks at branches; PINs only by post or in the app |
| **Lebanese loop** | a loop of tape in the card slot traps the card; the victim walks away, the crook (who watched the PIN) retrieves it | card slots that detect obstructions; customers told to report a swallowed card at once |
| **false terminals and skimmers** | first a fake vending machine (USA, 1988), then a reprogrammed real ATM in a Connecticut mall (1993), then mass-produced skimmers with tiny cameras or keypad overlays | chip cards, anti-skimming hardware, shielding the PIN |
| **jackpotting** (from the mid-2010s) | malware via the network or a USB port, or a "black box" wired to the cash dispenser, makes the ATM empty itself | encrypted, authenticated link from PC to dispenser; locked-down OS and BIOS; alarms on the cabinet |
| **fail-insecure back ends** | if online PIN checking or balance lookup fails open, any PIN works or overdrafts are unlimited. After 9/11 a New York credit union let members withdraw without balance checks: $15m lost, 118 people charged with theft | fail closed, or cap what can go out while blind |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 174" role="img" aria-label="Attacks on each part of the cash machine path: skimmers and Lebanese loops on the card reader; cameras and keypad overlays on the PIN pad; malware via USB or the network on the ATM's PC; black boxes on the cable to the cash dispenser; and attacks such as FASTCash on the bank's switch that approves withdrawals.">
    <defs><marker id="atmatk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M71 64V110" marker-end="url(#atmatk-head)" />
    <path class="edge" d="M226 64V110" marker-end="url(#atmatk-head)" />
    <path class="edge" d="M381 64V110" marker-end="url(#atmatk-head)" />
    <path class="edge" d="M536 64V110" marker-end="url(#atmatk-head)" />
    <path class="edge" d="M690 64V110" marker-end="url(#atmatk-head)" />
    <g class="node node--call"><rect x="1" y="10" width="140" height="54" rx="8" /><text x="71" y="27">skimmer</text><text x="71" y="47">Lebanese loop</text></g>
    <g class="node node--call"><rect x="156" y="10" width="140" height="54" rx="8" /><text x="226" y="27">camera</text><text x="226" y="47">key overlay</text></g>
    <g class="node node--call"><rect x="311" y="10" width="140" height="54" rx="8" /><text x="381" y="27">malware</text><text x="381" y="47">USB, network</text></g>
    <g class="node node--call"><rect x="466" y="10" width="140" height="54" rx="8" /><text x="536" y="27">black box</text><text x="536" y="47">on the cable</text></g>
    <g class="node node--call"><rect x="620" y="10" width="139" height="54" rx="8" /><text x="690" y="27">FASTCash</text><text x="690" y="47">fake approvals</text></g>
    <g class="node node--proc"><rect x="1" y="112" width="140" height="50" rx="8" /><text x="71" y="137">card reader</text></g>
    <g class="node node--proc"><rect x="156" y="112" width="140" height="50" rx="8" /><text x="226" y="137">PIN pad</text></g>
    <g class="node node--proc"><rect x="311" y="112" width="140" height="50" rx="8" /><text x="381" y="137">ATM PC</text></g>
    <g class="node node--proc"><rect x="466" y="112" width="140" height="50" rx="8" /><text x="536" y="137">dispenser</text></g>
    <g class="node node--proc"><rect x="620" y="112" width="139" height="50" rx="8" /><text x="690" y="137">bank switch</text></g>
  </svg>
  <figcaption>The first two steal card data and PINs for later use; the last three take cash straight from the machine or the bank</figcaption>
</figure>

### Since 2020

- **Skimmers followed the chip.** **Shimmers** are thin boards slid inside the card reader to tap the chip's data, and **deep-insert skimmers** sit far inside the slot where nobody sees them. Chip data can't easily be cloned into a working chip, so crooks cash out wherever the old magnetic stripe is still accepted. Card schemes have started phasing the stripe out.
- **Jackpotting went professional.** Malware kits such as Ploutus and Cutlet Maker were sold on criminal markets, and in 2018 US authorities warned that jackpotting had reached American machines.
- **Attacks moved behind the ATM.** Gangs such as Carbanak broke into bank networks and made ATMs pay out on command. North Korea's **FASTCash** malware (US alert, 2018) took over banks' payment switches and approved fake withdrawals, which mules then took from ATMs in dozens of countries at once.

## Two design lessons

The book's author, one of the 1980s designers, draws two lessons:

1. **Worry about your own engineers, not clever criminals.** The real failures came from bank designers, implementers and testers who couldn't use the security systems correctly. Later research (Acar, Fahl and others) shows most security failures are programmer usability failures: crypto APIs too hard to use right. Attackers rarely had to break the crypto. With so many users, someone also stumbles on obscure bugs that testing missed.
2. **Ask which attacks can be industrialised.** False terminals made the big time: organised crime appeared in Canada in 1999, and from about 2005 skimmers made in Eastern Europe were sold on underground markets. A Romanian gang caught in 2015 ran about 100 ATMs in Mexican tourist spots. Moving to chip cards took over fifteen years. It took 40 years from the first stripe cards to industrial skimming, because the crooks first had to specialise and organise.

For how the stripe-and-PIN design broke when card readers spread into shops, see [Broken assumptions]({{ site.baseurl }}{% link _sec/04-04-broken-assumptions.md %}); for watching PINs at the machine, see [Stealing passwords]({{ site.baseurl }}{% link _sec/03-10-stealing-passwords.md %}).

## Who pays

Liability decides how hard a bank looks for the truth.

| Country | Rule | Effect |
|---|---|---|
| **USA** | in *Judd v Citibank* (1980) a judge refused to let a machine's "testimony" outweigh a credible witness; the Federal Reserve's **Regulation E** made banks refund disputed transactions unless they prove customer fraud | some abuse, but less than the cost of vandalism; banks fix their systems |
| **UK, Netherlands, Norway** (1990s and 2000s) | banks claimed their systems were infallible, so a complaining customer was mistaken or lying | staff knew complaints weren't checked; innocent customers were prosecuted |

The UK cases show where that leads:

- **John Munden** (1992 to 1994), a police constable, complained about six withdrawals totalling £460. His building society had him prosecuted and convicted, claiming among other things that its software couldn't have bugs because it was written in assembler. On appeal it refused to let the defence's expert examine its systems, the court threw out all its computer evidence, and he was acquitted.
- **Jane Badger** was prosecuted for complaining about phantom withdrawals; the case collapsed in 2008.
- During the 1992 to 1994 fraud wave, the few UK banks with ATM cameras were pressed by the others to remove them, because pictures threatened the claim of infallibility.

What the banks needed was not more dual control but **non-repudiation**: evidence that can show a hostile expert what really happened, such as cameras, which New York State required anyway against muggings. A full judicial look at a financial system came only with the Post Office case ([Frauds and failures]({{ site.baseurl }}{% link _sec/12-03-frauds-and-failures.md %})).

*Update on today's rules:* in the EU, PSD2 caps what you pay for an unauthorised payment from a lost or stolen card at €50 (the UK cap is £35), unless you acted fraudulently or with gross negligence. The bank must show the payment was authenticated, and the mere use of the card and PIN is not enough on its own to prove that you authorised it or were negligent. In the US, Regulation E caps your loss at $50 if you report within two business days, $500 after that, and leaves you exposed only for transfers you fail to report within 60 days of your statement. The gap that remains is payments you were tricked into making yourself, covered later in this section.

> **Key idea:** most phantom withdrawals came from bugs, stolen post, insiders and simple tricks, not broken crypto, and banks that could blame customers had no reason to find them. Put liability on the party that can fix the system, and keep evidence that can survive a hostile expert.
