---
title: "Beyond banks"
order: 12
level: banking
summary: "Payments outside the banks: remittance services, M-Pesa and phone money, QR payments in China, UPI and Pix, and Sofort's path to open banking."
topics: ["mobile money", "instant payments", "open banking", "PSD2"]
takeaways:
  - "M-Pesa succeeded through its agent network of shops turning cash into phone credit, not through clever cryptography."
  - "Alipay and WeChat Pay use QR codes, and clear through a central house that sees the transaction data."
  - "UPI, Pix, FedNow and euro instant payments are fast push rails, so they inherit the authorised push payment problem."
  - "Sofort was an industrialised man-in-the-middle that the EU turned into open banking under PSD2."
  - "Open banking lets fraud and laundering migrate to third-party channels where the bank's own controls see less."
---

## Money outside banks

Many payment services are not banks:

| Service | What it is | Security angle |
|---|---|---|
| **PayPal** | survivor of the dotcom email-payment start-ups, now in effect a bank | redirects you from the shop to log in and approve; long a favourite of fraudsters too |
| **hawala** | trust-based money changers serving South Asian and Middle Eastern communities abroad | value moves on trust between brokers, not through the banking system |
| **Western Union** | grew out of the Victorian telegraph | send to any branch and collect cash: a classic route for scam proceeds and mule payouts |
| **e-money and remittance firms** | low-cost transfers and foreign exchange | regulated in the EU since the 2009 E-Money Directive (capital and liquidity rules) |

Cryptocurrencies are covered in the later section on advanced cryptographic engineering; since the book, the EU has brought crypto-asset service providers under its MiCA regulation (fully applied from December 2024).

## M-Pesa

**M-Pesa** was launched in Kenya in 2007 by Safaricom, part of the Vodafone group, and its operator became Kenya's largest financial institution. It began as a way for people working in Kenya's big cities to send money home to their villages; before, that meant posting cash or handing it to a bus driver, which was risky, especially during the violence after the disputed 2007 election. People had already been sending airtime as a form of value; sending real money was a small step.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="The sender gives cash to an agent and gets e-money on their phone, sends it to the receiver's phone by SMS with a PIN, and the receiver turns it back into cash at another agent.">
    <defs><marker id="mpesa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 50H228" marker-end="url(#mpesa-head)" />
    <path class="edge" d="M322 50H410" marker-end="url(#mpesa-head)" />
    <path class="edge" d="M524 50H611" marker-end="url(#mpesa-head)" />
    <text class="edge-label" x="184" y="40">e-money</text>
    <text class="edge-label" x="366" y="40">SMS + PIN</text>
    <text class="edge-label" x="567.5" y="40">e-money</text>
    <g class="node node--ok"><rect x="1" y="30" width="137" height="40" rx="8" /><text x="69.5" y="50">cash-in agent</text></g>
    <g class="node node--proc"><rect x="230" y="30" width="90" height="40" rx="8" /><text x="275" y="50">sender</text></g>
    <g class="node node--proc"><rect x="412" y="30" width="110" height="40" rx="8" /><text x="467" y="50">receiver</text></g>
    <g class="node node--ok"><rect x="613" y="30" width="146" height="40" rx="8" /><text x="686" y="50">cash-out agent</text></g>
  </svg>
  <figcaption>Mobile money: simple crypto, and an agent network that reaches every village</figcaption>
</figure>

The security mechanisms are simple: a PIN, the payee and the amount, sent encrypted over SMS or USSD menus that work on any basic phone. The key to success is not cryptography but the **agent network**: tens of thousands of shops that turn cash into phone credit and back, reaching villages that banks never did. The real operational problems are mundane: money sent to a mistyped number, and connecting incoming payments to business systems. Over 200 similar services have launched in developing countries and transformed about 20 of them; bKash in Bangladesh may be the largest.

## QR payments in China

In China, phone payments took off for the same reason as in Kenya: banking outside the big cities was poor. **Alipay** (Alibaba) and **WeChat Pay** (Tencent) together hold most of the mobile payment market, and they became the default way to pay. They use a visual channel: the merchant shows a **QR code** that you scan to pay the right amount to the right account, or you show one that the merchant scans. Both now offer payment by face recognition.

They run as national infrastructure and have been tightly regulated since 2018, when their transactions had to clear through a central clearing house overseen by the People's Bank of China, which therefore sees the transaction data. This fits China's approach to information sovereignty (see [China and Russia]({{ site.baseurl }}{% link _sec/02-03-china-and-russia.md %})).

## Instant payment rails

Since the book, public account-to-account systems have become dominant in several large countries:

| System | Where, since | How it works |
|---|---|---|
| **UPI** | India, 2016 | a national rail run by the banks' payment body NPCI; competing apps sit on top, and any bank account can be paid through a short handle or a QR code. More than ten billion payments a month since 2024 |
| **Pix** | Brazil, November 2020 | run by the central bank, free for individuals, accounts addressed by phone number, email, tax ID or a random key. Within a few years it became Brazil's most used payment method |
| **FedNow** | United States, 2023 | the Federal Reserve's instant payment service for banks |
| **euro instant payments** | EU, required by regulation from 2025 | every euro-area bank must send and receive instant transfers at no more than the price of a normal one, with Verification of Payee |

These rails are cheap and fast, and they are **push** payments: instant and irrevocable. They therefore inherit the authorised push payment problem from [Who pays]({{ site.baseurl }}{% link _sec/12-11-who-pays.md %}), plus a physical one: after a wave of "lightning kidnappings" in which victims were forced to send Pix transfers, Brazil's central bank capped transfers at night (R$1,000 between 8 pm and 6 am by default, from 2021).

## Sofort and open banking

Germans did not traditionally use credit cards, which made online shopping awkward: you got the shop's bank details, paid at your bank, and came back the next day. **Sofortüberweisung** ("immediate transfer") fixed this with what the book calls an industrialised man-in-the-middle attack. At checkout you chose Sofort and typed your bank login into its page. Sofort logged on to your bank as you, showed you the bank's own authentication challenge, checked your balance, and sent itself the payment. Merchants paid about a third of a card fee.

The banks sued Sofort for unfair competition and for getting customers to break their terms by sharing credentials. They lost: Germany's competition authority argued that those terms were designed to shut out new business models. Sofort got a banking licence, and the EU wrote the idea into law as **open banking** in PSD2, applied from January 2018 (the UK ran its own Open Banking programme from the same month). With the customer's consent, banks must let licensed third parties read account data (**account information services**) and start payments (**payment initiation services**). Since September 2019 this goes through dedicated bank APIs, with the bank doing the strong customer authentication itself, rather than screen scraping with your password:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 312" role="img" aria-label="With screen scraping, you give the fintech your bank login and one-time code, and the fintech logs in to your bank as you. With the PSD2 API, the fintech sends a payment request to the bank's API, the bank asks you to approve in its own app, and the bank sends the payment.">
    <defs><marker id="ob-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="56" width="760" height="96" rx="10" />
    <rect class="band" x="0" y="160" width="760" height="146" rx="10" />
    <text class="band-label" x="12" y="72">Scraping</text>
    <text class="band-label" x="12" y="176">PSD2 API</text>
    <path class="edge" d="M150 46V306" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M410 46V306" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M670 46V306" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M154 100H406" marker-end="url(#ob-head)" />
    <path class="edge" d="M414 136H666" stroke-dasharray="7 5" marker-end="url(#ob-head)" />
    <path class="edge" d="M414 204H666" marker-end="url(#ob-head)" />
    <path class="edge" d="M666 248H154" marker-end="url(#ob-head)" />
    <path class="edge" d="M666 290H414" marker-end="url(#ob-head)" />
    <text class="edge-label" x="280" y="91">1. bank login + code</text>
    <text class="edge-label" x="540" y="127">2. logs in as you</text>
    <text class="edge-label" x="540" y="195">1. payment request</text>
    <text class="edge-label" x="280" y="239">2. approve in your bank's app</text>
    <text class="edge-label" x="540" y="281">3. payment sent</text>
    <g class="node node--proc"><rect x="100" y="6" width="100" height="40" rx="8" /><text x="150" y="26">you</text></g>
    <g class="node node--call"><rect x="335" y="6" width="150" height="40" rx="8" /><text x="410" y="26">fintech</text></g>
    <g class="node node--ok"><rect x="610" y="6" width="120" height="40" rx="8" /><text x="670" y="26">your bank</text></g>
  </svg>
  <figcaption>Open banking replaced sharing your password with a consent the bank itself checks</figcaption>
</figure>

The upside is competition: dashboards of all your accounts, and money moved to the best deal. The book warns of the downside: fraud and money laundering migrate to open banking channels. A crook opens an account at bank A, fills it with stolen money, authorises fintech B to operate it, and uses B to make A pay C; A's traditional controls see much less of what is going on. The move from the old ISO 8583 card message format to ISO 20022 also brings richer payment data and larger PIN blocks that allow AES instead of triple-DES.

QR codes are spreading the Sofort idea worldwide. EMV now standardises QR payments in which the merchant presents a payment demand and your phone starts an online bank payment. The obvious attack is already common: fake QR stickers on parking meters and posters that send your payment, or your login, to the crook.

> **Key idea:** outside the card world, payments are often simple cryptographically but succeed or fail on operations: agent networks, instant push rails, and open APIs. Each speeds money up, and each moves fraud and laundering to wherever the checks are thinnest.
