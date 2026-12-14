# Basin network: one template for every play

Run as Sloane (brilliant-os `teammates/sloane-visual-designer.md`, read only), 2026-12-14, with Sam's layout review at the end.
Replaces the logo-led Strata comp in `internal/bakken/redesign-2026/` (kept for reference, not edited).

## Brief from Chris

- Lose the logo, keep the color scheme, use a text logo.
- The same design runs other drilling areas (Eagle Ford now, others later).
- Live data that updates on its own.
- Same kinds of articles as today. Nothing moves over from the old site. The launch set is about six stories
  gathered from the web, each summarized and linked back to its original source. Filler for now.
- Modern and trustworthy, not AI-looking. It should read as the authority on the play without saying so.

## Research

Not rerun. The October peer and inspiration passes in `internal/bakken/redesign-2026/direction.md` still hold:
navy or black sector sites, one hot accent, stock rig photos, price tickers, and nobody acting as the regional paper of
record. The opening is the same one: a calm reading register built on real, dated public data.

## What changed from Strata

Strata's signature moves were the logo's three wavy bands (masthead mark, section dividers, footer band). With the logo
gone, all of those go. What stays is everything that came from the play itself rather than from the mark.

## Signature moves (from the play's own material, all driven by `play.json`)

1. **A nameplate with ears.** The text logo sits between two newspaper ears: spot prices on the left, today's rig count
   on the right, each with its date and source. The wordmark is two words, the second in the play's accent
   (BAKKEN **SHALE**, EAGLE FORD **SHALE**). It fits itself to the space, so a longer name like Haynesville Shale still
   sets on one line on desktop and stacks on phones.
2. **The production figure at display scale,** with 24 months of monthly production beside it as a plain bar chart
   that has a labeled scale. This takes the place of the stock rig photo.
3. **The county index with live rig counts.** Every county on the play, by state, with its seat and, where the rig
   source gives counties, the rigs working there today.
4. **The cross-section.** The formation's own layers, from config, as full-width tinted bands.

## How authority shows without saying it

- Every figure carries its date and its source. A source that stops answering keeps its last value, marked as such,
  so the page never shows an old number as today's.
- Every story names who published it and links to the original. The summary is ours, written in plain sentences.
- A short "How we cover the basin" note sits under the newsletter, and the footer lists the data sources.
- No claims about being the best, the leading or the trusted source anywhere in the copy.

## Palette and type

Unchanged from Strata. Ink `#1E1F1C`, Upper Shale gray `#818286` for rules only, Flare `#B4471A` for falling figures
and stale notes. Each play sets five tokens in `play.json`: accent, accent on dark, accent tint, paper, paper 2.

| Play | Accent | Accent on dark | Paper |
|---|---|---|---|
| Bakken | Dolomite `#387C2C` (4.6:1 on paper) | `#7DBA6A` | `#F4F2EC` |
| Eagle Ford | Burnt Orange `#A8480C` (5.1:1 on paper) | `#E4701E` | `#F4EFE6` |

Archivo (wordmark, labels, figures), Source Serif 4 (headlines and reading), IBM Plex Mono (dates, sources, data).

## Section rhythm and grounds

96px between sections on desktop, 72px under 1000px, 60px under 700px. Paper (front page), paper 2 (production),
paper (counties), the cross-section bands, ink (jobs), paper 2 footer with a 6px accent rule. No two dark sections
touch: the last geology layer is always sand or gray.

## Template-tells and AI-tells check (against the rendered page)

| Tell | Hit? |
|---|---|
| Icon-card grid | No |
| Identical rounded image boxes | No. No photos at all |
| Uniform alternating split rows | Deliberate, 1. The geology layers share one structure because they are one formation |
| Decorative chips or pills | No. Story categories are plain small caps |
| Scrim, headline and two buttons hero | No. The top of the page is a nameplate and a front page |
| Nothing breaking the container | No. Production and geology run full width |
| No real display scale | No. Production runs at about 10x body |
| Eyebrow on every section | No. Category labels sit on stories only; section heads are plain headings |
| Ticker | No. The old scrolling data strip is gone; prices sit in a static ear |
| Inter, purple gradients, emoji, competing calls to action | No |

1 of 7 template tells, deliberate.

## Sam review

- 1440, 768 and 375 walked for both plays after the last fixes. No sideways page scroll at any width (checked `scrollWidth`).
- Phone: the wordmark stacks one word per line and fits the column; ears sit side by side under it; the nav scrolls inside itself.
- Touch targets: nav, county rows and buttons are 48px or taller.
- Ads: a 728x90 after the six stories and a sticky 300x250 in the rail, both after the first story.

## Facts to verify before anything ships

- All-time peak 218 rigs: DMR slides print the date as both 2012 and 2018 (carried from October).
- Bakken geology figures (400B in place, +2B Three Forks, 1951, 2006): from the old site copy, not rechecked.
- Eagle Ford: Petrohawk's 2008 La Salle County well, the 1920s Austin Chalk date, and the operator list (updated for 2024 mergers: Marathon into ConocoPhillips, SilverBow into Crescent, Chesapeake now Expand Energy).
- Henry Hub moved from $2.54 to $3.09 between the last two EIA daily points; confirm against EIA before showing the comp to anyone.

## Promises the copy makes that nobody owns yet

- "Daily coverage" (footer), "each morning" (How we cover the basin) and "Monday mornings" (newsletter). Keep, soften or cut depending on who writes the stories and the newsletter.

## Open items

- The data Worker is live in Kenny's Cloudflare account. It still needs the EIA key and the admin token set as secrets (see README).
- Eagle Ford's rig count is typed in weekly from Baker Hughes, which blocks scripted downloads. The ear shows the week it covers.
- Story sourcing and cadence: who picks and summarizes the six stories each week.
- Production in the big figure is statewide for Bakken (EIA has no Bakken-only monthly series) and EIA's STEO region estimate for Eagle Ford.

## Bakken launch content (2026-12-14)

The six Bakken stories are real, checked against each original page, summarized in our words, and linked to the source. Headlines are ours, not the outlet's. Dates are the original publication dates.

The companies directory replaces the 2013-2015 list on the current site. Production shares come from Department of Mineral Resources figures for February 2026, as reported by the Minot Daily News. "Old names, where they went" lists only ownership chains that are confirmed.

Left out because they could not be confirmed:
- Apache, Arsenal, Earthstone, Emerald, Forestar, Linn, Prima and Triangle: the current holders of their Bakken assets.
- Occidental's assets (Lime Rock Resources) and Halcon's operated assets (Bruin E&P): what happened after those sales.
- Basin Transload, New Frontier Midstream and Sterling Energy.

Re-check after year end:
- Hess Midstream's new name and closing.
- XTO's listed HQ, which currently reads "ExxonMobil".

Open items:
- No reputable Bakken jobs story ran between October and December 2026; the newest is KFYR's from March 13. The jobs column shows no story until a new one appears.
- The current site's courthouse, tax office and chamber directories cover only 8 of 27 counties. Stark County's courthouse phone is listed with a Texas area code (979). Fix both before moving them over.
