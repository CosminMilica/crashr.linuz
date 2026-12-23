---
title: "Sharing objects"
order: 7
level: s3
summary: "Giving people outside your account access to objects: presigned URLs for downloads and browser uploads, CORS, CloudFront in front of a private bucket, and why the website endpoint is rarely right."
topics: ["presigned URL", "CORS", "static website", "CloudFront"]
takeaways:
  - "A presigned URL is a bearer token with the permissions of the signer; keep it short-lived and sign it with a role."
  - "Presigned lifetime is capped by the credentials: a role session, not the requested time, can end it sooner."
  - "Browser uploads use a presigned PUT or POST straight to S3, and the bucket needs a CORS rule for your site's origin."
  - "The S3 website endpoint speaks only HTTP and needs a public bucket; CloudFront with origin access control is the safe way."
  - "`generate_presigned_post` can limit size and content type with a policy that a presigned PUT URL cannot express."
---

## Choosing a way to share

The shop has three needs: customers see product images, merchants upload new images, and the finance team gets an export once a month. A private bucket serves all three, each in its own way.

| You want to... | Use | Why |
|---|---|---|
| let one person download or upload one object, for a few minutes | **presigned URL** | no AWS identity needed for the receiver |
| serve public content, such as images, to browsers | **CloudFront with origin access control** | the bucket stays private; caching and HTTPS come with it ([CloudFront]({{ site.baseurl }}{% link _aws/08-09-cloudfront.md %})) |
| give another AWS account access to a prefix | a bucket policy plus a role in that account | auditable, revocable, no secrets ([Cross-account access]({{ site.baseurl }}{% link _aws/04-03-cross-account.md %})) |
| let your own servers read | an IAM role and, in a VPC, a gateway endpoint | no URLs, no keys |
| serve a public site straight from S3 | the website endpoint | only for a quick test, see the end of the module |

Never make a bucket public to share something. Block Public Access exists to stop that.

## Presigned URLs

A **presigned URL** is an ordinary S3 request, with the signature in the query string. Someone with credentials signs it locally (nothing is sent to AWS while signing), and whoever holds the URL can send exactly that request until the time runs out.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>https://BUCKET.s3.eu-central-1.amazonaws.com</code><small>bucket and Region</small></span>
    <span class="part part--2"><code>/uploads/p-1003.jpg</code><small>object key</small></span>
    <span class="part part--3"><code>?X-Amz-Credential=...&amp;X-Amz-Date=...</code><small>who signed, and when</small></span>
    <span class="part part--4"><code>&amp;X-Amz-Expires=900&amp;X-Amz-Signature=...</code><small>seconds valid, signature</small></span>
  </div>
  <figcaption>The signature covers the method, the path and the query, so changing any part of the URL makes it fail</figcaption>
</figure>

The rules that matter:

- **It can do what its signer can do.** Permissions are checked at request time against the signer's identity. A URL signed by a role that has lost `s3:GetObject` stops working. Create the URL with the narrowest role you have, not an administrator.
- **Lifetime.** With an IAM user's access key (Signature Version 4) a URL can live up to 7 days, with the CLI and SDKs; the console allows 1 minute to 12 hours. With **temporary credentials** (a role, instance profile or task role) the URL stops working when those credentials expire, even if you asked for longer. A long-lived URL therefore needs a long-lived key, which is a reason to make URLs short instead. S3 checks the time when the request starts, so a download that began in time finishes, but a resume after expiry fails.
- **It is a bearer token.** Anyone who sees it can use it as often as they like until it expires: in logs, in a chat, in browser history. Keep lifetimes at minutes, never log full URLs, and prefer one URL per object per use.
- **It works with encryption.** For SSE-S3 and SSE-KMS the signer's identity also needs the KMS permissions. The receiver needs nothing.
- **A PUT URL overwrites.** Uploading to a URL for an existing key replaces the object (or adds a version). Generate fresh unique keys, such as `uploads/UUID.jpg`, for each upload.

```
aws s3 presign s3://shop-exports-123456789012-eu-central-1-an/exports/orders-2026-12.csv \
  --expires-in 900
```

You can narrow what is accepted with a bucket policy. `s3:signatureAge` (milliseconds) denies requests whose signature is older than a limit even when the URL is still valid, and `aws:SourceIp`, `aws:SourceVpc` or `aws:SourceVpce` restrict where the URL may be used from. The origin of a request is recorded in CloudTrail and the server access log with the identity of the **signer**, so an audit can still find who created it.

### In a script, and for browser uploads

For a merchant uploading a new product photo, the API signs a form, the browser sends the file straight to S3, and the API never handles the bytes. A presigned **POST** is better than a presigned PUT for this, because its policy can limit the size and the content type, which a PUT URL cannot.

```python
#!/usr/bin/env python3
"""Create short-lived presigned URLs for the shop's image bucket."""
import argparse

import boto3
from botocore.config import Config


def make_client(profile, region):
    session = boto3.Session(profile_name=profile, region_name=region)
    return session.client("s3", config=Config(signature_version="s3v4"))


def download_url(s3, bucket, key, seconds):
    return s3.generate_presigned_url(
        "get_object",
        Params={"Bucket": bucket, "Key": key},
        ExpiresIn=seconds,
    )


def upload_form(s3, bucket, key, content_type, max_bytes, seconds):
    return s3.generate_presigned_post(
        Bucket=bucket,
        Key=key,
        Fields={"Content-Type": content_type},
        Conditions=[
            {"Content-Type": content_type},
            ["content-length-range", 1, max_bytes],
        ],
        ExpiresIn=seconds,
    )


def main():
    parser = argparse.ArgumentParser(description="Presigned download URL and upload form")
    parser.add_argument("bucket")
    parser.add_argument("key")
    parser.add_argument("--profile")
    parser.add_argument("--region", default="eu-central-1")
    parser.add_argument("--seconds", type=int, default=900)
    parser.add_argument("--upload", action="store_true", help="make an upload form instead")
    args = parser.parse_args()

    s3 = make_client(args.profile, args.region)
    if args.upload:
        form = upload_form(s3, args.bucket, args.key, "image/jpeg", 5 * 1024 * 1024, args.seconds)
        print(form["url"])
        for name, value in form["fields"].items():
            print(f"{name}={value}")
    else:
        print(download_url(s3, args.bucket, args.key, args.seconds))


if __name__ == "__main__":
    main()
```

The client is built for Signature Version 4 and for the bucket's Region, so the URL points at the right endpoint. The browser posts the returned fields plus the file in a multipart form to the returned URL, and S3 replies `204` on success. Once the object lands, an event notification (the Events module) can start the resize job.

## CORS for browser code

When JavaScript on `https://admin.shop.example.com` calls S3 directly, the browser first asks S3 whether that origin may. Without an answer it blocks the call, and the error shows only in the browser console. A **CORS configuration** on the bucket is that answer:

```
aws s3api put-bucket-cors \
  --bucket shop-images-123456789012-eu-central-1-an --cors-configuration file://cors.json
```

```json
{
  "CORSRules": [
    {
      "AllowedOrigins": ["https://admin.shop.example.com"],
      "AllowedMethods": ["GET", "PUT", "POST"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3000
    }
  ]
}
```

S3 uses the **first** rule that matches the request's origin, method and headers, so put specific rules before general ones. CORS is not authorization: it only tells browsers what to allow, and a `curl` ignores it. If images come through CloudFront, the CORS headers must also reach the viewer, so the distribution needs a policy that forwards the `Origin` header and passes the response headers back.

## The website endpoint, and why to skip it

Turn on **static website hosting** and the bucket gets a second address, `http://BUCKET.s3-website.REGION.amazonaws.com`, that serves an index document, a custom error page and redirects. It looks like the simple way to host a site, but:

| Website endpoint | REST endpoint behind CloudFront with OAC |
|---|---|
| HTTP only, no TLS | HTTPS, with your certificate and domain |
| objects must be public, so Block Public Access must be off | bucket stays private |
| no SSE-KMS objects (anonymous callers cannot use a key) | works with SSE-KMS |
| no caching or WAF | caching, WAF, geo limits |
| index and error documents built in | a default root object and custom error responses |

Hosting a site in S3 is therefore two things in practice: a private bucket, and a CloudFront distribution with a default root object, which is the setup of the CloudFront module. Amplify Hosting offers the same with less to configure. The website endpoint is only for something short-lived behind a test domain.

> **Key idea:** Share by exception and by time: presigned URLs for one object for a few minutes, CloudFront for public content, roles for other accounts, and never a public bucket.
