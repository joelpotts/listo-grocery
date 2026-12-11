# Blueprint: the `run-app` skill

You are creating a project skill named **`run-app`**. When it's done, any agent can start this project's app, **look** at the result the way a person would (screenshots, the accessibility tree, console errors, network requests, an accessibility scan) and report what it saw. Passing tests only proves the journeys the tests cover. They don't prove the page looks right, reads well with a screen reader, or works on a phone.

Read `README.md` in this folder first. The source project's version is in `examples/run-app/`: `SKILL.md` and the helper script `look.mjs` (headless Playwright Chromium: screenshot, accessibility tree, problems, axe scan, many options). For a web app, aim for the same capabilities.

---

## Part A: Learn the project

1. **What kind of app:** web SPA, server-rendered web, API service, CLI, desktop, mobile (iOS/Android/React Native/Flutter), or several. The skill covers every runnable part, with a section for each.
2. **How to start it** in development: the exact command, port, any services it needs (database, queue, mock server, Docker Compose), environment variables, and seed data. Run it once and note how long it takes to be ready and how to tell when it's ready.
3. **Browser automation:** is Playwright (or Cypress, Puppeteer) already a dev dependency? The helper script should reuse it rather than add a new dependency. Is an axe package available? Does the harness have browser tools (a browser MCP or an in-app browser)? The skill should work **headless without them**, and may mention them as an option.
4. **Routes and test data:** the main routes or screens, a few inputs that exercise the key states (a valid record, an invalid one, an empty state, an error state), and how to get into each state.
5. **Auth:** does the app need a login? How do you get a **test** account or bypass in development? Never use real credentials or production data. Test accounts and data are synthetic, and secrets come from the developer's local env, never written into the skill.
6. **State that changes the UI:** local storage, cookies, feature flags, settings, time and date, time zone, locale, theme, reduced motion, dark mode.
7. **The project's UI rules** the checks must cover: accessibility target, supported viewports, no third-party requests, themes, design fidelity.

Ask the user (one `AskUserQuestion` call, recommendation first) only what you couldn't find. Typical questions: which viewports matter; how to log in locally; whether the helper script may live in the skill folder.

## Part B: What to write

```
.claude/skills/run-app/
  SKILL.md
  look.mjs (or look.ts / look.py)   the helper that drives a headless browser, for web apps
```
For non-web parts, the skill gives exact commands instead of a script (Part D).

### Frontmatter

```yaml
---
name: run-app
description: Use to launch the <app name> app and look at it in a real browser: after any UI change under <path>, when asked to run, start, screenshot or check the app, or to confirm a story works beyond its tests. Covers starting the dev server, useful routes and test data, <the project's special states: faking the date, logging in, preset storage>, mobile/viewport/dark/greyscale/reduced-motion checks, axe accessibility scans, keyboard checks, comparing with the design, and reading screenshots and the accessibility tree with the bundled script.
---
```

### SKILL.md sections

**Opening:** one paragraph: tests prove journeys, this skill is for **looking**; it works headless, with no browser tools needed.

**1. Start the app.**
- The exact start command, run as a **background** command because it never exits, on a **fixed port with strict-port** so a clash fails loudly.
- Wait until it's ready **without `sleep`**, e.g. `curl -s -o /dev/null -w "%{http_code}\n" --retry 30 --retry-connrefused --retry-delay 1 <url>`.
- If the port is taken, another server is probably running: reuse it, or pick another port and pass `--base`.
- Dependent services: how to start them and check them.
- **Stop it when you're done.** Background servers started in a git worktree **outlive the worktree** and block the port for everyone. Give a command that lists listeners on the project's ports, and the rule: stop one only if its working folder is your checkout or worktree; otherwise leave it and mention it.
- How to install the browser if it's missing.

**2. Look at pages.** How to run the helper, what it prints, and its options table (Part C). Then in bold: **open each screenshot with the Read tool and actually look at it.** Check layout, overflow, contrast, and that states differ without colour.

**3. Useful routes and test data.** A table of route → what it shows, including the error routes (a broken ID or code must show a friendly error, an unknown route must redirect). How to create test data. How to preset states with the storage option (a first visit, another theme, a finished task, a logged-in user), with the files written to the session scratchpad, never the repo. Point to where the storage shapes are defined in code, because they change.

**4. What to check for a UI change.** A checklist, adapted to the project:
- **Renders right:** desktop and mobile screenshots, read and inspected; nothing overlaps, overflows or is cut off.
- **No problems:** the script reports none on every route you touched (console errors, page errors, failed requests, other-origin requests).
- **Accessible:** the accessibility tree names every control and important element; one `h1` per screen; labels are 1-based where people count.
- **Keyboard:** reach and use the feature with the keys option only; focus is visible.
- **Without colour:** the greyscale screenshot still tells every state apart.
- **Motion:** nothing animates with reduced motion.
- **Themes/locales:** look at themed things in at least two themes.
- **Sizes:** the project's smallest phone and its desktop size.
- **axe:** no serious or critical issues on routes you touched.
- **Matches the design:** screenshot at the frame's size and compare side by side (see `ui-components`).

**5. Report.** Say what you looked at (routes and options), what you saw, and the screenshot paths (full absolute paths). If you couldn't run it, say so plainly. **Don't claim a visual check you didn't do.**

---

## Part C: The helper script (web apps)

Write it in the project's scripting language, reusing the browser automation dependency the project already has (resolve it from the package that depends on it). Keep it to one file with a usage header comment. Behaviour:

- **Input:** options, then one or more routes (relative paths or hash routes; say which).
- **For each route, print:** the final URL (shows redirects); the screenshot path (full page PNG); a file next to it with the **full accessibility tree** (Playwright's `ariaSnapshot()` gives YAML); the focused element after any key presses; the first ~60 lines of the accessibility tree; and a **problems** list: console errors and warnings, uncaught page errors, failed requests, and **any request to another origin** (if the project forbids third-party requests). Exit code 1 if there were problems.
- **Options** (keep those that apply, add project-specific ones):

| Option | Purpose |
|---|---|
| `--base <url>` | another server (e.g. a production-build preview) |
| `--out <dir>` | where screenshots go; default a new temp folder; never the repo |
| `--mobile` | a phone device profile with touch |
| `--viewport WxH` | exact size; with `--mobile` it keeps touch and changes only the size |
| `--dark` | `prefers-color-scheme: dark` |
| `--reduced-motion` | `prefers-reduced-motion: reduce` |
| `--date YYYY-MM-DD` | fix the browser clock (Playwright `page.clock`), for date- or timer-based features |
| `--tz <zone>` | browser time zone, for "local date" bugs |
| `--locale <tag>` | if the app is localised |
| `--keys Tab,Tab,Enter` | press keys after load, then report what has focus |
| `--grayscale` | take the screenshot in greyscale, to check states don't rely on colour |
| `--storage <file>` | a JSON object of local-storage entries set before each page loads; non-string values are JSON-encoded; `{}` gives a first visit |
| `--login` / `--auth <file>` | if the app needs auth: a Playwright storage state for a **test** account, created by a documented step |
| `--axe` | an axe-core scan at the project's WCAG level; serious and critical issues count as problems, minor and moderate ones are listed |

- Fail with a clear message on bad options. Never write into the repo.
- Test it on two or three routes before you finish, and read the screenshots yourself.

## Part D: Non-web parts

Write a section for each part that applies. Same idea: run it, observe real output, report what you saw.
- **API service:** start command and readiness check; a few `curl` calls for the main endpoints (success, validation error, auth error) with expected status codes; where logs go and what to look for; how to seed and reset test data.
- **CLI:** build command; a table of commands with sample inputs and what the output should look like; exit codes; how to check `--help` text and error messages.
- **Mobile/desktop:** how to start a simulator or emulator, install the build, take screenshots (`xcrun simctl io booted screenshot`, `adb exec-out screencap`), and check accessibility labels (Accessibility Inspector, `uiautomator dump`). Say plainly what can't be checked headless.

## Part E: Wire it in

- `CLAUDE.md` commands table: "web dev server: `<command>` (to look at the app in a browser, use the `run-app` skill)".
- `feature-development` Step 5 points to this skill for UI changes, with the viewports and options to use.
- `run-stories` uses it to check UI stories before merging.

## Validate

1. Start the app with the skill, run the helper on the main routes with `--mobile`, `--axe` and `--grayscale`, read every screenshot, then stop the server and check nothing is left listening.
2. Break something on purpose in a scratch branch (a console error, an external font link) and check the script reports it with exit code 1. Then revert.
3. Show the user the skill and one sample report.
