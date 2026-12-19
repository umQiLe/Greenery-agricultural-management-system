# VHack · Greenery

A local crop-planning demo with a produce market, grower discussions and short courses. The original team is James Wong Yi Ngie, Carmen Lam Kah Man, Chang Qi Le and Fong Mun Wor.

## Start

With Node.js 22 or later, run this command from the project directory.

```sh
node server.cjs
```

Open [Greenery](http://127.0.0.1:4173/) and choose **Try a sample farm**. The preview serves a fixed list of public assets on loopback only. No package installation or provider credentials are needed. Pass a port as the first argument to change it. Stop with Ctrl+C.

You can also serve the packaged site with Live Server and open `index.html`. Opening files directly from disk prevents the browser from loading the sample JSON.

## Five-minute tour

1. In **My farm**, save the sample plan. Change the temperature to 18 °C, humidity to Medium and previous crop to Other or none. The first match changes from okra to spinach.
2. In **Farm Hub**, save Local Ginger and try a seller offer with a sample price of RM4.50 and phone number 0000000000. Check Fuji Carrot to see its separate offer list.
3. In **Community**, add a sample post, react and reply. Refresh to see the saved discussion.
4. Open **Learning**, complete a lesson and return to the catalog. Six courses contain 20 lessons and four extra tutorials.
5. Preview a plan in **Pricing**, change the display name under **Settings**, and export a sample text draft from **Help & support**. Use **Reset demo data** in Settings to clear the new demo records.

## Data and limits

The static demo uses one browser-local profile per site origin. Everyone using that browser profile shares the same demo. Use fictional data only. The old login and sign-up URLs lead to the local farm and profile screens. There is no account authentication, cloud synchronization, actual trade, paid subscription or message delivery. No old profile or offer records are imported. Reset targets only data written by the new demo. Clearing site data or using a different origin changes what you see.

Weather is optional. **Get weather** sends the town name to [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api) and the returned coordinates to [Open-Meteo](https://open-meteo.com/) for current conditions. Check the returned town before using the reading. All other demo workflows run without external services.

The crop planner illustrates the examples from the original project. Temperature fit takes priority, then soil and humidity matches. Ties favour a crop different from the previous one. The demo bins humidity as low below 40%, medium below 70% and high otherwise. These are illustrative rules. Seek local agronomic guidance before making planting decisions.

## Regression tests

The browser suite requires Google Chrome and Playwright Core. It starts its own temporary loopback server, uses isolated dummy data, intercepts weather requests and closes the browser when done. From a separate tooling directory with Playwright Core 1.56.1 installed, supply the path to that package.

```sh
node smoke.cjs ../tools/node_modules/playwright-core
```

If Playwright Core is already resolvable from this directory, `node smoke.cjs` works as well. See [REVIEW.md](REVIEW.md) for the plan, risks and verification results.
