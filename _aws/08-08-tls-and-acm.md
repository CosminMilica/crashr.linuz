---
title: "TLS & ACM"
order: 8
level: dns-and-load-balancing
summary: "Request a public certificate in AWS Certificate Manager, prove the domain with a DNS CNAME, put it on an HTTPS listener with SNI and a security policy, and know exactly when and why renewal happens or fails."
topics: ["ACM", "DNS validation", "SNI", "security policy"]
takeaways:
  - "ACM public certificates cost nothing, are valid 198 days and renew by themselves while they are in use and the validation CNAME stays in DNS."
  - "Validation records are per name and live as long as you want renewals: deleting the CNAME stops them."
  - "ACM certificates are regional; for CloudFront the certificate must be in `us-east-1`."
  - "A wildcard such as `*.example.com` covers one label and not the apex, so ask for both names."
  - "Imported certificates are never renewed by ACM; alarm on `DaysToExpiry` or the expiry event."
---

## Where TLS ends

A browser that opens `https://shop.example.com` expects a certificate for that name. With an ALB the balancer **terminates TLS**: the certificate and its private key live on the balancer, your targets can keep speaking plain HTTP inside the VPC, and you renew certificates in one place instead of on every server. The certificate comes from **AWS Certificate Manager (ACM)**.

ACM public certificates:

- cost **nothing**; you pay for the resources that use them;
- are **domain validated (DV)**: they prove that you control the name, not who you are;
- are issued by Amazon Trust Services and trusted by the major browsers and by Java;
- may carry several names, wildcards included;
- are **regional**: a certificate exists in one Region and cannot be copied. Ask again in each Region where you need it, and validate again (the same DNS record works for all Regions);
- keys: new certificates use RSA 2048 (the default) or ECDSA P-256 or P-384. ECDSA keys are smaller and faster, but not every old client supports them. Load balancers accept RSA 2048, 3072 and 4096 and all ECDSA keys.

> **Note:** ACM does not give you the private key of a normal certificate, and it cannot be put on an EC2 instance or on a server outside a supported service. It works with load balancers, CloudFront, API Gateway, App Runner, Elastic Beanstalk, Nitro Enclaves and a few more. For a web server on a plain instance you use an exportable certificate, an ACME client against ACM's ACME endpoint, or a private CA.

## Request and validate

You request a certificate, then **prove ownership** of every name on it. Use **DNS validation**: ACM gives you one CNAME record per name, you create it once, and the same record keeps the certificate renewing. (Email validation is the old way, and it needs a person to click a link at every renewal.)

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 144" role="img" aria-label="Four steps to a certificate in use. First request the certificate with the names and DNS validation. Second ACM returns one CNAME record per name. Third you create those records in the Route 53 zone. Fourth ACM sees them and the status changes from pending validation to issued, and you attach the certificate to the HTTPS listener.">
    <defs><marker id="a0808-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="20" width="160" height="72" rx="8" /><text x="80" y="44">1 request</text><text x="80" y="68">names + DNS</text></g>
    <g class="node node--call"><rect x="194" y="20" width="160" height="72" rx="8" /><text x="274" y="44">2 ACM gives</text><text x="274" y="68">CNAME per name</text></g>
    <g class="node node--proc"><rect x="388" y="20" width="160" height="72" rx="8" /><text x="468" y="44">3 you add</text><text x="468" y="68">CNAMEs</text></g>
    <g class="node node--ok"><rect x="582" y="20" width="158" height="72" rx="8" /><text x="661" y="44">4 issued</text><text x="661" y="68">attach it</text></g>
    <path class="edge" d="M160 56H194" marker-end="url(#a0808-arrow)" />
    <path class="edge" d="M354 56H388" marker-end="url(#a0808-arrow)" />
    <path class="edge" d="M548 56H582" marker-end="url(#a0808-arrow)" />
    <text class="edge-label" x="370" y="124">pending validation: up to 30 minutes, gives up after 72 hours</text>
  </svg>
  <figcaption>The CNAME is proof now and the key to every later renewal</figcaption>
</figure>

```
aws acm request-certificate --domain-name shop.example.com --subject-alternative-names example.com '*.shop.example.com' --validation-method DNS
aws acm describe-certificate --certificate-arn $CERT_ARN --query "Certificate.DomainValidationOptions[].[DomainName,ResourceRecord.Name,ResourceRecord.Value]" --output table
aws route53 change-resource-record-sets --hosted-zone-id $ZONE_ID --change-batch file://acm-validation.json
aws acm describe-certificate --certificate-arn $CERT_ARN --query "Certificate.Status"
```

The validation file is one `UPSERT` of a `CNAME` per name, with the name and value that `describe-certificate` printed:

```json
{
  "Comment": "ACM validation for shop.example.com",
  "Changes": [
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "_0123456789abcdef0123456789abcdef.shop.example.com.",
        "Type": "CNAME",
        "TTL": 300,
        "ResourceRecords": [{ "Value": "_fedcba9876543210fedcba9876543210.abcdefghij.acm-validations.aws." }]
      }
    }
  ]
}
```

Things that go wrong:

- **The name is entered twice.** Some DNS providers append the zone name on their own. If you paste the full name there, you create `_x.shop.example.com.shop.example.com` and the validation never finishes. Route 53 takes the full name.
- **The zone is not the live one.** The CNAME must resolve from the **public internet**: the zone you edit must be the one the registrar points to (hosted zones module).
- **A CAA record blocks issuance.** If the domain has CAA records, one of them must allow `amazon.com`, `amazontrust.com`, `awstrust.com` or `amazonaws.com`.
- **No validation in 72 hours.** The status becomes `Validation timed out`, and you must request a new certificate.
- **A CNAME chain longer than 8** fails to resolve.
- A **wildcard and its base name** share a single validation record, so `example.com` and `*.example.com` need only one.

Terraform does the same with `aws_acm_certificate`, one `aws_route53_record` for each entry of `domain_validation_options`, and `aws_acm_certificate_validation` to wait (the [Terraform course]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}) explains `for_each`).

Names on the certificate: a wildcard `*.example.com` must have the asterisk leftmost, covers **one label** (`www.example.com` yes, `a.b.example.com` no), and does **not** cover `example.com` itself. List the apex as a second name.

## Renewal

ACM renews on its own when the certificate is eligible. This is the lifecycle for a certificate with the current 198-day validity:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="A bar showing 198 days of validity. The first 153 days are the normal life of the certificate. The last 45 days are the renewal window, which starts when ACM checks that the certificate is in use and that the validation CNAME is still in DNS. If renewal cannot validate, ACM sends health and EventBridge events at 30, 15, 7, 3 and 1 days before expiry.">
    <g class="node node--proc"><rect x="0" y="40" width="544" height="44" rx="6" /><text x="272" y="62">valid and in use: 153 days</text></g>
    <g class="node node--call"><rect x="548" y="40" width="192" height="44" rx="6" /><text x="644" y="62">renew: 45 days</text></g>
    <text class="edge-label" x="40" y="22">day 0</text>
    <text class="edge-label" x="548" y="22">day 153</text>
    <text class="edge-label" x="696" y="22">day 198</text>
    <text class="edge-label" x="272" y="112">issued: in use and CNAME in DNS keep it renewing</text>
    <text class="edge-label" x="544" y="144">no success: events at 30, 15, 7, 3, 1 days left</text>
  </svg>
  <figcaption>At 45 days before expiry ACM checks that the certificate is in use and that the validation records are visible in public DNS</figcaption>
</figure>

| Certificate | Renewed by ACM? |
|---|---|
| issued by ACM, DNS-validated, attached to a load balancer, CloudFront or another service (or exported) | **yes**, automatically, with the same ARN |
| issued by ACM but never attached or exported | no: nothing to renew |
| email-validated | no; an email arrives and a person must approve |
| **imported** | **no**: reissue and reimport it yourself before expiry |
| already expired | no |

Older certificates with a 395-day life renew 60 days before expiry and get the 198-day life. A renewal that cannot validate (the CNAME was deleted, the certificate is no longer in use) sends AWS Health and EventBridge events at 30, 15, 7, 3 and 1 days before expiry. Check one certificate with:

```
aws acm describe-certificate --certificate-arn $CERT_ARN --query "Certificate.[Status,NotAfter,RenewalEligibility,RenewalSummary.RenewalStatus]"
aws acm list-certificates --query "CertificateSummaryList[].[DomainName,CertificateArn]" --output table
```

`RenewalStatus` is `PENDING_AUTO_RENEWAL`, `PENDING_VALIDATION`, `SUCCESS` or `FAILED`. Watching for failure belongs in the monitoring: ACM publishes the `DaysToExpiry` metric (namespace `AWS/CertificateManager`, twice a day per certificate) and an **ACM Certificate Approaching Expiration** event to EventBridge (daily, from 30 days before for public certificates and 45 days for imported or private ones). Alarm on `DaysToExpiry` below your lead time (say 21 days) for every certificate, and send it to the team. It is the safety net for imported certificates and for a deleted CNAME.

## On the listener

An HTTPS listener must have a **default certificate**, a **security policy**, and optionally more certificates.

- **Default certificate.** One per listener, used when the client sends no SNI hostname or no certificate matches it.
- **Certificate list and SNI.** Add the other certificates to the listener (25 more per ALB). With **SNI** the client names the host in the TLS handshake, and the balancer picks the matching certificate, preferring ECDSA over RSA, then an unexpired certificate, then the stronger hash and the longer key. If matches exist but none suits the client, the handshake fails; there is no fallback to the default. Wildcard or multi-name certificates keep the list short.
- **Security policy.** It fixes TLS versions and ciphers. A listener made in the console defaults to `ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09`, but one made with the CLI, CloudFormation or the CDK defaults to the older `ELBSecurityPolicy-2016-08`. Always pass `--ssl-policy` (or the Terraform `ssl_policy`) yourself. Policies with `PQ` in the name add hybrid post-quantum key exchange on TLS 1.3 and fall back to classic exchange on TLS 1.2. Move to a stricter policy once access logs and connection logs show which TLS versions your clients really use.

```
aws elbv2 add-listener-certificates --listener-arn $LISTENER_ARN --certificates CertificateArn=$CERT_ARN
aws elbv2 describe-listener-certificates --listener-arn $LISTENER_ARN --query "Certificates[].[CertificateArn,IsDefault]"
aws elbv2 modify-listener --listener-arn $LISTENER_ARN --ssl-policy ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09
aws elbv2 describe-ssl-policies --names ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09 --query "SslPolicies[].SslProtocols"
```

Renewing or replacing a certificate does not disturb requests already in flight; new requests use the new one.

An NLB has a **TLS listener** that works the same way (certificate and policy), or a **TCP listener on 443** that passes the encrypted stream through and leaves TLS to the targets. Between an ALB and its targets traffic can use HTTPS too: the balancer does not check target certificates, so a self-signed certificate on the target is enough, and the VPC network authenticates the path.

**CloudFront** takes the same certificates, but only from **`us-east-1`**: request or import the certificate there for any distribution, whichever Region your balancer is in (CloudFront module).

Other ways to get a certificate exist: AWS Private CA for internal names, ACM exportable public certificates and ACME endpoints for servers outside integrated services, and organization-wide inventory with an ACM plan. Public sites on AWS services need none of them.

> **Key idea:** request the certificate in ACM with DNS validation, create the CNAMEs once and keep them, attach it to the listener with an explicit security policy, and alarm on expiry so that the one certificate that cannot renew (imported, or its CNAME deleted) is noticed weeks ahead.
