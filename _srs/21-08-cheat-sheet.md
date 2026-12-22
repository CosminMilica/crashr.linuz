---
title: "Cheat sheet"
order: 8
level: culture
summary: "Section 21 on one page: the seven cultural habits, how to change a culture through practice, how to convince leaders, and the book's closing ideas."
topics: ["cheat sheet"]
---

## Culture on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/21-01-defaults-and-review.md %}">Defaults & review</a></h3>
    <dl>
      <dt>by default</dt><dd>risks in the design doc, safe choices in tools and frameworks</dd>
      <dt>transparent</dt><dd>good defaults add no steps and no friction</dd>
      <dt>review</dt><dd>access, code and config; owners and seniors included</dd>
      <dt>write it down</dt><dd>review rules, when access is granted or refused</dd>
      <dt>light vs heavy</dt><dd>agree in advance which changes get a quick look</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/21-02-awareness.md %}">Awareness</a></h3>
    <dl>
      <dt>know your risk</dt><dd>risks and habits differ by role</dd>
      <dt>do, not watch</dt><dd>labs and games beat videos for retention</dd>
      <dt>reference docs</dt><dd>owned, searchable, retired when stale</dd>
      <dt>just in time</dt><dd>nudge at the moment of the decision, with the reason</dd>
      <dt>phishing</dt><dd>passkeys and security keys beat "be careful"</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/21-03-yes-safely.md %}">Yes, safely</a></h3>
    <dl>
      <dt>culture of no</dt><dd>fear of blame makes reviewers refuse everything</dd>
      <dt>layers</dt><dd>least privilege, isolation, canary, fast rollback lift the burden from people</dd>
      <dt>error budget</dt><dd>spend it on change; when it is gone, fix reliability</dd>
      <dt>inevitability</dt><dd>rehearse failure: tabletops, red team, restore tests</dd>
      <dt>blameless</dt><dd>postmortems fix conditions, not people</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/21-04-sustainable-work.md %}">Sustainable work</a></h3>
    <dl>
      <dt>measure</dt><dd>operations time versus improvement time</dd>
      <dt>spread load</dt><dd>rotate duty, no single hero</dd>
      <dt>cycle</dt><dd>automate toil, use the freed time on causes</dd>
      <dt>all hands</dt><dd>label it temporary, keep a standby decision group</dd>
      <dt>after</dt><dd>flag bypasses, then examine the incentives behind the crisis</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/21-05-easing-fear.md %}">Easing fear</a></h3>
    <dl>
      <dt>incentives</dt><dd>reward the work in ladders and reviews, not only features</dd>
      <dt>canary</dt><dd>stage every change, so care becomes normal</dd>
      <dt>dogfood, testers</dt><dd>your team first, then volunteers</dd>
      <dt>opt in first</dt><dd>teams adopt on their schedule before the deadline</dd>
      <dt>progressive</dt><dd>warn, then teach, then enforce</dd>
      <dt>breakglass</dt><dd>audited bypass as the safety net</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/21-06-low-friction.md %}">Low friction</a></h3>
    <dl>
      <dt>usability</dt><dd>if it is easier than the old way, it spreads</dd>
      <dt>self-service</dt><dd>auto or peer approval instead of a ticket queue</dd>
      <dt>document</dt><dd>why, success measure, rollback, contact</dd>
      <dt>feedback</dt><dd>a channel, dashboards, regular updates</dd>
      <dt>empathy</dt><dd>shadowing, rotations, fix-it days, thank-yous</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/21-07-convincing-leaders.md %}">Leadership</a></h3>
    <dl>
      <dt>decider</dt><dd>find out who decides and what pressures them</dd>
      <dt>case</dt><dd>data, education, aligned benefits, allies, trends</dd>
      <dt>battles</dt><dd>pick winnable ones; park the rest with data kept</dd>
      <dt>escalate</dt><dd>neutral check, factual summary, all chains, named deciders</dd>
    </dl>
  </section>
  <section>
    <h3>The book in six lines</h3>
    <dl>
      <dt>one property set</dt><dd>security and reliability are properties of the system, owned by everyone in its life cycle</dd>
      <dt>overlap</dt><dd>most practices that protect also keep it up</dd>
      <dt>from the start</dt><dd>build them in at design, not after launch</dd>
      <dt>people</dt><dd>teams, incentives and trust matter as much as technology</dd>
      <dt>common language</dt><dd>agree requirements before arguing solutions</dd>
      <dt>no checklist</dt><dd>adapt, share what works, and keep the conversation going</dd>
    </dl>
  </section>
</div>

<figure class="flow" style="--w: 766px">
  <svg viewBox="-2 -2 766 174" role="img" aria-label="Three stages of a system's life: design, implement and maintain, each shown in blue. A wide band beneath them reads culture: everyone owns security and reliability, with an arrow up to each stage.">
    <defs><marker id="cul8-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 32H269" marker-end="url(#cul8-head)" />
    <path class="edge" d="M491 32H539" marker-end="url(#cul8-head)" />
    <path class="edge" d="M111 98V56" marker-end="url(#cul8-head)" />
    <path class="edge" d="M381 98V56" marker-end="url(#cul8-head)" />
    <path class="edge" d="M651 98V56" marker-end="url(#cul8-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="220" height="44" rx="8" /><text x="111" y="32">design</text></g>
    <g class="node node--proc"><rect x="271" y="10" width="220" height="44" rx="8" /><text x="381" y="32">implement</text></g>
    <g class="node node--proc"><rect x="541" y="10" width="220" height="44" rx="8" /><text x="651" y="32">maintain</text></g>
    <g class="node node--ok"><rect x="1" y="100" width="760" height="44" rx="8" /><text x="381" y="122">culture: everyone owns security and reliability</text></g>
  </svg>
  <figcaption>Culture carries every stage of the life cycle, which is why it belongs in the design of the system</figcaption>
</figure>
