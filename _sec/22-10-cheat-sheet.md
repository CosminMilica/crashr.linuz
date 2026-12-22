---
title: "Cheat sheet"
order: 10
level: phones
summary: "Section 22 on one page: toll fraud, signalling, PBXes and VoIP, rogue telcos, GSM to 5G, Android and Apple."
topics: ["cheat sheet"]
---

## Phones on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/22-01-toll-fraud.md %}">Toll fraud</a></h3>
    <dl>
      <dt>Pattern</dt><dd>anything that trusts the caller gets abused once it's worth money</dd>
      <dt>Premium rate</dt><dd>trick people into calling numbers that pay the crook</dd>
      <dt>Who pays</dt><dd>the victim, when the phone company denies the attack</dd>
      <dt>Today</dt><dd>impersonation scams, AI-cloned voices</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/22-02-signalling-and-switches.md %}">Signalling & switches</a></h3>
    <dl>
      <dt>In-band</dt><dd>control tones on the voice line: the blue box</dd>
      <dt>Out-of-band</dt><dd>SS7 stopped outsiders, made attackers insiders</dd>
      <dt>SS7 for rent</dt><dd>bought access reroutes SMS and tracks phones</dd>
      <dt>Fix</dt><dd>SS7 and Diameter firewalls; don't trust SMS codes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/22-03-pbx-and-voip.md %}">PBXes & VoIP</a></h3>
    <dl>
      <dt>Voicemail</dt><dd>default PINs: hacking and account takeover</dd>
      <dt>Dial-through</dt><dd>crooks use your PBX to call premium lines</dd>
      <dt>Feature interaction</dt><dd>forwarding, callback, conference break identity</dd>
      <dt>Caller ID</dt><dd>spoofable; STIR/SHAKEN signs it in the US</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/22-04-rogue-telcos.md %}">Rogue telcos</a></h3>
    <dl>
      <dt>Cramming</dt><dd>charges you never ordered, passed along the billing chain</dd>
      <dt>Revenue share fraud</dt><dd>calls pumped to numbers that pay a cut; wangiri</dd>
      <dt>Data sales</dt><dd>carriers fined for selling location data</dd>
      <dt>Economics</dt><dd>no duty of care unless a regulator imposes it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/22-05-gsm.md %}">GSM</a></h3>
    <dl>
      <dt>Auth</dt><dd>A3/A8(Ki, RAND) → SRES and Kc; phone proves itself only</dd>
      <dt>Ciphers</dt><dd>A5/1, A5/2 broken; network chooses the cipher</dd>
      <dt>IMSI catcher</dt><dd>fake base station, no network authentication</dd>
      <dt>Downgrade</dt><dd>works while phones still speak 2G</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/22-06-3g-to-5g.md %}">3G to 5G</a></h3>
    <dl>
      <dt>3G AKA</dt><dd>mutual authentication with MAC and sequence number</dd>
      <dt>4G</dt><dd>all IP; no integrity on user data (aLTEr)</dd>
      <dt>5G</dt><dd>SUCI hides the subscriber ID; home network checks auth</dd>
      <dt>Still broken</dt><dd>downgrades, SIM swaps, wiretap systems, leaked records</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/22-07-android-platform.md %}">Android's platform</a></h3>
    <dl>
      <dt>Model</dt><dd>one sandbox per app, permissions for the rest</dd>
      <dt>Patch chain</dt><dd>Google → chip vendor → maker → carrier → you</dd>
      <dt>Fixes</dt><dd>Mainline updates, 7-year promises, EU ecodesign rules</dd>
      <dt>Permissions</dt><dd>narrowed step by step: one-time, auto-reset</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/22-08-android-malware.md %}">Android malware</a></h3>
    <dl>
      <dt>Repackaging</dt><dd>a popular app with a malicious rider</dd>
      <dt>Droppers</dt><dd>clean on review, payload later</dd>
      <dt>Ad SDKs</dt><dd>share the host app's permissions</dd>
      <dt>Pre-installed</dt><dd>malware in firmware of cheap devices</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/22-09-app-store-and-beyond.md %}">App Store & beyond</a></h3>
    <dl>
      <dt>Model</dt><dd>closed store, one vendor, strong defaults</dd>
      <dt>Top threat</dt><dd>zero-click exploit chains from mercenary spyware</dd>
      <dt>Defences</dt><dd>BlastDoor, Lockdown Mode, memory tagging</dd>
      <dt>Regulation</dt><dd>DMA and courts forcing the walled gardens open</dd>
    </dl>
  </section>
</div>
