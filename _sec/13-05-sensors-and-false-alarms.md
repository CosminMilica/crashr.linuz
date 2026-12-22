---
title: "Sensors & false alarms"
order: 5
level: locks-and-alarms
summary: "Protecting a painting: why the clever sensor is not the system, how each sensor type is defeated, and how false alarms become a denial-of-service attack on the guards."
topics: ["intrusion sensors", "stay-behind", "false alarms", "perimeter"]
takeaways:
  - "A sensor is not a system: the stay-behind thief beat a perfect sensor because delay was shorter than response."
  - "Account for everyone who came in, and expect entry control to fail socially by tailgating and held doors."
  - "Every sensor type is defeated by an attack it does not see, so mix different physics and add tamper and anti-masking."
  - "False alarms are the real enemy: crying wolf wears out guards and police, and attackers can cause them on purpose."
  - "Verify alarms with video or a second independent sensor, and keep testing, since beams, fences and guards drift over time."
---

## The art gallery problem

Alarms do far more than catch burglars: they watch supermarket freezers (so staff can't "accidentally" switch one off and take the food home), and in war zones they are built into booby traps. They are also the best school for **service-denial attacks**, from gaming to electronic warfare.

A server room alarm is easy to protect from outsiders. An **art gallery** is the harder case: it must display precious objects to the public, and the attacker can walk in during the day. Assume he is Bruno, the professional art thief from [Know your burglar]({{ site.baseurl }}{% link _sec/13-01-know-your-burglar.md %}). The film version of Bruno lowers himself through the roof on a rope to avoid the pressure mats. That does happen occasionally, but reality is simpler and stranger.

## Don't buy the magic sensor

The classic mistake is to fall for the latest sensor: say, a fibre-optic loop glued to the back of a Picasso that alarms if it is stretched by less than a ten-thousandth of a millimetre. It would catch the man on the rope. It does nothing against this:

> **Stay-behind:** Bruno visits as a tourist and hides in a cupboard. At one in the morning he takes the painting and runs out of the fire exit. The alarm goes off, but he is on his motorbike within a minute, and the police arrive twelve minutes later.

The sensor worked; the **system** failed, because delay was shorter than response (see [Deter and delay]({{ site.baseurl }}{% link _sec/13-02-deter-and-delay.md %})). Two lessons:

- **Account for everyone who came in.** Unless you can positively count people out, plan for the stay-behind, even if the plan is just a sweep of the building at closing time. Serious physical security means serious controls on people. Fittingly, the first recorded use of RSA, in 1978, was to sign entry credentials (with body weight and hand geometry) for a plutonium facility at Idaho Falls.
- **Entry control fails socially.** At most secure sites, people defeat entry booths and turnstiles by tailgating, climbing on a colleague's shoulders or, most often, by someone helpfully holding the door (see [Con tricks]({{ site.baseurl }}{% link _sec/03-05-con-tricks.md %})).

Over-reliance on the newest technology, the "Titanic effect", blinds people to the obvious. So look at the whole chain, and decide where your weakness really is:

| Attacker | Main concern |
|---|---|
| Derek, Charlie | **deterrence**: make them go elsewhere |
| Abdurrahman | **delay**: he will certainly be detected at a nuclear site; hold him until the troops arrive |
| Bruno | the interesting case: no military budget, so you must choose between better **detection**, more **delay** or faster **response** |

## Sensors and how they fail

Intruder alarms combine many sensor types, and almost every one can be circumvented by a class of attack the sensor doesn't see:

| Sensor | Detects | Defeated by (class) | False alarms from |
|---|---|---|---|
| vibration (fences, walls, glass) | disturbance, breaking | not touching the protected surface, e.g. going over the fence | traffic, wind, storms |
| door and window contacts | opening | coming through a wall or roof instead | badly fitted doors |
| passive infrared (PIR) | moving body heat | very slow movement; covering the sensor while the site is open | heaters, sunlight, pets |
| ultrasonic or microwave motion | movement | very slow movement | air from heating vents; microwaves passing through thin walls |
| infrared or microwave beams | something crossing a line | going over or under the beam | fog, plants, animals |
| pressure pads and instrumented floors | weight | not touching the floor | heavy objects moved by staff |
| video with motion or person detection | change in the picture, people, faces | darkness, glare, blocking or blinding the camera, cutting the lights | weather, insects, headlights |
| object sensors (tie-down cables, seismometers, fibre loops) | the object moving | taking it when an alarm no longer matters | cleaning, visitors touching |

Good design mixes sensors that rely on different physics, so one trick doesn't beat all of them: dual-technology detectors (infrared plus microwave), overlapping coverage, **tamper** switches on every box, and **anti-masking** that alarms if a detector is covered or sprayed. Modern cameras that tell people from animals and vehicles cut some false alarms from video. Designing a good mix is a matter of skill and experience, and the latter doesn't guarantee the former.

## False alarms are the real enemy

The main engineering problem is keeping **false alarms** down. Ultrasonics struggle near moving air, traffic ruins vibration sensors, lightning trips most systems, and a hurricane can swamp a town's police with thousands of false alarms. Some sites are just hard: what do you do where intruders can ski over your buried sensors and your fence?

The core dilemma is about distance from the asset:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="From the outer fence through the grounds and the building to the showcase, the environment gets easier to control, so false alarms fall. In the opposite direction, from the showcase out to the fence, an early detection leaves more delay for the response.">
    <defs><marker id="dilemma-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="18">fewer false alarms: the environment is easier to control</text>
    <path class="edge" d="M20 30H738" marker-end="url(#dilemma-head)" />
    <g class="node node--muted"><rect x="1" y="50" width="170" height="40" rx="8" /><text x="86" y="70">outer fence</text></g>
    <g class="node node--muted"><rect x="197" y="50" width="170" height="40" rx="8" /><text x="282" y="70">grounds</text></g>
    <g class="node node--proc"><rect x="393" y="50" width="170" height="40" rx="8" /><text x="478" y="70">building</text></g>
    <g class="node node--ok"><rect x="589" y="50" width="170" height="40" rx="8" /><text x="674" y="70">showcase</text></g>
    <path class="edge" d="M740 112H22" marker-end="url(#dilemma-head)" />
    <text class="edge-label" x="380" y="138">more time for the response: detection comes early</text>
  </svg>
  <figcaption>The perimeter is where you most need reliable sensors, and where they are least reliable</figcaption>
</figure>

### Crying wolf

Bruno can turn this weakness into an attack:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 172" role="img" aria-label="The attacker triggers the alarm without leaving evidence and hides. The guards find nothing. He repeats this until the guards stop coming, then walks in.">
    <defs><marker id="wolf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 42H268" marker-end="url(#wolf-head)" />
    <path class="edge" d="M470 42H538" marker-end="url(#wolf-head)" />
    <path class="edge" d="M370 64V100H101V66" marker-end="url(#wolf-head)" />
    <path class="edge" d="M649 64V122" marker-end="url(#wolf-head)" />
    <text class="edge-label" x="235" y="118">repeat on a stormy night</text>
    <g class="node node--call"><rect x="1" y="20" width="200" height="44" rx="8" /><text x="101" y="42">trigger, hide</text></g>
    <g class="node node--muted"><rect x="270" y="20" width="200" height="44" rx="8" /><text x="370" y="42">guards: nothing</text></g>
    <g class="node node--call"><rect x="540" y="20" width="218" height="44" rx="8" /><text x="649" y="42">guards stop coming</text></g>
    <g class="node node--call"><rect x="540" y="124" width="218" height="44" rx="8" /><text x="649" y="146">walk in</text></g>
  </svg>
  <figcaption>A false alarm is a denial-of-service attack on the response force; verifying every alarm breaks the loop</figcaption>
</figure>

False alarms, deliberate or not, are the bane of the industry:

- experience from electronic warfare is that a false alarm rate above about 15% degrades radar operators, and most alarm responders work far above that;
- deliberate false alarms work best against sites without round-the-clock guards;
- many police forces stop responding to a site after a few false alarms a year (typically three to five) until a keyholder or the alarm company has checked;
- the false alarm rate caps how sensitive your sensors can usefully be;
- the alarm industry's own success, millions of alarms, has worn down police patience.

The usual defence is **verification**: remote video the alarm centre can check, or confirmation by a second, independent sensor, and many police forces give priority to verified alarms. Video is no cure-all: an attacker can cut the lights, start a fire, or set off alarms in other buildings on the street. A telephone exchange knocked out by a flood or a hurricane can invite looting.

**Time** is Bruno's next ally. Plants grow into beams, fences sag so vibration sensors go dull, criminals learn new tricks, and guards get complacent. Test and maintain continuously.

### Several perimeters

Sites that need serious protection stack perimeters: an outer fence to keep out animals and stray passers-by, a cleared strip with sensors under the ground, a second fence watched by infrared beams, then a building massive enough to hold intruders until help arrives. The International Atomic Energy Agency's rules for sites holding plutonium are an instructive read. Most sites can't afford this, and in places like Manhattan or Hong Kong your bank's computer room may just be one floor of an office block.

> **Note:** your perimeter includes your neighbours' walls. A gang in Florida broke into shops with no reason to have alarms, such as a nail salon, and cut through the shared wall into the jewellery store next door.

Sensors and barriers are still less than half the story; [Cut the line]({{ site.baseurl }}{% link _sec/13-06-cut-the-line.md %}) covers the rest.

> **Key idea:** a sensor is not a system. Attackers go around what a sensor sees, and they can turn false alarms into a denial-of-service on the guards, so verify alarms, keep the false alarm rate low and detect early enough to leave time to respond.
