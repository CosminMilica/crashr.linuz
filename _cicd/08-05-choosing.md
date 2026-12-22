---
title: "Choosing"
order: 5
level: test-doubles
summary: "A decision flow for picking real, fake, stub or interaction check, the usual things to double in Go, and how doubles fit a CI pipeline."
topics: ["decision flow", "clock", "httptest", "hermetic tests"]
takeaways:
  - "Walk down the order: real, fake, stub, interaction check; double only what makes a test slow or flaky."
  - "The usual suspects are the clock, randomness, HTTP to other services, the database and side effects such as email."
  - "Wrap each behind a small interface you own, such as a `Clock`, and the seam comes for free."
  - "A green suite of doubles proves little about the wiring, so keep integration and end-to-end stages."
  - "Over-doubled smells: setup longer than the assertion, and every refactor breaking tests that did not matter."
---

## The decision flow

There is no exact rule, but a fixed order of questions gives the same answer most of the time.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 352" role="img" aria-label="A column of four questions, each with a yes arrow to the right and a no arrow down. Is the real one fast, deterministic and simple to build: yes, use the real one. Does a fake exist or is it cheap to write: yes, use a fake. Do you need one specific value or error: yes, stub it. Is there an effect with no visible state: yes, check the call. The last no leads to a grey box: redesign, or add a larger test.">
    <defs><marker id="td5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M381 30H451" marker-end="url(#td5-head)" />
    <path class="edge" d="M381 100H451" marker-end="url(#td5-head)" />
    <path class="edge" d="M381 170H451" marker-end="url(#td5-head)" />
    <path class="edge" d="M381 240H451" marker-end="url(#td5-head)" />
    <path class="edge" d="M191 50V80" marker-end="url(#td5-head)" />
    <path class="edge" d="M191 120V150" marker-end="url(#td5-head)" />
    <path class="edge" d="M191 190V220" marker-end="url(#td5-head)" />
    <path class="edge" d="M191 260V300" marker-end="url(#td5-head)" />
    <text class="edge-label" x="400" y="20">yes</text>
    <text class="edge-label" x="400" y="90">yes</text>
    <text class="edge-label" x="400" y="160">yes</text>
    <text class="edge-label" x="400" y="230">yes</text>
    <text class="edge-label" x="212" y="70">no</text>
    <text class="edge-label" x="212" y="140">no</text>
    <text class="edge-label" x="212" y="210">no</text>
    <text class="edge-label" x="212" y="285">no</text>
    <g class="node node--proc"><rect x="1" y="10" width="380" height="40" rx="8" /><text x="191" y="30">real one fast, steady, easy to build?</text></g>
    <g class="node node--proc"><rect x="1" y="80" width="380" height="40" rx="8" /><text x="191" y="100">fake exists or cheap to write?</text></g>
    <g class="node node--proc"><rect x="1" y="150" width="380" height="40" rx="8" /><text x="191" y="170">need one value or error?</text></g>
    <g class="node node--proc"><rect x="1" y="220" width="380" height="40" rx="8" /><text x="191" y="240">side effect, no state to read?</text></g>
    <g class="node node--ok"><rect x="451" y="10" width="248" height="40" rx="8" /><text x="575" y="30">use the real one</text></g>
    <g class="node node--ok"><rect x="451" y="80" width="248" height="40" rx="8" /><text x="575" y="100">use the fake</text></g>
    <g class="node node--call"><rect x="451" y="150" width="248" height="40" rx="8" /><text x="575" y="170">stub it, few calls</text></g>
    <g class="node node--call"><rect x="451" y="220" width="248" height="40" rx="8" /><text x="575" y="240">check that call</text></g>
    <g class="node node--muted"><rect x="1" y="300" width="380" height="40" rx="8" /><text x="191" y="320">redesign, or add a larger test</text></g>
  </svg>
  <figcaption>Walk down the questions; the first yes is your double</figcaption>
</figure>

## The usual suspects

Most doubles in real code are one of a few things. Wrap each one behind a small interface that you own, and the seam is there for free.

| Source of trouble | Double | Why |
|---|---|---|
| **The clock** | a fake clock you can advance | tests about time limits, caches and expiry then run in microseconds and never depend on midnight |
| **Randomness, IDs** | a fixed seed or a fixed generator | the output is the same on every run |
| **HTTP to another service** | a local test server, or a stub of your own client interface | you can answer 503, slow or malformed bodies on demand |
| **Database** | the real one in a container for important queries; a fake behind a repository for the rest | see the Larger tests section |
| **File system** | a temp directory (a real one) | usually enough; no double needed |
| **Email, SMS, payments** | a recording fake or an interaction check | side effects must not leave the process |

Go makes this natural: an interface is satisfied implicitly, so the **consumer** declares the small interface it needs and any type with those methods fits. Here is a client that caches an exchange rate for a minute, with a clock seam and a test HTTP server from the standard library.

```go
type Clock interface{ Now() time.Time }

type Client struct {
	BaseURL string
	HTTP    *http.Client
	Clock   Clock
	cache   map[string]entry
}

func (c *Client) Rate(code string) (float64, error) {
	if e, ok := c.cache[code]; ok && c.Clock.Now().Sub(e.at) < time.Minute {
		return e.rate, nil
	}
	resp, err := c.HTTP.Get(c.BaseURL + "/rates/" + code)
	// ... status check, decode, store with c.Clock.Now()
}
```

```go
type fakeClock struct{ now time.Time }

func (f *fakeClock) Now() time.Time          { return f.now }
func (f *fakeClock) Advance(d time.Duration) { f.now = f.now.Add(d) }

func TestCacheExpiresAfterOneMinute(t *testing.T) {
	var hits atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.Write([]byte(`{"Rate": 1.08}`))
	}))
	defer srv.Close()

	clock := &fakeClock{now: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
	c := &Client{BaseURL: srv.URL, HTTP: srv.Client(), Clock: clock}

	c.Rate("EUR")
	c.Rate("EUR")
	if hits.Load() != 1 { t.Fatalf("want 1 request inside the minute, got %d", hits.Load()) }
	clock.Advance(61 * time.Second)
	c.Rate("EUR")
	if hits.Load() != 2 { t.Fatalf("want a refresh after the minute, got %d", hits.Load()) }
}
```

Look at what is real and what is not. The HTTP client, the JSON decoding and the cache logic are real. Only the server (a few lines, in-process, on a local port) and the clock are doubles. The test counts requests, which is an interaction check, but here the count **is** the requirement: a cache exists to reduce calls.

## Doubles in a CI pipeline

- **Doubles are what make a unit test hermetic**: no network, no shared state, no wait. That is why the pre-merge stage can finish in minutes and fail only for real reasons. The CI at scale section covers hermetic tests further.
- **A green suite of doubles proves little about the wiring.** The pipeline still needs integration or end-to-end stages that use the real database and a staging copy of dependencies, as the Larger tests section describes.
- **Contract tests belong in the pipeline of the owner of the real service**, so a change that would break the fake or a consumer fails before release.
- **Recorded responses** (tools that replay captured HTTP traffic, for example VCR-style libraries) are cheap fakes. They go stale: re-record on a schedule and when the provider's API changes.
- **Timing stays in the pipeline.** A fake clock makes "retry after 30 seconds" instant; do not use it for performance tests, which need the real thing.

## Smells that a test is over-doubled

| Smell | Likely fix |
|---|---|
| the setup is longer than the assertion | use a real object or a fake |
| you read production code to understand the test | assert on behaviour, not on calls |
| every refactor breaks tests that did not matter | replace call checks with state checks |
| the double returns a value the real code never would | autospec, or a contract test against the real one |
| the same mock is rebuilt in dozens of files | write one fake and share it |
| many layers each tested with all neighbours doubled | add one test that runs them together |

> **Key idea:** walk down the order: real, fake, stub, interaction check, and double only what makes a test slow or flaky, usually the clock and the network edge; then back the doubles with larger tests so a green unit suite cannot hide a broken wiring.
