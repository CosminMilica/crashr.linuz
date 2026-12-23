---
title: "Cheat sheet"
order: 10
level: organizations
summary: "Section 5 on one page: account design, the OU tree, Organizations commands, SCPs, RCPs, delegation, billing, tags and Control Tower."
topics: ["cheat sheet"]
---

## Accounts and Organizations on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/05-01-why-many-accounts.md %}">Why many accounts</a></h3>
    <dl>
      <dt>account</dt><dd>container, security wall, quota set and bill</dd>
      <dt>split by</dt><dd>function and risk, not the org chart</dd>
      <dt>prod</dt><dd>apart from non-prod; one workload per account</dd>
      <dt>management account</dt><dd>no workloads: SCPs skip it</dd>
      <dt>start</dt><dd>small, then grow; automate account setup</dd>
      <dt>people</dt><dd>federated sign-in, MFA, a break-glass path</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/05-02-ou-layout.md %}">OU layout</a></h3>
    <dl>
      <dt>Security OU</dt><dd>log-archive, security-tooling</dd>
      <dt>Infrastructure OU</dt><dd>network, backup, identity, ops tooling</dd>
      <dt>Workloads OU</dt><dd>child OUs for prod and non-prod</dd>
      <dt>Sandbox OU</dt><dd>one account per builder, with a budget</dd>
      <dt>optional</dt><dd>Policy Staging, Suspended, Exceptions, Transitional, Deployments</dd>
      <dt>depth</dt><dd>5 levels allowed; keep it flat</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/05-03-organization-basics.md %}">Organization basics</a></h3>
    <dl>
      <dt><code>create-organization --feature-set ALL</code></dt><dd>all features, not billing only</dd>
      <dt><code>list-roots</code></dt><dd>find the root ID, <code>r-...</code></dd>
      <dt><code>create-organizational-unit</code></dt><dd>add an OU under a parent</dd>
      <dt><code>move-account</code></dt><dd>between root and OUs</dd>
      <dt>account quota</dt><dd>10 by default; the management account asks</dd>
      <dt>management account</dt><dd>cannot be changed, few people, no workloads</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/05-04-member-accounts.md %}">Member accounts</a></h3>
    <dl>
      <dt><code>create-account</code></dt><dd>unique email and name; lands in the root</dd>
      <dt><code>describe-create-account-status</code></dt><dd>poll until SUCCEEDED</dd>
      <dt><code>OrganizationAccountAccessRole</code></dt><dd>admin role, not made for invited accounts</dd>
      <dt><code>invite-account-to-organization</code></dt><dd>15 days to accept</dd>
      <dt><code>remove-account-from-organization</code></dt><dd>standalone; 4 days minimum for created ones</dd>
      <dt><code>close-account</code></dt><dd>CLOSED for 90 days; 3 at a time</dd>
      <dt><code>sts assume-root</code></dt><dd>short privileged session with a task policy</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/05-05-service-control-policies.md %}">Service control policies</a></h3>
    <dl>
      <dt>SCP</dt><dd>a cap on member principals; never grants</dd>
      <dt>Allow</dt><dd>needed at every level; Resource only <code>*</code></dd>
      <dt>Deny</dt><dd>one anywhere on the path wins</dd>
      <dt><code>FullAWSAccess</code></dt><dd>keep it, or replace it with an allow</dd>
      <dt>exempt</dt><dd>management account, service-linked roles, outsiders</dd>
      <dt>limits</dt><dd>10,240 characters; 10 attached per target</dd>
      <dt>rollout</dt><dd>test OU, one account, then wider</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/05-06-rcps-and-declarative.md %}">RCPs and declarative</a></h3>
    <dl>
      <dt>RCP</dt><dd>caps access to resources, outsiders included</dd>
      <dt>RCP statement</dt><dd>Deny, Principal <code>*</code>, Action with a service</dd>
      <dt>perimeter</dt><dd>deny unless <code>aws:PrincipalOrgID</code> matches</dd>
      <dt>RCP size</dt><dd>5,120 characters; 5 attached per target</dd>
      <dt>declarative</dt><dd>service settings, e.g. IMDSv2 required</dd>
      <dt><code>@@assign</code> / <code>@@append</code></dt><dd>inheritance operators</dd>
      <dt>effective policy</dt><dd><code>describe-effective-policy</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/05-07-delegated-admins.md %}">Delegated admins</a></h3>
    <dl>
      <dt>trusted access</dt><dd>enable from the service itself</dd>
      <dt><code>register-delegated-administrator</code></dt><dd>pick a member account per service</dd>
      <dt><code>list-delegated-administrators</code></dt><dd>who administers what</dd>
      <dt>one only</dt><dd>GuardDuty, Security Hub, Macie</dd>
      <dt>several</dt><dd>StackSets and Health, up to 5 each</dd>
      <dt>delegation policy</dt><dd><code>put-resource-policy</code>, per policy type</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/05-08-billing-and-tags.md %}">Billing and tags</a></h3>
    <dl>
      <dt>payer</dt><dd>the management account pays everything</dd>
      <dt>pooled</dt><dd>volume tiers, RI and Savings Plans, free tier</dd>
      <dt>leaving</dt><dd>loses Cost Explorer history as a member</dd>
      <dt>tag policy</dt><dd>keys, case, values; reporting or enforcement</dd>
      <dt><code>report_required_tag_for</code></dt><dd>find resources missing a key</dd>
      <dt>blind spot</dt><dd>untagged resources are never noncompliant</dd>
      <dt>report</dt><dd><code>start-report-creation</code> in us-east-1</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/05-09-control-tower.md %}">Control Tower</a></h3>
    <dl>
      <dt>landing zone</dt><dd>governed multi-account setup; one per organization</dd>
      <dt>preventive</dt><dd>SCPs, RCPs, declarative policies</dd>
      <dt>detective</dt><dd>Config rules</dd>
      <dt>proactive</dt><dd>CloudFormation hooks</dd>
      <dt>Account Factory / AFT</dt><dd>create accounts; AFT is Terraform and Git</dd>
      <dt>drift</dt><dd>fix with Reset or Re-register, never by editing</dd>
      <dt>cost</dt><dd>no fee; you pay Config, CloudTrail and the rest</dd>
    </dl>
  </section>
</div>
