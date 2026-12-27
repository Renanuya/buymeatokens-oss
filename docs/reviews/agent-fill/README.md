# Fill with AI agent

A creator copies a prompt into the AI agent they already code with, pastes its answer back, and the site fills the
project, description, "where the tokens go" and links from it. In the guided setup's project step and on the Page tab.

- **Which project.** The prompt names the page's project when it has one (saved, or picked in the step's fields). Without
  one, the prompt has the agent use the repository it is opened in and report its GitHub link, or ask the creator. It
  never tells the agent to guess. The answer says which repository it described; the dialog shows it, and warns when it
  is not the one the prompt named.
- **Reading the answer.** `src/lib/agent-fill.ts` finds the JSON object in whatever was pasted and runs each value
  through the checks typed values get. A value that fails is left out with a note; the rest is kept.
- **Saving.** The ticked parts are sent as the page's own form fields: the Page tab saves them with the existing
  `updateProfileAction`, the setup saves them and moves on to payments. The site sends nothing to a model.
- **Not filled:** the display name, photo, goal and thank-you note, which an agent can't know from a repository.

## Validation

- Lint, typecheck, `check:ui` and `check:typography` passed. 128 test files / 2,007 tests passed; 19 are new in
  `tests/agent-fill.test.tsx`.
- Production build passed with `POSTGRES_URL=postgres://x:y@127.0.0.1:9/none`.
- Chrome/Playwright against a local Postgres with the sample setup account, at 1440px and 390px: copy the prompt, paste a
  reply that is not an answer, paste an answer, add it in the setup (lands on payments, everything saved), add a changed
  answer on the Page tab (page shows it, "Saved"), and the button is off while the page has unsaved changes. No console
  errors.

## Screenshots

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Setup, project step | [Before](project-before-1440.png) / [After](project-after-1440.png) | [Before](project-before-390.png) / [After](project-after-390.png) |
| Page tab | [Before](page-tab-before-1440.png) / [After](page-tab-after-1440.png) | [Before](page-tab-before-390.png) / [After](page-tab-after-390.png) |
| Dialog, new | [After](dialog-1440.png) | [After](dialog-390.png) |
| Dialog, a reply that is not an answer | [After](dialog-no-answer-1440.png) | [After](dialog-no-answer-390.png) |
| Dialog, answer read | [After](dialog-answer-1440.png) | [After](dialog-answer-390.png) |
| Dialog, answer about another project | [After](dialog-other-project-1440.png) | [After](dialog-other-project-390.png) |
