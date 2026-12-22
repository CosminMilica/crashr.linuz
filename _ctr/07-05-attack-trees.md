---
title: "Attack trees"
order: 5
level: k8s-threats
summary: "Turn a list of threats into a tree: the attacker's goal at the top, AND and OR nodes below, leaves you can cut with a control. One worked tree for a compromised container, and how to use trees to choose defences."
topics: ["attack tree", "AND / OR", "cut set", "compromised container"]
takeaways:
  - "An attack tree puts the goal at the root, ways in as branches and concrete actions as leaves."
  - "An OR node needs every child stopped; an AND node needs only one child stopped."
  - "The leaf RCE in container appears twice and cannot be removed, so the other leaf of each AND must hold."
  - "Defend AND nodes first, since one control cuts a whole branch, and redraw after each new control."
  - "Add historical attacks such as CVE-2019-11253 as branches, and draw one tree per goal."
---

## From a list to a tree

A threat list is flat. An **attack tree** shows how the threats combine: the attacker's **goal** is the root, the ways to reach it are branches, and the smallest steps are leaves. It is a fault tree turned around, with an adversary instead of bad luck (see the fault trees in [Safety methods]({{ site.baseurl }}{% link _sec/27-02-safety-methods.md %})).

Two kinds of node make a tree useful:

| Node | Meaning | Defence consequence |
|---|---|---|
| **OR** | any one child is enough | you must stop **every** child |
| **AND** | all children are needed together | you only need to stop **one** child |
| leaf | one concrete action or condition | a place for a control |

Books differ on direction. Some draw the goal at the bottom and grow upward; here the goal is at the top and the tree grows down, like a fault tree. The logic is the same.

## A worked tree: an attacker takes the cluster

The goal is "control the cluster". The three branches are the most common ways in after an application is exploited, plus the case where nothing needs exploiting:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 352" role="img" aria-label="An attack tree with the goal cluster-wide control at the top. It has three branches. Branch one, escape to the node, needs all of two leaves: remote code execution in a container, and weak pod settings such as privileged or hostPath. Branch two, abuse the API token, needs all of two leaves: remote code execution in a container, and a service-account token that can create pods. Branch three, reach an exposed component, needs any one of two leaves: an anonymous kubelet API or an open etcd port. Under three of the leaves, teal boxes show the control that cuts them: a restricted pod profile, least-privilege RBAC, kubelet authentication and authorisation, and etcd mutual TLS with a firewall.">
    <g class="node node--call"><rect x="250" y="8" width="260" height="46" rx="8" /><text x="380" y="31">cluster-wide control</text></g>
    <path class="edge" d="M380 54V74M125 74H625M125 74V90M375 74V90M625 74V90" />
    <g class="node node--proc"><rect x="20" y="90" width="210" height="52" rx="8" /><text x="125" y="107">escape to node</text><text x="125" y="127">all of</text></g>
    <g class="node node--proc"><rect x="270" y="90" width="210" height="52" rx="8" /><text x="375" y="107">abuse API token</text><text x="375" y="127">all of</text></g>
    <g class="node node--proc"><rect x="520" y="90" width="210" height="52" rx="8" /><text x="625" y="107">exposed component</text><text x="625" y="127">any of</text></g>
    <path class="edge" d="M125 142V160M65 160H185M65 160V176M185 160V176" />
    <path class="edge" d="M375 142V160M315 160H435M315 160V176M435 160V176" />
    <path class="edge" d="M625 142V160M565 160H685M565 160V176M685 160V176" />
    <g class="node node--call"><rect x="9" y="176" width="112" height="56" rx="8" /><text x="65" y="194">RCE in</text><text x="65" y="214">container</text></g>
    <g class="node node--call"><rect x="129" y="176" width="112" height="56" rx="8" /><text x="185" y="194">weak pod</text><text x="185" y="214">settings</text></g>
    <g class="node node--call"><rect x="259" y="176" width="112" height="56" rx="8" /><text x="315" y="194">RCE in</text><text x="315" y="214">container</text></g>
    <g class="node node--call"><rect x="379" y="176" width="112" height="56" rx="8" /><text x="435" y="194">token can</text><text x="435" y="214">make pods</text></g>
    <g class="node node--call"><rect x="509" y="176" width="112" height="56" rx="8" /><text x="565" y="194">anonymous</text><text x="565" y="214">kubelet API</text></g>
    <g class="node node--call"><rect x="629" y="176" width="112" height="56" rx="8" /><text x="685" y="194">open etcd</text><text x="685" y="214">port</text></g>
    <path class="edge" d="M185 232V276" />
    <path class="edge" d="M435 232V276" />
    <path class="edge" d="M565 232V276" />
    <path class="edge" d="M685 232V276" />
    <g class="node node--ok"><rect x="129" y="276" width="112" height="56" rx="8" /><text x="185" y="294">restricted</text><text x="185" y="314">profile</text></g>
    <g class="node node--ok"><rect x="379" y="276" width="112" height="56" rx="8" /><text x="435" y="294">least-priv</text><text x="435" y="314">RBAC</text></g>
    <g class="node node--ok"><rect x="509" y="276" width="112" height="56" rx="8" /><text x="565" y="294">kubelet</text><text x="565" y="314">authn+z</text></g>
    <g class="node node--ok"><rect x="629" y="276" width="112" height="56" rx="8" /><text x="685" y="294">etcd mTLS</text><text x="685" y="314">firewall</text></g>
  </svg>
  <figcaption>Amber leaves are attacker steps; teal boxes are the control that cuts each one</figcaption>
</figure>

How to read it:

- **Branch 1 (AND).** The attacker needs code running in a container **and** a Pod configuration that lets them out (privileged, `hostPath` of `/`, the container runtime socket, host PID namespace). Fixing either stops the branch. The Pod security section teaches the second fix.
- **Branch 2 (AND).** The same first step, plus a token that can create Pods or read Secrets. A Pod that can create Pods can create a privileged one, which is branch 1 by another door. Fix the token (the Authorization section).
- **Branch 3 (OR).** No exploit needed: a kubelet that accepts anonymous requests, or an etcd port reachable from the Pod network. Either one is enough, so both need fixing. These are the "free" ways in that scanners look for (Securing the cluster).

The leaf **RCE in container** appears twice and has no teal box: you cannot promise that your applications are free of remote-code-execution bugs. That is the point of the tree. The leaf you cannot remove makes the **other** leaf of each AND the one that has to hold.

## Using trees

1. **Draw the top goal first.** "Read customer data", "run a miner", "take down the control plane", "deploy a backdoored image". One tree per goal.
2. **Expand until a leaf is a concrete action** you can test or defend ("token has `create pods`", not "bad RBAC").
3. **Mark each leaf**: already controlled, controlled partly, open. Attach cost or likelihood to leaves if you like, then trace the cheapest path for the attacker.
4. **Defend the AND nodes first.** One control on an AND stops a whole branch; an OR needs every child covered.
5. **Redraw** after you add a control: the tree shows whether another path now costs less.

Add known historical attacks as branches, even if they are patched in your version: a branch for the API server's 2019 YAML parsing bug (CVE-2019-11253) says "unauthenticated input can crash the server" and reminds you of the next bug in that class.

Trees can be written as code, which keeps them in version control: Kelly Shortridge's **Deciduous** is a tool for security decision trees in this style.

### A second tree, in words: take down the control plane

A denial-of-service goal has simple branches. As an OR node: flood the API server with requests, send expensive `LIST` calls across all namespaces, create huge numbers of objects until etcd runs out of space or the admission webhooks time out, fill the nodes' disks, or hit a bug with a crafted request. Covered by API Priority and Fairness and quotas on the one hand, and by rate-limiting and keeping admission webhooks off the critical path on the other. The Detection & operations section picks up resource attacks.

> **Key idea:** a tree makes the logic of an attack visible. Stop every branch of an OR, one leg of an AND, and spend your effort where a single control cuts a whole branch.
