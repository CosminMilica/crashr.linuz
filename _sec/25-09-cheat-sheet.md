---
title: "Cheat sheet"
order: 9
level: new-directions
summary: "Section 25 on one page: drones and self-driving cars, automation levels and car hacking, attacks on ML, ML and society, privacy tools, tradecraft, voting machines and auditable elections."
topics: ["cheat sheet"]
---

## New directions on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/25-01-drones-and-cars.md %}">Drones & robocars</a></h3>
    <dl>
      <dt>Enabler</dt><dd>cheap sensors: a phone holds what cost a house in 1975</dd>
      <dt>Drones</dt><dd>prison drops, airport closures, Remote ID, counter-drone side effects</dd>
      <dt>Hard part</dt><dd>predicting what other road users intend</dd>
      <dt>Progress</dt><dd>robotaxis in a restricted domain, not general driving</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/25-02-levels-and-hacking.md %}">Levels & hacking</a></h3>
    <dl>
      <dt>SAE levels</dt><dd>who monitors the road, and who is the fallback</dd>
      <dt>Lost safety</dt><dd>risk thermostat, affordances, "autopilot" marketing</dd>
      <dt>CAN bus</dt><dd>trusts every node: enter by a weak link, pivot inward</dd>
      <dt>Defences</dt><dd>gateway, over-the-air updates, R155 and R156</dd>
      <dt>Fleet risk</dt><dd>one back-end server can reach every car</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/25-03-ml-attacks.md %}">Attacks on ML</a></h3>
    <dl>
      <dt>Training</dt><dd>data poisoning, backdoors</dd>
      <dt>Queries</dt><dd>model extraction, training-data extraction, membership inference</dd>
      <dt>Inputs</dt><dd>adversarial examples, jailbreaks, sponge examples</dd>
      <dt>Prompt injection</dt><dd>instructions and data share one channel; indirect form is worst</dd>
      <dt>Defence</dt><dd>least privilege, break the trio, human confirmation</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/25-04-ml-and-society.md %}">ML & society</a></h3>
    <dl>
      <dt>Learned bias</dt><dd>proxies rebuild a protected attribute (redlining)</dd>
      <dt>Feedback loop</dt><dd>predictive policing finds crime where it looks</dd>
      <dt>Harms seen</dt><dd>UK 2020 grades, Dutch childcare benefits, Robodebt</dd>
      <dt>Checks</dt><dd>baseline test, a way to contest, log and audit</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/25-05-hard-privacy.md %}">Hard privacy</a></h3>
    <dl>
      <dt>Threat model</dt><dd>intensity, incentives, threshold, cost of failure</dd>
      <dt>Signal</dt><dd>using a rare tool marks you; count the innocent users</dd>
      <dt>Crypto phones</dt><dd>EncroChat, Sky ECC, ANOM: closed network, single point of failure</dd>
      <dt>Sources</dt><dd>SecureDrop over Tor, printer dots, sets of size one</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/25-06-tradecraft.md %}">Tradecraft</a></h3>
    <dl>
      <dt>Living off the land</dt><dd>use platforms both sides already share</dd>
      <dt>Threat</dt><dd>intermittent: nobody cares, then suddenly they do</dd>
      <dt>Rules</dt><dd>don't reuse identities, blend in, plan for seizure</dd>
      <dt>Cover IDs</dt><dd>biometric borders and data cross-matching (Dubai 2010)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/25-07-ballot-machines.md %}">Ballot machines</a></h3>
    <dl>
      <dt>Pattern</dt><dd>each technology fixes the last abuse and brings a new one</dd>
      <dt>DREs</dt><dd>vote flipping, leaked code, no audit trail, Nedap emissions</dd>
      <dt>Remedy</dt><dd>voter-verifiable paper, read by optical scan</dd>
      <dt>BMDs</dt><dd>a barcode the voter can't read can differ from the text</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/25-08-trust-the-paper.md %}">Trust the paper</a></h3>
    <dl>
      <dt>Goal</dt><dd>software independence</dd>
      <dt>RLA</dt><dd>hand-count a random sample sized by the margin</dd>
      <dt>Crypto tallies</dt><dd>ElectionGuard: homomorphic ElGamal, tally only</dd>
      <dt>Real customer</dt><dd>the loser, who must accept the result</dd>
    </dl>
  </section>
</div>
