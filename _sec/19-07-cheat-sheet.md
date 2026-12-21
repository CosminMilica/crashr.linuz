---
title: "Cheat sheet"
order: 7
level: side-channels
summary: "Section 19 on one page: side and covert channels, bugs and sweeps, Tempest and zoning, timing, power and fault attacks, Rowhammer and transient execution, acoustic and optical leaks, and social side channels."
topics: ["cheat sheet"]
---

## Side channels on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/19-01-leaks-and-bugs.md %}">Leaks &amp; bugs</a></h3>
    <dl>
      <dt>side channel</dt><dd>accidental leak through a medium not meant for data</dd>
      <dt>covert channel</dt><dd>the same leak used on purpose by malware or an insider</dd>
      <dt>five families</dt><dd>radio, power and timing, CPU microarchitecture, physical surroundings, social context</dd>
      <dt>bugs first</dt><dd>planted microphones and spyware catch secrets as speech or keystrokes</dd>
      <dt>TSCM</dt><dd>sweep receivers, nonlinear junction detectors, shielded rooms, SCIFs</dd>
      <dt>IoT</dt><dd>anything with a microphone and a radio is a ready-made bug</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/19-02-tempest.md %}">Tempest</a></h3>
    <dl>
      <dt>Hijack / Tempest</dt><dd>conducted along cables / radiated as radio</dd>
      <dt>Nonstop / Teapot</dt><dd>induced by nearby transmitters / provoked by malware</dd>
      <dt>red / black</dt><dd>plaintext kit joins the outside only through the cipher machine</dd>
      <dt>zones</dt><dd>0, 1, 2, 3 = no readable leak beyond about 1, 20, 120, 1,200 m</dd>
      <dt>Soft Tempest</dt><dd>low-pass-filtered fonts cut the readable signal</dd>
      <dt>today</dt><dd>software radios and neural networks read screens and HDMI cables</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/19-03-timing-and-power.md %}">Timing &amp; power</a></h3>
    <dl>
      <dt>timing attack</dt><dd>key-dependent run time; works over the network</dd>
      <dt>DPA</dt><dd>sort many power traces by a key guess; the right guess shows a peak</dd>
      <dt>defences</dt><dd>constant-time code, blinding, masking, fresh keys, crypto hardware</dd>
      <dt>fault attack</dt><dd>one bad RSA-CRT signature factors the key: verify before release</dd>
      <dt>still breaking</dt><dd>Minerva, TPM-Fail, Marvin, KyberSlash, Hertzbleed</dd>
      <dt>light on microphones</dt><dd>a modulated laser speaks to a smart speaker</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/19-04-rowhammer-and-spectre.md %}">Rowhammer &amp; Spectre</a></h3>
    <dl>
      <dt>Rowhammer</dt><dd>hammered DRAM rows flip bits next door; also reads (RAMBleed)</dd>
      <dt>DRAM fixes</dt><dd>TRR beaten repeatedly; ECC helps; DDR5 PRAC counts activations</dd>
      <dt>CLKscrew, Plundervolt</dt><dd>faults from software via clock and voltage controls</dd>
      <dt>cache attacks</dt><dd>evict and time, prime and probe, flush and reload</dd>
      <dt>Meltdown / Spectre</dt><dd>speculation leaves cache traces; registers roll back, caches don't</dd>
      <dt>since 2020</dt><dd>Retbleed, Downfall, Zenbleed, Inception, GhostRace, GoFetch</dd>
      <dt>rule</dt><dd>don't run secret crypto on a CPU shared with untrusted code</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/19-05-sound-and-light.md %}">Sound &amp; light</a></h3>
    <dl>
      <dt>keystrokes</dt><dd>recovered from sound, packet timing, motion, Wi-Fi and video</dd>
      <dt>packet sizes</dt><dd>encrypted SSH and chatbot streams leak keystrokes and tokens: pad them</dd>
      <dt>optical</dt><dd>screen glow, data LEDs, vibrating bulbs, power LEDs on video</dd>
      <dt>clock skew</dt><dd>temperature, so load and location, from remote timestamps</dd>
      <dt>phones</dt><dd>smudges, accelerometer and gyroscope reveal PINs and patterns</dd>
      <dt>reality check</dt><dd>12,000 of 88,000 apps could, 61 did; limit sensor access anyway</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/19-06-social-leaks.md %}">Social leaks</a></h3>
    <dl>
      <dt>side effects</dt><dd>payments, schedules and deliveries reveal protected facts</dd>
      <dt>absence</dt><dd>a missing letter can leak as much as a record</dd>
      <dt>metadata</dt><dd>who, when and where is often worth more than what</dd>
      <dt>de-identification</dt><dd>removing names doesn't make data non-sensitive</dd>
      <dt>contextual integrity</dt><dd>harm comes when information leaves its context</dd>
    </dl>
  </section>
</div>
