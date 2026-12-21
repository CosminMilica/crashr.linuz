---
title: "Cheat sheet"
order: 8
level: multilevel-security
summary: "Section 9 on one page: policy models, Bell-LaPadula, Biba, guards and diodes, MAC today, and how MLS fails."
topics: ["cheat sheet"]
---

## Multilevel security on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/09-01-policy-models.md %}">Policy models</a></h3>
    <dl>
      <dt>chain</dt><dd>threat model, then policy, then mechanisms</dd>
      <dt>security policy</dt><dd>what protection must achieve, short and testable</dd>
      <dt>policy model</dt><dd>the protection properties, in a page or less</dd>
      <dt>security target</dt><dd>what one product provides, used to evaluate it</dd>
      <dt>protection profile</dt><dd>a product-independent target, for the Common Criteria</dd>
      <dt>red flag</dt><dd>"need-to-know" without saying who decides</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/09-02-bell-lapadula.md %}">Bell-LaPadula</a></h3>
    <dl>
      <dt>levels</dt><dd>Unclassified, Confidential, Secret, Top Secret</dd>
      <dt>codewords</dt><dd>need all of them; level + codewords = compartment</dd>
      <dt>reference monitor</dt><dd>always invoked, tamper-proof, verifiable</dd>
      <dt>TCB</dt><dd>everything whose failure can break the policy</dd>
      <dt>no read up</dt><dd>simple security property</dd>
      <dt>no write down</dt><dd>*-property: stops Trojans leaking down</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/09-03-critics-and-successors.md %}">Critics &amp; successors</a></h3>
    <dl>
      <dt>System Z</dt><dd>declassify on request breaks BLP without breaking its rules</dd>
      <dt>tranquility</dt><dd>labels never change (strong) or never against policy (weak)</dd>
      <dt>high water mark</dt><dd>process label rises with every read; overclassification</dd>
      <dt>trusted subject</dt><dd>must break the rules (downgrading); BLP can't confine it</dd>
      <dt>type enforcement</dt><dd>domains, types, an allow matrix; used by SELinux</dd>
      <dt>RBAC / ABAC</dt><dd>rights via roles / via attributes and context</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/09-04-biba.md %}">Biba integrity</a></h3>
    <dl>
      <dt>High means</dt><dd>trustworthy, not secret</dd>
      <dt>no read down</dt><dd>don't let junk into a trusted process</dd>
      <dt>no write up</dt><dd>don't let a low process corrupt trusted data</dd>
      <dt>low water mark</dt><dd>an object is as trustworthy as its worst input</dd>
      <dt>examples</dt><dd>ECG calibration, rail signalling, safety systems, Windows</dd>
      <dt>SIL</dt><dd>safety integrity levels, SIL 1 to 4 in IEC 61508</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/09-05-guards-and-diodes.md %}">Guards &amp; diodes</a></h3>
    <dl>
      <dt>SCOMP</dt><dd>first Orange Book A1 system, ran mail guards</dd>
      <dt>Orange Book</dt><dd>D, C1–C2, B1–B3, A1; replaced by the Common Criteria</dd>
      <dt>data diode</dt><dd>one-way link, no physical return path</dd>
      <dt>NRL Pump</dt><dd>acks with random delays: reliable, tiny back channel</dd>
      <dt>system high</dt><dd>one level per network, built from COTS parts</dd>
      <dt>CDS / OT</dt><dd>guards between levels; diodes out of industrial plants</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/09-06-mac-today.md %}">MAC today</a></h3>
    <dl>
      <dt>Windows MIC</dt><dd>Untrusted, Low, Medium, High, System; no write up</dd>
      <dt>AppContainer</dt><dd>Low plus deny-by-default on objects</dd>
      <dt>SELinux context</dt><dd><code>user:role:type:level</code></dd>
      <dt>MCS</dt><dd>random categories per container or VM</dd>
      <dt>Android</dt><dd>SELinux enforcing, per-app categories</dd>
      <dt>cars, utilities</dt><dd>Biba-style: observe, never influence</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/09-07-where-mls-breaks.md %}">Where MLS breaks</a></h3>
    <dl>
      <dt>composition</dt><dd>secure parts plus feedback give an insecure whole</dd>
      <dt>cascade</dt><dd>chained systems defeat span limits</dd>
      <dt>covert channel</dt><dd>signalling through shared resources; ~1 bit/s at best</dd>
      <dt>side channel</dt><dd>Spectre and friends; core scheduling in the cloud</dd>
      <dt>polyinstantiation</dt><dd>two objects, one name: cover story or "classified"</dd>
      <dt>label explosion</dt><dd>TCB bloat, overclassification, system high wins</dd>
    </dl>
  </section>
</div>
