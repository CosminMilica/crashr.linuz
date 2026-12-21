---
title: "Cheat sheet"
order: 8
level: metering
summary: "Section 14 on one page: meters, tokens, smart meters, tachographs, curfew tags and postage meters."
topics: ["cheat sheet"]
---

## Monitoring & metering on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/14-01-hostile-hands.md %}">Hostile hands</a></h3>
    <dl>
      <dt>the setting</dt><dd>the device sits with someone who gains if it lies or fails</dd>
      <dt>direction</dt><dd>taxi over-counts, tachograph and utility meter under-count</dd>
      <dt>make it fail</dt><dd>a device that looks unreliable is often as good as beaten</dd>
      <dt>evidence</dt><dd>replay old records, or claim the other side tampered</dd>
      <dt>real opponent</dt><dd>often insiders: bribed postal staff, fitters, vendors</dd>
      <dt>IoT baselines</dt><dd>ETSI EN 303 645, UK PSTI (2024), EU CRA (2026–27)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/14-02-prepaid-tokens.md %}">Prepaid tokens</a></h3>
    <dl>
      <dt>goal</dt><dd>stop forgery at scale; tolerate petty cheats</dd>
      <dt>one meter</dt><dd>K<sub>ID</sub> = {ID}K<sub>V</sub>: key diversification per meter</dd>
      <dt>one use</dt><dd>token ID (issue minute) remembered by the meter</dd>
      <dt>STS token</dt><dd>20 digits, 66 bits: class + encrypted TID, amount, CRC</dd>
      <dt>ghost vendor</dt><dd>stolen vending machine selling real tokens</dd>
      <dt>defence</dt><dd>credit counter in the vending chip, then central online vending</dd>
      <dt>balancing</dt><dd>feeder meter vs sales: leads, not proof</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/14-03-meters-gone-wrong.md %}">Meters gone wrong</a></h3>
    <dl>
      <dt>environment</dt><dd>lightning, brown-outs: test for where it will live</dd>
      <dt>paying failures</dt><dd>refunds for "dead" meters invite fake deaths</dd>
      <dt>freshness bugs</dt><dd>remembering only the last token: ABAB forever</dd>
      <dt>TID rollover</dt><dd>24-bit minutes ran out 24 Nov 2024: re-key every meter</dd>
      <dt>AMR / AMI</dt><dd>read-only / two-way with remote commands</dd>
      <dt>smart meter risks</dt><dd>privacy, national off switch, retailer incentives</dd>
      <dt>grid stability</dt><dd>comes from inertia, not meters</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/14-04-tickets-and-tachographs.md %}">Tickets & tachographs</a></h3>
    <dl>
      <dt>revenue sharing</dt><dd>design out partners' incentive to cheat each other</dd>
      <dt>clocking / chipping</dt><dd>odometer wound back / engine controller replaced</dd>
      <dt>tachograph</dt><dd>records speed and hours; also drives the speed limiter</dd>
      <dt>aggregated targets</dt><dd>one box guarding two things: each fiddle pays twice</dd>
      <dt>70 / 20 / 6 / 1</dt><dd>% procedural / supply / instrument / high-tech</dd>
      <dt>ghosting</dt><dd>drivers swap trucks halfway, charts look legal</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/14-05-digital-tachographs.md %}">Digital tachographs</a></h3>
    <dl>
      <dt>cards</dt><dd>driver, company, workshop, control</dd>
      <dt>workshop card</dt><dd>can wind back the clock and hide days</dd>
      <dt>sensor pairing</dt><dd>resurrecting duckling; re-pairing is logged</dd>
      <dt>gearbox simulator</dt><dd>lies before encryption: crypto can't help</dd>
      <dt>second motion signal</dt><dd>independent cross-check (from 2012)</dd>
      <dt>smart v2</dt><dd>new trucks Aug 2023, OSNMA, border crossings, retrofits by 2025</dd>
      <dt>what worked</dt><dd>law and audits: roadside fines, extraterritoriality, ANPR</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/14-06-curfew-tags.md %}">Curfew tags</a></h3>
    <dl>
      <dt>RF tag / GPS tag</dt><dd>home unit range / continuous position</dd>
      <dt>conflict</dt><dd>contractor makes the evidence and prosecutes</dd>
      <dt>disclosure</dt><dd>specs, false-alarm rates, test kit for the defence</dd>
      <dt>GNSS errors</dt><dd>geometry, multipath, snap-to-fit, ionosphere</dd>
      <dt>meaconing</dt><dd>replayed signals place you somewhere else</dd>
      <dt>worst case</dt><dd>matters more than the 10 m average</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/14-07-postage-meters.md %}">Postage meters</a></h3>
    <dl>
      <dt>indicium</dt><dd>dated printed postage; digital ones carry a MAC or signature</dd>
      <dt>real threat</dt><dd>bulk mailers bribing postal staff</dd>
      <dt>AR + DR = TS</dt><dd>used + left = total sold, or the meter locks</dd>
      <dt>MAC over signature</dt><dd>central batch checks; two digits catch patterns</dd>
      <dt>grey → black</dt><dd>stop reuse, not reprinting</dd>
      <dt>home only</dt><dd>indicia checked only in their own country</dd>
    </dl>
  </section>
</div>
