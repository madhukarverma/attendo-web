# @attendo/web

## 0.2.0

### Minor Changes

- a721c9f: Mark today's classes on Classes: present, absent or no class, with ×2 for a double one. Each subject shows its percentage and how many classes you can miss.
- 8ce352f: Mark any day since the semester began: pick it on the strip of days or with the calendar button. A tap on "Undo" takes a mark back.
- 922c242: Swipe through a day's subjects on Classes: right is present, left absent, down no class and up present ×2. The buttons below the card and the arrow keys do the same, and "Undo" goes back one mark at a time.
- 40f0397: Home greets you by name and shows how your semester stands: your attendance over all subjects, how many of them are below their target, and how many lectures are left.
- 4178018: Every subject has a page of its own, with its percentage, how many classes you can still miss, and every day you marked, to look back on or correct. Press a subject's name on Classes to open it.
- 4f1c2b9: Attendo opens without internet: Home, Classes and every subject, and what you mark is saved on your device until you're back online.
- 586c88b: Attendo installs like an app: in Chrome or Edge, choose "Install app" in the menu under your initial. On iPhone, open it in Safari, tap Share, then "Add to Home Screen".
- e38fa91: Add a subject right on Classes, below your cards: type it in, or pick it from your programme's courses, which bring their lecture hours and credits. Settings, under Academics, has the same button.
- 414dc18: A subject's page has "Edit subject" for its name, code, type, target, lecture hours, credits and colour. "Archive" there puts away a subject you no longer take, and "Restore" brings it back.
- 33fbecf: Give each subject its own target, lecture hours, credits and colour in Settings, under Academics.
- 2fac0e7: A round button with your initial, at the top of every page of the app, opens a menu with Settings, "Sign out" and the pages still to come: Groups, Calendar, Timetable and Friends.
- 854fdee: Create account says at once when your email already has an account, made with Google or with a password, and shows the ways in: sign in, or set a password by email.
- 5d0f42f: The front page shows Attendo itself: how to add your subjects, mark a class, see what you can miss, and what it looks like without internet.

### Patch Changes

- 1348a38: When your changes can't sync, a banner says why, with a button to try again or to sign in.
- 47a78ca: On a weak connection where nothing gets through, a page you press opens after 3 seconds from what your device has kept, and the next ones at once. With marks still waiting, the top of the app says "Offline, changes saved on this device" after half a minute, and signing out says that Attendo can't be reached, instead of waiting for minutes.
- b0ebb9c: A subject name with a hidden character in it, as text copied from a PDF can have, no longer keeps all your changes from being saved to your account.
- 2fac0e7: On a slow connection, the tab or subject you press answers at once and shows that its page is on its way.
- 155f944: Attendo no longer syncs non-stop when it's open in three or more tabs.
- e124248: If two students share a browser, a page the first one left open loads again as the second one's own once the second one has signed in.
- 4d6cf01: If a screen of the app fails, it says so and you can try again or open another tab.
- 854fdee: "Create account" and "Send link", pressed as soon as the page opens, wait for the security check instead of saying that it failed.
- 854fdee: If you sign up twice with two passwords before you open the link in the email, the first one stops working and you choose your password after the link.
- 0b11724: If your subjects can't be loaded in Settings › Academics, you can try again there.
- db3d8e1: If a subject couldn't be saved while you were setting up, unticking it now clears the error.
- ae54680: A subject's name on Classes grows into the title of its page as you open it.
- e38fa91: With a keyboard on a phone or tablet, the bar at the bottom no longer covers the button you're on.
- 4178018: A long subject name now stays inside its card on a small phone.
- 5d0f42f: On a small phone, "Offline, changes saved on this device" is no longer cut off at the edge of the screen.
- 6512b62: The cards in Settings that open a page have the same bold outline as buttons.
- 6fbd226: The front page and the help say which features arrive in a later update: class groups, the timetable, tasks, grades and notifications.

## 0.1.1

### Patch Changes

- 2695e50: On a slow connection, what you type or tick before a page has fully loaded is now kept
  when you sign in, sign up or search the help. Your email and password never show up in the
  address bar.
- 3aa3c98: The framework Attendo is built on has its latest security fixes.

## 0.1.0

### Minor Changes

- d3387c0: A home page that says what Attendo does, how it works in three steps, its features and its
  privacy promise, with a way to sign up and the mascots as illustrations. Each public page has its
  own title, description and share image, and search engines get a sitemap, robots rules and
  structured data. A page for addresses that don't exist, and an error page with a code to report.
- 56bcf14: Create an account with your email or with Google, sign in, reset a forgotten password and
  verify your email, with a password strength meter. The forms point out a mistyped email address
  or a too-short name before sending anything, screen readers hear a refused password and its
  strength, and the terms and privacy links open in a new tab so a half-filled sign-up isn't lost.
  Google sign-ups confirm their name, age and the terms on "Before you start".
- 5335722: A privacy policy and terms of use. The privacy policy says what Attendo collects and why,
  who can see it, where it is kept and for how long, the cookies it uses, and how to see, correct,
  export or delete your data, with the address to write to about any of it. The terms say who can
  use Attendo and how.
- 9cacf89: Set-up: pick your college, programme and semester, then your subjects (every course of the
  semester, your electives and any you add), and finish to reach Home. A reload returns to the same
  step, and signing in before you've finished takes you back to the step you were on.
- 450093d: The app frame: a bottom bar on phones and a sidebar on wide screens, a sync status chip in
  the header, a page for every tab saying what will show there, and a welcome card after set-up.
- b3b722f: Settings: pick Light, Dark or Match device, and Apple or None for motion; the choice applies
  at once and stays after a reload. Your theme, and None for motion, follow you to your other
  devices; a device that asks for reduced motion keeps None until you pick Apple on it. Account
  lets you sign out on this device or everywhere, and warns first if some changes haven't synced
  yet.
- 1d12369: Settings › Academics: see your college, programme and semester, and change the programme or
  semester with the same steps as when you joined. Each semester keeps its own subjects. A
  semester with no subjects yet offers its courses to pick from; after that you can add a subject,
  edit its name, code or type, archive one you no longer take (its attendance is kept) and restore
  it, all of which works offline and syncs when you're back online.
- 416327f: A Help page with answers to 19 common questions, grouped by topic, and a search box that
  finds them as you type. Each error code has a page that says what happened and what to do, with
  a link to the contact address when a problem needs us. An About page that says what Attendo is,
  who it's for and what it promises.
- 55888fe: A What's new page that lists every Attendo release, newest first, with what each one
  brought.
