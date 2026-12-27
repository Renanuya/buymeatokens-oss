# Fill with AI agent

Once a page has a project, its creator can copy a prompt into the AI agent they already code with, paste its answer
back, and the site fills the description, "where the tokens go" and links from it.

- **Where.** A step of the guided setup between the project and payments, and a button on the Page tab. Neither shows
  without a project: the setup passes the step over (forwards and with Back) when the project step was skipped, and the
  Page tab's button appears once a project is saved. The project step itself is unchanged.
- **Which project.** The prompt always names the page's project. The answer says which repository it described; when it
  isn't that one, the site warns before anything is saved. The project is never changed from an answer.
- **Reading the answer.** `src/lib/agent-fill.ts` finds the JSON object in whatever was pasted and runs each value
  through the checks typed values get. A value that fails is left out with a note; the rest is kept.
- **Checking the answer.** Once an answer is read, the prompt and the pasted text give way to what it would put on the
  page: each part under the heading it has there, drawn by the page's own components (the description as formatted
  text, token lines with their icons, link cards). Each part has one *Leave out* button, and *Paste another answer*
  goes back. Before this it was a list of ticked boxes under the pasted JSON, which the maintainer found hard to read.
- **Saving.** The parts that were not left out are sent as the page's own form fields: the Page tab saves them with the
  existing `updateProfileAction`, the setup step saves them and moves on to payments. The site sends nothing to a model.
- **Setup progress.** `setup_progress` counts steps by position, and the list is now name, project, agent, payments.
  No migration: a creator who was on payments (2) and has a project sees the new step once and can skip it; without a
  project they stay on payments.
- **Not filled:** the display name, photo, project, goal and thank-you note.

## Validation

- Lint, typecheck, `check:ui` and `check:typography` passed. 128 test files / 2,010 tests passed.
- Production build passed with `POSTGRES_URL=postgres://x:y@127.0.0.1:9/none`.
- Chrome/Playwright against a local Postgres with the sample setup account, at 1440px and 390px: the project step has
  no agent button; skipping the project goes straight to payments and Back returns to the project; the Page tab has no
  button without a project; with a project the agent step opens, its copied prompt names the project, a reply that is
  not an answer is refused, an answer is shown part by part, a part can be left out and put back, *Paste another answer* returns to the box, the kept parts are saved (links left out stayed empty) and the setup lands on payments; the Page tab's dialog saves a
  changed answer and is off while the page has unsaved changes. No console errors.

## Screenshots

The agent step is new, so it has no "before". The project step looks as it did.

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Setup, agent step | [After](setup-agent-1440.png) | [After](setup-agent-390.png) |
| Agent step, a reply that is not an answer | [After](setup-agent-no-answer-1440.png) | [After](setup-agent-no-answer-390.png) |
| Agent step, answer read | [Before](setup-agent-answer-before-1440.png) / [After](setup-agent-answer-1440.png) | [Before](setup-agent-answer-before-390.png) / [After](setup-agent-answer-390.png) |
| Agent step, links left out | [After](setup-agent-answer-left-out-1440.png) | [After](setup-agent-answer-left-out-390.png) |
| Page tab | [Before](page-tab-before-1440.png) / [After](page-tab-after-1440.png) | [Before](page-tab-before-390.png) / [After](page-tab-after-390.png) |
| Page tab dialog, answer about another project | [After](page-tab-dialog-other-project-1440.png) | [After](page-tab-dialog-other-project-390.png) |
