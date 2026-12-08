import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms · Offlane",
  description:
    "The terms for using Offlane, its website and an Offlane account.",
};

const LICENCE = "https://github.com/vkhq/offlane-app/blob/main/LICENSE";

const link = "font-medium text-ink underline underline-offset-2 hover:text-brand";

export default function Terms() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-24">
      <header className="flex flex-col gap-3">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-ink">
          Terms
        </h1>
        <p className="text-lg leading-8 text-ink-soft">
          These terms apply when you use the Offlane app for Mac, this website,
          or an Offlane account. By using any of them you agree to these terms.
        </p>
        <p className="text-sm text-ink-soft">In effect from 8 December 2026.</p>
      </header>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">Who we are</h2>
        <p>
          Offlane is made by Vikash Gupta, based in Delhi NCR, India. You can
          reach us at the address at the bottom of this page.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">The app and its code</h2>
        <p>
          Offlane&rsquo;s source code is published under the{" "}
          <a className={link} href={LICENCE}>
            GNU General Public License, version 3 or later
          </a>
          . Nothing in these terms limits what that licence lets you do with
          the code. These terms cover the things the licence doesn&rsquo;t: your
          account, paid plans, and this website.
        </p>
        <p>
          Offlane works on your Mac, and your files stay there. You are
          responsible for the files you open with it and for having the right
          to use them.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">Your account</h2>
        <p>
          To make an account you must be at least 13 years old, or at least 16
          in the European Union.
        </p>
        <p>
          You don&rsquo;t need an account to use Offlane. If you make one, you
          sign in with Google, Apple, GitHub or X; Offlane has no password of
          its own. Keep the account you sign in with safe: anyone who can sign
          in to it can sign in to your Offlane account.
        </p>
        <p>
          One account is for one person. You can delete it at any time from
          your account page, and everything kept about it goes with it, as
          our{" "}
          <a className={link} href="/privacy">
            privacy page
          </a>{" "}
          describes.
        </p>
        <p>
          We may suspend or close an account that is used to break the law,
          to attack Offlane or other people, or to get around the limits of
          the free plan. Where we reasonably can, we&rsquo;ll tell you first
          and why.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">Free and paid plans</h2>
        <p>
          Some features may have daily limits on the free plan, and a paid
          plan may lift them. Payments are handled by Stripe; we never see or
          keep your card details. The price, what it includes, how it renews
          and how to cancel are shown before you pay, and form part of these
          terms.
        </p>
        <p>
          If you change your mind, ask for a refund within 14 days of a
          payment and you&rsquo;ll get it back in full. Your rights under
          consumer law where you live are not affected.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">Things you agree not to do</h2>
        <p>
          Use Offlane&rsquo;s servers to break the law; try to get into
          another person&rsquo;s account; overload, probe or attack our
          servers; or use the account service in a way meant to avoid paying
          for a paid plan.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">No guarantees</h2>
        <p>
          Offlane is provided as it is. We work to keep it reliable, but we
          can&rsquo;t promise it will always be available, free of errors, or
          suited to a particular purpose. Keep copies of files that matter to
          you.
        </p>
        <p>
          As far as the law allows, we aren&rsquo;t liable for indirect or
          consequential loss, or for lost data, profits or business, and our
          total liability to you is limited to the greater of the amount you
          paid us in the twelve months before the claim and US$50. Nothing here limits liability that
          the law doesn&rsquo;t allow to be limited.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">Changes</h2>
        <p>
          We may change these terms. The date above says when they last
          changed, and for a change that matters we&rsquo;ll tell you in the
          app or by email before it applies. If you don&rsquo;t agree, you can
          stop using Offlane and delete your account.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">Law</h2>
        <p>
          These terms are governed by the law of India, and the courts of Delhi
          NCR, India deal with disputes, without taking away any protection the
          law where you live gives you.
        </p>
      </section>

      <p className="leading-7 text-ink-soft">
        Questions:{" "}
        <a className={link} href="mailto:offlaneapp@gmail.com">
          offlaneapp@gmail.com
        </a>
      </p>
    </main>
  );
}
