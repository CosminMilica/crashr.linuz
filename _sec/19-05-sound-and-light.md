---
title: "Sound & light"
order: 5
level: side-channels
summary: "Environmental side channels: keystrokes from sound, packet timing and Wi-Fi, screens and data read from reflected light and LEDs, clock skew, smudges and motion sensors, and how much of it matters."
topics: ["acoustic", "keystroke inference", "optical", "sensors"]
takeaways:
  - "Encryption hides content, not timing or size: SSH keystroke packets and AI chatbot token lengths both leaked."
  - "Acoustic attacks recover typing from key clicks, laptop capacitor whine and phone microphones; deep learning made them practical."
  - "Optical channels leak through screen glow, status LEDs, vibrating light bulbs and video of a power LED."
  - "Heat, smudges, motion sensors and Wi-Fi sensing add more channels; every new sensor adds one."
  - "Limit sensor access, pad and pace sensitive traffic, and do not assume a channel is too noisy to matter."
---

## Your typing is a signal

Once researchers learn to recover text from one trace of someone typing, the same method works on every other trace of it: sound, packet timing, phone motion, radio. That is why this family keeps growing.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="Typing leaks through several media: sound picked up by a microphone, motion picked up by an accelerometer or gyroscope, light picked up by a camera, radio changes in a Wi-Fi signal, and the timing of encrypted network packets. Each trace feeds a machine-learning model, helped by language statistics, which outputs the typed text.">
    <defs><marker id="sound-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 107L198 22" marker-end="url(#sound-head)" />
    <path class="edge" d="M131 107L198 64" marker-end="url(#sound-head)" />
    <path class="edge" d="M131 107H198" marker-end="url(#sound-head)" />
    <path class="edge" d="M131 107L198 150" marker-end="url(#sound-head)" />
    <path class="edge" d="M131 107L198 192" marker-end="url(#sound-head)" />
    <path class="edge" d="M430 22L488 100" marker-end="url(#sound-head)" />
    <path class="edge" d="M430 64L488 104" marker-end="url(#sound-head)" />
    <path class="edge" d="M430 107H488" marker-end="url(#sound-head)" />
    <path class="edge" d="M430 150L488 110" marker-end="url(#sound-head)" />
    <path class="edge" d="M430 192L488 114" marker-end="url(#sound-head)" />
    <path class="edge" d="M620 107H658" marker-end="url(#sound-head)" />
    <g class="node node--proc"><rect x="1" y="85" width="130" height="44" rx="8" /><text x="66" y="107">typing</text></g>
    <g class="node node--muted"><rect x="200" y="4" width="230" height="36" rx="8" /><text x="315" y="22">sound: microphone</text></g>
    <g class="node node--muted"><rect x="200" y="46" width="230" height="36" rx="8" /><text x="315" y="64">motion: gyroscope</text></g>
    <g class="node node--muted"><rect x="200" y="89" width="230" height="36" rx="8" /><text x="315" y="107">light: camera</text></g>
    <g class="node node--muted"><rect x="200" y="132" width="230" height="36" rx="8" /><text x="315" y="150">radio: Wi-Fi</text></g>
    <g class="node node--muted"><rect x="200" y="174" width="230" height="36" rx="8" /><text x="315" y="192">packet timing</text></g>
    <g class="node node--call"><rect x="490" y="85" width="130" height="44" rx="8" /><text x="555" y="107">ML model</text></g>
    <g class="node node--ok"><rect x="660" y="85" width="98" height="44" rx="8" /><text x="709" y="107">text</text></g>
  </svg>
  <figcaption>One input, many leaks; the same model and the statistics of the language decode them all</figcaption>
</figure>

## Acoustic side channels

The first known case is from 1956: British intelligence worked out the settings of the Egyptian embassy's Hagelin cipher machine through a phone bug. Rumours that agencies could read IBM Selectric typewriters from their sound turned out half right: the KGB did bug embassy Selectrics, magnetically.

| Year | Result | Why it worked |
|---|---|---|
| 2001 | Song, Wagner and Tian: interactive SSH sends each keystroke in its own packet, so **packet timing** reveals inter-key times; about 1 bit per key pair, making a password some 50 times easier to guess | encryption hides content, not timing |
| 2004 | a neural network told keys apart by the click each makes, with a few percent errors | every key sounds slightly different |
| 2005 | Zhuang, Zhou and Tygar decoded ten minutes of English typed on a **keyboard they had never heard**, using timing and the statistics of English | no training on the victim's keyboard needed |
| 2013 | Genkin, Shamir and Tromer extracted RSA keys from the high-pitched noise of a laptop's capacitors | the power supply sings with the computation |
| 2016 | typing during a Skype call leaked much of the text to the other party | the call carries the sound for you |
| 2016 | a rogue Wi-Fi hotspot inferred phone taps from changes in the radio channel (WindTalker) | fingers disturb the signal's paths |
| 2017 | one phone app located taps in another app with the phone's two microphones, even when PIN entry ran in the trusted execution environment | time difference of arrival, once electronic-warfare kit, now in your pocket |

*Update:* deep learning made this practical. In 2023 a model trained on a laptop's keystrokes recognised about 95% of them from a recording by a nearby phone and about 93% from a Zoom call. On the defensive side, OpenSSH 9.5 (2023) started sending fake keystroke packets at a fixed rate to hide typing rhythm.

### Encrypted streams still have sizes

*Update:* the SSH lesson returned with AI chatbots. Services stream answers token by token, and in 2024 researchers showed that each encrypted packet's size gave away each **token's length**; a language model trained on such sequences recovered the topic of about half of the answers. Providers added random padding. In 2025 Microsoft's "Whisper Leak" study showed that packet sizes and timing let an observer guess a conversation's topic across many providers, and another study found that some APIs shared **prompt caches** between customers, so a fast reply revealed that someone else had recently sent the same prompt. Padding, batching and per-customer caches are the defences, and they cost bandwidth and speed.

## Optical side channels

The obvious ones: **shoulder surfing** at a cash machine, gangs' cameras in shop ceilings or parked vans above PIN pads, and keys copied from a photograph (see [Metal keys]({{ site.baseurl }}{% link _sec/13-03-metal-keys.md %})). The subtle ones:

- **Reflected screen glow.** In 2002 Markus Kuhn showed that a CRT's phosphors fade within microseconds, so the diffuse glow on a wall, a face or a shirt carries the picture in its timing. A telescope, a fast light sensor and signal processing read the screen from across the street. The book reports Snowden documents saying the NSA used the technique against embassies.
- **Status LEDs.** In 2002 researchers found that 11 of 12 modems tested, and some routers, drove their data LEDs straight from the serial line, so a telescope could read the traffic.
- **Lamphone** (2020): speech makes a hanging light bulb vibrate slightly, and a telescope with a photodiode across the street turns that back into sound. Unlike a laser microphone, it is entirely passive.

*Update:* in 2021 **Glowworm** recovered audio from the power LEDs of speakers and USB hubs, whose brightness follows the power drawn. In 2023 **video-based cryptanalysis** went further: ordinary video of a device's **power LED**, from a security camera about 16 metres away or an iPhone, captured enough of its power use to recover an ECDSA key from a smartcard reader and a SIKE key from a phone. The camera's rolling shutter samples far faster than its frame rate. The attack needed an implementation that already leaked, so the fix is the usual constant-time code, plus LEDs that don't follow the power rail.

## Other side channels

- **Heat.** In 2006 Steven Murdoch found that a computer's **clock skew**, measurable remotely from its timestamps, varies with temperature and so with CPU load. Load a hidden server through an anonymity network and watch which machine warms up; daily and seasonal patterns even hint at its time zone and latitude.
- **Smudges.** Finger grease on touchscreens reveals Android unlock patterns and PIN digits (see [Fingerprint checks]({{ site.baseurl }}{% link _sec/17-03-fingerprint-checks.md %}) for residue on fingerprint readers).
- **Motion.** A phone rocks as you tap: accelerometer data classified 20% of PINs and 40% of unlock patterns within five tries, even while walking. The gyroscope does better, the camera and microphone together can act as a virtual gyroscope, and a phone on the desk can feel a nearby keyboard. Smartwatches report the wrist's movement as you type.
- **Shared system state.** Gesture typing in one app leaked to others through interrupt counters.
- **Radio sensing.** *Update:* Wi-Fi channel measurements now support whole research systems that detect presence, breathing and even body pose through walls, and an IEEE amendment, 802.11bf, standardises **Wi-Fi sensing**. The router in the room is becoming a sensor.

### Does it matter?

The book's answer is "not yet". A 2019 study of 88,000 Android apps found over 12,000 that had the means to use side or covert channels to see other apps' data, but only 61 that actually did. Still, every new sensor adds channels, and with billions of smart objects one of them will eventually bite.

*Update:* platforms have tightened up since: Android 12 caps motion-sensor sampling at 200 Hz unless an app asks for more, browsers on iOS ask before giving pages motion data, and both iOS 14 and Android 12 show an indicator whenever the microphone or camera is on.

> **Key idea:** a secret entered by a human leaks into everything around it: sound, light, motion, radio and the size and timing of encrypted packets. Machine learning keeps turning weak signals into readable text, so limit sensor access, pad and pace sensitive traffic, and don't assume a channel is too noisy to matter.
