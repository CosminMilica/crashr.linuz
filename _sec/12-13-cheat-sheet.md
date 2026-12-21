---
title: "Cheat sheet"
order: 13
level: banking
summary: "Section 12 on one page: bookkeeping and Clark-Wilson, wire transfers, PINs and HSMs, ATM and card fraud, EMV, contactless, online banking and who pays."
topics: ["cheat sheet"]
---

## Banking on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-01-keeping-books.md %}">Keeping the books</a></h3>
    <dl>
      <dt>Double entry</dt><dd>every transaction is a matching debit and credit</dd>
      <dt>Balance</dt><dd>books that don't balance are the alarm</dd>
      <dt>Effect</dt><dd>theft by one person needs two to collude</dd>
      <dt>Core data</dt><dd>account master file, ledgers, journals, audit trail</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-02-clark-wilson.md %}">Clark-Wilson</a></h3>
    <dl>
      <dt>CDI / UDI</dt><dd>trusted data / data not yet trusted</dd>
      <dt>TP / IVP</dt><dd>the only way to change a CDI / the check that CDIs are valid</dd>
      <dt>Separation</dt><dd>dual control (both approve) or functional (split the steps)</dd>
      <dt>Controls</dt><dd>prevent, detect, recover</dd>
      <dt>Rules</dt><dd>SOX, ISA 315, DORA</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-03-frauds-and-failures.md %}">Frauds & failures</a></h3>
    <dl>
      <dt>Insiders</dt><dd>bribed or phished clerks, payments below alarm limits</dd>
      <dt>Executives</dt><dd>Barings, Enron, Wells Fargo: controls don't reach the top</dd>
      <dt>Missing assets</dt><dd>McKesson, Wirecard: confirm with outside parties</dd>
      <dt>Wrong system</dt><dd>Post Office Horizon: never call a system infallible</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-04-swift.md %}">SWIFT & wires</a></h3>
    <dl>
      <dt>MAC keys</dt><dd>shared per pair of banks, so SWIFT can't forge</dd>
      <dt>Non-repudiation</dt><dd>by logs kept in different places</dd>
      <dt>Weak point</dt><dd>business process and endpoints, never the crypto</dd>
      <dt>Bangladesh 2016</dt><dd>compromised gateway; checks by others saved most</dd>
      <dt>ISO 20022</dt><dd>richer payment messages; old MT format ended for cross-border in Nov 2025</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-05-pins-and-hsms.md %}">PINs & HSMs</a></h3>
    <dl>
      <dt>Natural PIN</dt><dd>account number encrypted under the PIN key, decimalised</dd>
      <dt>Offset</dt><dd>public; turns the natural PIN into yours</dd>
      <dt>HSM</dt><dd>clear PINs and keys live only inside one</dd>
      <dt>PIN block</dt><dd>format 0 (3DES), format 4 (AES), sent in key blocks</dd>
      <dt>Doomsday</dt><dd>Postbank 2017: leaked master key, 12m cards reissued</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-06-phantom-withdrawals.md %}">Phantom withdrawals</a></h3>
    <dl>
      <dt>Real causes</dt><dd>bugs, stolen post, insiders, skimmers</dd>
      <dt>Jackpotting</dt><dd>malware or a black box makes the ATM pay out</dd>
      <dt>Fail closed</dt><dd>blind back ends must cap or refuse</dd>
      <dt>Liability</dt><dd>on whoever can fix the system (US Regulation E)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-07-card-fraud.md %}">Card fraud</a></h3>
    <dl>
      <dt>Parties</dt><dd>issuer, acquirer, card scheme</dd>
      <dt>CVV</dt><dd>a MAC on the stripe; stopped simple forgeries</dd>
      <dt>Card not present</dt><dd>guessing, card testing, web skimming</dd>
      <dt>3-D Secure 2</dt><dd>risk-based; SCA under PSD2 with dynamic linking</dd>
      <dt>Fraud engine</dt><dd>anomaly and misuse detection; signals over models</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-08-chip-and-pin.md %}">Chip & PIN</a></h3>
    <dl>
      <dt>ARQC / ARPC</dt><dd>card's MAC to the issuer / issuer's answer to the card</dd>
      <dt>SDA → DDA → CDA</dt><dd>copyable data → card key pair → signs the transaction</dd>
      <dt>No-PIN wedge</dt><dd>unauthenticated CVM: terminal thinks PIN, card thinks signature</dd>
      <dt>Lesson</dt><dd>check what the cryptography actually covers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-09-preplay-and-contactless.md %}">Preplay & contactless</a></h3>
    <dl>
      <dt>Preplay</dt><dd>terminal nonce is a counter, so record future transactions</dd>
      <dt>Nonce rule</dt><dd>the party relying on freshness must choose it</dd>
      <dt>Limits</dt><dd>UK £100 (2021); EU €50 a tap, check after €150 or five taps</dd>
      <dt>Relay</dt><dd>NFC forwarded over the Internet (NGate, Ghost Tap)</dd>
      <dt>Tokens</dt><dd>stand-in numbers per device, fresh cryptogram per payment</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-10-account-takeover.md %}">Account takeover</a></h3>
    <dl>
      <dt>Mules</dt><dd>the cash-out is the chokepoint</dd>
      <dt>CAP sign mode</dt><dd>code bound to payee and amount</dd>
      <dt>Man-in-the-browser</dt><dd>malware edits the payment you see</dd>
      <dt>SMS codes</dt><dd>lost to SIM swap, SS7 and real-time phishing</dd>
      <dt>Best</dt><dd>approve payee + amount on an independent channel</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-11-who-pays.md %}">Who pays</a></h3>
    <dl>
      <dt>Unauthorised</dt><dd>loss capped at €50 (£35 UK) unless fraud or gross negligence</dd>
      <dt>APP fraud</dt><dd>you are tricked into sending it yourself</dd>
      <dt>Name checks</dt><dd>Confirmation / Verification of Payee</dd>
      <dt>UK refunds</dt><dd>since Oct 2024, up to £85,000, split 50/50 between banks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/12-12-beyond-banks.md %}">Beyond banks</a></h3>
    <dl>
      <dt>M-Pesa</dt><dd>simple crypto; the agent network is the system</dd>
      <dt>QR payments</dt><dd>Alipay and WeChat Pay</dd>
      <dt>Instant rails</dt><dd>UPI, Pix, FedNow, euro instant payments</dd>
      <dt>Open banking</dt><dd>PSD2 APIs replaced screen scraping</dd>
    </dl>
  </section>
</div>
