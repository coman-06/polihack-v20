import type { Metadata } from "next";
import Link from "next/link";
import { Info } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms and privacy",
  description: "What the workshop stores, who delivers WhatsApp updates, what the AI assistant sees, and how to stop.",
};

const link =
  "rounded-sm font-medium text-foreground underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

// A short notice in plain words, read on a phone as often as on a laptop.
export default function TermsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium text-muted-foreground">Terms and privacy notice</p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          What we keep, who sees it, and how to stop
        </h1>
        <p className="flex items-start gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm text-pretty">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          This is a hackathon demo, not legal advice. Every name, car and booking in it is made up.
        </p>
      </header>

      <div className="flex flex-col gap-8 text-pretty [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_li]:pl-1 [&_p]:max-w-[65ch] [&_section]:flex [&_section]:flex-col [&_section]:gap-2 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:pl-5">
        <section aria-labelledby="store">
          <h2 id="store">What we store</h2>
          <p className="text-muted-foreground">To book and repair your car, the workshop keeps:</p>
          <ul>
            <li>your name, phone number and email</li>
            <li>your car: make, model, year and number plate</li>
            <li>your bookings, and the messages the workshop sends you about them</li>
          </ul>
        </section>

        <section aria-labelledby="ai">
          <h2 id="ai">What the AI assistant sees</h2>
          <p className="text-muted-foreground">
            The front desk is an AI assistant (Anthropic&apos;s Claude model). It works with references like{" "}
            <span className="font-mono text-sm text-foreground">C-1042</span> and your car&apos;s make, model and year. It
            never gets your name, phone number, email or plate from our records. What you type into the chat reaches
            it as you typed it, so leave those out.
          </p>
          <p className="text-muted-foreground">
            If you turn on WhatsApp updates (at sign-up or in your account) and confirm them on WhatsApp, a separate
            notifier assistant on our server (it also runs on Anthropic&apos;s Claude model) receives your phone number once for each update it sends you, and nothing
            else personal. The chat assistants never do.
          </p>
        </section>

        <section aria-labelledby="whatsapp">
          <h2 id="whatsapp">WhatsApp updates</h2>
          <p className="text-muted-foreground">
            They&apos;re optional and free for you. We send them only after two confirmations: the box you tick when you
            sign up, then a tap on the link in the first WhatsApp message.
          </p>
          <p className="text-muted-foreground">
            Infobip and WhatsApp (Meta) deliver the messages, so they handle your phone number and the text of each
            update.
          </p>
        </section>

        <section aria-labelledby="stop">
          <h2 id="stop">How to stop or withdraw</h2>
          <ul className="text-muted-foreground">
            <li>
              Turn WhatsApp updates off on your{" "}
              <Link href="/account" className={link}>
                Account
              </Link>{" "}
              page, or tap the stop link in any WhatsApp message. It takes effect at once.
            </li>
            <li>Your updates still appear on My car, so you don&apos;t miss anything.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
