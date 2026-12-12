# WonderSIS Project Rules

## Git & GitHub Workflow

- **Always commit and push every verified change to GitHub (`origin/main`)**:
  - After completing any code, style, or configuration modification in `alili/WonderSIS`, verify that all unit tests (`tests/*.test.js`) pass.
  - For user-facing code or UI changes, keep the extension version bumped consistently across `manifest.json`, `popup/popup.html`, and `tests/asset-cache.test.js`.
  - Stage, commit with a concise conventional commit message, and run `git push origin main` before finishing the task.

## Testing & Live AIA NewSIS Hygiene

- **Avoid generating excessive test proposals ("测试建议书") on live AIA NewSIS**:
  - Prefer local unit tests (`tests/*.test.js`) and the local preview harness (`tests/harness/preview.html`) for UI, layout, and logic verification instead of creating proposals on `m.aia.com.cn/NewSIS`.
  - When live AIA NewSIS verification is needed, reuse an existing draft/test proposal from 「我的建议书」 (My Proposals) rather than creating a new proposal every time.
  - Only create a brand-new test proposal when specifically required (e.g., verifying Step 1 `createRecommendationIndex.html` or when no reusable test proposal exists), keep the number of test proposals strictly minimal (avoid repeated creation during retries), and clean up/delete temporary test proposals afterward when supported.
