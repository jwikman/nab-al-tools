---
description: Guidelines for writing effective instruction files that Copilot will follow
applyTo: "**/instructions/*.instructions.md,**/prompts/*.prompt.md,**/agents/*.agent.md,**/skills/*/SKILL.md,!**/instructions/writing-instructions.instructions.md"
---

# Writing Effective Instructions for GitHub Copilot

Guidelines for creating instruction files that GitHub Copilot reliably follows.

## Core Principles

- **Max ~1000 lines per file** — quality deteriorates beyond this; split if needed
- **Target 2 pages or less** for primary instructions
- **Lists beat paragraphs** — use bullet points, not prose
- **Short imperative directives** — "Do X", not narrative explanations
- **Specific examples over abstract rules** — show correct AND incorrect patterns
- **Iterate and refine** — start small, test with real work, add one instruction at a time
- **Stay harness-agnostic for built-in tools** — describe things like subagent dispatch or asking the user in natural language, not by a specific harness's tool name; our own project tools (e.g., MCP/extension tools) keep stable names and are fine to name directly
- **Be compact** — don't instruct an agent on things a capable agent already knows or can figure out on its own; every line should earn its place

---

## Essential Components

Every instruction file should include these 5 sections:

### 1. Domain Overview (2-3 sentences)

- What is this domain/area?
- Who uses it?
- What are key concepts?

### 2. Tech Stack / Technologies

- Primary language/framework
- Key libraries or dependencies
- Testing frameworks
- Related systems or tools

### 3. Coding Guidelines

Format as lists with specific rules:

- Naming conventions
- Code style
- Architecture patterns
- Performance requirements
- Security standards

### 4. Common Patterns with Examples

- Provide code templates showing correct usage
- Always show ✅ correct AND ❌ incorrect patterns
- Cover error handling, testing, integration patterns

### 5. Project Structure / Available Resources

- Folder organization
- File naming patterns
- Build scripts and test runners
- Available tools and MCP servers

---

## Writing Style

### Use Lists, Not Paragraphs

❌ "When writing error messages, you should ensure that they are clear and actionable."

✅

- Use clear, non-technical language
- State what went wrong
- Provide actionable next steps

### Keep Sentences Short

❌ "In order to ensure proper performance when working with large datasets, it is recommended that you utilize temporary tables."

✅

- Use temporary tables for large datasets
- Minimize database roundtrips

### Make Instructions Actionable

❌ Vague: "Write good code", "Follow best practices", "Be more accurate"

✅ Specific: "Write unit tests for all business logic", "Test happy path and error scenarios"

### Provide Concrete Examples

Always show correct AND incorrect patterns with code blocks.

### Omit the Obvious

Only instruct on things that are non-obvious, project-specific, or easy to get wrong. Skip anything a capable agent already knows or can reliably infer.

❌ "Read the file before editing it", "Write syntactically valid code", "Use descriptive variable names"

✅ Keep instructions for project-specific conventions, non-default choices, and things the agent cannot discover on its own (e.g., "Use Fibonacci story points: 1, 2, 3, 5, 8, 13")

### Stay Harness-Agnostic

Applies only to built-in/harness-native tools (subagent dispatch, asking the user, tracking todos) — not to our own project tools, which keep stable names across harnesses.

❌ "Call `runSubagent` with this exact frontmatter block, then parse its JSON response as follows: ..."

✅ "Delegate this work to a subagent, marking it so the subagent skips the interactive question flow and returns a structured result"

- Don't hardcode built-in tool names — describe the capability instead ("delegate to a subagent", "ask the user a clarifying question", "track progress with a todo list")
- Don't show exact built-in tool-call syntax, parameters, or wire formats — these differ between harnesses and go stale quickly
- Do name our own project tools directly (e.g., `getRepoSettings`, `createLanguageXlf`) — stable, part of the project's contract
- Subject-matter code samples (TypeScript, AL) are unaffected — the restriction only covers built-in tool-invocation mechanics

---

## File Organization

### Decision Matrix

| Use Case                        | copilot-instructions.md | \*.instructions.md | Prompt Files | Skill Files |
| :------------------------------- | :----------------------- | :------------------ | :------------ | :----------- |
| General standards                | ✅                       | ❌                  | ❌            | ❌           |
| Language-specific rules          | ❌                       | ✅                  | ❌            | ❌           |
| Specific task workflows          | ❌                       | ❌                  | ✅            | ❌           |
| Team conventions                 | ✅                       | ❌                  | ❌            | ❌           |
| Code generation style            | ❌                       | ✅                  | ❌            | ❌           |
| Reusable, on-demand capabilities | ❌                       | ❌                  | ❌            | ✅           |

### File Types

**`copilot-instructions.md`** — General team standards, universal security, cross-cutting concerns, rules for ALL files.
Location: `.github/copilot-instructions.md`

**`*.instructions.md`** — Language-specific standards, framework patterns, different rules for different code areas.
Location: `.github/instructions/<name>.instructions.md`
Requires `applyTo` frontmatter (e.g., `applyTo: "**/*.al"`).

**`*.prompt.md`** — Specific, repeatable tasks and workflow templates.
Location: `.github/prompts/<task>.prompt.md`
Requires `mode` and `tools` frontmatter.

**`SKILL.md`** — Specialized, on-demand capabilities that Copilot auto-discovers (based on `description`) or that users invoke directly as a slash command. Unlike instructions, skills can bundle scripts, templates, and other resources alongside the Markdown body.
Location: `<skills-root>/<skill-name>/SKILL.md` (e.g. `.github/skills/<skill-name>/SKILL.md`, or `./assets/skills/<skill-name>/SKILL.md` for an extension-contributed skill via the `chatSkills` contribution point).
Requires `name` and `description` frontmatter; `name` must be kebab-case and match the parent folder name exactly, or the skill silently fails to load.

### File Naming Conventions

**Instruction files** (`*.instructions.md`): **kebab-case**

- `coding-guidelines.instructions.md`
- `documentation-writing.instructions.md`

**Prompt files** (`*.prompt.md`): **camelCase**

- `translateXlfFiles.prompt.md`
- `reviewCodeChanges.prompt.md`

**Agent files** (`*.agent.md`): **kebab-case**

- `code-reviewer.agent.md`
- `test-generator.agent.md`

**Skill files** (`SKILL.md`): folder name is **kebab-case** and matches the frontmatter `name` field exactly

- `translate-xlf-files/SKILL.md` (`name: translate-xlf-files`)
- `xlf-tooling-fundamentals/SKILL.md` (`name: xlf-tooling-fundamentals`)

**Rationale:**

- **camelCase for prompts**: Invoked in chat (e.g., `#prompt:translateXlfFiles`) — camelCase provides readability
- **kebab-case for instructions/agents/skills**: Documentation-like files, automatically loaded or discovered
- **Visual distinction**: Different casing helps distinguish file types at a glance

---

## Formatting Standards

### Markdown Best Practices

**Use proper markdown:**

- `**bold**` for emphasis
- `- ` for unordered lists
- `1. ` for ordered lists (auto-numbered)
- ` ```language ` for code blocks
- `[text](url)` for links
- `<placeholders>` for variables

**Avoid:**

- Excessive emphasis (CRITICAL, MUST everywhere)
- Nested bold/italic (`***text***`)
- Manual list numbering
- Bare external URLs (always use markdown links)
- ALL CAPS (except for constants in code)

---

## What NOT to Include

Copilot does NOT support instructions that attempt to:

**❌ Change UI/UX or formatting:**

- "Use bold text for critical issues"
- "Add emoji to comments"

**❌ Control product behavior:**

- "Block PR from merging"
- "Generate changelog automatically"

**❌ Reference external URLs:**

- "Review according to standards at https://..."
- Workaround: Copy relevant content into the instruction file

**❌ Vague directives:**

- "Be more accurate"
- "Don't miss any issues"
- "Follow best practices"

**❌ Built-in-tool names or invocation syntax (does not apply to our own project tools):**

- "Call `runSubagent` with..."
- "Use `vscode_askQuestions` to..."
- Workaround: Describe the capability in natural language ("delegate to a subagent", "ask the user a clarifying question"); our own project tools (e.g., `refreshXlf`, `getRepoSettings`) are stable and fine to name directly

**❌ Restating the obvious:**

- "Write code that compiles"
- "Read the file before changing it"
- Workaround: Keep only non-obvious, project-specific guidance
