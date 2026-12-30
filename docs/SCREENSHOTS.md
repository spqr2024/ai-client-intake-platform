# Reproduce the gallery

Use a disposable local workspace with DEMO_MODE=true and the mock provider. Set a local ADMIN_PASSWORD. Start the API and web application as described in the README, with matching API URL and CORS origins. The screenshots use fictional clients. No external bot token is needed.

Install the tools from [Showcase](SHOWCASE.md). Run these commands from the root. Set APP_URL to your web origin, ADMIN_PASSWORD to the same local password, and BROWSER_CHANNEL to chromium or msedge.

```sh
node showcase-tests/app.mjs
CAPTURE=yes node showcase-tests/demo.mjs
node showcase-tests/tour.mjs
```

The first command exercises the live local application, including authentication. The second captures the browser simulator. Both overwrite screenshots in docs/images. Review the captures before committing. The third command records a silent WebM under logs/. The release uses a captioned H.264 encode adjusted to 75 seconds and a short GIF excerpt. The optional external Telegram workflow is outside the gallery.
