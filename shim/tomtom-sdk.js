/* TomTom Maps SDK – only a fallback for routes and search, so it lives in its own file (tomtom-sdk.js)
   and shim.js loads it the first time the classic TomTom API fails. It is ~560 KB, mostly its helper "zod". */
import { TomTomConfig } from '@tomtom-org/maps-sdk/core';
import { calculateRoute, discoverPlaces, geocode } from '@tomtom-org/maps-sdk/services';
window.TBTomTomSDK = { TomTomConfig, calculateRoute, discoverPlaces, geocode };
