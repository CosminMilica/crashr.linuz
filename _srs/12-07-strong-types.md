---
title: "Strong types"
order: 7
level: writing-code
summary: "Wrapper types for IDs and units, static checking for dynamic languages, and making invalid states impossible to write."
topics: ["strong types", "units", "static typing", "newtype"]
takeaways:
  - "The compiler cannot tell a user name from a group name or seconds from milliseconds if both are primitives."
  - "Wrap each concept in its own type, such as `UserID` and `GroupID`, so swapped arguments fail to compile."
  - "Use unit types like `time.Duration` so `Sleep(30)` cannot mean the wrong unit."
  - "Validate once at the edge and pass a type that proves it, as in `Email` or `SafeHtml`."
  - "Prefer enums to strings, and add a static checker like TypeScript strict or mypy to dynamic languages."
---

## Primitives hide meaning

A `string` can be a user name, a group name, an SQL fragment or a password. An `int` can be a count, a size in bytes or a timeout in seconds. The compiler cannot tell them apart, so mistakes pass every check until they run. Typical problems:

| Problem | Example |
|---|---|
| arguments in the wrong order | `AddUserToGroup(group, user)` compiles when both are `string` |
| unclear meaning | does `Circle(2.0)` take a radius or a diameter? |
| silent conversion | a 64-bit size squeezed into 32 bits, or an integer turned into an object by accident |
| units | a timeout of 30 means seconds in one API and milliseconds in another |

Unit mix-ups are an old and expensive family of bugs. A ground crew that computed fuel in pounds instead of kilograms left an airliner (the "Gimli Glider", 1983) with half the fuel it needed. Two teams using imperial and metric units cost NASA the Mars Climate Orbiter in 1999. Closer to home, `Sleep(30)` that waits 30 milliseconds when you meant 30 minutes is harmless until the loop it guards is a retry or a rate limit.

## Wrap the primitive

Give each concept its own type and let the compiler check the call:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>AddToGroup(</code><small>action</small></span>
    <span class="part part--1"><code>UserID("alice"),</code><small>who: user type</small></span>
    <span class="part part--2"><code>GroupID("ops")</code><small>where: group type</small></span>
    <span class="part part--plain"><code>)</code><small>swap them: no compile</small></span>
  </div>
  <figcaption>Each argument carries its meaning in its type, so a swapped call is a compile error and the call reads like a sentence</figcaption>
</figure>

```go
type UserID string
type GroupID string

func AddToGroup(u UserID, g GroupID) error { ... }

u, g := UserID("alice"), GroupID("ops")
AddToGroup(g, u)         // compile error: GroupID is not UserID
AddToGroup("ops", "alice") // still compiles: untyped constants convert silently
```

> **Note:** in Go, a bare literal converts to any string-based type, so the last line slips through. The wrapper still catches the mistake whenever a value comes from a variable, which is where real bugs hide. Rust newtypes (`struct UserId(String);`), Haskell newtypes and Kotlin value classes do not convert silently.

## Units and time

Types can hold the unit, so there is nothing to mix up:

```go
time.Sleep(30 * time.Second)          // Duration carries the unit
deadline := time.Now().Add(5 * time.Minute)
```

Good unit types offer only sensible operations: subtracting two timestamps gives a duration, adding two durations is fine, adding two timestamps does not compile. They also give explicit conversions (`d.Hours()`, `w.Kilograms()`). Look for what your language already has: `time.Duration` in Go, `std::chrono` in C++ (standard since C++11, with more since C++20), `java.time.Duration`, `Duration` in Rust's standard library. Where nothing exists, write a small one.

For IDs and security-relevant data, the same pattern gives you **safe types**, as in the Safe types module: a `Password` that never prints, an `Email` you can only get by parsing and validating, a `SafeHtml` you can only get from an escaper. This is "parse, don't validate": validate once, at the edge, and let the rest of the code pass around a type that proves it.

## Prevent bad conversions

- In C++, mark single-argument constructors `explicit` so `Foo(5)` does not silently build a `Bar`. Use brace initialization (`int8_t n{x};`) so narrowing is an error, and turn on `-Wconversion` where you can stand the noise.
- In Rust, use `try_from` for narrowing integer conversions instead of `as`, which truncates silently.
- Prefer enums (sum types) to a string plus convention. `enum Role { Admin, Editor, Viewer }` cannot hold `"admnin"`, and a `match` forces you to handle every case.

## Static types for dynamic languages

When a language checks types only at run time, you learn little about code unless tests cover every path. In practice no one reaches that. Add a static checker, and tighten it step by step on existing code:

| Language | Checker |
|---|---|
| Python | type hints plus mypy, pyright or Pytype; start with new modules |
| JavaScript | TypeScript, with `"strict": true` |
| Ruby | Sorbet or RBS with Steep |
| PHP | declared types, `declare(strict_types=1)`, and PHPStan or Psalm |

JavaScript shows why: `[9, 8, 10].sort()` gives `[10, 8, 9]`, because the default comparison turns numbers into strings. A type system does not forbid that call, but typed code stays aware of what each value is. See [Linters and types]({{ site.baseurl }}{% link _cicd/10-03-linters-and-types.md %}) for wiring a checker into CI.

> **Key idea:** do not pass raw strings and numbers around when they mean something. A small wrapper type moves mistakes with IDs, units and untrusted data from run time to compile time, where they are cheap.
