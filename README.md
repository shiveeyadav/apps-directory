# Saint Michael Apps (directory)

The directory of our apps and the "More apps" menu every app loads.

- `public/apps.json`: the list. Set `"listed": true` only after an app passes review. `/?preview` shows all.
- `public/launcher.js`: add to every app:
  `<script src="https://saintmichael-apps.shipvolta.com/launcher.js" data-app="<id>" defer></script>`
  Options: `data-position` (bottom-left, bottom-right, top-right), `data-offset` (px), `data-theme="dark"`.
- Run: `node server.js` (PORT, default 3000). No dependencies.
