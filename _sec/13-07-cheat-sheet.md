---
title: "Cheat sheet"
order: 7
level: locks-and-alarms
summary: "Section 13 on one page: attackers, deter-detect-delay-respond, metal keys, electronic locks, sensors and false alarms, and attacks on alarm signalling."
topics: ["cheat sheet"]
---

## Locks and alarms on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/13-01-know-your-burglar.md %}">Know your burglar</a></h3>
    <dl>
      <dt>why care</dt><dd>physical access defeats most information security</dd>
      <dt>alarms</dt><dd>the textbook availability problem: the warning must get through</dd>
      <dt>Derek</dt><dd>unskilled opportunist: deter him</dd>
      <dt>Charlie</dt><dd>skilled career burglar</dd>
      <dt>Bruno</dt><dd>professional thief, maybe with an insider: the usual design target</dd>
      <dt>Abdurrahman</dt><dd>state team: delay him until the troops arrive</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/13-02-deter-and-delay.md %}">Deter and delay</a></h3>
    <dl>
      <dt>policy</dt><dd>deter, detect, alarm, delay, respond</dd>
      <dt>CPTED</dt><dd>sightlines, overlooked spaces, single exits, even lighting</dd>
      <dt>hidden protection</dt><dd>gets thieves caught; visible protection may just move them next door</dd>
      <dt>protect people first</dt><dd>"give him all the cash he can see"</dd>
      <dt>barrier rating</dt><dd>minutes against a stated tool set; often outdated tools</dd>
      <dt>timing rule</dt><dd>response time &lt; delay after detection</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/13-03-metal-keys.md %}">Metal keys</a></h3>
    <dl>
      <dt>pin tumbler</dt><dd>right key puts every pin gap at the shear line</dd>
      <dt>bumping</dt><dd>deskilled picking; many "secure" locks fall to it</dd>
      <dt>bypass</dt><dd>attack the cam or bolt, not the pins</dd>
      <dt>key copying</dt><dd>a photo is enough to file or 3D-print a key</dd>
      <dt>master keys</dt><dd>pins testable one at a time: one user key leads to the master</dd>
      <dt>revocation</dt><dd>a leaked key can mean replacing every lock</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/13-04-cards-and-smart-locks.md %}">Cards &amp; smart locks</a></h3>
    <dl>
      <dt>chain</dt><dd>credential, reader and wire, controller, server: secure every link</dd>
      <dt>125 kHz prox</dt><dd>fixed ID, no crypto: copied from a short distance</dd>
      <dt>MIFARE Classic</dt><dd>48-bit Crypto-1, broken 2008: cards clone like metal keys</dd>
      <dt>baseline</dt><dd>AES cards with per-card keys; OSDP secure channel; retire legacy cards</dd>
      <dt>lock-in</dt><dd>proprietary cabling and cards keep owners on old technology</dd>
      <dt>smart locks</dt><dd>cloud account, Bluetooth relay, vendor support, backup cylinder</dd>
      <dt>fail-safe / fail-secure</dt><dd>unlocks / stays locked when power fails</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/13-05-sensors-and-false-alarms.md %}">Sensors &amp; false alarms</a></h3>
    <dl>
      <dt>stay-behind</dt><dd>hide inside at closing time; count people out</dd>
      <dt>sensor defeats</dt><dd>go around what it senses: over, through, slowly</dd>
      <dt>sensor mix</dt><dd>different physics, tamper switches, anti-masking</dd>
      <dt>crying wolf</dt><dd>false alarms as a denial-of-service on the guards</dd>
      <dt>verification</dt><dd>video or a second, independent sensor</dd>
      <dt>perimeter paradox</dt><dd>where you need detection most, it is least reliable</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/13-06-cut-the-line.md %}">Cut the line</a></h3>
    <dl>
      <dt>interactions</dt><dd>power cuts, fire alarms and fire exits open the door to intruders</dd>
      <dt>spoofing</dt><dd>fake panel says "all is well"; never use the serial number as the key</dd>
      <dt>cut and watch</dt><dd>if the guards leave, the attacker has hours: silence = alarm</dd>
      <dt>dual path</dt><dd>IP plus cellular, each supervised; jamming must alarm</dd>
      <dt>network switch-offs</dt><dd>2G, 3G and analogue lines are going: check the communicator</dd>
      <dt>cloud cameras</dt><dd>account takeover, vendor access, Wi-Fi jamming</dd>
      <dt>ROC</dt><dd>missed alarms trade off against false alarms</dd>
    </dl>
  </section>
</div>
