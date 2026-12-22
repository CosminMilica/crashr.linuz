---
title: "Routing tree"
order: 3
level: alerting
summary: "The route tree sends each alert to receivers and decides how alerts are grouped and how often a group is notified."
topics: ["route", "matchers", "group_by", "receivers"]
takeaways:
  - "The root route matches everything, so make it a safe catch-all; children are tried top to bottom and the first match wins."
  - "`continue: true` lets one alert reach two receivers, and a matching child means the parent receiver does not get it."
  - "All matchers in one `matchers:` list are an AND; for OR add a sibling route, and regexes are anchored."
  - "`group_wait` collects the first batch, `group_interval` re-notifies a changed group, `repeat_interval` re-sends an unchanged one."
  - "`mute_time_intervals` are not inherited; test the tree with `amtool config routes test` in CI."
---

Every alert enters at the **root route** and walks down a tree. Each node can say *who* gets the alert (`receiver`) and *how* it is batched (`group_by` and three timers). Children inherit what they do not set.

## Reading the tree

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 364" role="img" aria-label="A route tree. The root sends to catch-all. Child one matches alertname Watchdog and goes to watchdog. Child two matches team payments and goes to payments-ticket; it has two sub-routes for severity page, the first to payments-pager with continue true, the second to payments-chat. Child three matches severity page and goes to platform-pager. Child four matches severity ticket in prod or staging and goes to team-ticket, muted at night.">
    <defs><marker id="o0903-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="136" width="150" height="60" rx="8" /><text x="76" y="158">root</text><text x="76" y="180">catch-all</text></g>
    <g class="node node--muted"><rect x="200" y="1" width="260" height="60" rx="8" /><text x="330" y="23">alertname = Watchdog</text><text x="330" y="45">watchdog</text></g>
    <g class="node node--proc"><rect x="200" y="96" width="260" height="60" rx="8" /><text x="330" y="118">team = payments</text><text x="330" y="140">payments-ticket</text></g>
    <g class="node node--call"><rect x="200" y="186" width="260" height="60" rx="8" /><text x="330" y="208">severity = page</text><text x="330" y="230">platform-pager</text></g>
    <g class="node node--muted"><rect x="200" y="276" width="260" height="84" rx="8" /><text x="330" y="298">severity = ticket</text><text x="330" y="320">env =~ prod|staging</text><text x="330" y="342">team-ticket, muted at night</text></g>
    <g class="node node--call"><rect x="520" y="61" width="240" height="60" rx="8" /><text x="640" y="83">severity = page</text><text x="640" y="105">payments-pager, continue</text></g>
    <g class="node node--ok"><rect x="520" y="131" width="240" height="60" rx="8" /><text x="640" y="153">severity = page</text><text x="640" y="175">payments-chat</text></g>
    <path class="edge" d="M151 166H175V31H200" marker-end="url(#o0903-arrow)" />
    <path class="edge" d="M151 166H175V126H200" marker-end="url(#o0903-arrow)" />
    <path class="edge" d="M151 166H175V216H200" marker-end="url(#o0903-arrow)" />
    <path class="edge" d="M151 166H175V318H200" marker-end="url(#o0903-arrow)" />
    <path class="edge" d="M460 126H490V91H520" marker-end="url(#o0903-arrow)" />
    <path class="edge" d="M460 126H490V161H520" marker-end="url(#o0903-arrow)" />
  </svg>
  <figcaption>The first matching child wins, unless it says <code>continue: true</code></figcaption>
</figure>

The matching rules:

1. The root has **no matchers** and matches everything. Alerts that no child claims are handled by the root's own receiver, so make it a safe catch-all, never a black hole.
2. Children are tried **top to bottom**. The first match takes the alert, and matching stops there.
3. With `continue: true` the alert also keeps going through the next siblings. That is how one alert reaches two receivers.
4. An alert that matches a node but none of its children is handled by that node.
5. Once a child matches, the **parent's receiver does not get the alert**. In the tree above a `team=payments, severity=page` alert goes to the pager and the chat, but not to `payments-ticket`.

The matching config, validated with `amtool check-config`:

```yaml
route:
  receiver: catch-all
  group_by: [alertname, cluster, service]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - matchers:
        - alertname = Watchdog
      receiver: watchdog
      group_wait: 0s
      repeat_interval: 1m
    - matchers:
        - team = payments
      receiver: payments-ticket
      routes:
        - matchers:
            - severity = page
          receiver: payments-pager
          group_wait: 10s
          continue: true
        - matchers:
            - severity = page
          receiver: payments-chat
    - matchers:
        - severity = page
      receiver: platform-pager
    - matchers:
        - severity = ticket
        - env =~ "prod|staging"
      receiver: team-ticket
      group_interval: 15m
      repeat_interval: 24h
      mute_time_intervals:
        - nights-and-weekends
```

## Matchers

Use the `matchers:` list (the old `match` and `match_re` are deprecated). Each entry is `label OP value` with `=`, `!=`, `=~` (regex) or `!~`. All matchers in a list must match, so the list is an AND. For OR, add another sibling route.

- Regexes are **anchored**: `prod|staging` means exactly one of the two.
- Quote the whole matcher in YAML when the value has special characters, and double-quote values with spaces or regex characters: `'env =~ "prod|staging"'`.
- A missing label equals an empty value, so `team != payments` also matches alerts with no `team` label.

## Grouping and the three timers

`group_by` lists the labels that define a group: all alerts with the same values form one notification. `group_by: ['...']` groups by *every* label, which turns grouping off; it is rarely what you want.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 144" role="img" aria-label="A timeline for one group. The first alert arrives, group_wait passes, the first notification goes out. Every group_interval, a new notification is sent only if alerts were added or resolved. If nothing changed, the same notification is repeated after repeat_interval.">
    <defs><marker id="o0903b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="24" width="130" height="60" rx="8" /><text x="66" y="46">first alert</text><text x="66" y="68">arrives</text></g>
    <g class="node node--ok"><rect x="221" y="24" width="140" height="60" rx="8" /><text x="291" y="46">notification</text><text x="291" y="68">one batch</text></g>
    <g class="node node--proc"><rect x="449" y="24" width="130" height="60" rx="8" /><text x="514" y="46">anything</text><text x="514" y="68">changed?</text></g>
    <g class="node node--ok"><rect x="651" y="24" width="109" height="60" rx="8" /><text x="705" y="46">send</text><text x="705" y="68">update</text></g>
    <path class="edge" d="M131 54H221" marker-end="url(#o0903b-arrow)" />
    <text class="edge-label" x="176" y="14">group_wait</text>
    <path class="edge" d="M361 54H449" marker-end="url(#o0903b-arrow)" />
    <text class="edge-label" x="405" y="14">group_interval</text>
    <path class="edge" d="M579 54H651" marker-end="url(#o0903b-arrow)" />
    <text class="edge-label" x="615" y="14">yes</text>
    <path class="edge" d="M514 84V118H291V86" marker-end="url(#o0903b-arrow)" />
    <text class="edge-label" x="402" y="136">no: repeat after repeat_interval</text>
  </svg>
  <figcaption>The timers belong to a group, not to a single alert</figcaption>
</figure>

| Timer | Default | Set it for |
|---|---|---|
| `group_wait` | 30s | how long to collect the first batch; also gives inhibiting alerts time to arrive. If every alert resolves before it ends, nothing is sent |
| `group_interval` | 5m | how soon a *changed* group (new or resolved alerts) is notified again |
| `repeat_interval` | 4h | how often an unchanged, still firing group is re-sent; checked at each `group_interval`, so use a multiple of it |

Pages usually get a short `group_wait` (10s) and a repeat of a few hours; tickets a long `group_interval` and a daily repeat, so a flapping alert does not spam the tracker.

## Time intervals

Define windows once, then mute or activate routes by name:

```yaml
time_intervals:
  - name: nights-and-weekends
    time_intervals:
      - times:
          - start_time: "18:00"
            end_time: "24:00"
          - start_time: "00:00"
            end_time: "08:00"
        location: Europe/Bucharest
      - weekdays: ["saturday", "sunday"]
        location: Europe/Bucharest
```

`mute_time_intervals` stops notifications on a route during the window; `active_time_intervals` sends only during it. They are **not inherited** by child routes, and the root cannot have them. A muted route still ends the matching, so a muted ticket does not fall through to the root. Without a `location` the times are UTC.

> **Note:** A muted *page* route at night is a design decision, not a trick: if a night alert is not worth waking someone, ask whether it should page at all ([simple rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %})). Use time intervals for tickets and chat.

## Test the tree before you ship it

```bash
amtool check-config alertmanager.yml
amtool config routes show --config.file=alertmanager.yml
amtool config routes test --config.file=alertmanager.yml --tree \
  --verify.receivers=payments-pager,payments-chat team=payments severity=page
```

`routes test` prints the receivers an alert with those labels would reach, in tree order. With `--verify.receivers` it exits 1 when they differ, so it fits in CI ([testing alerts]({{ site.baseurl }}{% link _obs/09-08-testing-alerts.md %})).

> **Key idea:** Design the route tree top-down: a safe default at the root, the most specific routes first, `continue` only where an alert truly needs two destinations, and one `group_by` that turns an outage into one message.
