# Security

Shodh keeps your review on your own computer. If you find a way to break that promise, please report it privately.

## Report a problem

Use **[Report a vulnerability](https://github.com/tanujnamboodri/Shodh/security/advisories/new)** on GitHub. Please do not open a public issue.

Tell us the Shodh version (shown next to the logo), your browser or app, and the steps to repeat the problem. Do not attach unpublished papers or real review data.

## Supported version

Only the latest release gets security fixes.

## Good to know

- Open PDFs and backup files only from people you trust, and keep Shodh up to date.
- Shodh connects only to its own local server and to Ollama on the same computer.
- If you edit a script in `shodh.html`, run `python3 tools/update_csp.py` afterwards. The page's security policy blocks any script text it does not know.
