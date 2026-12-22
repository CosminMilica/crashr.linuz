---
title: "Layers"
order: 1
level: resilience
summary: "Defense in depth: break an attack into stages, put a defense at every stage, and make each layer expect the one before it to fail."
topics: ["defense in depth", "sandboxing", "attack stages"]
takeaways:
  - "Resilience keeps serving while several bad things happen at once; recovery is repairing afterwards."
  - "Six habits: defense in depth, controlled degradation, blast radius control, failure domains, own redundancy, validation."
  - "Split an attack into stages (reconnaissance, delivery, execution, compromise) and give each its own defense."
  - "Layers must fail independently; two filters fed by the same vendor signatures are one layer."
  - "Build each layer assuming the one before it leaks, so a hit on an inner layer is a strong alarm."
---

## Resilient means independent layers

A resilient system keeps working, perhaps in a reduced way, while several bad things happen at once: an attack, a bad deploy, a dead zone. This section gives you six habits for that, and each has its own module:

| Habit | Question it answers |
|---|---|
| defense in depth | what if one defense fails? |
| controlled degradation | what if there is too much load, or too little capacity? |
| blast radius control | how far can one failure or intruder reach? |
| failure domains | what if a whole copy of the system is lost? |
| redundancy you control | what if the backup shares the cause of the failure? |
| continuous validation | do all of the above still work today? |

Resilience is not recovery. Resilience delays or absorbs the damage so the system keeps serving; the Recovery section is about repairing it afterwards.

## The Trojan horse, as a system

The old story works as a threat model. The Greeks could not break the gate from outside, so they got the defenders to carry the attack inside. An attack on any system has the same four stages, and a defender gets a chance at each one:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="Four attack stages in a row: reconnaissance, deployment, execution, compromise. Below each stage is a defense: notice scans and probes, inspect and block what comes in, contain it in a sandbox, then detect and respond quickly.">
    <defs><marker id="layers-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 32H198" marker-end="url(#layers-head)" />
    <path class="edge" d="M361 32H398" marker-end="url(#layers-head)" />
    <path class="edge" d="M561 32H598" marker-end="url(#layers-head)" />
    <path class="edge" d="M80 56V98" marker-end="url(#layers-head)" />
    <path class="edge" d="M280 56V98" marker-end="url(#layers-head)" />
    <path class="edge" d="M480 56V98" marker-end="url(#layers-head)" />
    <path class="edge" d="M680 56V98" marker-end="url(#layers-head)" />
    <g class="node node--call"><rect x="1" y="10" width="160" height="44" rx="8" /><text x="81" y="32">recon</text></g>
    <g class="node node--call"><rect x="200" y="10" width="160" height="44" rx="8" /><text x="280" y="32">deliver</text></g>
    <g class="node node--call"><rect x="400" y="10" width="160" height="44" rx="8" /><text x="480" y="32">execute</text></g>
    <g class="node node--call"><rect x="600" y="10" width="159" height="44" rx="8" /><text x="680" y="32">compromise</text></g>
    <g class="node node--ok"><rect x="1" y="100" width="160" height="44" rx="8" /><text x="81" y="122">spot probes</text></g>
    <g class="node node--ok"><rect x="200" y="100" width="160" height="44" rx="8" /><text x="280" y="122">inspect, block</text></g>
    <g class="node node--ok"><rect x="400" y="100" width="160" height="44" rx="8" /><text x="480" y="122">sandbox it</text></g>
    <g class="node node--ok"><rect x="600" y="100" width="159" height="44" rx="8" /><text x="680" y="122">detect, react</text></g>
  </svg>
  <figcaption>Amber: what the attacker does. Teal: the layer that gets a chance to stop it. Each layer assumes the one to its left was missed</figcaption>
</figure>

| Stage | What the attacker does | Defender's layer |
|---|---|---|
| reconnaissance | looks for weaknesses, asks questions, scans | limit what you expose; treat scans, look-alike domains and odd questions as signals, not noise |
| delivery | gets something inside: a file, a dependency, a message, a stolen login | inspect and filter inputs, verify what you pull in, control what is allowed to run |
| execution | the planted code runs | sandboxes, least privilege, network segmentation |
| compromise | damage is done | alerts, logs, a rehearsed response; here the layers meant to limit damage (next modules) pay off |

You know your own weaknesses better than an outsider does. Use that edge, and watch for blind spots around attacks you decided are unlikely.

> **Note:** the layers must fail independently. Two filters from the same vendor, fed by the same signature feed, are one layer for practical purposes.

## A layered sandbox

The book's example is Google App Engine, which in its early days ran strangers' code next to Google's own services. Its threat model found three worries: access to internal networks and APIs, access to the local file system, and the big attack surface of the Linux kernel. The answer was several layers, each assuming the previous one leaks:

| Layer | What it did |
|---|---|
| limited APIs | built-in network and file calls were replaced with safe versions that call other services |
| no native code | no user-supplied compiled libraries, so nobody could smuggle the removed calls back in |
| hardened runtime | audited the language runtime for memory-safety bugs, and fixed them upstream |
| compile to a sandbox format | the Python runtime ran inside Native Client, which stops whole classes of memory-corruption attacks |
| system call filter | a second sandbox watched system calls, killed the process on any surprise and raised a high-priority alert |

Two lessons carry over. First, each layer sits where the previous one is likely to fail, so a hit on an inner layer is a strong signal that something is really wrong. Second, outsiders still found holes: pair layers with a way for researchers to report them.

*Update:* Native Client is retired, and WebAssembly plays much of that role. The same stack of ideas is now cheap to buy: containers with a seccomp filter, user-space kernels such as gVisor, and microVMs such as Firecracker. The container course shows the choices in [Why sandbox]({{ site.baseurl }}{% link _ctr/05-03-why-sandbox.md %}) and [Sandbox runtimes]({{ site.baseurl }}{% link _ctr/05-04-sandbox-runtimes.md %}). Cloud serverless platforms use this same layering for your code.

> **Key idea:** split an attack into stages and give every stage its own defense, built on the assumption that the layer before it failed. A detection in an inner layer is a strong alarm.
