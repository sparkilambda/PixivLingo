@AGENTS.md

# Claude Code

- Every Claude commit keeps the human as the Git author and includes Claude Code's attribution trailer: `Co-Authored-By: <model name> <noreply@anthropic.com>`.
- `<model name>` is the session model, such as `Claude Sonnet 5`. If Claude Code cannot confirm the model version, the name is `Claude`. If the model is not a Claude model, the name is `Claude Code`.
- Do not use the Grok Build trailer on a Claude commit. Do not add the trailer twice. After committing, confirm `git log -1 --format=%B` shows the Claude trailer once.
