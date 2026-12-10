import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy · Offlane",
  description:
    "Offlane works on your Mac and never uploads your files. Anonymous usage data is off until you say yes.",
};

const CATALOGUE =
  "https://github.com/vkhq/offlane-core/blob/main/shared/usage/catalogue.ts";

const ACCOUNT = "https://www.offlane.app/account";

const link ="font-medium text-ink underline underline-offset-2 hover:text-brand";

export default function Privacy() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-24">
      <header className="flex flex-col gap-3">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-ink">
          Privacy
        </h1>
        <p className="text-lg leading-8 text-ink-soft">
          Offlane works on your Mac: your files are never uploaded.
        </p>
      </header>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">
          Usage data is off until you say yes
        </h2>
        <p>
          The first time you open Offlane it asks whether you&rsquo;d like to
          share anonymous usage data. If you agree, it counts what you do in
          the app (which tools you open and run, whether they finish, roughly
          how long they take, and that the launcher opened) and sends that to
          Google Analytics, along with the app and macOS versions, the chip
          type, and the language and region set on your Mac.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">What it never sends</h2>
        <p>
          Your files or their names, paths, links, what you type or search
          for, what you copy, or error messages. The full list of what can be
          sent is public:{" "}
          <a className={link} href={CATALOGUE}>
            catalogue.ts
          </a>
          .
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">Turning it off</h2>
        <p>
          Settings › Privacy › Share Anonymous Usage Data. Offlane deletes its
          random install id and anything not yet sent, and keeps only your
          answer.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">An account is optional</h2>
        <p>
          Offlane works fully without an account, online or offline. While
          you&rsquo;re signed out, the app sends nothing about accounts.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">Signing in</h2>
        <p>
          You sign in in your browser, on www.offlane.app, with Google, Apple,
          GitHub or X. Offlane&rsquo;s page has no password and nothing to
          type.
        </p>
        <p>
          The service you pick tells us your name and email address. Apple can
          give a private relay address in place of yours. X gives the address
          it has confirmed; if another Offlane account already has that
          address, the X account keeps none.
        </p>
        <p>
          Offlane never receives your password for those services, and keeps
          no photo and none of their sign-in tokens.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">What your account holds</h2>
        <p>
          Your name and email address, when the account was made, and your
          plan. For each Mac you sign in on: a random id made by Offlane (not
          the install id used for usage data), the macOS version, the chip type, the Offlane
          versions, and when that Mac was first and last seen.
        </p>
        <p>Accounts are kept with Google&rsquo;s Firebase, in Europe.</p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">While you&rsquo;re signed in</h2>
        <p>
          The app keeps your sign-in on your Mac, encrypted with your
          Mac&rsquo;s Keychain. It checks your account with Firebase when it
          starts, when the Mac wakes, every 6 hours, and when you open
          Settings › Account. Signing out removes the sign-in from your Mac.
        </p>
      </section>

      <section className="flex flex-col gap-3 leading-7 text-ink">
        <h2 className="text-xl font-semibold">Deleting your account</h2>
        <p>
          On{" "}
          <a className={link} href={ACCOUNT}>
            www.offlane.app/account
          </a>
          ; Settings › Account › Manage Account opens it. You sign in once
          more to confirm, and then your account, its Mac records and your
          plan are deleted. If you signed in with Apple, that sign-in is also
          revoked at Apple.
        </p>
      </section>

      <p className="leading-7 text-ink-soft">
        Using Offlane is also covered by our{" "}
        <a className={link} href="/terms">
          terms
        </a>
        .
      </p>

      <p className="leading-7 text-ink-soft">
        Questions:{" "}
        <a className={link} href="mailto:offlaneapp@gmail.com">
          offlaneapp@gmail.com
        </a>
      </p>
    </main>
  );
}
