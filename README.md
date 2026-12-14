# Pixraft

A private image resizing and conversion web app built with Next.js, TypeScript, and Tailwind CSS. Image processing happens in the visitor’s browser.

The editor supports one image at a time. The batch panel accepts up to 100 images, processes them in groups of ten, and downloads completed results in a ZIP file. Set maximum batch dimensions, output format, quality, and target size directly in the batch panel; aspect ratios are preserved and blank dimensions retain the source size. The target is a maximum file size per image. Batch processing uses the same browser canvas encoding and target-size strategy as the single-image editor. The file list does not load image previews; batches over 100 MB show a memory warning. After downloading a completed batch, clear it to start another group of up to 100 images.

## Run locally

```bash
npm install
npm run dev
```

## Deploy to Vercel

1. Upload or push this project to a GitHub repository. The `.gitignore` file excludes `node_modules` and `.next`; do not upload those generated folders.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Keep the detected Next.js framework, root directory `./`, and the default install and build settings. Vercel can use `npm install` and `npm run build`.
4. Deploy. Later pushes to the connected production branch create new deployments.

## Enable Google AdSense after site approval

Ads are disabled until valid account values are configured.

1. Deploy the finished site to a public URL and apply for an AdSense account/site review. Google reviews the site for policy compliance and looks for useful, original content, clear navigation, and a good visitor experience. Approval is not guaranteed.
2. After approval, create an ad unit in AdSense and copy the publisher ID (`ca-pub-…`) and that ad unit’s slot ID.
3. In Vercel, open **Project → Settings → Environment Variables** and add:
   - `NEXT_PUBLIC_ADSENSE_CLIENT` — your `ca-pub-…` publisher ID
   - `NEXT_PUBLIC_ADSENSE_SLOT_HOME` — your ad unit slot ID
4. Redeploy so the public values are included in the production build.
5. If AdSense asks for an `ads.txt` file, copy the exact line it provides into `public/ads.txt`, then deploy again.

The homepage contains one responsive ad placement after the image editor. The Privacy page changes its advertising notice when the AdSense values are configured. If you serve personalized ads to people in the EEA, the UK, or Switzerland, Google requires a certified consent management platform integrated with the IAB Transparency and Consent Framework.

Ad revenue depends on audience size, visitor location, ad demand, and other factors; adding ads does not guarantee earnings.
