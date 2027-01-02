# ScholarRadar

Find scholarships to study abroad. Turn the globe, pick a country, and see its funding for undergraduate, graduate and PhD study with the important dates.

- 137 scholarships in 68 countries, each written from a page by the provider, a government or a partner university
- Any country can be picked on the globe. Each one also shows how many scholarships abroad are open to its citizens
- Filters for nationality, study level, funding, field, deadline and language test
- The globe shades each country by how many scholarships match the filters
- **Browse scholarships** lists all of them, closing soonest first, for when the globe can't be used
- Light and dark themes, tablet and phone layouts, and `/` to search

Always check the official page before you apply. Dates change.

## Run it

Needs Node 24 or newer.

```sh
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Tests the filters, the scraper checks and the data |
| `npm run typecheck` | Checks types |
| `npm run build` | Builds the site into `dist/` |
| `npm run scrape -- --dry-run` | Fetches every source page. Makes no Groq calls and changes nothing |
| `npm run scrape -- --only chevening` | Updates chosen scholarships |
| `npm run build:map` | Rebuilds `src/map.json` |

## Where the data comes from

`data/scholarships.json` holds the scholarships and `data/sources.json` the official pages they came from.

A GitHub Action checks the pages:

1. It fetches each page about once a week. It obeys `robots.txt` and leaves alone sites that refuse bots.
2. Changed pages go to `gpt-oss-120b` on Groq, which lists the dates and the exact wording behind each one.
3. A date is dropped unless that wording is on the page and contains the date. It is also dropped when the weekday does not match. New dates printed without a year are listed in the report for you to check, not added.
4. Differences go into a pull request that shows the old value, new value and source. **Nothing changes on the site until someone merges it.**

The scraper updates dates only. Funding, eligibility and new scholarships are edited by hand.

### Add a scholarship

Add a record to `data/scholarships.json` and its pages to `data/sources.json`, then run `npm test`. The format is in `shared/schema.ts`. If a site refuses bots, set `"mode": "manual"` and check it yourself.

## Set up the automation

1. **Groq key:** add it under Settings → Secrets and variables → Actions as `GROQ_API_KEY`. For local runs, copy `.env.example` to `.env` and put it there.
2. **Pull requests:** in Settings → Actions → General, turn on "Allow GitHub Actions to create and approve pull requests".
3. **Hosting:** in Settings → Pages, choose "GitHub Actions" as the source.

Compare the limits in `scraper/config.ts` with [your Groq account](https://console.groq.com/settings/limits).

GitHub pauses scheduled jobs in public repositories after 60 days without activity. You can turn them back on in the Actions tab.
