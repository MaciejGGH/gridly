# Gridly

Mini-games in one web app that installs on a phone and plays offline.

## Run and test

    npm start     # http://localhost:8000
    npm test

No dependencies, no build step.

## Add a game

1. Create `src/games/<name>/index.js` with a default export:
   `{ id, name, color, icon, description, start(container, { scores }), stop() }`.
   `color` fills the menu card (keep it light, the text on it is dark) and
   `icon` is an inline SVG string.
   `stop` must clear the game's timers and any listeners outside `container`.
2. Import it in `src/games/index.js` and add it to the list.

`scores.record(variant, { time, moves })` keeps the lowest value of each;
`scores.best(variant)` reads them back.

Load the game's code with `import` statements, which the service worker follows
to save it for offline play. Other files (images, its own CSS) must be added to
`START` in `sw.js`.

## Publish on GitHub Pages

1. Create a repository on GitHub. The site will be public. On a free plan the
   repository must be public too.
2. From this folder, on a machine that can push:

       git init -b main
       git add .
       git commit -m "Gridly"
       git remote add origin <your repository URL>
       git push -u origin main

3. In the repository: Settings, Pages, "Deploy from a branch", `main`, `/ (root)`.
4. After a minute or two, open `https://<user>.github.io/<repository>/`.

Later versions: commit and push. The app picks them up the next time it loads online.

## Install on a phone

Open the published address.

- Android (Chrome): menu, then "Install app" or "Add to Home screen".
- iPhone (Safari): Share, then "Add to Home Screen". Open it once from the icon
  while online before relying on it offline.

To check offline play, turn on airplane mode and open Gridly from its icon.
