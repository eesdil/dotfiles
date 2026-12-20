# Agent guide

## Set up and work on projects

- Before changing a project, read its `AGENTS.md`, README, manifests, and lockfiles. Preserve its existing language, package manager, and conventions.
- Use `mise` to select project tool versions. Keep project runtimes in a root `mise.toml`, not in `~/.config/mise`.
- For an existing mise project, run `mise install` from its root and use those pinned versions. For a new project, infer the runtime and version from its requirements; from the project root run `mise use <tool>@<version>`, then `mise install`.
- Use `mise exec -- <command>` in scripts or subprocesses that do not load shell activation. Don't install project dependencies with mise: use the project's package manager and commit its lockfile when appropriate.
- The global config `~/.config/mise` is linked to `~/.dotfiles/mise/.config/mise`. It is for personal general-purpose CLI tools such as `fzf`, `eza`, `zoxide`, `atuin`, and `starship`. Use `mise use -g <tool>@<version>` only for a tool the user wants available across projects.
- On the family PCs, the Fedora bootc host is image-managed. Don't run `sudo dnf install` or `rpm-ostree install` for development tools. Use mise for user-space tools; use an existing Toolbox/dev container when a project needs system libraries or build packages.
- Don't run the dotfiles bootstrap during ordinary project setup. It runs automatically for `kcs` on first desktop login. If a user explicitly asks to bootstrap it, preview conflicts first and don't force-replace files without explaining the affected paths.
- Inspect the working tree before creating a scaffold. Keep existing files and uncommitted changes intact.

