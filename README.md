# Digital Compass

A phone compass built with the browser’s orientation sensors. The number shows where the top of the phone is pointing. The orange tip of the dial points north. For example, facing east gives a reading near 090° and puts the orange tip on the left.

![Demo dial at 090 degrees east with the orange north tip pointing left.](docs/compass-preview.png)

## Use the compass

Open the page over HTTPS on a phone, hold it flat in portrait, and tap **Enable compass**. Allow orientation access if prompted. **Stop compass** turns off the sensor listeners. Accuracy depends on the device and its calibration.

On a desktop or a phone without a north-referenced reading, select **Try demo**. Drag the slider or use its arrow keys to explore the same dial with a simulated heading.

## Run locally

Serve the repository root with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000) on the same computer. For phone testing, serve the page from an HTTPS host. GitHub Pages can serve `index.html` directly from the root of `main`.

## Test

The page is standalone HTML, CSS and JavaScript. Its browser tests use Node.js, Playwright and the Python server above.

```sh
npm ci
npx playwright install chromium webkit
npm test
```

The suite exercises both browser engines with controlled orientation events and permission responses. To check the physical sensor, compare north, east, south and west with the phone’s built-in compass while both use the same north reference.
