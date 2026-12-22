---
title: "Who pays"
order: 11
level: banking
summary: "Who carries the loss when online banking goes wrong, authorised push payment scams, Confirmation and Verification of Payee, and the UK's mandatory refunds."
topics: ["liability", "APP fraud", "Confirmation of Payee", "reimbursement"]
takeaways:
  - "Under PSD2 your loss on an unauthorised payment is capped at €50 (£35 in the UK) unless you were grossly negligent."
  - "Authorised push payment fraud tricks you into sending the money yourself, so the unauthorised-payment protections do not apply."
  - "Instant, irrevocable payments plus scams like safe account and conveyancing made APP losses large."
  - "UK fixes: Confirmation of Payee, and mandatory reimbursement up to £85,000 split 50/50 between sending and receiving firms."
  - "Firms should verify a change of bank details by calling a number they already have, never one in the email."
---

## Liability for unauthorised payments

When online banking took off, many banks wrote terms that put the risk of fraud on the customer, against consumer law and traditional banking practice. The EU's Payment Services Directives (2007, then PSD2 in 2015) mostly protect you: for a payment you did not authorise, your loss is capped at €50 (£35 in the UK) unless you acted fraudulently or with gross negligence, and the bank must refund quickly. But they left a loophole in disputes. At UK banks' request, the text says that the bank's record of your card or password being used is "not *necessarily*" enough to prove you authorised a payment, which in practice lets banks argue that usually it is.

The book cites a study of the fraud terms of 30 banks in 25 countries that found the security advice vague, impractical or contradictory:

- one bank required a different PIN for every account, while the banks' own trade association had earlier advised customers to set all their cards to the same PIN;
- one required you to always type the bank's address into the browser by hand;
- many required antivirus software, but few required patching.

Banks also trained customers to be vulnerable: some called customers unprompted and asked for security answers such as their mother's maiden name. If the bank itself does that, a phisher's call sounds normal. And however complex the ritual, a phisher can talk the victim through it in real time. The book argues it is wrong to blame ordinary customers for harm caused by systems that others designed.

## Authorised push payment fraud

From about 2015 crooks found an easier way: get the customers to send the money themselves. **Authorised push payment** (APP) fraud is a bank transfer that the customer is tricked into making. Because the customer authorised it, the protections for unauthorised payments above do not apply.

| Scam | The lure |
|---|---|
| conveyancing | during a house purchase, an email "from your lawyer" says the firm's bank account has changed |
| safe account | a caller "from your bank" or the police says your account is hacked and you must move your money to a safe account |
| investment and romance | a fake trading platform, or an online partner who needs money; often run from industrial scam compounds |
| purchase | goods on a marketplace that never arrive |
| business email compromise | a supplier's or CEO's email, real or spoofed, asks for payment to a new account (see [Fraud and insiders]({{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %})) |

In one case from the book, crooks called a 92-year-old war veteran, claimed his bank had been hacked, and had him move his life savings of £120,000 to another bank. His family's lawyers demanded the documents with which the receiving bank had opened the mule account, and that bank, known as a "mule bank", quietly refunded him. In a business case, a Dutch museum paid £2.4m for a Constable painting to crooks who had hacked its email; it sued the art dealer and lost. Companies get much less protection than consumers.

UK APP losses were £354m in 2018, second only to card-not-present fraud, and around £450m a year in 2023 and 2024. The cause is partly design. Taking out £120,000 used to mean a meeting with the bank manager; online banking plus **instant, irrevocable payments** let crooks take five- and six-figure sums in seconds. A UK parliamentary committee called rapid irrevocable payments simply the wrong default.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="A scammer persuades the victim, who instructs the sending bank, which pays a mule account at the receiving bank, from which the money is cashed out. The sending bank checks the payee name and the receiving bank checks for mules. Under the UK rules since 2024, the victim is refunded up to 85,000 pounds, with the two banks splitting the cost.">
    <defs><marker id="app-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M128 30H155" marker-end="url(#app-head)" />
    <path class="edge" d="M285 30H312" marker-end="url(#app-head)" />
    <path class="edge" d="M442 30H469" marker-end="url(#app-head)" />
    <path class="edge" d="M599 30H626" marker-end="url(#app-head)" />
    <path class="edge" d="M378 52V88" stroke-dasharray="2 6" />
    <path class="edge" d="M535 52V88" stroke-dasharray="2 6" />
    <path class="edge" d="M221 168V54" marker-end="url(#app-head)" />
    <g class="node node--call"><rect x="1" y="10" width="126" height="40" rx="8" /><text x="64" y="30">scammer</text></g>
    <g class="node node--proc"><rect x="158" y="10" width="126" height="40" rx="8" /><text x="221" y="30">victim</text></g>
    <g class="node node--proc"><rect x="315" y="10" width="126" height="40" rx="8" /><text x="378" y="30">sending bank</text></g>
    <g class="node node--call"><rect x="472" y="10" width="126" height="40" rx="8" /><text x="535" y="30">mule account</text></g>
    <g class="node node--call"><rect x="629" y="10" width="126" height="40" rx="8" /><text x="692" y="30">cash-out</text></g>
    <g class="node node--ok"><rect x="315" y="90" width="126" height="40" rx="8" /><text x="378" y="110">name check</text></g>
    <g class="node node--ok"><rect x="472" y="90" width="126" height="40" rx="8" /><text x="535" y="110">mule checks</text></g>
    <g class="node node--ok"><rect x="140" y="170" width="480" height="40" rx="8" /><text x="380" y="190">UK: refund up to £85,000, split 50/50</text></g>
  </svg>
  <figcaption>APP fraud: controls at both banks, and since 2024 a UK refund paid by both</figcaption>
</figure>

## Fixes since the book

The UK went furthest:

- **Confirmation of Payee** (from 2020): when you pay a new account you enter the holder's name, and your bank tells you whether it matches, nearly matches or does not match the account. Since 2024 it covers most UK payment firms.
- **Mandatory reimbursement** (from 7 October 2024): replacing a voluntary code from 2019, firms must refund APP scam victims for Faster Payments and CHAPS transfers up to **£85,000** per claim, within 13 months of the last payment. The sending and receiving firms split the cost 50/50, which finally gives the mule's bank a reason to care. Firms may apply an excess of up to £100, and can refuse mainly for first-party fraud or the customer's gross negligence (not for vulnerable customers).
- Banks hold and question large or unusual payments. Paying your plumber a few thousand pounds can now bring anxious calls and extra checks.

In the EU, the **Instant Payments Regulation** (2024) made euro instant transfers universal and, from 9 October 2025, requires **Verification of Payee** in the euro area: before any euro credit transfer the bank checks the payee name against the IBAN and tells you the result, free of charge. The proposed **PSD3** and **Payment Services Regulation** (put forward by the Commission in 2023) would go further, for example making banks refund customers tricked by criminals who impersonate the bank.

For businesses, the book's advice still holds: write your counterparties' bank details into the contract, so if firm A pays crook C instead of firm B there is no argument about whose fault it was. German firms have long had to print their bank details on their letterhead. And verify any change of bank details by calling back on a number you already have, never one in the email.

> **Key idea:** when crooks cannot steal the money, they persuade you to send it, and "authorised" payments fell outside the old protections. The fix is in liability and defaults: name checks before paying, pauses on risky payments, and refunds paid by both the sending and the receiving bank.
