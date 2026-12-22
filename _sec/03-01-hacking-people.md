---
title: "Hacking people"
order: 1
level: psychology
summary: "Why attackers go after people instead of machines, and why online fakes are so cheap."
topics: ["deception", "social engineering", "usability"]
takeaways:
  - "Deception is now the main way online security is defeated, because defences improve and people are the cheapest hole left."
  - "Online, place, people, objects and procedure are all pixels, so fakes cost almost nothing to make."
  - "Good use should be easier than bad use; many systems get this backwards, with safe paths fiddly and unsafe ones a click away."
  - "This section builds in three lenses: human error, social psychology and behavioural economics."
---

## Attacks aim at people

Many real attacks exploit how people think at least as much as how computers work. Phishing is the classic case: an email lures you to a site that looks genuine, and the site steals your password or installs malware. Crooks and spies both use it.

The book's point is blunt: **deception is now the main way online security is defeated**. It gets passwords, leaks confidential data and moves money directly. Two forces push attackers this way:

- Technical defences keep improving, so the cheapest remaining hole is often the person at the keyboard.
- More of our dealings with banks, employers and governments happen only online, where the human and physical context that used to warn us is gone.

> **Note:** this has not changed since 2020. Industry breach reports keep finding a human element (phishing, stolen credentials, mistakes) in most breaches. Generative AI made fakes even cheaper: fluent emails in any language, cloned voices and deepfake video calls.

## Fakes are cheaper online

In the physical world, trust rests on things that are expensive to forge. Online, almost everything is pixels:

| Signal | In the physical world | Online |
|---|---|---|
| Place | a bank branch on a high street | a website built in an afternoon |
| People | staff you can see and judge | an email, a chat, a cloned voice |
| Objects | cards, paper letters, uniforms | logos and layouts copied in seconds |
| Procedure | you walk in, they know the routine | you can't tell a real login page from a copy |

We evolved good instincts for spotting deception face to face. They work much less well on a message that asks us to click.

## Good use should be easier than bad use

The ideal tool makes the right action easy and the wrong one hard. A potato peeler peels potatoes better than a knife, and it is a poor murder weapon. Many computer systems get this backwards: the safe path is fiddly, and the unsafe one is one click away.

So a security engineer needs working knowledge of psychology. It is the basis for passwords, CAPTCHAs, phishing defences and every other place where a human makes a security decision.

## Three lenses on the mind

The research this section draws on falls into three fields:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Cognitive psychology</span><span class="stack-mode">one person</span></div>
    <ul><li>Memory</li><li>Errors</li><li>Mental models</li><li>Diverse users</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Social psychology</span><span class="stack-mode">the group</span></div>
    <ul><li>Authority</li><li>Conformity</li><li>Bystanders</li><li>Deception</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Behavioural economics</span><span class="stack-mode">the decision</span></div>
    <ul><li>Heuristics</li><li>Biases</li><li>Defaults</li><li>Risk perception</li></ul>
  </div>
  <figcaption>Each lens explains a different family of attacks and defences</figcaption>
</figure>

| Module | What you learn |
|---|---|
| [Human error]({{ site.baseurl }}{% link _sec/03-02-human-error.md %}) | the predictable mistakes people make, and designing for all users |
| [Social minds]({{ site.baseurl }}{% link _sec/03-03-social-minds.md %}) | obedience, conformity, bystanders, and why we are built to deceive |
| [Mental shortcuts]({{ site.baseurl }}{% link _sec/03-04-mental-shortcuts.md %}) | biases, defaults and why people misjudge risk |
| [Con tricks]({{ site.baseurl }}{% link _sec/03-05-con-tricks.md %}) | the principles scams exploit, and social engineering |
| [Phishing & opsec]({{ site.baseurl }}{% link _sec/03-06-phishing.md %}) | phishing then and now, operational security, lie detection |

The passwords and CAPTCHAs parts of this section then apply these ideas to authentication.

> **Key idea:** attackers target people because people are cheaper to fool than machines, and online fakes cost almost nothing. Design so that the easiest way to use a system is also the safest.
