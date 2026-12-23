---
title: "Gateway endpoints"
order: 3
level: vpc-security
summary: "Private, free access from your subnets to S3 and DynamoDB through a route table entry, plus endpoint policies, bucket policies on the endpoint ID and the limits of the gateway type."
topics: ["gateway endpoint", "prefix list", "endpoint policy", "aws:SourceVpce"]
takeaways:
  - "A gateway endpoint adds a route (service prefix list to `vpce-...`) so S3 and DynamoDB traffic skips the NAT gateway, at no charge."
  - "Only subnets whose route table is associated with the endpoint use it; all others still take the public path."
  - "`aws:SourceIp` does not work through an endpoint; match `aws:SourceVpce`, `aws:SourceVpc` or `aws:VpcSourceIp`."
  - "Gateway endpoints are Regional and cannot be reached from on premises, over peering or through a transit gateway."
  - "Creating one switches routes and breaks open TCP connections to the service, so pick a quiet moment."
---

## S3 without the NAT bill

Your app subnets in the shop have no route to an internet gateway. To reach S3 for product images they would send the traffic through a NAT gateway, which charges per GB processed, and out through the internet gateway to S3's public address. A **gateway endpoint** gives them a shorter, private, free path instead. It exists for two services only: **Amazon S3** and **Amazon DynamoDB**.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 200" role="img" aria-label="A task in a private subnet has two possible paths to Amazon S3. The top path goes through a gateway endpoint and stays on the AWS network at no charge. The bottom path goes through a NAT gateway and then the internet gateway, and the NAT gateway charges per gigabyte processed.">
    <defs><marker id="a0703-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="82" width="110" height="56" rx="8" /><text x="55" y="110">task</text></g>
    <path class="edge" d="M110 110H145V38H180" marker-end="url(#a0703-head)" />
    <g class="node node--ok"><rect x="180" y="10" width="200" height="56" rx="8" /><text x="280" y="28">gateway endpoint</text><text x="280" y="50">vpce-0a1b...</text></g>
    <path class="edge" d="M380 38H665V82" marker-end="url(#a0703-head)" />
    <text class="edge-label" x="520" y="28">private, no charge</text>
    <path class="edge" d="M110 110H145V158H180" marker-end="url(#a0703-head)" />
    <g class="node node--call"><rect x="180" y="130" width="150" height="56" rx="8" /><text x="255" y="158">NAT gateway</text></g>
    <path class="edge" d="M330 158H375" marker-end="url(#a0703-head)" />
    <g class="node node--muted"><rect x="375" y="130" width="170" height="56" rx="8" /><text x="460" y="158">internet gateway</text></g>
    <path class="edge" d="M545 158H665V138" marker-end="url(#a0703-head)" />
    <text class="edge-label" x="645" y="180">per GB processed</text>
    <g class="node node--muted"><rect x="590" y="82" width="150" height="56" rx="8" /><text x="665" y="110">Amazon S3</text></g>
  </svg>
  <figcaption>With the endpoint in the route table, S3 traffic never touches the NAT gateway</figcaption>
</figure>

A gateway endpoint is **not** AWS PrivateLink and has no network interface. It is a target in your route tables.

## How the route works

When you create the endpoint you choose the route tables. AWS adds one route to each: the **destination is a prefix list** that AWS owns and keeps up to date for the service (`pl-...`, one per service and Region) and the target is the endpoint.

| Destination | Target |
|---|---|
| `10.20.0.0/16` | local |
| `pl-0a1b2c3d4e5f60001` (S3 in eu-central-1) | `vpce-0a1b2c3d4e5f60001` |
| `0.0.0.0/0` | `nat-0a1b2c3d4e5f60001` |

Rules that explain the behaviour:

- Every instance in a subnet that uses an associated route table uses the endpoint with **no change in the app**. Subnets on other route tables keep using the public path.
- Routing picks the most specific route, so for S3 in the same Region the endpoint wins over a `0.0.0.0/0` route to a NAT or internet gateway. S3 in **another** Region still goes to the internet gateway, because prefix lists are Regional.
- The endpoint route is managed by AWS: you cannot edit or delete it, only associate or disassociate route tables.
- Your code still calls the normal S3 address. DNS is unchanged, so you must keep DNS resolution and DNS hostnames on in the VPC if you use the Amazon DNS server.
- The **security group** of the task must allow the outbound traffic: use the service prefix list as the destination of a 443 rule. A **network ACL** cannot reference a prefix list, so allow the service's CIDR ranges (read them from the prefix list) or leave the ACL open.
- S3 sees your tasks' **private** addresses as the source after the switch, not the NAT's public address. Anything that allow-listed the NAT address must change.

```
aws ec2 create-vpc-endpoint --vpc-endpoint-type Gateway --vpc-id vpc-0abc123def456789a --service-name com.amazonaws.eu-central-1.s3 --route-table-ids rtb-0a1b2c3d4e5f60001 rtb-0a1b2c3d4e5f60002
aws ec2 describe-prefix-lists --filters Name=prefix-list-name,Values=com.amazonaws.eu-central-1.s3 --query "PrefixLists[].[PrefixListId,PrefixListName,Cidrs]"
aws ec2 describe-vpc-endpoints --filters Name=vpc-endpoint-type,Values=Gateway --query "VpcEndpoints[].[VpcEndpointId,ServiceName,State,RouteTableIds]"
aws ec2 modify-vpc-endpoint --vpc-endpoint-id vpce-0a1b2c3d4e5f60001 --add-route-table-ids rtb-0a1b2c3d4e5f60003
```

DynamoDB works the same way with `com.amazonaws.eu-central-1.dynamodb`. There is one endpoint per service and route table, and the defaults are 20 gateway endpoints per Region and at most 255 per VPC.

> **Note:** switching routes changes the source address S3 sees and drops open TCP connections to the service. Do not create or change an endpoint while a long upload or a critical job is running, and make sure your clients reconnect on their own.

## Who may use it: three policies

Three different documents decide whether a request through the endpoint works, and all three must allow it (IAM evaluation is covered in the IAM section).

| Policy | Attached to | Question it answers |
|---|---|---|
| Identity policy | the role or user | may this principal call this action? |
| **Endpoint policy** | the endpoint | may anyone use **this endpoint** for this action and resource? |
| Bucket policy | the bucket | may this request, coming from this place, touch the bucket? |

The default endpoint policy allows everything for everyone. Narrow it so that the VPC can only reach the shop's own bucket. That also blocks a compromised task from copying data to a bucket in someone else's account.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ShopImagesOnly",
      "Effect": "Allow",
      "Principal": "*",
      "Action": ["s3:ListBucket", "s3:GetObject", "s3:PutObject"],
      "Resource": [
        "arn:aws:s3:::shop-images-prod",
        "arn:aws:s3:::shop-images-prod/*"
      ]
    }
  ]
}
```

```
aws ec2 modify-vpc-endpoint --vpc-endpoint-id vpce-0a1b2c3d4e5f60001 --policy-document file://endpoint-policy.json
```

For a gateway endpoint the `Principal` must be `*`. To limit the callers, add a condition on `aws:PrincipalArn` (a role) or `aws:PrincipalAccount`. Writing `"AWS": "123456789012"` as the principal means the account's root user only, which is almost never what you want. The policy has no more than 20,480 characters and changes take a few minutes. Anything that needs S3 for itself, such as package repositories or agents that fetch files from AWS-owned buckets, must still pass the policy, so check before you cut `s3:GetObject` down.

The other direction is a **bucket policy** that accepts the bucket only from your endpoint:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OnlyFromShopEndpoint",
      "Effect": "Deny",
      "Principal": "*",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::shop-images-prod/*",
      "Condition": {
        "StringNotEquals": {
          "aws:SourceVpce": "vpce-0a1b2c3d4e5f60001"
        }
      }
    }
  ]
}
```

| Condition key | Matches | Note |
|---|---|---|
| `aws:SourceVpce` | one endpoint ID | exact, but you edit the policy for each new endpoint |
| `aws:SourceVpc` | a VPC ID | covers several endpoints in the same VPC |
| `aws:VpcSourceIp` | the private source address, as seen through the endpoint | use it instead of `aws:SourceIp`, which cannot be used for requests that go through an endpoint |

> **Note:** this deny also blocks you. A person using the console or a laptop does not come from the endpoint, so the policy locks them out of those actions too. Test it on a bucket you can afford to lose access to, and keep a break-glass role that is excluded by a second condition.

## Limits and when to choose something else

A gateway endpoint exists only in the Region where you create it, and it cannot be extended past the VPC boundary. Resources across a VPN, a Direct Connect link, a peering connection or a transit gateway cannot use your VPC's gateway endpoint to reach S3.

| Need | Use |
|---|---|
| Tasks in the VPC read and write S3 or DynamoDB | gateway endpoint, free |
| On-premises servers must reach S3 over VPN or Direct Connect | interface endpoint for S3 (next module), paid |
| A peered or transit gateway VPC needs private S3 | give that VPC its own gateway endpoint |
| Both of the above | both endpoint types; private DNS on the interface endpoint can send only on-premises requests to it, so the VPC keeps the free path |

> **Key idea:** a gateway endpoint is a free route to S3 or DynamoDB inside one VPC; add it to every route table that needs it, narrow it with an endpoint policy, and remember that it does not reach beyond the VPC.
