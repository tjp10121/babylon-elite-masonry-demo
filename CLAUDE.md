# Babylon Elite Masonry Demo

## Project purpose
This repository is a portfolio/demo website for a fictional Long Island masonry contractor. It is not a real contractor business. Keep demo/stock-project labeling honest until the project is adapted for a real client.

## Stack
- Plain HTML: `index.html`
- Plain CSS: `styles.css`
- Plain JavaScript: `script.js`
- Static site hosted on Netlify
- GitHub repository is the source of truth
- Netlify deploys from the `main` branch
- Supabase stores quote-form leads

Do not add React, Next.js, a build framework, or a package-heavy stack unless explicitly requested. Keep the site fast and simple.

## Supabase
Project name: Demo Website
Project ref: `yaordblxfncthpypcofz`
Region: `us-east-1`

Current lead table: `public.leads`

The public website is intentionally allowed to INSERT leads only. Public users must not be granted SELECT, UPDATE, or DELETE access to lead records. RLS is enabled.

Never expose a Supabase secret key or service-role key in browser code, Git, logs, or documentation. A publishable key is intended for frontend use only when RLS is correctly configured.

Before making database/security changes:
1. Inspect existing schema/policies.
2. Use least privilege.
3. Preserve RLS.
4. Run Supabase security advisors after changes.

## Git / collaboration
ChatGPT and Claude Code may both make changes to this repository.

Before editing:
1. Run/fetch the latest `main`.
2. Check `git status`.
3. Do not overwrite uncommitted work.

After editing:
1. Review the diff.
2. Test locally.
3. Commit with a descriptive message.
4. Push to `main` only when the change is intended to deploy.

Netlify auto-deploys changes pushed to `main`, so treat a push to `main` as a production deployment.

## Design direction
- Premium local home-services contractor look
- Blue accent color
- Dark charcoal/white neutral palette
- Strong masonry photography
- Mobile-first conversion focus
- Clear Free Estimate / Call CTAs
- Avoid fake reviews, fake project claims, or deceptive business credentials

## Current form behavior
The quote form in `index.html` is handled by `script.js` and inserts leads into Supabase.

When changing the form, preserve validation and verify an end-to-end test submission reaches `public.leads` without making lead records publicly readable.

## Working style
Prefer small, reviewable changes over large rewrites. Explain any architecture change before making it. Preserve the existing visual language unless asked to redesign it.
