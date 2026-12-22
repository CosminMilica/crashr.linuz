---
title: "Safe types"
order: 3
level: writing-code
summary: "Make injection impossible by construction: a query type built only from literals, HTML types per context, and Trusted Types in the browser."
topics: ["SQL injection", "XSS", "safe types", "Trusted Types"]
takeaways:
  - "Injection is untrusted text landing where text is treated as code; bound parameters keep values from becoming syntax."
  - "Do not rely on a rule to always use parameters; make a query type whose text can only be a string literal."
  - "Keep a loudly named escape hatch like `unsafequery` with per-use security review; repeated asks mean build a safe feature."
  - "HTML needs escaping matched to context, so use an auto-escaping template engine and avoid `|safe` and `v-html`."
  - "Trusted Types make the browser throw when a plain string reaches `innerHTML`; only your policy creates trusted values."
---

## Injection is mixing code and data

Injection bugs share one shape: untrusted text lands in a place that treats text as **code**. SQL injection is the classic. A password-reset handler that glues strings together:

```go
db.Exec("UPDATE users SET pw_hash = '" + hash +
        "' WHERE reset_token = '" + token + "'")
```

A token such as `x' OR username='admin` rewrites the query and resets the admin's password. The database already has the fix: **bound parameters**. The query text and the values travel separately, so a value can never become syntax.

```go
db.Exec("UPDATE users SET pw_hash = $1 WHERE reset_token = $2", hash, token)
// placeholder style depends on the driver: $1 (PostgreSQL), ? (MySQL, SQLite)
```

But "always use parameters" is a rule, and rules do not scale: every developer must know it and every reviewer must check every query. Design the API instead so the unsafe form **does not compile**.

## A query type built only from literals

Make the query a type whose text can only come from **string literals in your source**, and bind everything else as a value.

```go
package safesql

import "strings"

type literal string // unexported: callers cannot name this type

type Query struct {
    sql  strings.Builder
    Args []any
}

func (q *Query) Text(l literal) *Query { q.sql.WriteString(string(l)); return q }
func (q *Query) Bind(v any) *Query     { q.Args = append(q.Args, v); q.sql.WriteString("?"); return q }
```

```go
q := new(safesql.Query).Text("SELECT * FROM users WHERE id = ").Bind(id) // compiles
q := new(safesql.Query).Text(userInput)                                  // does not compile
// cannot use userInput (variable of type string) as safesql.literal value
```

Go converts a constant to `literal` automatically, but a variable of type `string` does not convert. So the text of every query is made from constants in your code, by construction. Other languages have similar tricks: Java's Error Prone has a `@CompileTimeConstant` parameter annotation, C++ can use a constructor that only accepts compile-time strings, and Rust can take a `&'static str`.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 235" role="img" aria-label="Three ways a value can reach a query or DOM sink. A raw string sent straight to the sink is rejected with a type error. A raw string passed through a builder or sanitizer becomes a trusted type, which the sink accepts. A special case can go through a reviewed unsafe API that is allowed to reach the sink.">
    <defs><marker id="safety-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 40H598" marker-end="url(#safety-head)" />
    <path class="edge" d="M150 120H188" marker-end="url(#safety-head)" />
    <path class="edge" d="M380 120H418" marker-end="url(#safety-head)" />
    <path class="edge" d="M568 120H598" marker-end="url(#safety-head)" />
    <path class="edge" d="M150 200H188" marker-end="url(#safety-head)" />
    <path class="edge" d="M410 200H598" marker-end="url(#safety-head)" />
    <text class="edge-label" x="374" y="28">type error: rejected</text>
    <text class="edge-label" x="500" y="188">needs security review</text>
    <g class="node node--muted"><rect x="10" y="18" width="140" height="44" rx="8" /><text x="80" y="40">raw string</text></g>
    <g class="node node--muted"><rect x="10" y="98" width="140" height="44" rx="8" /><text x="80" y="120">raw string</text></g>
    <g class="node node--proc"><rect x="190" y="98" width="190" height="44" rx="8" /><text x="285" y="120">escape or bind</text></g>
    <g class="node node--ok"><rect x="420" y="98" width="148" height="44" rx="8" /><text x="494" y="120">trusted type</text></g>
    <g class="node node--muted"><rect x="10" y="178" width="140" height="44" rx="8" /><text x="80" y="200">odd case</text></g>
    <g class="node node--call"><rect x="190" y="178" width="220" height="44" rx="8" /><text x="300" y="200">reviewed unsafe API</text></g>
    <g class="node node--call"><rect x="600" y="18" width="150" height="204" rx="8" /><text x="675" y="108">query</text><text x="675" y="132">or DOM sink</text></g>
  </svg>
  <figcaption>The sink only accepts trusted types. A raw string needs a constructor that checks or escapes it, or a reviewed exception</figcaption>
</figure>

## Escape hatches, reviewed

Some features really need dynamic SQL, such as an analytics tool where users run their own queries. Offer a separate, loudly named API for it (a package called `unsafequery`, or an `unsafe` block) and require a security reviewer to approve each use. Two benefits:

- The share of risky code is small, so one part-time reviewer can look hard at each case instead of skimming hundreds of routine ones.
- Repeated requests show a need. If many teams ask for the same exception, build a safe feature for it.

Rust's `unsafe` keyword and React's `dangerouslySetInnerHTML` use the same idea: the risky operation is possible, visible and greppable.

## The same idea for HTML

HTML has no "bound parameters". The value must be **escaped to match the place** where it lands, and the right escape differs by context:

| Where the value lands | Needs |
|---|---|
| element text | HTML escaping of `<` and `&` |
| attribute value | attribute escaping, and quoting |
| a URL attribute (`href`, `src`) | a scheme allow-list: `javascript:` URLs run code |
| inside a script or an event handler | JavaScript-string escaping, nested in HTML escaping |

A hand-written template cannot track this reliably. A **contextual auto-escaping template engine** parses the template, finds the context of every placeholder and applies the right rule. Go's `html/template`, Jinja2 with autoescape on, Django templates, and the JSX in React all work this way for element text. The unsafe form is rare and loud: `|safe`, `v-html`, `dangerouslySetInnerHTML`.

For HTML that really comes from users (a rich-text comment), run it through a **sanitizer** library that parses it and drops everything outside an allow-list. DOMPurify is a common one in the browser.

## Trusted Types in the browser

The browser's own DOM has many sinks that take a string and turn it into code: `innerHTML`, `eval`, `script.src`. **Trusted Types** make the browser enforce the safe-type idea. With a policy header, assigning a plain string to those sinks throws an error. Only values made by a policy you wrote are accepted.

```
Content-Security-Policy: require-trusted-types-for 'script'; trusted-types app
```

```js
const policy = trustedTypes.createPolicy("app", {
  createHTML: (s) => DOMPurify.sanitize(s),
});
el.innerHTML = policy.createHTML(userHtml);   // allowed
el.innerHTML = userHtml;                      // throws under the policy
```

Now the few places that create trusted values are all in your policy code, and a reviewer can read them in minutes. Trusted Types shipped in Chromium-based browsers in 2020, so check current support for your audience. Feature-detect `window.trustedTypes` and fall back to the sanitizer alone where it is missing, otherwise the policy code itself fails.

> **Note:** frameworks and types cut the common mistakes. They do not replace validating input, least privilege for the database account, or a Content-Security-Policy as a second layer (see the Resilience section on defense in depth).

> **Key idea:** do not ask developers to remember "use parameters" or "escape this". Give the sink a type that only safe values can have, keep the rare exceptions in one reviewed place, and unsafe code stops compiling.
