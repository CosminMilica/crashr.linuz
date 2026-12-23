---
title: "Change sets"
order: 2
level: deploying
summary: "How to update a stack without surprises: create a change set, read the Action and Replacement columns, know the three update behaviours, and protect data with DeletionPolicy and UpdateReplacePolicy."
topics: ["change set", "replacement", "DeletionPolicy", "UpdateReplacePolicy"]
takeaways:
  - "A change set is a preview: create it, read each `Action` and `Replacement`, then execute or delete it."
  - "Each property update is no interruption, some interruption, or replacement, and the template reference says which."
  - "Replacement builds the new resource first, repoints references, then deletes the old one; a fixed name makes that impossible."
  - "Set `DeletionPolicy` and `UpdateReplacePolicy` to `Retain` or `Snapshot` on anything that holds data."
  - "A change set does not guarantee success: quotas, permissions and runtime errors can still fail the update."
---

## Preview, then decide

Changing a template and running it blind is how a database gets replaced by an empty one. A **change set** puts a step between the edit and the effect. You submit the new template or new parameter values, CloudFormation compares them with the stack and writes down what it would do, and nothing changes until you **execute** that change set.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 150" role="img" aria-label="Four steps. Edit the template or the parameters. Create a change set, which compares the stack with the proposal and changes nothing. Review the list of resources that will be added, modified, replaced or removed. Execute the change set to update the stack, or delete it to walk away.">
    <defs><marker id="a2102-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="30" width="150" height="70" rx="8" /><text x="76" y="58">1 edit</text><text x="76" y="80">template</text></g>
    <path class="edge" d="M151 65H199" marker-end="url(#a2102-head)" />
    <g class="node node--call"><rect x="199" y="30" width="170" height="70" rx="8" /><text x="284" y="58">2 create</text><text x="284" y="80">change set</text></g>
    <path class="edge" d="M369 65H417" marker-end="url(#a2102-head)" />
    <g class="node node--call"><rect x="417" y="30" width="150" height="70" rx="8" /><text x="492" y="58">3 review</text><text x="492" y="80">the changes</text></g>
    <path class="edge" d="M567 50H596" marker-end="url(#a2102-head)" />
    <g class="node node--ok"><rect x="596" y="14" width="146" height="42" rx="8" /><text x="669" y="39">4 execute</text></g>
    <path class="edge" d="M567 82H596" marker-end="url(#a2102-head)" />
    <g class="node node--muted"><rect x="596" y="74" width="146" height="42" rx="8" /><text x="669" y="99">or delete</text></g>
    <text class="edge-label" x="284" y="132">stack unchanged so far</text>
  </svg>
  <figcaption>Creating a change set only reads; the stack changes at the execute step</figcaption>
</figure>

```
aws cloudformation create-change-set \
  --stack-name shop-data \
  --change-set-name raise-receives \
  --use-previous-template \
  --parameters ParameterKey=Environment,UsePreviousValue=true ParameterKey=MaxReceives,ParameterValue=10

aws cloudformation wait change-set-create-complete \
  --stack-name shop-data --change-set-name raise-receives

aws cloudformation describe-change-set \
  --stack-name shop-data --change-set-name raise-receives \
  --query 'Changes[].ResourceChange.[Action,LogicalResourceId,ResourceType,Replacement]' \
  --output table

aws cloudformation execute-change-set --stack-name shop-data --change-set-name raise-receives
aws cloudformation wait stack-update-complete --stack-name shop-data
```

To change the template instead, give `--template-body file://shop-data.yaml` in place of `--use-previous-template`. For a stack that does not exist yet, add `--change-set-type CREATE`; the stack then sits in `REVIEW_IN_PROGRESS` until you execute. The shortcut for "preview but do not run" is `aws cloudformation deploy --no-execute-changeset`, which makes the change set and stops. Delete one you will not use with `delete-change-set`.

### Reading the list

| Field | Values | Read it as |
|---|---|---|
| `Action` | `Add`, `Modify`, `Remove`, `Import`, `Dynamic` | what happens to the resource; `Dynamic` means it depends on a value only known at run time |
| `Replacement` | `True`, `False`, `Conditional` | `True` means a new physical resource; `Conditional` means it depends on a value the preview cannot see yet, so treat it as `True` |
| `Scope` | `Properties`, `Tags`, `Metadata`, `CreationPolicy` and so on | which part of the resource changes |
| `Details` | per property | the property that changed and whether the change is direct or caused by a reference to another change |

Two limits to remember. A change set is a preview of the *template difference*, not a promise: it cannot know that you are over a quota, that a name is taken or that the deploying role lacks a permission. CloudFormation runs checks when the change set is created (property syntax, name conflicts, some quota limits), but runtime failures can still happen on execute. Second, after one change set is executed, CloudFormation deletes all the other change sets of that stack, because they were computed against the old state.

## Three kinds of update

Every property in the template reference carries an "Update requires" note. It is one of three behaviours:

| Behaviour | Effect | Examples from the shop template |
|---|---|---|
| **No interruption** | updated in place, same physical ID, no downtime | `MessageRetentionPeriod` on a queue |
| **Some interruption** | updated in place, the resource may be briefly unavailable | some `AWS::EC2::Instance` properties |
| **Replacement** | a new resource is created, and the old one is deleted | `FifoQueue` or `QueueName` on a queue, `BucketName` on a bucket, the `Engine` of a database instance |

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 176" role="img" aria-label="Replacement in three steps on a timeline. First CloudFormation creates the new resource next to the old one. Then it points dependent resources at the new resource. Finally it deletes the old resource during cleanup, and that last step does not happen if the update rolls back.">
    <defs><marker id="a2102b-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="14" width="150" height="44" rx="8" /><text x="76" y="40">old queue</text></g>
    <path class="edge" d="M151 36H690" marker-end="url(#a2102b-head)" />
    <g class="node node--ok"><rect x="260" y="104" width="150" height="44" rx="8" /><text x="335" y="130">new queue</text></g>
    <path class="edge" d="M410 126H690" marker-end="url(#a2102b-head)" />
    <text class="edge-label" x="212" y="94">1 create new</text>
    <text class="edge-label" x="428" y="94">2 repoint references</text>
    <text class="edge-label" x="610" y="94">3 delete old</text>
  </svg>
  <figcaption>The old resource is removed only at cleanup, so a failed update can still go back to it</figcaption>
</figure>

Replacement creates the new object first and deletes the old one last, so a failed update can roll back to the old one. This only works when both can exist at once. If you set a fixed name (`QueueName`, `BucketName`), the new resource would collide with the old one and the update fails. Either leave the name out so CloudFormation generates one (`shop-data-OrdersQueue-` plus a random suffix), or accept that renaming needs a new name. Generated names are the safe default for anything you may ever replace.

> **Note:** adding or removing a property that needs replacement also triggers the update, even if the effective value does not change. Setting a property to its default explicitly can therefore replace a resource.

## Protecting data

Replacement and stack deletion both destroy the old resource by default. Two attributes, written next to `Type`, change that:

| Attribute | Applies when | Values |
|---|---|---|
| `DeletionPolicy` | the stack is deleted, or the resource is removed from the template | `Delete` (the default), `Retain`, `Snapshot` (for resource types that support snapshots, such as volumes) |
| `UpdateReplacePolicy` | an update replaces the resource | `Delete`, `Retain`, `Snapshot` |

Two exceptions to learn: the default for a database cluster, and for a database instance that is not part of a cluster, is `Snapshot`, not `Delete`. And `DeletionPolicy` does not act on a replacement: that is why the images bucket in the first module carries both attributes. `Retain` leaves a resource that CloudFormation no longer tracks and that still costs money, so someone owns cleaning it up. It also doubles as the clean way to hand a resource over: set `Retain`, delete the stack, and import the object into another stack or into Terraform (see [Import blocks]({{ site.baseurl }}{% link _tf/11-05-import-blocks.md %}) in the Terraform course).

Change-set rules for the shop:

- Run every production update through a change set and read it. Any `Replacement: True` or `Conditional` on a database, queue, bucket, volume or load balancer needs a human decision.
- Take a snapshot or backup before the update when a data resource will be replaced.
- A direct `update-stack` skips the preview. Keep it for development stacks.
- **Drift-aware change sets** (`create-change-set --deployment-mode REVERT_DRIFT`) compare the template with the live resources as well, so you see which manual changes the deployment will overwrite. Use them when someone has hot-fixed a resource by hand.

> **Key idea:** read the change set like a diff: `Modify` is routine, `Replace` on a resource with data is a decision; give such resources a generated name, `Retain` or `Snapshot` policies, and a backup before you execute.
