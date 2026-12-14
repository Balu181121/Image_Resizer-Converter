import type { Metadata } from "next";
import Brand from "../components/Brand";

export const metadata: Metadata = {
  title: "About Pixraft — A private image workshop",
  description:
    "Why Pixraft processes image resizing and conversion on your device.",
};

export default function AboutPage() {
  return (
    <main className="content-page">
      <Brand />
      <div className="content-kicker">ABOUT THE WORKSHOP</div>
      <h1>
        Less fuss.
        <br />
        <span>Better fitting images.</span>
      </h1>
      <p className="content-lede">
        Pixraft is a small, browser-based image workshop for everyday resizing
        and format conversion.
      </p>
      <section>
        <h2>Made to be straightforward</h2>
        <p>
          Choose an image, set the dimensions or a maximum file size, select an
          output format, and download your result. The controls are designed to
          make common image tasks easy to understand, including the tradeoff
          between a smaller file and preserving detail.
        </p>
      </section>
      <section>
        <h2>Your image stays with you</h2>
        <p>
          Pixraft uses browser image features to open, resize, encode, and
          download your image on your device. The image file is not sent to a
          Pixraft image-processing server.
        </p>
      </section>
      <section>
        <h2>How file size and quality interact</h2>
        <p>
          A smaller output is not always visually identical to the original. The
          result depends on the file format, image content, dimensions, and
          compression settings. Pixraft reports the finished dimensions and file
          size so you can review the result before using it.
        </p>
      </section>
      <a className="content-back" href="/">
        ← Back to the image workshop
      </a>
    </main>
  );
}
