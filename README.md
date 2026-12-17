# dsh-html-artifact

Render ` ```html ` fences in the DSH Web chat as **interactive, sandboxed HTML artifacts** — the ChatGPT Canvas-style experience, without leaving the conversation.

- Settled `html` fences become an iframe preview (inline scripts run, forms render).
- The iframe is `sandbox="allow-scripts allow-forms"` — **never** `allow-same-origin`, so artifact code is an opaque origin and cannot touch the DSH page, its cookies, or `localStorage`.
- The iframe document carries a strict CSP: `default-src 'none'`; inline/eval scripts allowed; **resources only from `data:` and `blob:`**; no network (`connect-src 'none'`), no form submission, no `<base>`; anchor navigation is blocked.
- Auto-height via `postMessage`. Toolbar: source/preview, expand/collapse, copy.
- While the answer is still streaming the fence renders as a normal code block; the iframe mounts when the fence settles.

## Compatibility

**Supports DSH `0.3.0-rc.3` Web profile** (server-side and UI end-to-end checks re-verified on 2026-12-18, see screenshot below; `0.2.2-rc.5` is the original development release and also passes).

It hooks the official Chat slot `conversation.chat.markdown.fence` (hoc, key `html`) exposed by `@deepseek-ai/dsh-client-ui-chat`, so no core patch and no MutationObserver.

## Screenshot

![dsh-html-artifact rendering a sandboxed iframe inside DSH chat](docs/screenshot.png)

## Install

### Option A — package bundle (recommended, persists)

(Adjust the paths to match your local DSH installation.)

```powershell
cd "$env:USERPROFILE\Documents\Codex\.dsh\profiles\web"
pnpm add link:"$env:USERPROFILE\Documents\Codex\tools\dsh-html-artifact"
```

Then add `"dsh-html-artifact"` to `dsh.profile.bundles` in the profile's `package.json` and restart the profile:

```powershell
node "$env:USERPROFILE\Documents\Codex\apps\deepseek-harness\node_modules\@deepseek-ai\dsh\lib\bin.js" web --no-open --port 3080 --trusted-host 127.0.0.1:3080 --trusted-host localhost:3080
```

### Option B — live patch insert (no restart)

Keep the `pnpm add link:` step above, then append this row to the profile's `cordis.patch.yml`:

```yaml
- insert:
    - id: dsh-html-artifact
      name: 'dsh-html-artifact'
```

With `patchReload: live` the Loader activates the row and the client graph HMRs the bundle into the open page. Reload the tab if HMR does not pick it up. Use **either** Option A or Option B — adding the package to `dsh.profile.bundles` *and* keeping the insert row loads it twice.

Uninstall: remove the row (or the bundles entry), `pnpm remove dsh-html-artifact`.

## Usage

Any assistant message may contain:

````markdown
```html
<button id="b">click</button>
<output id="o">0</output>
<script>
  let n = 0
  b.onclick = () => { o.textContent = ++n }
</script>
```
````

Options in the info string:

| Info string | Effect |
|---|---|
| ` ```html ` | Interactive sandbox preview after the fence settles |
| ` ```html no-render ` | Keep the plain code block (also `plain`, `code-only`) |
| ` ```html height=520 ` | Initial iframe height before the content reports its own |

## Security model

| Layer | Setting |
|---|---|
| iframe sandbox | `allow-scripts allow-forms` (no `allow-same-origin`, no popups/top-navigation/downloads/modals) |
| CSP | `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob:; style-src 'unsafe-inline' data:; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; worker-src blob:; form-action 'none'; base-uri 'none'` |
| Origin | Opaque (sandboxed) — parent cannot read the iframe DOM and vice versa |
| Network | Blocked by CSP (`connect-src 'none'`); anchors prevented in capture phase |
| Parent trust | Height messages accepted only when `event.source` is the iframe's `contentWindow`, clamped to a sane range |

Artifact JavaScript can still burn CPU (an infinite loop blocks the frame), and `alert`/`confirm`/`window.open` are blocked by the missing sandbox tokens. Treat model-generated HTML as untrusted input.

## Development

The browser half is a single classic script registering a `window.__ModuleLoader__.load` factory; it requires only the platform `react` module and never imports another plugin. `node --check lib/client.js` covers syntax; end-to-end verification is a real ` ```html ` message in the Web UI.
