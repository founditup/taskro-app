import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import WebView from "react-native-webview";
import { colors, radius } from "../customer/theme";
import { MAPBOX_TOKEN } from "./mapbox";
import type { MapplsMapProps } from "./types";

const EMPTY_ROUTE: [number, number][] = [];
export function MapboxMap({ points, route = EMPTY_ROUTE, height = 260, interactive = true, onPick }: MapplsMapProps) {
  const [error, setError] = useState("");
  const pickEnabled = !!onPick;
  const html = useMemo(() => {
    const payload = JSON.stringify({ token: MAPBOX_TOKEN, points, route, interactive: interactive || pickEnabled }).replaceAll("<", "\\u003c");
    return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><link href="https://api.mapbox.com/mapbox-gl-js/v3.32.0/mapbox-gl.css" rel="stylesheet"><style>html,body,#map{margin:0;width:100%;height:100%;overflow:hidden}</style></head><body><div id="map"></div><script src="https://api.mapbox.com/mapbox-gl-js/v3.32.0/mapbox-gl.js"></script><script>
      const data=${payload};
      try {
        mapboxgl.accessToken=data.token;
        const map=new mapboxgl.Map({container:'map',style:'mapbox://styles/mapbox/streets-v12',center:[data.points[0].longitude,data.points[0].latitude],zoom:data.points.length>1?11:15,interactive:data.interactive});
        map.on('load',()=>{
          data.points.filter(point=>point.id!=='coimbatore-center').forEach(point=>new mapboxgl.Marker({color:point.kind==='hero'?'#111827':'#159447'}).setLngLat([point.longitude,point.latitude]).addTo(map));
          if(data.route.length>1){map.addSource('route',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:data.route}}});map.addLayer({id:'route',type:'line',source:'route',paint:{'line-color':'#159447','line-width':5}})}
          if(data.points.length>1){const bounds=new mapboxgl.LngLatBounds();data.points.forEach(p=>bounds.extend([p.longitude,p.latitude]));map.fitBounds(bounds,{padding:42,maxZoom:15})}
        });
        map.on('click',e=>window.ReactNativeWebView.postMessage(JSON.stringify({type:'pick',latitude:e.lngLat.lat,longitude:e.lngLat.lng})));
        map.on('error',e=>window.ReactNativeWebView.postMessage(JSON.stringify({type:'error',message:e.error&&e.error.message||'Map unavailable'})));
      } catch(e){window.ReactNativeWebView.postMessage(JSON.stringify({type:'error',message:e.message||'Map unavailable'}))}
    </script></body></html>`;
  }, [points, route, interactive, pickEnabled]);
  if (!MAPBOX_TOKEN || !points.length) return <View style={[styles.shell, styles.center, { height }]}><Text>Mapbox access token required</Text></View>;
  return <View style={[styles.shell, { height }]}><WebView source={{ html, baseUrl: "https://api.mapbox.com" }} originWhitelist={["https://*"]} javaScriptEnabled domStorageEnabled onMessage={event => { try { const message = JSON.parse(event.nativeEvent.data); if (message.type === "error") setError(String(message.message)); if (message.type === "pick" && Number.isFinite(message.latitude) && Number.isFinite(message.longitude)) onPick?.(message.latitude, message.longitude); } catch {} }} onError={() => setError("Map failed to load")} style={StyleSheet.absoluteFill} />{error ? <View style={[styles.center, styles.fallback]}><Text style={{ color: colors.ink }}>{error}</Text></View> : null}<View style={styles.badge}><Text style={styles.badgeText}>MAPBOX · INDIA</Text></View></View>;
}

const styles = StyleSheet.create({ shell: { overflow: "hidden", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: "#E8EFE9" }, center: { alignItems: "center", justifyContent: "center" }, fallback: { position: "absolute", inset: 0, backgroundColor: "#EDF3EF", padding: 20 }, badge: { position: "absolute", right: 10, bottom: 10, backgroundColor: "#fff", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 }, badgeText: { color: colors.green, fontSize: 9, fontWeight: "800" } });
