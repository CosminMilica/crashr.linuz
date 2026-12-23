---
title: "Recovery tests"
order: 7
level: well-architected
summary: "Prove the recovery works: what to test (restores, failovers, scale-up, drift), game days, AWS Fault Injection Service with a stop condition, and AWS Resilience Hub for estimating RTO and RPO."
topics: ["game day", "Fault Injection Service", "Resilience Hub", "drills"]
takeaways:
  - "The only recovery path that works is the one you exercise often, so keep few paths and rehearse each of them."
  - "A backup is proven only by a restore that you query and time, against the RTO and RPO you promised."
  - "A game day injects a realistic failure, does not announce each step, and ends with a blameless write-up and corrective actions."
  - "An AWS FIS experiment has actions, targets and stop conditions; always wire a stop condition to an alarm for user-facing symptoms."
  - "Resilience Hub estimates RTO and RPO from your configuration; it does not replace a measured drill."
---

## Untested recovery is a hope

Every recovery plan rests on assumptions: that the backup is complete, that the standby can take the load, that the quota in the other Region is high enough, that the runbook still matches the system. Assumptions go stale with each release. The framework's lesson from experience: a recovery path nobody walks cannot be trusted, so keep the number of paths small and walk each of them regularly.

| What to test | What it proves | What to measure |
|---|---|---|
| **Restore from backup** | the data exists, is readable and is complete | time to usable, age of the newest data, a real query against it |
| **Database failover** | clients reconnect, the standby copes with the load | seconds of errors seen by the app |
| **Zone loss** | spare capacity absorbs the load, nothing needs launching | error rate and latency during the event |
| **Scale-up in the recovery Region** | quotas, images and capacity are there | time to full capacity |
| **Traffic switch** | health checks or routing controls move users | time until requests land in the new place |
| **Runbooks and access** | people can do the steps with the permissions they have | steps that failed or were missing |
| **Configuration drift** | the recovery site still matches production | list of differences |

Restores are the most often skipped and the cheapest to test. [Vaults & restores]({{ site.baseurl }}{% link _aws/14-08-vaults-and-restores.md %}) shows AWS Backup restore testing plans, which restore on a schedule, validate and delete the result. [Backups]({{ site.baseurl }}{% link _aws/15-04-backups.md %}) shows a point-in-time restore of the shop database. For both: a restore you did not **query** is not a test, because a restored but empty or corrupted table also "succeeds". Restore to a new resource, run a check, record the time, delete it.

## Game days

A **game day** simulates a failure in a production-like environment to test systems, procedures and people together.

1. **Define the scenario.** Use a past incident, a known weak spot or a seasonal peak. Name the workload, the people and the event: "zone b is gone", "the database is read-only", "the deploy pipeline is down".
2. **Prepare the environment.** Use the same IaC as production. Add safeguards so the simulation cannot run against production by accident (permissions, labels, checks).
3. **Run it.** Follow the runbooks and playbooks as in a real event. Do not announce each step: finding out quickly is part of what you test. Include the business people who would decide to declare a disaster.
4. **Analyze.** Note where tools, procedures and people missed expectations. Hold a **blameless** review (five whys, and ask why a human error was possible) and write a *correction of error*: what happened, the impact, the root causes, the evidence, the lessons and the actions with owners.

| Runbook | Playbook |
|---|---|
| a procedure for a planned outcome: deploy, rotate a key, fail over | an investigation guide for a failure: find what is wrong |
| steps, expected result, a way to verify, a way to reverse | decisions, escalation contacts, what to look at next |
| automate it once the manual version works | script the checks, keep the judgment |

Both should state the permissions and tools needed, and be tested with the same discipline as code. The Secure & Reliable Systems course has more on the human side in [Restores & drills]({{ site.baseurl }}{% link _srs/09-07-restores-and-drills.md %}), [Testing live]({{ site.baseurl }}{% link _srs/16-07-testing-live.md %}) and [Learning loop]({{ site.baseurl }}{% link _srs/16-08-learning-loop.md %}).

## Injecting faults with FIS

**AWS Fault Injection Service (FIS)** runs controlled failure experiments on real resources. It carries out real actions, so start in a pre-production environment and plan first. An experiment comes from a **template** with three parts:

| Part | What it is | Example |
|---|---|---|
| **Actions** | what FIS does to a target, one after another or in parallel | stop an ECS task, reboot a database with a forced failover, inject API throttling |
| **Targets** | which resources, by ARN, tag, filter or parameters, and how many (`ALL`, `COUNT(n)`, `PERCENT(n)`) | one random task of the `shop-api` service |
| **Stop conditions** | CloudWatch alarms that end the experiment at once | the shop's 5xx alarm |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 768 206" role="img" aria-label="A four-step test loop: state the steady state as a metric, inject a fault, detect it, recover and time it, then fix the gaps and write them up, which leads to the next round. A stop condition alarm below the inject step halts the experiment if users are hurt.">
    <defs><marker id="a2207-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="170" height="76" rx="8" /><text x="85" y="19">1 steady state</text><text x="85" y="41">a metric that</text><text x="85" y="63">says healthy</text></g>
    <g class="node node--call"><rect x="198" y="0" width="170" height="76" rx="8" /><text x="283" y="19">2 inject</text><text x="283" y="41">stop a task,</text><text x="283" y="63">fail over a DB</text></g>
    <g class="node node--ok"><rect x="396" y="0" width="170" height="76" rx="8" /><text x="481" y="19">3 observe</text><text x="481" y="41">alarm, recover,</text><text x="481" y="63">time it</text></g>
    <g class="node node--proc"><rect x="594" y="0" width="170" height="76" rx="8" /><text x="679" y="19">4 improve</text><text x="679" y="41">fix gaps, write</text><text x="679" y="63">it up, repeat</text></g>
    <path class="edge" d="M170 38H196" marker-end="url(#a2207-arrow)" />
    <path class="edge" d="M368 38H394" marker-end="url(#a2207-arrow)" />
    <path class="edge" d="M566 38H592" marker-end="url(#a2207-arrow)" />
    <g class="node node--muted"><rect x="198" y="112" width="170" height="44" rx="8" /><text x="283" y="134">stop alarm</text></g>
    <path class="edge" d="M283 112V80" marker-end="url(#a2207-arrow)" />
    <text class="edge-label" x="326" y="98">halts it</text>
    <path class="edge" d="M679 80V186H85V80" marker-end="url(#a2207-arrow)" />
    <text class="edge-label" x="400" y="176">next round</text>
  </svg>
  <figcaption>Every round starts from a measurable steady state and ends with fixes</figcaption>
</figure>

A template that stops one random `shop-api` task, with a user-facing alarm as the stop condition:

```json
{
  "description": "Stop one random shop-api task and watch the service recover",
  "targets": {
    "oneTask": {
      "resourceType": "aws:ecs:task",
      "parameters": { "cluster": "shop-prod", "service": "shop-api" },
      "selectionMode": "COUNT(1)"
    }
  },
  "actions": {
    "stopTask": {
      "actionId": "aws:ecs:stop-task",
      "description": "Stop the chosen task",
      "targets": { "Tasks": "oneTask" }
    }
  },
  "stopConditions": [
    {
      "source": "aws:cloudwatch:alarm",
      "value": "arn:aws:cloudwatch:eu-central-1:123456789012:alarm:shop-api-5xx-high"
    }
  ],
  "roleArn": "arn:aws:iam::123456789012:role/shop-fis-experiment",
  "tags": { "Name": "shop-stop-one-task" }
}
```

```
aws fis create-experiment-template --cli-input-json file://stop-one-task.json
aws fis start-experiment --experiment-template-id EXT1a2b3c4d5e6f7
aws fis get-experiment --id EXPaaaaaaaaaaaaaaa
aws fis stop-experiment --id EXPaaaaaaaaaaaaaaa
aws fis get-safety-lever --id default
```

The last command shows the account's **safety lever**, one per Region. Engaging it (`update-safety-lever-state`) stops every running experiment and blocks new ones, so you can freeze all chaos during an incident or a release freeze.

The role named in `roleArn` must allow only the actions the template uses. For this one that is `ecs:DescribeTasks`, `ecs:ListTasks`, `ecs:StopTask` and `tag:GetResources`. [Least privilege]({{ site.baseurl }}{% link _aws/03-07-least-privilege.md %}) applies to your test tooling too.

Other actions suit the shop. `aws:rds:reboot-db-instances` with `forceFailover` rehearses the Multi-AZ failover from [Multi-AZ]({{ site.baseurl }}{% link _aws/15-02-multi-az.md %}), and FIS ships a scenario library with ready-made zone-level events such as an AZ power interruption and cross-Region connectivity loss. Experiments can run on a schedule, so a failure you inject every week stops being an event.

> **Note:** Start with one task, not all of them, and with a stop condition on a **user-facing** alarm, such as error rate or order rate. A stop condition on CPU protects the experiment, not the customers.

## Resilience Hub: an estimate before the drill

**AWS Resilience Hub** checks an application against targets you set and recommends changes. It is a planning aid, in four steps:

1. **Describe the application**: build the application from CloudFormation stacks, a Terraform state file, a resource group, a myApplications application or EKS clusters, and group resources into components that fail together, such as a primary and its replica.
2. **Set a resiliency policy**: RTO and RPO per disruption type: application, cloud infrastructure, one Availability Zone, and optionally a Region.
3. **Run an assessment.** It reports an *estimated workload RTO and RPO* from your configuration, and a status of **policy met** or **policy breached** (for example, a 24-hour cross-Region target with no cross-Region copy). A policy of zero RTO or RPO always shows breached, because the estimate is never exactly zero.
4. **Act on recommendations**: resilience changes, plus operational ones: alarms, standard operating procedures (SOPs) as Systems Manager documents, and FIS experiments that test them.

Scheduled assessments also report **drift**: a component that met the policy last time and does not now. The **resiliency score** (up to 100) rises as you implement the alarms, SOPs and tests it recommends and run them, not only the architecture.

The result is an estimate from configuration. Treat it as a checklist generator and a drift alarm, then time a real drill.

## Make it routine

- Put restore tests, failover tests and one game day on the calendar per tier.
- After every real incident, add a test for the failure that surprised you.
- Check the recovery Region for drift as part of every release.
- Keep the results: dates, measured times and what you fixed make the next review short.

> **Key idea:** Time a real restore, failover and scale-up on a schedule, run game days and FIS experiments with a stop condition on a user-facing alarm, and compare the measured times with your RTO and RPO.
