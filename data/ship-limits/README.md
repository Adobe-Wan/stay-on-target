# Ship limits, from Speedwall Lab

`ship-limits.v1.json` and its schema are exact copies from [Speedwall Lab](https://github.com/Adobe-Wan/speedwall-lab/tree/main/data/ship-limits) (version 1.0.0, copied 2026-12-31). Don't edit them here. They give Early Warning each ship's top speed without boost and its full push in six directions.

To update, for each release:

1. Copy both files from Speedwall Lab again.
2. Run `python3 tools/ship-limits.py`. It writes the numbers the overlay uses into `WALL_SHIPS` in `StayOnTarget.html`.
3. Run `npx playwright test tests/speed-wall.spec.js`. It fails if the page and the file differ.

Raw flight recordings never go in this repository.

## License

These files are not under this repository's MIT license.

- Values labeled `measured` and `model`: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), "ship limits by AdobeWan (Speedwall Lab)".
- Values labeled `wiki`: from the [Star Citizen Wiki](https://starcitizen.tools) API, treated as [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

The overlay page carries only `measured` and `model` values, with the same credit beside them.
