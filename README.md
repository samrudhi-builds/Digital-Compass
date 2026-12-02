# Digital Compass

A phone compass built with the browser’s orientation sensors. The number shows where the top edge of the screen is pointing, in portrait or landscape. The orange tip of the dial points north. For example, facing east gives a reading near 090° and puts the orange tip on the left.

![Demo dial at 090 degrees east with the orange north tip pointing left.](docs/compass-preview.png)

## Use the compass

[Open Digital Compass on your phone](https://samrudhi-builds.github.io/Digital-Compass/). Tap **Enable compass** and allow orientation access. Point the top edge of the screen toward a landmark. The dial accounts for tilt and screen rotation. If the top edge points almost straight up or down, lower the phone slightly to get a measurable direction.

Tap **Lock bearing** to remember your current direction. As you turn, the readout shows the shortest turn back to the saved bearing. **Clear bearing** removes it. The live bearing stays in this browser across reloads when local storage is available.

**Try demo** lets you practise with a slider and a separate temporary target. **Stop compass** turns off sensor readings.

## Take it offline

Visit once while online and wait for **Ready offline**. Reopen the same address after disconnecting, or add it to your Home Screen from your browser’s menu. For an installed app, open it online once and check the same indicator before disconnecting.

## Run locally

Serve the repository root with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000) on the same computer. For phone testing, serve the page from an HTTPS host. GitHub Pages serves the site from the root of the selected publishing branch.

## Test

The page is standalone HTML, CSS and JavaScript. Its browser tests use Node.js, Playwright and the Python server above.

```sh
npm ci
npx playwright install chromium webkit
npm test
```

The browser suite covers orientation, permission handling, tilt, screen rotation, bearing locks and offline navigation with controlled readings.

For a physical check on iPhone Safari or Android Chrome, compare the reading with the phone’s compass using the same north reference. Face east, tilt the phone, then rotate it into landscape and point the new top edge east again. The heading should stay near 090° when that edge faces east. Lock east, turn north, and check for a right turn of about 90°. After **Ready offline** appears, enable airplane mode and reopen the site to repeat the check.
