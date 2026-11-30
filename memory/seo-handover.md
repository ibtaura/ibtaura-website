# SEO handover: dashboard steps and off-site texts (2026-11-30)

Why the site doesn't rank yet: Google has indexed it, and its pages pass every on-page check, but almost no other site mentions or links to adarna.us. Rankings for "adarna inc", "clarus health" and topic searches now depend mostly on the steps below, done by whoever holds each account. The on-site part is done on branch `seo-ranking`. Targets and timelines are in [seo-ranking-plan.md](seo-ranking-plan.md).

## 1. Cloudflare: fix the www redirect (urgent)
**Bug, checked 2026-11-30:** every `https://www.adarna.us/<anything>` returns 301 to `https://adarna.us/s`, which is a 404. Any link, bookmark or crawler that uses www lands on a dead page. (`http://adarna.us` and `http://www.adarna.us` correctly go to `https://adarna.us/`.)

1. Cloudflare dashboard → adarna.us zone → **Rules → Redirect Rules** (or Rules → Overview). Open the rule that matches `www.adarna.us`.
2. Set it to:
   - **If incoming requests match:** custom filter expression `(http.host eq "www.adarna.us")`
   - **Then:** Type **Dynamic**, expression `concat("https://adarna.us", http.request.uri.path)`, status **301**, **Preserve query string** on.
   
   (If the rule was made from the "Redirect from WWW to root" template with a wildcard pattern, the target must be `https://adarna.us/${1}`. The `/s` result means the target currently holds a literal or wrong placeholder.)
3. Save. Check that `https://www.adarna.us/about` now goes to `https://adarna.us/about` and `https://www.adarna.us/articles/hrv?x=1` goes to `https://adarna.us/articles/hrv?x=1`.

## 2. Google Search Console (the person with access)
Property: `adarna.us` (verified with `googlee2edd652a19f60b8.html` at the site root, which must stay).
1. **Users and permissions → Add user:** add the owner as Full user, so access doesn't depend on one person.
2. **Sitemaps:** submit `https://adarna.us/sitemap.xml` again (after the `seo-ranking` branch goes live).
3. **Pages (Indexing → Pages):** send the team the URLs listed under "Crawled – currently not indexed" and "Discovered – currently not indexed".
4. **URL Inspection → Request indexing**, one at a time: `https://adarna.us/`, `/about`, `/clarus-health`, `/press`, `/attention-test`, `/burnout`, `/focus`.
5. **Performance → Search results:** last 3 months, Export → the Queries and Pages tabs. This shows which searches already show adarna.us and at what position. Repeat monthly.

## 3. Bing Webmaster Tools
bing.com/webmasters → Add site → **Import from Google Search Console** (one click, no extra verification). Bing results also feed DuckDuckGo, Yahoo and ChatGPT search. IndexNow is already set up (`scripts/indexnow.py`).

## 4. Profiles: the same facts everywhere
Use these exact words, so Google sees one consistent company. Each profile's website field is `https://adarna.us`.

- **Name:** Adarna Inc.
- **One line (under 120 characters):** Adarna Inc. makes Clarus Health, a health wearable that helps with productivity and burnout.
- **Short description (50 words):** copy the "Short boilerplate" from https://adarna.us/press#boilerplate.
- **Long description (100 words):** the "Long boilerplate" from the same page.
- **Location:** San Francisco, California, United States.
- **Founders:** Vishwanath Kannan (Founder and CEO), Adithisri Vishwanath (Co-Founder and COO).

Where:
- **LinkedIn company page:** website, description and tagline as above. Every founder and team member lists "Adarna Inc." as their employer, linked to the company page.
- **Crunchbase:** website, description, founders (link their people profiles).
- **GitHub organisation** (github.com/ibtaura): set the website to `https://adarna.us` and the description to the one line.
- **App Store listing** (Clarus Health for iPhone): Developer Website and Support URL on adarna.us. A link from apps.apple.com is one of the most trusted a small company can get.
- **X, Instagram, YouTube:** create them if missing, using the same name and link in the bio.
- **Founders' own LinkedIn profiles:** send the URLs to whoever edits the site. They go into the founders' `sameAs` in the schema on home and /about, and into `brand-entity.md`. Do the same for any new company profile URL.

## 5. Directories and launch sites
Each listing is a real link and a mention of the name. Use the texts above.
- Startup directories: Wellfound (AngelList), F6S, BetaList, Indie Hackers, Product Hunt (an "upcoming" page for Clarus Health)
- For the free Attention Test (https://adarna.us/attention-test): SaaSHub, AlternativeTo (as an alternative to Human Benchmark and similar tests), and "free tools" lists
- The Kickstarter page, once it exists, links to https://adarna.us/clarus-health

## 6. Launch the Attention Test publicly
It's free, takes 2 minutes and needs no sign-up, so it's the easiest thing to get links and mentions for.
- **Product Hunt:** "Clarus Attention Test: a free 2-minute test of reaction, memory and focus"
- **Hacker News:** "Show HN: A 2-minute attention test with a public leaderboard". Say how the scoring works (score 100 = average, the scores are re-calculated on the server). HN readers value that.
- **Reddit:** r/InternetIsBeautiful, r/productivity, r/ADHD, r/getdisciplined. Read each subreddit's self-promotion rules first, post as a person, and answer comments.
- **Newsletters:** productivity and health-tech newsletters that feature free tools.

## 7. Press, podcasts and roundups
- Pitch the founder story (burnout, a band worn on the upper arm, a San Francisco startup) to health-tech and startup writers, and productivity podcasts. Point them at https://adarna.us/press.
- Ask the authors of "best burnout trackers" / "best focus wearables" roundups to include Clarus Health once it ships.
- Goal: 15–30 sites linking to adarna.us by mid-2027.

## 8. Wikidata (later)
Once 2 or more independent articles about Adarna Inc. exist, create a Wikidata item (instance of: business; official website; founders; inception; headquarters). Add it to the Organization `sameAs`. It feeds Google's Knowledge Panel, which is how plain "adarna" is eventually won.

## Check progress (monthly)
From the Search Console export: position for "adarna inc", "clarus health adarna", "clarus health", "attention test" and "burnout wearable"; branded and non-branded clicks; pages indexed; number of linking sites. Add a line to [changelog.md](changelog.md).
