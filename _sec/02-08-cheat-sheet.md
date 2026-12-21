---
title: "Cheat sheet"
order: 8
level: opponents
summary: "Section 2 on one page: the four opponents, their motives, techniques and what to do about each."
topics: ["cheat sheet"]
---

## Opponents on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/02-01-four-opponents.md %}">Four opponents</a></h3>
    <dl>
      <dt>Spies</dt><dd>reasons of state; the most capable</dd>
      <dt>Crooks</dt><dd>money; industrial scale; the threat almost everyone faces</dd>
      <dt>Geeks</dt><dd>curiosity, fame, bounties; mostly helpful</dd>
      <dt>The swamp</dt><dd>grudges, hate, control; crimes against the person</dd>
      <dt>Threat model</dt><dd>who, motive, capability, how sure, how it will change</dd>
      <dt>Leakage</dt><dd>spy tools end up with crooks (EternalBlue)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/02-02-five-eyes.md %}">The Five Eyes</a></h3>
    <dl>
      <dt>Bulk collection</dt><dd>tap cables, filter, keep briefly, search</dd>
      <dt>Hunt, then gather</dt><dd>metadata finds targets; implants collect on them</dd>
      <dt>Compelled access</dt><dd>court orders to providers (Prism, FISA 702)</dd>
      <dt>CNE</dt><dd>hack the admins to own the network</dd>
      <dt>Crypto subversion</dt><dd>backdoored standards, short keys, stolen keys, owned vendors</dd>
      <dt>Supply chain</dt><dd>implants added to hardware in transit</dd>
      <dt>Scaling</dt><dd>high capital cost, near-zero cost per target</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/02-03-china-and-russia.md %}">China and Russia</a></h3>
    <dl>
      <dt>China</dt><dd>patient espionage at scale, via contractors</dd>
      <dt>Pre-positioning</dt><dd>Volt Typhoon: hide in infrastructure for a crisis</dd>
      <dt>Wiretap targets</dt><dd>Aurora, Salt Typhoon hit lawful-intercept systems</dd>
      <dt>Russia</dt><dd>disruption, deniability, propaganda, war</dd>
      <dt>NotPetya</dt><dd>poisoned update + worm + wiper posing as ransomware</dd>
      <dt>SolarWinds</dt><dd>trusted update, then pick a few targets</dd>
      <dt>Living off the land</dt><dd>valid accounts and built-in tools, no malware</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/02-04-others-and-attribution.md %}">Others &amp; attribution</a></h3>
    <dl>
      <dt>Smaller states</dt><dd>hunt their own critics, at home and abroad</dd>
      <dt>North Korea</dt><dd>steals money and crypto for the state</dd>
      <dt>Mercenary spyware</dt><dd>Pegasus, Predator; zero-click phone exploits</dd>
      <dt>Defence</dt><dd>update fast, reboot, Lockdown Mode for high-risk users</dd>
      <dt>Attribution</dt><dd>IP → tools → group → agency → state</dd>
      <dt>False flags</dt><dd>planted clues; still traceable with enough data</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/02-05-crime-economy.md %}">The crime economy</a></h3>
    <dl>
      <dt>Specialisation</dt><dd>underground markets since about 2005</dd>
      <dt>Botnets</dt><dd>central C2 → P2P → DGA → layered, IoT</dd>
      <dt>Credential stuffing</dt><dd>leaked passwords tried everywhere</dd>
      <dt>Infostealers</dt><dd>steal session cookies, skipping MFA</dd>
      <dt>Access brokers</dt><dd>sell footholds to ransomware crews</dd>
      <dt>Double extortion</dt><dd>encrypt and threaten to leak</dd>
      <dt>Defence</dt><dd>tested offline backups, MFA, patched edges</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %}">Fraud and insiders</a></h3>
    <dl>
      <dt>Man-in-the-browser</dt><dd>malware changes payments after login</dd>
      <dt>"Identity theft"</dt><dd>impersonation; the bank was defrauded, not you</dd>
      <dt>BEC</dt><dd>"our bank details changed"; call back on a known number</dd>
      <dt>APP scams</dt><dd>victims tricked into paying themselves</dd>
      <dt>Insiders</dt><dd>separation of duties, dual approval, audit trails</dd>
      <dt>Firms</dt><dd>competitors and suppliers can be opponents too</dd>
      <dt>Whistleblowers</dt><dd>a trusted channel beats data loss tools</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/02-07-geeks-and-the-swamp.md %}">Geeks &amp; the swamp</a></h3>
    <dl>
      <dt>Coordinated disclosure</dt><dd>report privately, fix, then publish (about 90 days)</dd>
      <dt>Bug bounty</dt><dd>pay researchers to report, not sell</dd>
      <dt><code>security.txt</code></dt><dd>where to report bugs to you</dd>
      <dt>Brigading, doxxing</dt><dd>mobs pile on one target</dd>
      <dt>Intimate abuse</dt><dd>attacker knows passwords and has the devices</dd>
      <dt>Abusability</dt><dd>design for how a system can be used to hurt people</dd>
    </dl>
  </section>
</div>
