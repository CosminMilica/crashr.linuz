---
title: "Types as proofs"
order: 8
level: understandability
summary: "Carry validity in the type of a value, so injection and format bugs can be ruled out by reading a few small constructors instead of the whole program."
topics: ["strong types", "injection", "data flow", "safe sinks"]
takeaways:
  - "A plain string says nothing, so putting the claim in a type removes the need to read all upstream code."
  - "\"Parse, don't validate\": turn unknown data into a typed value once at the edge, and make the constructor the only door."
  - "Make injection sinks accept only safe types: parameterized SQL, autoescaping templates, Trusted Types, argument arrays for shells."
  - "Then \"no SQL injection or XSS\" rests on the constructors and sink APIs, not on every code path."
  - "Types are not a security boundary: reflection, `unsafe` or memory corruption break them, and a type guards only its exact promise."
---

## The problem: invariants about values

Many security properties are claims about **values as they travel**: "this is a well-formed https URL", "this is safe to put in HTML", "this is not user input spliced into SQL". If the value travels as a plain string, the string says nothing. Every function that receives it silently assumes someone upstream checked. To know the code is right you must read **all upstream code**, including callers of callers.

The way out is to put the claim into a **type**.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 204" role="img" aria-label="Untrusted input enters a constructor function that validates it. Bad input is rejected with an error. Good input becomes a typed value such as a parsed URL. The typed value then passes through any amount of application code, which is not reviewed for this property, and reaches a sink that accepts only the typed value.">
    <defs><marker id="ty-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 50H188" marker-end="url(#ty-head)" />
    <path class="edge" d="M341 50H388" marker-end="url(#ty-head)" />
    <path class="edge" d="M541 50H588" marker-end="url(#ty-head)" />
    <path class="edge" d="M265 70V128" marker-end="url(#ty-head)" />
    <text class="edge-label" x="165" y="20">string</text>
    <text class="edge-label" x="365" y="20">typed</text>
    <text class="edge-label" x="565" y="20">typed</text>
    <text class="edge-label" x="308" y="104">bad</text>
    <g class="node node--muted"><rect x="1" y="30" width="140" height="40" rx="8" /><text x="71" y="50">raw input</text></g>
    <g class="node node--call"><rect x="190" y="30" width="151" height="40" rx="8" /><text x="265" y="50">constructor</text></g>
    <g class="node node--proc"><rect x="390" y="30" width="151" height="40" rx="8" /><text x="465" y="50">app code</text></g>
    <g class="node node--ok"><rect x="590" y="30" width="148" height="40" rx="8" /><text x="664" y="50">safe sink</text></g>
    <g class="node node--muted"><rect x="190" y="130" width="151" height="40" rx="8" /><text x="265" y="150">error</text></g>
    <g class="node node--muted"><rect x="390" y="130" width="348" height="40" rx="8" /><text x="564" y="150">review the amber and teal boxes only</text></g>
  </svg>
  <figcaption>The invariant is enforced where the value is made and where it is used; everything in between can be ignored</figcaption>
</figure>

## Example: a URL type

A service fetches URLs that users supply. The fetching code assumes `https` and a host. With plain strings, this is true only if every path to `fetch(string)` validated. With a type, the compiler guards it. In Go:

```go
package safeurl

// HTTPS is a well-formed https URL. The only way to get one is Parse.
type HTTPS struct{ u *url.URL }

func Parse(s string) (HTTPS, error) {
	u, err := url.Parse(s)
	if err != nil || u.Scheme != "https" || u.Host == "" {
		return HTTPS{}, errors.New("not an https URL")
	}
	return HTTPS{u}, nil
}
```

```go
func fetch(u safeurl.HTTPS) { ... }
// fetch("https://x")  does not compile: a string is not a safeurl.HTTPS
```

Now the property "everything fetched is https" depends on two small things: `Parse` and `fetch`. The thousand functions that merely pass the value along do not matter. The same pattern is known as **"parse, don't validate"**: turn unknown data into a known type once, at the edge, and keep the type from then on.

> **Note:** make the constructor the only door. Hide the fields (unexported in Go, private in Java and Rust) and offer no other way to build the type. Beware of zero values: in Go, `safeurl.HTTPS{}` exists and holds nothing, so make methods handle that, or choose a design where the zero value is harmless.

## Injection sinks

The same pattern handles the classic injection bugs. A **sink** is an API that is dangerous if given unchecked data: an SQL query, an HTML renderer, a shell command. Make the sink accept only a type whose construction guarantees safety:

| Sink | Safe type or API | How the guarantee is made |
|---|---|---|
| SQL | a query separate from its parameters: `db.Query("... WHERE id = $1", id)` | data never becomes part of the SQL text; the driver sends it separately |
| SQL, extra check | in Python 3.11 and later, a query parameter typed `LiteralString` | a type checker rejects a query built from runtime strings (such as an f-string with user data) |
| HTML | auto-escaping templates; sanitizer output type | each interpolation is escaped for its context |
| browser DOM | Trusted Types | with `require-trusted-types-for 'script'` in the Content Security Policy, dangerous DOM APIs accept only values made by a policy you wrote. Check current browser support |
| shell | argument arrays, no shell string | no parsing of data as commands |

The book calls the types `SafeSql` and `SafeHtml`. Today's parameterized queries, escaping templates and Trusted Types are the same idea in everyday tools. Sinks that must still take a plain string should treat it as hostile and validate or encode it themselves.

With this design you can claim "this app has no SQL injection or XSS" from the types' constructors and the sink APIs, without reading the code that passes values along. That matters because real data flows are tangled: a value enters at the frontend, crosses services, lands in a database, and is read back a week later into an HTML page (a **stored XSS** bug). Nobody reviews all such paths by hand.

## Where the trick stops

Type encapsulation is **not a security boundary**. In most languages, code on the outside can still break it with reflection, casts, `unsafe` blocks or, in C and C++, a memory-corruption bug that overwrites the data behind your invariant. So the proof holds under two assumptions:

1. the rest of the code was written by well-meaning people, who make mistakes but do not attack the type system;
2. the runtime is not already compromised.

Those are the assumptions reviews, repository access control and hardening are there to protect. This is one more reason to prefer memory-safe languages: they keep type invariants intact against ordinary bugs, so the invariants stay true. A real boundary, as in the Security boundaries module, is what you need against a hostile component.

> **Note:** types guard the property they encode and nothing else. `safeurl.HTTPS` does not stop requests to internal addresses (SSRF); that needs its own check. Name each type after the exact promise it makes.

> **Key idea:** make a value's validity part of its type, create the type in one small constructor, and make sinks accept only that type. Whole-program properties like "no injection" then rest on a few tiny pieces of code you can actually read.
