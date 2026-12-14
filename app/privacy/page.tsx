import type { Metadata } from "next";
import Brand from "../components/Brand";

export const metadata: Metadata = {
  title: "Privacy — Pixraft",
  description: "Learn how Pixraft handles images and browser data.",
};

export default function PrivacyPage() {
  const adsenseEnabled =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.startsWith("ca-pub-") &&
    !!process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME;
  return (
    <main className="content-page">
      <Brand />
      <div className="content-kicker">THE PRIVACY PAGE</div>
      <h1>
        Your photos are
        <br />
        <span>yours to keep.</span>
      </h1>
      <p className="content-lede">
        Pixraft is designed to process the image you choose in your browser,
        without uploading it to an image-processing service.
      </p>
      <section>
        <h2>Images and processing</h2>
        <p>
          When you select an image, your browser reads it locally and uses
          built-in image APIs to create the resized or converted result. Pixraft
          does not send the selected image to a Pixraft server. The page holds
          temporary browser object URLs while your image is open. They are
          cleared when you replace or remove the image or leave the page.
        </p>
      </section>
      <section>
        <h2>Cookies, analytics, and advertising</h2>
        <p>
          {adsenseEnabled
            ? "Google AdSense is enabled on this site and may use cookies or similar technologies to serve, measure, and personalize advertising under Google’s policies. Review Google’s privacy information and your browser’s cookie controls. The site owner should configure any required consent message for the regions they serve."
            : "The current release does not include Pixraft analytics or advertising integrations. If advertising or analytics are added later, this notice should be updated to describe the provider, data use, cookies, and applicable consent choices before those services are enabled."}
        </p>
      </section>
      <section>
        <h2>Hosting and browser requests</h2>
        <p>
          When you visit the site, your browser requests the page and its files
          from the hosting provider. Hosting providers may process technical
          request information to deliver and protect the site under their own
          terms and privacy notices.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>
          This notice describes the current version of Pixraft. It should be
          reviewed and updated whenever the site adds third-party services or
          changes how information is handled.
        </p>
      </section>
      <a className="content-back" href="/">
        ← Back to the image workshop
      </a>
    </main>
  );
}
