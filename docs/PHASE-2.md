# Forecourt Phase 2 — Public website and website administration

## Public experience

The new Riverbend demonstration identity uses navy, orange and white, a cinematic photo-led hero, manually controlled slide transitions, sticky navigation, mobile menu, scroll reveals, a live directory search, accessible FAQ accordion, testimonial slider and interactive five-category feedback ratings. All 14 local AI-generated photographs are optimised WebP files in `public/marketing`. They are illustrative creative assets, not photographs of an actual dealership.

Routes:

| Route | Purpose |
| --- | --- |
| / | Hero, quick locator, story, services, promotions, featured stations, verified prices, reviews, franchise, safety, feedback and FAQ |
| /about | Brand story, mission, vision, journey and safety |
| /stations | Search, facility filtering, optional geolocation and radius, map/list |
| /stations/[slug] | Station profile, facilities, verified price advice, directions and applicable offers |
| /services | Published services |
| /services/[slug] | Service information and matching locations |
| /offers | Active promotions and category/location filter |
| /offers/[slug] | Active promotion, dates, terms and redemption |
| /contact | Customer enquiry and station contacts |
| /feedback | Ratings, complaint, optional receipt/photo and reference |
| /franchise | Partnership enquiry |
| /privacy and /terms | Editable public information |
| /admin/website | Owner-only website content, media and enquiry inbox |

## Owner content management

Sign into the existing owner workspace and choose **Public website**. Create/edit content using its type, slug, title, body, image, publication checkbox and sort order. Unpublish an item to hide it. The website remains connected to the existing outlet, grade and verified price records.

- Hero: publish one or more images and headline/body records. Set sort position to control slide order.
- About: mission, vision, real history, values and image.
- Station: use slug `main` to extend the operating outlet profile. Additional published station entries are public directory listings, not new financial outlets. Add the correct address, city, opening hours, PIN, phone, grades, facilities and verified coordinates. Mark featured to promote a station on the homepage.
- Service: add the availability keyword that corresponds to published station grades/facilities.
- Offer: supply an approved benefit, effective and expiry times in IST, participating station slugs, terms and instructions. Expired, future and unpublished offers are excluded from the listing and detail route. A draft example is supplied. No unapproved active campaign is seeded.
- Testimonial: supply an actual review, rating, date and permission to publish any customer photograph. Confirm authenticity before publishing. Fictional reviews are permitted only in demo mode and visibly marked.
- FAQ: use a question as the title and answer as the body. Category Franchise is used on the franchise page.
- Settings: email, footer, social links and homepage SEO. The operating outlet name, address, public phone and hours remain in the original outlet settings.
- Page: use slugs matching the route for SEO settings. Use privacy or terms for approved legal content and franchise for eligibility/process text. Use home-services, home-offers, home-featured, home-reviews, home-faq, home-why, home-franchise or home-feedback to change the corresponding homepage section title.
- Safety: publish evidence-approved public content about actual initiatives. No certifications or achievements are invented.

The **Media library** accepts JPEG/PNG/WebP images below 2 MB using binary-signature checks. Uploaded assets are used as public media. Enquiry evidence is stored separately and can be downloaded only by the owning outlet's authorised owner.

The **Enquiries & feedback** inbox contains contact, feedback and franchise records, generated unique references, statuses, ratings and supporting information. Owner replies are stored and queued for notification in live mode. The older quick-feedback form stays functional and its records appear separately.

## Database upgrade

Phase 2 adds a migration with WebsiteEntry, WebsiteEnquiry, WebsiteMedia and WebsiteMail. Existing journal/price/sales and outlet records remain compatible. From this repository:

```powershell
pnpm install --frozen-lockfile
pnpm migrate
pnpm seed
pnpm build
pnpm start
```

Use the original PostgreSQL connection and normal backup procedure. Seed only a demo database. The demo seed inserts default public entries idempotently, preserves owner edits and enables no outbound email. For live deployment, use APP_MODE=live and configure only verified public records. Existing migrations and local Docker configuration are unchanged. The backup format supports the new website tables and can restore older Phase 1 backups into the new schema.

## Deployment configuration

Set `PUBLIC_SITE_URL` to the final HTTPS website origin for canonical URLs, Open Graph metadata, XML sitemap and robots configuration. Demo mode blocks indexing. The site uses a no-key map/list fallback, optional geolocation, and OpenStreetMap embedded maps when verified coordinates exist; maps require public internet connectivity in the visitor's browser. Directions links use the verified coordinates or listed address. Synthetic demo locations have no fabricated coordinates.

Optional SMTP variables:

- WEBSITE_ADMIN_EMAIL
- SMTP_HOST
- SMTP_PORT (default 587)
- SMTP_SECURE (true on implicit TLS ports; otherwise STARTTLS is required)
- SMTP_USER, SMTP_PASSWORD
- SMTP_FROM

Run `pnpm worker` alongside the web process to process queued messages. Messages retry with bounded backoff. Demo mode suppresses notification emails entirely. SMTP acceptance and real delivery depend on the configured provider; a process failure after SMTP acceptance may lead to retry. Monitor mail status in the enquiry inbox.

## Go-live items

- Obtain the actual authorised branding/logo, dealership and franchise terms, accurate station details/coordinates, customer reviews and photos, official contact/social channels, approved promotion details and actual safety/environmental statements.
- Review the editable privacy and terms copy for the actual business, retention policy and contact details. The supplied public information describes the implemented enquiry process.
- Configure canonical domain, SMTP sender/domain, admin receiving address and deployment worker. Apply internet-facing rate limiting at the proxy. Existing accounting go-live requirements in GO-LIVE.md still apply.
- The Bengali public home/core navigation and quick feedback remain available. The extended marketing pages and detailed form labels are primarily English; a fully reviewed Bengali translation of those pages is outstanding.
- The route, image, mobile navigation, enquiry, CMS, role and existing business flows are covered by runnable tests. Lighthouse numeric scores and real external map/SMTP availability require measurement on the production host.
