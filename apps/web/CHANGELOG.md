# @attendo/web

## 0.1.0

### Minor Changes

- 450093d: Signed-in pages now sit in the app frame: a bottom bar on phones and a sidebar on wide screens,
  a sync status chip in the header, a page for every tab saying what will show there, and a
  welcome card after setup.
- 56bcf14: Sign in, create an account, reset a forgotten password and verify your email on real screens, with
  a password strength meter and Google sign-in. Google sign-ups confirm their name, age and the
  terms on "Before you start".
- 416327f: A Help page with answers to 19 common questions, grouped by topic, and a search box that finds them as you type, plus what each error code means. An About page that says what Attendo is, who it's for and what it promises.
- 5335722: A privacy policy and terms of use. The privacy policy says what Attendo collects and why, who can see it, where it is kept and for how long, the two cookies it uses, and how to see, correct, export or delete your data, with the address to write to about any of it. The terms say who can use Attendo and how.
- 9cacf89: Onboarding: pick your college, programme and semester, and your subjects (every course of the semester, your electives and any you add), then finish to reach Home. A reload returns to the same step.
- d3387c0: A real home page: what Attendo does, how it works in three steps, the features, the privacy promise and a way to sign up, with the mascots as illustrations. A friendlier "page doesn't exist" page and an error page with a code to report. Each public page now has its own title, description and share image, and search engines get a sitemap, robots rules and structured data. Attendo has a new app icon.
- 1d12369: Settings › Academics: see your college, programme and semester, and change the programme or semester with the same steps as when you joined. Each semester keeps its own subjects. A semester with no subjects yet offers its courses to pick from; after that you can add a subject, edit its name, code or type, archive one you no longer take (its attendance is kept) and restore it, all of which works offline and syncs when you're back online.
- b3b722f: Settings: pick Light, Dark or Match device, and Apple or None for motion; the choice applies at once and stays after a reload. Your theme, and None for motion, follow you to your other devices; a device that asks for reduced motion keeps None until you pick Apple on it. Account lets you sign out on this device or everywhere, and warns first if some changes haven't synced yet.
- 55888fe: A What's new page that lists every Attendo release, newest first, with what each one brought.
  Each error code's help page now says what happened and what to do, and links to the contact
  address when a problem needs us.

### Patch Changes

- a347848: The first page you open in the app now shows at once; switching tabs still fades the new page
  in.
- ba131c0: The auth forms explain a mistyped email address or a too-short name before sending anything,
  screen readers hear a refused password and its strength, and the terms and privacy links open in
  a new tab so a half-filled sign-up isn't lost.
- 68da730: Signing in, or setting a new password, before you've finished setting up now takes you straight
  back to the setup step you were on, at its own address.
- Updated dependencies [450093d]
- Updated dependencies [ba131c0]
  - @attendo/ui@0.0.1
