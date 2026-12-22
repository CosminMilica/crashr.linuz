---
title: "Firewalls"
order: 25
level: networking
summary: "Packet filtering in the kernel: tables, chains, rules and policies, with iptables and nftables, and a default-deny strategy."
topics: ["iptables", "nft", "chains", "policy"]
takeaways:
  - "netfilter checks packets against ordered chains: `INPUT` for this machine, `OUTPUT` for local processes, `FORWARD` for routed."
  - "A chain is read top to bottom and the first match wins; its policy handles packets no rule matches."
  - "So order matters: a broad `DROP` above a specific `ACCEPT` blocks it; use `iptables -I` to put the exception on top."
  - "Deny by default: accept loopback, `ESTABLISHED,RELATED` replies, ICMP and only the services you offer, then set `-P INPUT DROP`."
  - "On a remote machine set the `DROP` policy last, after the rule that keeps your SSH session alive."
---

## What a firewall does

A **firewall** puts checkpoints in the path of packets and decides what passes. On a router it protects a whole network; on a single machine it is often called **IP filtering**. A packet can be checked when the machine receives it, sends it, or forwards it. Rules usually look at:

- source or destination address (or subnet)
- source or destination port
- the network interface
- the connection state (new, or part of an existing connection)

The outcome is to **accept** the packet, **drop** it silently, or **reject** it with an error back to the sender. This happens in the kernel, below any access control that server programs do themselves.

## Tables, chains and rules

The kernel's packet filter is called **netfilter**. You give it **rules**, grouped in ordered lists called **chains**; a set of chains is a **table**. You mostly work with the `filter` table and its three basic chains:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 230" role="img" aria-label="A packet from the network goes through a routing decision. If this host is the destination, it passes the INPUT chain and reaches a local process. If not, it passes the FORWARD chain and goes back out. Packets that a local process sends pass the OUTPUT chain before they go out.">
    <defs><marker id="fw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M143 40H188" marker-end="url(#fw-head)" />
    <path class="edge" d="M322 40H378" marker-end="url(#fw-head)" />
    <path class="edge" d="M502 40H568" marker-end="url(#fw-head)" />
    <path class="edge" d="M655 62V98" marker-end="url(#fw-head)" />
    <path class="edge" d="M655 142V178" marker-end="url(#fw-head)" />
    <path class="edge" d="M255 62V200H378" marker-end="url(#fw-head)" />
    <path class="edge" d="M502 200H568" marker-end="url(#fw-head)" />
    <text class="edge-label" x="350" y="32">yes</text>
    <text class="edge-label" x="236" y="135">no</text>
    <g class="node node--muted"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">packet in</text></g>
    <g class="node node--muted"><rect x="190" y="20" width="130" height="40" rx="8" /><text x="255" y="40">for me?</text></g>
    <g class="node node--call"><rect x="380" y="20" width="120" height="40" rx="8" /><text x="440" y="40">INPUT</text></g>
    <g class="node node--proc"><rect x="570" y="20" width="170" height="40" rx="8" /><text x="655" y="40">local process</text></g>
    <g class="node node--call"><rect x="595" y="100" width="120" height="40" rx="8" /><text x="655" y="120">OUTPUT</text></g>
    <g class="node node--call"><rect x="380" y="180" width="120" height="40" rx="8" /><text x="440" y="200">FORWARD</text></g>
    <g class="node node--muted"><rect x="570" y="180" width="170" height="40" rx="8" /><text x="655" y="200">packet out</text></g>
  </svg>
  <figcaption>Each packet meets only the chains on its own path</figcaption>
</figure>

| Chain | Sees packets that are |
|---|---|
| `INPUT` | addressed to this machine |
| `OUTPUT` | sent by a local process |
| `FORWARD` | routed through this machine to somewhere else |

There are more: the `nat` table uses `PREROUTING` and `POSTROUTING`, as in [NAT]({{ site.baseurl }}{% link _modules/09-23-nat.md %}). Full netfilter diagrams look scary because they show every path at once; follow one packet's path at a time.

Each chain has a **policy**, what happens to a packet that no rule matches: `ACCEPT` or `DROP`.

## iptables and nftables

Two user-space tools write these rules into the kernel:

| Tool | Status |
|---|---|
| `iptables` (and `ip6tables` for IPv6) | the classic tool, used in most guides and in this module's first examples |
| `nft` (**nftables**) | the current system on most distributions; one tool for IPv4 and IPv6, with tables and chains you name yourself |

On current distributions the `iptables` command is usually `iptables-nft`: same syntax, but the rules land in nftables (`iptables -V` shows `nf_tables`). `iptables-translate` turns an iptables command into nft syntax. The concepts are the same in both.

## Writing rules

A fresh system usually has empty chains:

```
# iptables -L
Chain INPUT (policy ACCEPT)
target     prot opt source               destination

Chain FORWARD (policy ACCEPT)
target     prot opt source               destination

Chain OUTPUT (policy ACCEPT)
target     prot opt source               destination
```

Say `198.51.100.63` bothers you, then its whole subnet starts hitting your mail port (TCP 25), then a friend at `198.51.100.37` needs to reach you:

```
# iptables -A INPUT -s 198.51.100.63 -j DROP
# iptables -A INPUT -s 198.51.100.0/24 -p tcp --dport 25 -j DROP
# iptables -A INPUT -s 198.51.100.37 -j ACCEPT
```

| Option | Meaning |
|---|---|
| `-A CHAIN` | append a rule to the end of the chain |
| `-I CHAIN [n]` | insert at the top, or at position `n` |
| `-D CHAIN n` | delete rule number `n` |
| `-P CHAIN DROP` | set the chain's policy |
| `-s` / `-d` | source / destination address or subnet |
| `-p tcp --dport 25` | protocol and destination port |
| `-j ACCEPT` / `DROP` / `REJECT` | what to do on a match |
| `-L -n -v --line-numbers` | list rules with numbers and counters |

The friend still can't send mail. The kernel reads a chain **top to bottom and stops at the first match**:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="A packet is checked against rule 1, then rule 2, then rule 3, then the policy. The first rule that matches decides: rule 1 and rule 2 drop, rule 3 accepts, and the policy accepts what no rule matched.">
    <defs><marker id="fwrule-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M103 40H159" marker-end="url(#fwrule-head)" />
    <path class="edge" d="M263 40H319" marker-end="url(#fwrule-head)" />
    <path class="edge" d="M423 40H479" marker-end="url(#fwrule-head)" />
    <path class="edge" d="M583 40H639" marker-end="url(#fwrule-head)" />
    <path class="edge" d="M211 62V98" marker-end="url(#fwrule-head)" />
    <path class="edge" d="M371 62V98" marker-end="url(#fwrule-head)" />
    <path class="edge" d="M531 62V98" marker-end="url(#fwrule-head)" />
    <path class="edge" d="M691 62V98" marker-end="url(#fwrule-head)" />
    <text class="edge-label" x="291" y="32">no</text>
    <text class="edge-label" x="451" y="32">no</text>
    <text class="edge-label" x="611" y="32">no</text>
    <text class="edge-label" x="240" y="84">match</text>
    <text class="edge-label" x="400" y="84">match</text>
    <text class="edge-label" x="560" y="84">match</text>
    <g class="node node--muted"><rect x="1" y="20" width="100" height="40" rx="8" /><text x="51" y="40">packet</text></g>
    <g class="node node--proc"><rect x="161" y="20" width="100" height="40" rx="8" /><text x="211" y="40">rule 1</text></g>
    <g class="node node--proc"><rect x="321" y="20" width="100" height="40" rx="8" /><text x="371" y="40">rule 2</text></g>
    <g class="node node--proc"><rect x="481" y="20" width="100" height="40" rx="8" /><text x="531" y="40">rule 3</text></g>
    <g class="node node--muted"><rect x="641" y="20" width="100" height="40" rx="8" /><text x="691" y="40">policy</text></g>
    <g class="node node--call"><rect x="161" y="100" width="100" height="40" rx="8" /><text x="211" y="120">DROP</text></g>
    <g class="node node--call"><rect x="321" y="100" width="100" height="40" rx="8" /><text x="371" y="120">DROP</text></g>
    <g class="node node--ok"><rect x="481" y="100" width="100" height="40" rx="8" /><text x="531" y="120">ACCEPT</text></g>
    <g class="node node--muted"><rect x="641" y="100" width="100" height="40" rx="8" /><text x="691" y="120">ACCEPT</text></g>
  </svg>
  <figcaption>The first matching rule decides; the policy only catches what is left</figcaption>
</figure>

Mail from `198.51.100.37` matches rule 2 (the whole subnet, port 25) and is dropped before rule 3 is ever read. Move the friend's rule to the top:

```
# iptables -D INPUT 3
# iptables -I INPUT -s 198.51.100.37 -j ACCEPT
```

## A strategy that works

Blocking bad sources one by one never ends. Real firewalls **deny by default** and allow only what you trust:

| Protecting | Where the rules go |
|---|---|
| one machine | its `INPUT` chain |
| a network behind a router | the router's `FORWARD` chain |

For a machine that should accept only SSH from outside:

```
# iptables -A INPUT -i lo -j ACCEPT
# iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
# iptables -A INPUT -p icmp -j ACCEPT
# iptables -A INPUT -p tcp --dport 22 -j ACCEPT
# iptables -P INPUT DROP
```

In order: allow loopback traffic, allow **replies** to connections you started (DNS answers, web pages), allow ping and other ICMP, allow new SSH connections, and drop everything else. Connection tracking does the hard work: the kernel remembers which connections you opened, so you don't need per-protocol tricks for replies.

> **Note:** on a remote machine, set the `DROP` policy **last**, after the rule that keeps your own SSH session alive. Drop first and you lock yourself out until someone reboots the machine or reaches its console.

The same firewall in nftables, for IPv4 and IPv6 at once (the `inet` family):

```
table inet filter {
    chain input {
        type filter hook input priority filter; policy drop;
        iif "lo" accept
        ct state established,related accept
        meta l4proto { icmp, ipv6-icmp } accept
        tcp dport 22 accept
    }
}
```

Load a file like this with `nft -f FILE` and check it with `nft list ruleset`. The `nftables` service loads a saved ruleset at boot. Here the chain declares its own hook (`input`) and policy, so the names are up to you.

## Front ends

Most people never write raw rules. Distributions ship a front end that keeps the rules for you:

| Front end | Where | Example |
|---|---|---|
| **firewalld** | Fedora, RHEL, openSUSE | `firewall-cmd --permanent --add-service=ssh`, then `firewall-cmd --reload` |
| **ufw** | Ubuntu | `ufw allow ssh`, `ufw enable`, `ufw status` |

Pick one way to manage the firewall and stick to it: hand-written rules and a front end will overwrite each other. Container tools like Docker also add their own rules.

> **Key idea:** netfilter checks packets against chains of rules (`INPUT`, `OUTPUT`, `FORWARD`), first match wins, and the policy handles the rest. Default to `DROP` and accept only loopback, replies and the services you really offer.
