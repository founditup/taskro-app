import { fetchOpenRoute } from "./openServices";

// Search and optional route estimates are independent of the Google map renderer.
export const hasMapProvider = true;
export const mapProviderNotice = "";
export { searchGoogleAddresses as searchPlaces } from "./googleAddress";
export const fetchDrivingRoute = (points: import('./types').MapPoint[]) => fetchOpenRoute(points, process.env.EXPO_PUBLIC_ROUTING_URL ? { endpoint: process.env.EXPO_PUBLIC_ROUTING_URL } : {});
