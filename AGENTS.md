# WonderSIS Project Rules

## Git & GitHub Workflow

- **Always commit and push every verified change to GitHub (`origin/main`)**:
  - After completing any code, style, or configuration modification in `alili/WonderSIS`, verify that all unit tests (`tests/*.test.js`) pass.
  - For user-facing code or UI changes, keep the extension version bumped consistently across `manifest.json`, `popup/popup.html`, and `tests/asset-cache.test.js`.
  - Stage, commit with a concise conventional commit message, and run `git push origin main` before finishing the task.
