# The Money Mission — browser test repository

Private repository for automated browser checks and test-only sample data. Never commit real member details, payslips, passwords, backups or financial records.

The workflow checks Chromium, Firefox and WebKit (the engine used by Safari) on GitHub-hosted runners. The mobile project uses an iPhone-sized WebKit viewport; it is not a substitute for testing on a physical iPhone or iPad.

The workflow installs Playwright on the runner and starts a local static server. It does not upload app records or call a financial-data service.

**Current status:** browser checks are being set up. The application source files must be added to this repository before the workflow can pass.
