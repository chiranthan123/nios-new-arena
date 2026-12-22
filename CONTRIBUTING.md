# Contributing to LiteraTrack

Thank you for your interest in contributing to **LiteraTrack**! Every contribution helps make this educational management platform cleaner, faster, and more reliable.

## How to Contribute

1. **Fork the repository** on GitHub.
2. **Clone your fork** locally:
   ```bash
   git clone https://github.com/<your-username>/nios-new-arena.git
   cd nios-new-arena
   ```
3. **Create a feature branch**:
   ```bash
   git checkout -b feat/your-feature-name
   ```
4. **Install dependencies & start dev server**:
   ```bash
   npm install
   npm run dev
   ```
5. **Make your changes** and follow our guidelines:
   - Keep UI **clean, minimalistic, and responsive** (mobile, tablet, and desktop).
   - Run `npx tsc --noEmit` and `npm run build` before submitting a PR.
   - Never commit `.env.local`, API keys, or service-role secrets.
   - Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`, etc.).
6. **Push and open a Pull Request** targeting `main`.

## Reporting Bugs & Requesting Features

Please use the provided GitHub issue templates:
- **Bug Report:** Include steps to reproduce, expected vs. actual behavior, and browser/device details.
- **Feature Request:** Describe the problem, proposed solution, and which user role (`Admin`, `Teacher`, or `Student`) it benefits.

## Code of Conduct

Be respectful, constructive, and collaborative in all discussions and pull request reviews.
