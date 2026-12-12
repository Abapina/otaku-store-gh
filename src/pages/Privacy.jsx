import { Link } from 'react-router'

// Public privacy policy. Google needs a link to it before the "Continue with Google"
// sign-in can be published for everyone. Keep it in step with what the app really
// collects: if you start collecting something new, add it here.
const CONTACT_EMAIL = 'abapinahezekiah543@gmail.com'
const UPDATED = '12 December 2026'

const SECTIONS = [
  {
    title: 'Who we are',
    body: [
      'Otaku Store GH is an online shop in Ghana selling anime accessories and clothing at otaku-store-gh.vercel.app. This page explains what personal information we collect, why, and what you can ask us to do with it.',
    ],
  },
  {
    title: 'What we collect',
    list: [
      'Your account: your email address and, if you give it, your name. If you sign in with Google, Google shares your name and email address with us. We do not get your Google password or anything else from your Google account.',
      'Your profile: the phone number you save on your account page.',
      'Your orders: the name, phone number, delivery address and notes you enter at checkout, and the items you order.',
      'Your wishlist, if you are signed in.',
      'On your own device: your cart, your light or dark mode choice, and a guest wishlist are kept in your browser, not on our servers.',
    ],
  },
  {
    title: 'Payments',
    body: [
      'Online payments are handled by Paystack. You enter your Mobile Money or card details on Paystack’s own page; we never see or store them. Paystack tells us only whether the payment succeeded, its reference and the amount. Paystack’s use of your details is covered by its own privacy policy.',
    ],
  },
  {
    title: 'Why we use it',
    list: [
      'To create and keep your account and let you sign in.',
      'To take, deliver and support your orders, including calling you about delivery.',
      'To confirm payments and handle refunds.',
    ],
    after: 'We do not sell your information, share it for advertising, or send you marketing messages.',
  },
  {
    title: 'Who else handles it',
    list: [
      'Supabase stores our database and runs sign-in.',
      'Vercel hosts the website.',
      'Paystack processes online payments.',
      'Google, only if you choose “Continue with Google”.',
      'The rider or courier delivering your order gets the name, phone number and address needed to deliver it.',
    ],
  },
  {
    title: 'How long we keep it',
    body: [
      'We keep your account until you ask us to delete it. We keep order records for as long as we need them for deliveries, refunds and our business records.',
    ],
  },
  {
    title: 'Your choices',
    body: [
      'You can change your name and phone number on your account page at any time. To get a copy of your information, correct it, or have your account deleted, email us and we will reply within 30 days. Under Ghana’s Data Protection Act, 2012 (Act 843) you can also complain to the Data Protection Commission.',
    ],
  },
  {
    title: 'Changes',
    body: ['If we change this policy we will update this page and the date at the top.'],
  },
]

export default function Privacy() {
  return (
    <article className="mx-auto max-w-2xl">
      <h1 className="font-display text-2xl font-bold md:text-3xl">Privacy policy</h1>
      <p className="mt-2 text-sm text-silver">Last updated {UPDATED}</p>

      <div className="mt-6 space-y-6">
        {SECTIONS.map(s => (
          <section key={s.title}>
            <h2 className="text-lg font-extrabold">{s.title}</h2>
            {s.body?.map(p => (
              <p key={p} className="mt-2 leading-relaxed text-silver">
                {p}
              </p>
            ))}
            {s.list && (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed text-silver">
                {s.list.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {s.after && <p className="mt-2 leading-relaxed text-silver">{s.after}</p>}
          </section>
        ))}

        <section className="rounded-2xl border border-fg/15 bg-panel p-4">
          <h2 className="text-lg font-extrabold">Contact us</h2>
          <p className="mt-2 text-silver">
            Questions or requests about your information:{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent underline">
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>
      </div>

      <Link to="/" className="mt-8 inline-block text-sm text-silver underline">
        Back to the shop
      </Link>
    </article>
  )
}
