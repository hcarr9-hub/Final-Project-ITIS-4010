# Third-party components and services

## Leaflet 1.9.4

Leaflet is vendored under public/vendor/leaflet, including its original JavaScript, source map, CSS, images and [BSD 2-Clause license](public/vendor/leaflet/LICENSE). Copyright notices are retained in the distribution files. No runtime CDN script is used.

The package was fetched from the published [Leaflet 1.9.4 npm metadata](https://registry.npmjs.org/leaflet/1.9.4) and its exact versioned tarball. Published SHA-512 integrity was verified before extracting the allowlisted distribution files. [leaflet-provenance.json](docs/leaflet-provenance.json) records package origin, integrity, version, license and a SHA-256 for each included file. Automated asset checks verify those bytes remain unchanged.

The implementation follows the [Leaflet 1.9.4 reference](https://leafletjs.com/reference-1.9.4.html). The generic current quick-start guide described a newer prerelease when checked; it was not used to switch this project to that API.

## Optional OpenStreetMap images

External tiles use https://tile.openstreetmap.org/{z}/{x}/{y}.png only after the user selects Load online map. Visible attribution credits OpenStreetMap contributors and links to [their copyright page](https://www.openstreetmap.org/copyright). Tile requests use normal browser caching, an origin referrer and anonymous cross-origin images. There is no proxy, prefetch or offline tile package. Tile-server availability is not guaranteed.

Relevant primary sources: [OSMF tile usage policy](https://operations.osmfoundation.org/policies/tiles/) and [Leaflet tile-layer options](https://leafletjs.com/reference-1.9.4.html#tilelayer).

The five marked demo locations are synthetic project fixtures. They are not researched administrative boundaries, exact addresses or real material offers. Online map imagery does not change that status.

## Project-created assets

The terrain SVG and material-card illustrations were created for this project. They are illustrations, not photographs of actual available material. No stock-photo attribution is claimed.
