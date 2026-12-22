---
title: "Cheat sheet"
order: 7
level: larger-tests
summary: "Larger tests on one page: fidelity, test anatomy, doubles, real dependencies, kinds of tests and pipeline rules."
topics: ["cheat sheet"]
---

## Larger tests on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/09-01-fidelity.md %}">Fidelity</a></h3>
    <dl>
      <dt>fidelity</dt><dd>how closely a test environment behaves like production</dd>
      <dt>unit blind spots</dt><dd>lying doubles, config, load, unexpected input, emergent behaviour</dd>
      <dt>costs</dt><dd>slow, flaky, shared state, no owner, no standard way to run</dd>
      <dt>pyramid</dt><dd>many unit, some integration, few end-to-end</dd>
      <dt>ice cream cone</dt><dd>anti-pattern: mostly manual and end-to-end tests</dd>
      <dt>rule</dt><dd>pick the cheapest large test for each risk</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/09-02-anatomy.md %}">Anatomy</a></h3>
    <dl>
      <dt>five phases</dt><dd>get the SUT, seed data, act, verify, tear down</dd>
      <dt>SUT axes</dt><dd>hermeticity against fidelity: they pull apart</dd>
      <dt>SUT forms</dt><dd>one process, one machine, isolated environment, staging, production, hybrid</dd>
      <dt>cut here</dt><dd>UI against API, third parties, databases (use the real engine)</dd>
      <dt>chain</dt><dd>several small tests instead of one big journey test</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/09-03-honest-doubles.md %}">Honest doubles</a></h3>
    <dl>
      <dt>contract test</dt><dd>consumer writes the contract, provider build replays it (Pact)</dd>
      <dt>OpenAPI tests</dt><dd>generate tests from the spec, run on the real service</dd>
      <dt>record / replay</dt><dd>record once against the real thing, replay offline; <code>record_mode="none"</code> in CI</dd>
      <dt>keep honest</dt><dd>re-record on a schedule, match what matters, scrub secrets</dd>
      <dt>seed data</dt><dd>handcrafted, generated, sampled, copied; seed through the real path</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/09-04-real-dependencies.md %}">Real dependencies</a></h3>
    <dl>
      <dt><code>docker compose up --wait</code></dt><dd>start all services, return when healthy</dd>
      <dt>Testcontainers</dt><dd>start the containers a test needs, from the test code</dd>
      <dt>start once, reset often</dt><dd>one container per session, clean state per test</dd>
      <dt>preview environment</dt><dd>one namespace and URL per pull request</dd>
      <dt>cleanup</dt><dd>delete on close, plus a time-to-live backstop</dd>
      <dt>forks</dt><dd>no cloud credentials for untrusted code</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/09-05-kinds-of-tests.md %}">Kinds of tests</a></h3>
    <dl>
      <dt>functional, browser</dt><dd>real binary through its public interface; few browser journeys (Playwright)</dd>
      <dt>load, stress</dt><dd>thresholds in the script (k6, Locust, Gatling); compare with a baseline</dd>
      <dt>configuration</dt><dd>start with the real config; lint the files first</dd>
      <dt>A/B diff</dt><dd>same traffic to two versions; run A against A to find noise</dd>
      <dt>probers, canary</dt><dd>read-only checks and canary against baseline in production</dd>
      <dt>chaos, DR</dt><dd>inject faults; restore a real backup</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/09-06-in-the-pipeline.md %}">In the pipeline</a></h3>
    <dl>
      <dt>pull request</dt><dd>unit, config smoke, a few fast large tests</dd>
      <dt>after merge</dt><dd>full integration and browser journeys</dd>
      <dt>nightly</dt><dd>load, A/B diff, chaos in staging</dd>
      <dt>no sleeps</dt><dd>poll with a timeout, or wait for an event or health check</dd>
      <dt>flaky</dt><dd>shrink scope, isolate state, do not hide it with retries</dd>
      <dt>failure output</dt><dd>clear message, logs as artifacts, a named owner</dd>
    </dl>
  </section>
</div>
