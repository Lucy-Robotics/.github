# Contributing to Lucy Robotics

Thank you for contributing. Bug reports, feature ideas, documentation and code are all welcome.

This guide applies to every Lucy-Robotics repository. A repository may add its own setup and test instructions.

## Code of conduct

Everyone taking part is expected to follow the [Code of Conduct](https://github.com/Lucy-Robotics/lucy_ws/blob/master/CODE_OF_CONDUCT.md). Report unacceptable behavior to [contact@lucy-robotics.com](mailto:contact@lucy-robotics.com).

## Questions, bugs and ideas

Issues are tracked only in OpenProject, not in GitHub issues.

1. Read the [documentation](https://docs.lucy-robotics.com).
2. Search the work packages at <https://projects.lucy-robotics.com>, and comment on one that matches.
3. Otherwise create a work package. Without OpenProject access, write to [contact@lucy-robotics.com](mailto:contact@lucy-robotics.com).

Never report a vulnerability in a work package or any public place. Follow the security policy in the repository's Security tab.

## Tracking work

Every change has a work package, created before the work starts. In this guide, `<wp>` is its number.

## Branches

```
<trigram>/#<wp>/<desc>
```

- `trigram`: the author's three-letter trigram.
- `wp`: the work package number.
- `desc`: short kebab-case description.

Example: `abc/#123/joint-limit-check`

External contributors fork the repository and create the branch in their fork.

## Commits

A commit message is one line:

```
type(scope): summary
```

- Types: `feat`, `fix`, `hotfix`, `evol` (evolution or refactor of existing code), `docs`, `test`, `chore`.
- Scope: free, naming the part that changes.
- Sign off every commit with `git commit -s`.

Example: `fix(launcher): stop all processes on exit`

## Code organization

Split files and code by single responsibility: each file, class and function does one thing.

## Pull requests

- One pull request covers one work package, and one work package has one pull request. Size the work package accordingly.
- A pull request is one reviewable topic of about 200 to 500 changed lines. Group small related changes, and split larger work into several work packages.
- A hotfix goes alone in its own pull request, whatever its size.
- The body is a list of short bullets (at most 12 words each), ending with the work package link:

```
- Check joint limits before sending a command
- Add a test for out of range values
- https://projects.lucy-robotics.com/wp/123
```

## Review

- A pull request needs 2 approvals before merge.
- Every review thread must be resolved.
- Checks must pass.

## Licensing

By contributing, you confirm that you have the right to submit the content, and that it may be distributed under the license of the repository.
